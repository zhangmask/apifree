import datetime as dt
import sqlite3
import unittest
from pathlib import Path
from unittest.mock import Mock

from quota import sample, UPSERT


class QuotaTest(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 20, 8, 30, tzinfo=dt.timezone.utc)
        self.session = Mock()
        self.config = dict(account="a"*32, database="1"*36, scripts=["site", "cron"])
        def invocations(name, count):
            return dict(dimensions=dict(scriptName=name), sum=dict(requests=count))
        def database(name, reads, writes):
            return dict(dimensions=dict(databaseId=name), sum=dict(rowsRead=reads, rowsWritten=writes))
        usage = dict(pages=[invocations("site",8),invocations("other",4)],
                     workers=[invocations("cron",2)],
                     databases=[database("1"*36,100,4), database("2"*36,400,16)])
        self.session.post.return_value.json.return_value = dict(data=dict(viewer=dict(accounts=[usage])))
        self.session.get.return_value.json.return_value = dict(success=True,result_info=dict(total_count=2),
            result=[dict(uuid="1"*36,file_size=1),dict(uuid="2"*36,file_size=3)])

    def test_account_and_project(self):
        values = sample(self.session,self.config,self.now)
        self.assertEqual(values[1:],[14,500,20,10,100,4,4,1])
        self.assertIn('2026-12-20T00:00:00Z',self.session.post.call_args.kwargs["json"]["query"])
        db = sqlite3.connect(":memory:")
        db.executescript((Path(__file__).resolve().parents[1]/"schema.sql").read_text(encoding="utf8"))
        db.execute(UPSERT,values)
        db.execute(UPSERT,[1]*9)
        self.assertEqual(db.execute("SELECT requests FROM quota_usage").fetchall(),[(14,)])
        db.close()

    def test_partial_analytics_is_not_zero_usage(self):
        self.session.post.return_value.json.return_value["errors"] = [{"message":"unavailable"}]
        with self.assertRaises(RuntimeError):
            sample(self.session,self.config,self.now)

    def test_truncated_storage(self):
        self.session.get.return_value.json.return_value["result_info"]["total_count"] = 3
        with self.assertRaises(RuntimeError):
            sample(self.session,self.config,self.now)
