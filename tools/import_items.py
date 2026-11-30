# -*- coding: utf-8 -*-
"""洞犀新标准导入器：校验 → 分级 → 判重 → 生成 SQL → 落库 D1。

用法：
  python tools/import_items.py --file data/new_items.jsonl --batch 2026-11-30 --dry-run
  python tools/import_items.py --file data/new_items.jsonl --batch 2026-11-30 --apply
"""
import argparse, json, io, os, re, subprocess, sys, tempfile
from datetime import date, datetime
from urllib.parse import urlparse

def _utf8():
    """Windows 控制台输出中文。仅在作为脚本运行时启用，便于被测试导入。"""
    if sys.platform == 'win32' and sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WRANGLER = os.path.join(ROOT, 'node_modules', '.bin', 'wrangler.cmd')

SUBS = {
    'events': {'hackathon', 'contest', 'algorithm', 'aigc', 'other'},
    'api': {'long', 'short'},
    'news': {'industry', 'release'},
    'products': {'featured', 'hot'},
    'cases': {'tutorial'},
}
SOURCES = {'x', 'xiaohongshu', 'community', 'official', 'ugc'}
BENEFITS = {'free_tier', 'credit', 'token', 'discount', 'prize', 'knowledge'}
TIERS = {'T1', 'T2', 'T3', 'T4', '—', '-'}
CHANNELS = {'模型厂商官方', '大厂平台官方', '第三方平台', '第三方工具', '第三方服务商'}
TPL = ['GitHub 开源开发者工具', 'AtCoder 官方线上赛', 'free-for.dev 收录的长期免费 API',
       '官网核实 收录的长期免费 API', '待编辑核实赛事信息']

TODAY = date.today()


def wrangler_json(sql):
    p = subprocess.run([WRANGLER, 'd1', 'execute', 'apifree-db', '--remote',
                        '--command', sql, '--json'],
                       cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    out = (p.stdout or '') + '\n' + (p.stderr or '')
    i = out.find('[\n')
    if i < 0:
        i = out.find('[{')
    if i < 0:
        raise RuntimeError('wrangler 输出无法解析:\n' + out[-400:])
    j = out.rfind(']')
    arr = json.loads(out[i:j + 1])
    return arr[0]['results'] if arr and 'results' in arr[0] else []


def parse_date(s):
    if not s:
        return None
    try:
        return date.fromisoformat(str(s)[:10])
    except Exception:
        return None


def deep_link(u):
    p = urlparse(u)
    segs = [s for s in p.path.split('/') if s]
    if len(segs) >= 2:
        return True
    if len(segs) == 1 and (p.query or re.search(r'\d{3,}', segs[0])):
        return True
    return False


def norm_title(t):
    return re.sub(r'[\s\W_]+', '', t or '').lower()


def tier_of(rec):
    d = parse_date(rec.get('deadline')) or parse_date(rec.get('end_date'))
    if d:
        if d < TODAY:
            return 'X'
        days = (d - TODAY).days
        if days <= 7:
            return 'P0'
        if days <= 30:
            return 'P1'
        if days <= 90:
            return 'P2'
        return 'P3'
    if rec.get('is_time_limited') in (0, '0', False, None):
        return 'P3'
    return '?'


def validate(rec):
    errs = []
    title = (rec.get('title') or '').strip()
    if not (6 <= len(title) <= 80):
        errs.append('标题长度不在 6-80')
    if '登录后查看' in title:
        errs.append('标题是占位文案')
    url = (rec.get('source_url') or '').strip()
    if not re.match(r'^https?://', url):
        errs.append('source_url 非 http(s)')
    mc, sc = rec.get('main_cat'), rec.get('sub_cat')
    if mc not in SUBS:
        errs.append('main_cat 非法: %s' % mc)
    elif sc not in SUBS[mc]:
        errs.append('sub_cat 非法: %s/%s' % (mc, sc))
    if rec.get('source') not in SOURCES:
        errs.append('source 非法: %s' % rec.get('source'))
    if rec.get('benefit_type') not in BENEFITS:
        errs.append('benefit_type 非法: %s' % rec.get('benefit_type'))
    desc = (rec.get('description') or '').strip()
    if len(desc) < 40:
        errs.append('description 少于 40 字')
    if any(t in desc for t in TPL) or norm_title(desc) == norm_title(title):
        errs.append('description 是模板句或等于标题')
    if not rec.get('platform'):
        errs.append('缺 platform')
    st, ch = rec.get('source_tier'), rec.get('channel_type')
    if mc == 'api':
        if st not in TIERS:
            errs.append('api 类缺 source_tier')
        if ch not in CHANNELS:
            errs.append('api 类缺 channel_type')
    if mc == 'events' and not (rec.get('deadline') or rec.get('end_date')):
        errs.append('赛事缺截止日期')
    if mc == 'events' and not deep_link(url):
        errs.append('赛事链接不是详情深链')
    if (rec.get('value_level') == 'A') and not (rec.get('quota_amount') or rec.get('benefit_amount')):
        errs.append('A 级福利缺具体额度')
    return errs


def score(rec):
    s = 0
    if len((rec.get('description') or '')) >= 80:
        s += 1
    if deep_link(rec.get('source_url') or ''):
        s += 1
    benefit = (rec.get('benefit_amount') or '') + (rec.get('quota_amount') or '')
    if re.search(r'[¥￥$]\s*\d|万|Token|额度|credit|奖|免费层|赠送', benefit, re.I):
        s += 1
    if rec.get('main_cat') != 'api' or (rec.get('source_tier') and rec.get('channel_type')):
        s += 1
    if rec.get('deadline') or rec.get('valid_until') or rec.get('is_time_limited') in (0, '0'):
        s += 1
    return s


def q(sql):
    if sql is None:
        return 'NULL'
    return "'" + str(sql).replace("'", "''") + "'"


def build_sql(recs, batch):
    now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    cols = ['source', 'source_url', 'platform', 'category', 'title', 'description',
            'benefit_type', 'benefit_amount', 'is_time_limited', 'start_date', 'end_date',
            'confidence', 'status', 'collected_at', 'created_at', 'updated_at',
            'main_cat', 'sub_cat', 'content_md', 'extra_data', 'is_llm_api', 'tags',
            'cover_image', 'source_tier', 'channel_type', 'value_level', 'deadline',
            'quota_amount', 'need_card', 'valid_until', 'tier_code', 'quality_grade',
            'verified_at', 'import_batch']
    out = []
    for r in recs:
        nc = 'NULL' if r.get('need_card') is None else str(int(bool(r.get('need_card'))))
        vals = [
            q(r['source']), q(r['source_url']), q(r['platform']),
            q(r['main_cat'] + '/' + r['sub_cat']), q(r['title']), q(r['description']),
            q(r['benefit_type']), q(r.get('benefit_amount')), str(int(r.get('is_time_limited') or 0)),
            q(r.get('start_date')), q(r.get('end_date')),
            '%.2f' % r['_confidence'], q(r['_status']), q(r.get('collected_at') or now),
            q(now), q(now),
            q(r['main_cat']), q(r['sub_cat']), q(r.get('content_md')),
            q(json.dumps(r.get('extra_data') or {}, ensure_ascii=False)), str(int(r.get('is_llm_api') or 0)),
            q(r.get('tags')), q(r.get('cover_image')),
            q(r.get('source_tier')), q(r.get('channel_type')), q(r.get('value_level')),
            q(r.get('deadline')), q(r.get('quota_amount')),
            nc,
            q(r.get('valid_until')), q(r['_tier']), q(r['_grade']),
            q(now), q(batch),
        ]
        out.append('INSERT INTO activities (%s) VALUES (%s);' % (','.join(cols), ','.join(vals)))
    return '\n'.join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--file', required=True)
    ap.add_argument('--batch', default=date.today().isoformat())
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--apply', action='store_true')
    a = ap.parse_args()
    if not (a.dry_run or a.apply):
        print('请指定 --dry-run 或 --apply')
        return 2
    _utf8()

    path = a.file if os.path.isabs(a.file) else os.path.join(ROOT, a.file)
    raw = open(path, encoding='utf-8').read().strip()
    if raw.startswith('['):
        recs = json.loads(raw)
    else:
        recs = [json.loads(l) for l in raw.splitlines() if l.strip()]

    exist = wrangler_json('SELECT source_url, title FROM activities')
    urls = {r['source_url'] for r in exist if r.get('source_url')}
    titles = {norm_title(r['title']) for r in exist if r.get('title')}

    ok, skipped = [], []
    for i, r in enumerate(recs, 1):
        errs = validate(r)
        if errs:
            skipped.append((i, r.get('title', '')[:40], '; '.join(errs)))
            continue
        if r['source_url'] in urls:
            skipped.append((i, r.get('title', '')[:40], 'URL 重复'))
            continue
        if norm_title(r['title']) in titles:
            skipped.append((i, r.get('title', '')[:40], '标题重复'))
            continue
        s = score(r)
        r['_tier'] = tier_of(r)
        if r['_tier'] == 'X':
            skipped.append((i, r.get('title', '')[:40], '已过期（tier X）'))
            continue
        if s >= 4:
            r['_grade'], r['_status'], r['_confidence'] = '高', 'approved', 0.9
        elif s >= 2:
            r['_grade'], r['_status'], r['_confidence'] = '中', 'pending_review', 0.6
        else:
            skipped.append((i, r.get('title', '')[:40], '质量过低，得分 %d' % s))
            continue
        urls.add(r['source_url'])
        titles.add(norm_title(r['title']))
        ok.append(r)

    print('输入 %d 条 | 可入库 %d 条 | 跳过 %d 条' % (len(recs), len(ok), len(skipped)))
    for row in ok:
        print('  ✓ [%s/%s] %s | %s | %s' % (row['_tier'], row['_grade'],
                                            row['main_cat'] + '/' + row['sub_cat'],
                                            row['title'][:36], row['_status']))
    for row in skipped:
        print('  ✗ #%d %s —— %s' % row)

    if not ok:
        print('\n没有可入库记录')
        return 0
    sql = build_sql(ok, a.batch)
    sql_path = os.path.join(ROOT, 'tools', 'sql', 'import_%s.sql' % a.batch.replace('-', ''))
    open(sql_path, 'w', encoding='utf-8').write(sql + '\n')
    print('\nSQL 已生成：%s（%d 条）' % (sql_path, len(ok)))
    if a.dry_run:
        print('干跑模式，未写库。确认后加 --apply 执行。')
        return 0

    p = subprocess.run([WRANGLER, 'd1', 'execute', 'apifree-db', '--remote',
                        '--file=' + os.path.relpath(sql_path, ROOT)],
                       cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    print(p.stdout[-800:])
    if p.returncode == 0:
        print('已写入 D1，batch=%s' % a.batch)
    else:
        print('写入失败：\n' + (p.stderr or '')[-500:])
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
