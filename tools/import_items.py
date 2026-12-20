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
    'products': {'featured', 'hot'},
}
SOURCES = {'x', 'xiaohongshu', 'community', 'official', 'ugc'}
BENEFITS = {'free_tier', 'credit', 'token', 'discount', 'prize', 'knowledge'}
TIERS = {'T1', 'T2', 'T3', 'T4', '—', '-'}
CHANNELS = {'模型厂商官方', '大厂平台官方', '第三方平台', '第三方工具', '第三方服务商'}

# 平台/来源 -> 采集分组（config/event_sources.json 的 group_key）
# 只保留四类赛事与线索源；Codeforces/AtCoder/洛谷/蓝桥杯/NOI 等无现金奖赛事一律不建组。
GROUP_HINTS = [
    ('tapnow', 'tapnow_arena'),
    ('可灵', 'kling_ai'),
    ('kling', 'kling_ai'),
    ('即梦', 'jimeng_ai'),
    ('jimeng', 'jimeng_ai'),
    ('鲸锐', 'jingrui_ai'),
    ('jingrui', 'jingrui_ai'),
    ('优酷', 'jingrui_ai'),
    ('网易云音乐', 'netease_ai_music'),
    ('netease', 'netease_ai_music'),
    ('瓦卡', 'vacat_waka'),
    ('vacat', 'vacat_waka'),
    ('meshy', 'meshy_zaxis'),
    ('z-axis', 'meshy_zaxis'),
    ('runway', 'runway_aif'),
    ('aif', 'runway_aif'),
    ('中国创新创业大赛', 'cxcyds_official'),
    ('cxcyds', 'cxcyds_official'),
    ('hicool', 'hicool_official'),
    ('创客中国', 'cnmaker_official'),
    ('cnmaker', 'cnmaker_official'),
    ('中国创翼', 'zgcyds_official'),
    ('zgcyds', 'zgcyds_official'),
    ('datafountain', 'datafountain_official'),
    ('xfyun', 'xfyun_official'),
    ('讯飞', 'xfyun_official'),
    ('tianchi', 'tianchi_official'),
    ('天池', 'tianchi_official'),
    ('kaggle', 'kaggle_competitions'),
    ('devpost', 'devpost_challenges'),
    ('mlh', 'mlh_events'),
    ('major league hacking', 'mlh_events'),
    ('v2ex', 'v2ex_create'),
    ('agi bar', 'agi_bar'),
    ('去探索', 'quzousuo'),
    ('aitop100', 'aitop100'),
    ('hackertrip', 'hackertrip'),
    ('competehub', 'competehub'),
    ('机器之心', 'tech_media_events'),
    ('量子位', 'tech_media_events'),
    ('36氪', 'tech_media_events'),
]


def infer_group(rec):
    """按平台/来源推断采集分组；未知平台返回 None，由编辑补。"""
    if rec.get('collect_group'):
        return rec['collect_group']
    hay = ' '.join(str(rec.get(k) or '') for k in ('platform', 'source', 'author')).lower()
    for needle, key in GROUP_HINTS:
        if needle in hay:
            return key
    return None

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


# ===== 赛事优势标签：大额算力补贴门槛 =====
# 用户口径：算力补贴价值不低于 20 美元；人民币按 $1≈¥7.2 折算，约 ¥144。
BIG_COMPUTE_MIN_USD = 20.0
BIG_COMPUTE_MIN_CNY = 144.0
FX_CNY_PER_USD = 7.2
_COMPUTE_WORD = r'(?:算力|GPU|显卡)'
_CUR = r'(?:US\$|USD|美元|美金|\$|¥|￥|RMB|人民币)'
_NUM = r'(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?'
_COMPUTE_AMOUNT_RES = [
    re.compile(rf'{_COMPUTE_WORD}[^0-9。；\n]{{0,25}}{_CUR}\s*({_NUM})', re.I),
    re.compile(rf'{_CUR}\s*({_NUM})[^0-9。；\n]{{0,25}}{_COMPUTE_WORD}', re.I),
    re.compile(rf'{_COMPUTE_WORD}[^0-9。；\n]{{0,25}}({_NUM})\s*(?:美元|美金|USD)', re.I),
    re.compile(rf'({_NUM})\s*(?:美元|美金|USD)[^0-9。；\n]{{0,25}}{_COMPUTE_WORD}', re.I),
    re.compile(rf'{_COMPUTE_WORD}[^0-9。；\n]{{0,25}}({_NUM})\s*(?:元|块|人民币|RMB)', re.I),
    re.compile(rf'({_NUM})\s*(?:元|块|人民币|RMB)[^0-9。；\n]{{0,25}}{_COMPUTE_WORD}', re.I),
]


def _tag_set(rec):
    raw = rec.get('tags') or ''
    if isinstance(raw, (list, tuple, set)):
        raw = ','.join(str(x) for x in raw)
    return {t.strip() for t in re.split(r'[,，]', str(raw)) if t.strip()}


def _compute_subsidy_usd_values(text):
    vals = []
    for pat in _COMPUTE_AMOUNT_RES:
        for m in pat.finditer(text or ''):
            raw = m.group(1).replace(',', '')
            try:
                num = float(raw)
            except ValueError:
                continue
            hit = m.group(0)
            if re.search(r'美元|美金|USD|US\$|\$', hit, re.I):
                vals.append(num)
            elif re.search(r'元|块|人民币|RMB|¥|￥', hit, re.I):
                vals.append(num / FX_CNY_PER_USD)
    return vals


def has_big_compute_subsidy(rec):
    """赛事是否写明 >= $20 的算力补贴；只认算力/GPU 语境里的金额。"""
    text = ' '.join(str(rec.get(k) or '') for k in
                    ('benefit_amount', 'quota_amount', 'description', 'content_md'))
    extra = rec.get('extra_data')
    if extra:
        text += ' ' + (json.dumps(extra, ensure_ascii=False) if not isinstance(extra, str) else extra)
    return any(v >= BIG_COMPUTE_MIN_USD for v in _compute_subsidy_usd_values(text))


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
    if mc == 'events':
        # 用户口径：所有赛事必须有现金奖金；Codeforces/洛谷这类无奖金赛一律不收。
        prize_text = ' '.join(str(rec.get(k) or '') for k in
                              ('benefit_amount', 'quota_amount', 'description', 'title'))
        if any(t in prize_text for t in ('免费参赛', '无奖金', '公益免费', '只发证书')):
            errs.append('赛事必须去掉“免费/无奖金/只发证书”表述，并写明现金奖金')
        elif not (re.search(r'奖金|奖池|现金|奖金池|¥|￥|\$|USD|RMB|美元|美金|万元', prize_text, re.I)
                  and re.search(r'\d', prize_text)):
            errs.append('赛事必须有现金奖金（benefit_amount 或描述写明金额/奖金池）')
        if '大额算力补贴' in _tag_set(rec) and not has_big_compute_subsidy(rec):
            errs.append('大额算力补贴需写明算力补贴金额，且不低于 20 美元（约 ¥144）')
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
            'verified_at', 'import_batch', 'collect_group']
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
            q(now), q(batch), q(infer_group(r)),
        ]
        out.append('INSERT INTO activities (%s) VALUES (%s);' % (','.join(cols), ','.join(vals)))
    return '\n'.join(out)


def notify_indexnow(records, batch):
    published = {row['source_url'] for row in records if row['_status'] == 'approved'}
    if not published:
        return
    rows = wrangler_json("SELECT id, source_url FROM activities WHERE status='approved' AND import_batch=" + q(batch))
    ids = [str(row['id']) for row in rows if row['source_url'] in published]
    if ids:
        subprocess.run(['node', 'tools/indexnow.mjs', *ids], cwd=ROOT, check=True, timeout=30)
    if len(ids) != len(published):
        raise RuntimeError('请核对本批次已发布记录的 ID')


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
        try:
            notify_indexnow(ok, a.batch)
        except Exception as exc:
            print('入库已完成，IndexNow 通知异常，可用 node tools/indexnow.mjs <ID> 补交：', exc, file=sys.stderr)
    else:
        print('写入失败：\n' + (p.stderr or '')[-500:])
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
