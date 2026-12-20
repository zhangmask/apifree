"""Collect account totals outside Pages. Only the nine numeric readings leave this job."""
import datetime as dt
import os
import sys
import json
import re
from pathlib import Path

BASE = "https://api.cloudflare.com/client/v4"
UPSERT = """INSERT INTO quota_usage
(id,observed,requests,reads,writes,site_requests,site_reads,site_writes,storage,site_storage)
VALUES(1,?,?,?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET observed=excluded.observed,requests=excluded.requests,
reads=excluded.reads,writes=excluded.writes,site_requests=excluded.site_requests,
site_reads=excluded.site_reads,site_writes=excluded.site_writes,storage=excluded.storage,
site_storage=excluded.site_storage WHERE excluded.observed>quota_usage.observed"""


def sample(session, config, now):
    account, database = config["account"], config["database"]
    if not re.fullmatch("[a-f0-9]{32}", account) or not re.fullmatch("[a-f0-9-]{36}", database):
        raise ValueError("Invalid account configuration")
    start = now.strftime("%Y-%m-%dT00:00:00Z")
    end = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    if start == end:
        return None
    bounds = f'datetime_geq:"{start}",datetime_lt:"{end}"'
    query = f"""query {{viewer {{accounts(filter:{{accountTag:"{account}"}}) {{
      pages:pagesFunctionsInvocationsAdaptiveGroups(filter:{{{bounds}}},limit:1000){{dimensions{{scriptName}} sum{{requests}}}}
      workers:workersInvocationsAdaptive(filter:{{{bounds}}},limit:1000){{dimensions{{scriptName}} sum{{requests}}}}
      databases:d1AnalyticsAdaptiveGroups(filter:{{{bounds}}},limit:1000){{dimensions{{databaseId}} sum{{rowsRead rowsWritten}}}}
    }} }} }}"""
    r = session.post(BASE+"/graphql", json={"query": query}, timeout=25)
    r.raise_for_status()
    data = r.json()
    if data.get("errors"):
        raise RuntimeError("Analytics unavailable")
    usage, = data["data"]["viewer"]["accounts"]
    if any(len(usage[k]) >= 1000 for k in ("pages", "workers", "databases")):
        raise RuntimeError("Incomplete account totals")
    r = session.get(f"{BASE}/accounts/{account}/d1/database", params={"per_page":100}, timeout=20)
    r.raise_for_status()
    listing = r.json()
    files = {item["uuid"]:item["file_size"] for item in listing["result"]}
    if not listing["success"] or len(files) != listing["result_info"]["total_count"]:
        raise RuntimeError("Incomplete storage totals")
    app = set(config["scripts"])
    def totals(site):
        requests_total = sum(row["sum"]["requests"] for row in usage["pages"] + usage["workers"]
                             if not site or row["dimensions"]["scriptName"] in app)
        dbs = [row["sum"] for row in usage["databases"] if not site or row["dimensions"]["databaseId"] == database]
        return [requests_total, sum(x["rowsRead"] for x in dbs), sum(x["rowsWritten"] for x in dbs)]
    values = [int(now.timestamp())*1000, *totals(False), *totals(True), sum(files.values()), files[database]]
    if any(type(x) is not int or x < 0 for x in values):
        raise ValueError("Invalid quota reading")
    return values


def main():
    import requests
    config = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
    with requests.Session() as session:
        session.headers.update(Authorization="Bearer "+os.environ["CLOUDFLARE_API_TOKEN"])
        values = sample(session, config, dt.datetime.now(dt.timezone.utc))
        if not values:
            return
        endpoint = BASE+"/accounts/"+config["account"]+"/d1/database/"+config["database"]+"/query"
        response = session.post(endpoint, json={"sql":UPSERT, "params":values}, timeout=20)
        response.raise_for_status()
        if not response.json().get("success"):
            raise RuntimeError("Could not store quota")
        if sys.stdout:
            print("Quota sample stored", values)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        if sys.stderr:
            print("Quota job failed:", type(error).__name__, file=sys.stderr)
        sys.exit(1)
