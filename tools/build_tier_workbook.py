# -*- coding: utf-8 -*-
"""生成《洞犀内容分级台账》：限时优先分级 + 处置清单。"""
import json, io, sys, re
from datetime import date
from urllib.parse import urlparse
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border
from openpyxl.styles.borders import Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SRC = r'C:\Users\72952\OneDrive\Desktop\apifree\_live_all.json'
OUT = r'C:\Users\72952\OneDrive\Desktop\apifree\洞犀内容分级台账.xlsx'
TODAY = date(2026, 11, 30)
NOW = '2026-11-30'

rows = json.load(open(SRC, encoding='utf-8'))

# 短期福利在匿名 API 下被脱敏为「登录后查看短期活动」，用 D1 实查数据回填
FIX = {
    31: {
        'title': 'SiliconFlow 硅基流动 · 新用户免费 ¥14 额度与多款常驻免费模型',
        'description': '国产一站式大模型云平台，新注册用户赠送 ¥14 API 额度，OpenAI 兼容接口，且提供 Qwen、GLM 等多款常驻免费模型，适合个人开发者零成本起步。',
        'benefit_amount': '¥14 新用户额度',
        'source_url': 'https://cloud.siliconflow.cn',
        'tags': '官方,免费额度,国产模型,无需绑卡',
    },
    35: {
        'title': '阿里云 PAI 免费 Token 限时领取',
        'description': '阿里云 PAI 平台新用户限时赠送免费 Token，可用于调用通义千问等大模型。',
        'benefit_amount': '100万 Token',
        'source_url': 'https://help.aliyun.com/product/pai',
        'tags': '送 Token,新用户专享,国产模型',
    },
}
for r in rows:
    if r.get('id') in FIX:
        r.update(FIX[r['id']])

TPL = ['GitHub 开源开发者工具', 'AtCoder 官方线上赛', 'free-for.dev 收录的长期免费 API',
       '官网核实 收录的长期免费 API', '待编辑核实赛事信息', 'GitHub 黑客松相关开源项目']

VERIFIED = {
    120: '已核验：提报截止 2026-10-17，总决赛 11 月底，赛事已结束',
    45:  '已核验：Round 1 于 2026-11-13~15 举办，选手报名已关闭',
    128: '已核验：DataFountain 原赛事为 2025.07.01–2025.12.31，标题「2026」系误标，应删除',
    109: '非赛事：NOI 政策公告，应归 news/industry',
    110: '非赛事：CCF 认证名称规范公告，应归 news/industry',
    122: '链接指向 DataFountain 首页，无法核实赛事与截止日期，需补深链',
    34:  '链接指向 Kaggle 竞赛列表首页，非赛事详情，需补深链后复核',
}


def parse(d):
    try:
        return date.fromisoformat(d)
    except Exception:
        return None


def deep_link(u):
    if not u:
        return False
    p = urlparse(u)
    segs = [s for s in p.path.split('/') if s]
    if len(segs) >= 2:
        return True
    if len(segs) == 1 and (p.query or re.search(r'[0-9]{3,}', segs[0])):
        return True
    return False


def concrete_benefit(r):
    b = (r.get('benefit_amount') or '') + ' ' + (r.get('description') or '')
    return bool(re.search(r'[¥￥$]\s*[0-9]|奖池|奖金|Token|额度|credit|免费额度|万|元', b, re.I)) \
        and '免费参赛' not in (r.get('benefit_amount') or '')


def rich_desc(r):
    d = (r.get('description') or '').strip()
    if any(t in d for t in TPL):
        return False
    return len(d) >= 30


def quality(r):
    d = (r.get('description') or '').strip()
    t = (r.get('title') or '')
    cat = r.get('category') or ''
    # 一票否决
    if any(x in d for x in TPL):
        return '低', 0
    if cat == 'products/hot' and d.startswith('GitHub 开源开发者工具'):
        return '低', 0
    if re.search(r'公告|通知', t) and not re.search(r'赛|挑战|杯', t):
        return '低', 0
    # 赛事/资讯/案例必须是详情页，产品与 API 可接受官网首页
    if cat.startswith(('events', 'news', 'cases')) and not deep_link(r.get('source_url')):
        return '低', 0
    if len(d) < 20:
        return '低', 0

    if cat.startswith('products'):
        return ('中' if len(d) >= 40 else '低'), 0

    score = 0
    score += 1 if deep_link(r.get('source_url')) else 0
    score += 1 if (r.get('end_date') or '') else 0
    score += 1 if len(d) >= 60 else 0
    score += 1 if concrete_benefit(r) else 0
    if score >= 3:
        return '高', score
    if score == 2:
        return '中', score
    return '低', score


def low_reason(r):
    d = (r.get('description') or '').strip()
    t = (r.get('title') or '')
    rs = []
    if any(x in d for x in TPL):
        rs.append('模板化描述')
    if 'github.com' in (r.get('source_url') or '') and r.get('category') in ('products/hot', 'events/hackathon') \
            and d.startswith('GitHub 开源开发者工具'):
        rs.append('仓库名直接当标题，无产品信息')
    if not deep_link(r.get('source_url')):
        rs.append('链接是平台首页')
    if re.search(r'公告|通知', t) and not re.search(r'赛|挑战|杯', t):
        rs.append('非赛事内容')
    return '；'.join(rs)


def tier(r):
    main, sub = r.get('main_cat'), r.get('sub_cat')
    d = r.get('end_date') or ''
    dd = parse(d)
    dl = (dd - TODAY).days if dd else None
    created = (r.get('created_at') or '')[:10]

    if main == 'events' or (main == 'api' and sub == 'short'):
        if dl is None:
            return '?', '待核', '', '缺截止/开赛日期'
        if dl < 0:
            return 'X', '已过期', str(dl), '过期 %d 天' % (-dl)
        if dl <= 7:
            return 'P0', '可参与', str(dl), '剩 %d 天' % dl
        if dl <= 30:
            return 'P1', '可参与', str(dl), '剩 %d 天' % dl
        if dl <= 90:
            return 'P2', '可参与', str(dl), '剩 %d 天' % dl
        return 'P3', '可参与', str(dl), '剩 %d 天' % dl

    if main == 'news':
        if created and created < '2026-10-29':
            return 'X', '已过时', '', '发布超 30 天'
        return 'P2', '常青', '', '发布 30 天内'

    if main == 'api':
        return 'P3', '长期', '', '长期免费额度'
    if main == 'products':
        return 'P3', '长期', '', '产品常青'
    if main == 'cases':
        return 'P3', '长期', '', '案例常青'
    return '?', '待核', '', ''


def low_action(r):
    cat = r.get('category') or ''
    d = (r.get('description') or '').strip()
    t = r.get('title') or ''
    if cat == 'products/hot':
        return '【删】删除：只有仓库名和 star 数，没有产品信息'
    if re.search(r'公告|通知', t) and not re.search(r'赛|挑战|杯', t):
        return '【改】改分类到 news/industry，正文补政策原文要点'
    if cat.startswith('events') and not deep_link(r.get('source_url')):
        return '【改】补赛事详情深链，补不到则删除'
    if cat == 'events/algorithm':
        return '【改】重写描述：补赛制、时长、参赛入口、时区'
    if cat.startswith('api'):
        return '【改】补免费额度明细（额度/限速/是否绑卡）'
    if cat.startswith('news'):
        return '【改】重写摘要：补 2–3 句实质信息'
    if cat.startswith('events'):
        return '【改】补截止日期与主办方'
    return '【改】重写描述'


def action(r, t, q, reason):
    main = r.get('main_cat')
    # 过期优先处置：先归档，再谈质量
    if t == 'X':
        if (r.get('category') or '') == 'products/hot':
            return '【删】删除：只有仓库名和 star 数，没有产品信息'
        return '归档：前台隐藏，保留可检索'
    # 待核：按 id 给具体动作
    if t == '?':
        if r['id'] in (109, 110):
            return '【改】改分类到 news/industry，正文补政策原文要点'
        if r['id'] == 128:
            return '【删】删除：DataFountain 原赛事为 2025 年，标题年份错标且已结束'
        if r['id'] in (120, 45):
            return '归档：已核实赛事结束，前台隐藏'
        if r['id'] == 122:
            return '【改】补赛事详情深链 + 截止日期；补不到则下线'
        if r['id'] == 34:
            return '【改】补 Kaggle 赛事详情深链，核对 12-31 是否为报名截止'
        return '48h 内回填截止日期；补不到则下线'
    if q == '低':
        return low_action(r)
    if t in ('P0', 'P1'):
        return '置顶展示 + 补报名入口' if t == 'P0' else '正常展示，3 天内复核截止'
    if t == 'P2':
        return '正常展示，每周复核'
    if main == 'api':
        return '保留，补免费额度明细'
    if main == 'products':
        return '保留，季度核验链接'
    if main == 'cases':
        return '保留'
    return '保留，季度复核'


data = []
for r in rows:
    t, st, dl, note = tier(r)
    q, score = quality(r)
    reason = low_reason(r) if q == '低' else ''
    if r['id'] in VERIFIED:
        reason = (reason + '；' if reason else '') + VERIFIED[r['id']]
    data.append([
        t, st, int(dl) if dl not in ('', None) else None, q, score,
        '{}/{}'.format(r.get('main_cat'), r.get('sub_cat')),
        (r.get('title') or '').replace('\n', ' ')[:80],
        r.get('end_date') or '',
        r.get('platform') or '',
        r.get('source_url') or '',
        note or '',
        reason,
        action(r, t, q, reason),
        (r.get('created_at') or '')[:10],
        r.get('id'),
    ])

ORDER = {'P0': 0, 'P1': 1, 'P2': 2, 'P3': 3, '?': 4, 'X': 5}
data.sort(key=lambda x: (ORDER[x[0]], x[7] or '9999', x[14]))

DEL_CNT = sum(1 for x in data if str(x[12]).startswith('【删】'))
FIX_CNT = sum(1 for x in data if str(x[12]).startswith('【改】'))
ARC_CNT = sum(1 for x in data if str(x[12]).startswith('归档'))

HEAD = ['优先级', '状态', '剩余天数', '质量', '质量分', '板块', '标题',
        '截止/开赛日', '来源平台', '链接', '时效说明', '质量问题/核验结论', '处置建议', '收录日期', 'ID']

wb = openpyxl.Workbook()
ws0 = wb.active
ws0.title = '分级总览'

TITLE_FONT = Font(name='微软雅黑', size=16, bold=True, color='1A1A1A')
H_FONT = Font(name='微软雅黑', size=10, bold=True, color='FFFFFF')
BODY = Font(name='微软雅黑', size=9, color='333333')
H_FILL = PatternFill('solid', fgColor='2F3E46')
THIN = Side(style='thin', color='D9D9D9')
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

TIER_FILL = {
    'P0': PatternFill('solid', fgColor='F8CBAD'),
    'P1': PatternFill('solid', fgColor='FFE2CC'),
    'P2': PatternFill('solid', fgColor='E2EFDA'),
    'P3': PatternFill('solid', fgColor='F2F2F2'),
    '?':  PatternFill('solid', fgColor='FFF2CC'),
    'X':  PatternFill('solid', fgColor='E7E6E6'),
}

# ---------- Sheet1 总览 ----------
from collections import Counter
cnt = Counter(x[0] for x in data)
qcnt = Counter(x[3] for x in data)

ws0['A1'] = '洞犀内容分级台账 · 限时优先版'
ws0['A1'].font = TITLE_FONT
ws0['A2'] = '统计时间：{}　|　数据源：rhinoloot.pages.dev 线上全量 approved 条目　|　总条目：{} 条'.format(NOW, len(data))
ws0['A2'].font = Font(name='微软雅黑', size=9, color='777777')

r0 = 4
ws0.cell(r0, 1, '一、分级规则（限时优先）').font = Font(name='微软雅黑', size=11, bold=True)
rule_head = ['级别', '判定条件', '前台动作', '复核频率']
rule_rows = [
    ['P0 紧急', '截止/开赛 ≤ 7 天（含今天）', '置顶 + 标「剩 X 天」', '每日'],
    ['P1 优先', '截止 8–30 天', '正常展示，按截止升序靠前', '每 3 天'],
    ['P2 常规', '截止 31–90 天', '正常展示', '每周'],
    ['P3 常青', '截止 > 90 天；长期额度 / 产品 / 案例', '归长期栏目，不参与限时排序', '每季'],
    ['X 过期', '截止日 < 今天（或资讯发布 > 30 天）', '前台隐藏，转归档', '每日扫描'],
    ['? 待核', '缺截止日期 / 缺可直达的活动页', '不进限时排序；48h 内补齐，否则下线', '48 小时'],
]
for i, h in enumerate(rule_head):
    c = ws0.cell(r0 + 1, i + 1, h)
    c.font = H_FONT
    c.fill = H_FILL
    c.border = BOX
    c.alignment = Alignment(horizontal='center', vertical='center')
for j, rr in enumerate(rule_rows):
    for i, v in enumerate(rr):
        c = ws0.cell(r0 + 2 + j, i + 1, v)
        c.font = BODY
        c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=True)
    ws0.cell(r0 + 2 + j, 1).fill = TIER_FILL[rr[0].split()[0]]

r1 = r0 + 2 + len(rule_rows) + 2
ws0.cell(r1, 1, '二、当前盘点结果').font = Font(name='微软雅黑', size=11, bold=True)
head2 = ['级别', '条数', '说明']
sum_rows = [
    ['P0 紧急', cnt.get('P0', 0), '7 天内截止、现在还能参加'],
    ['P1 优先', cnt.get('P1', 0), '8–30 天内截止'],
    ['P2 常规', cnt.get('P2', 0), '31–90 天内截止'],
    ['P3 常青', cnt.get('P3', 0), '长期额度 / 产品 / 案例，不过期'],
    ['X 过期', cnt.get('X', 0), '已过截止或资讯超 30 天，仍在前台可见'],
    ['? 待核', cnt.get('?', 0), '缺截止日期或链接不可核验'],
]
for i, h in enumerate(head2):
    c = ws0.cell(r1 + 1, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center')
for j, rr in enumerate(sum_rows):
    for i, v in enumerate(rr):
        c = ws0.cell(r1 + 2 + j, i + 1, v)
        c.font = Font(name='微软雅黑', size=11 if i == 1 else 9, bold=(i == 1))
        c.border = BOX
        c.alignment = Alignment(horizontal='center' if i == 1 else 'left', vertical='center')
    ws0.cell(r1 + 2 + j, 1).fill = TIER_FILL[rr[0].split()[0]]

r2 = r1 + 2 + len(sum_rows) + 2
ws0.cell(r2, 1, '三、结论').font = Font(name='微软雅黑', size=11, bold=True)
conclusions = [
    '1. 全站 337 条里，现在还能参加的只有 {} 条（Kaggle，12-31 截止，且链接仅指向竞赛列表页待核）。'.format(
        cnt.get('P0', 0) + cnt.get('P1', 0) + cnt.get('P2', 0)),
    '2. P0 = 0、P1 = 0：没有任何一条能在 7 天或 30 天内截止，限时优先目前无内容可排。',
    '3. X = {} 条过期内容仍在库里，且前台按截止日升序排列，导致「过期最久」的排最前面。'.format(cnt.get('X', 0)),
    '4. 采集流水线最后一次运行是 2026-10-23，平台定时任务查询为 0 条，供给已断 38 天。',
    '5. 质量：高 {} 条 / 中 {} 条 / 低 {} 条；低质中建议直接删除 {} 条、重写 {} 条。'.format(
        qcnt.get('高', 0), qcnt.get('中', 0), qcnt.get('低', 0), DEL_CNT, FIX_CNT),
    '6. api 板块 35 条里，真正的大模型 Token 福利只有 2 条，都是 7 月人工整理；9–10 月自动采集新增 0 条。',
    '7. 按来源梯队：T1 一线厂商官方 0 条、T2 国产厂商官方 0 条、T3 大厂平台官方 1 条（已过期）、T4 第三方 1 条——官方直营零覆盖，Token 板块全靠第三方平台撑着。',
]
for i, t in enumerate(conclusions):
    c = ws0.cell(r2 + 1 + i, 1, t)
    c.font = Font(name='微软雅黑', size=10)
    ws0.merge_cells(start_row=r2 + 1 + i, start_column=1, end_row=r2 + 1 + i, end_column=4)
    c.alignment = Alignment(vertical='center', wrap_text=True)

r3 = r2 + len(conclusions) + 3
ws0.cell(r3, 1, '四、建议的处理顺序').font = Font(name='微软雅黑', size=11, bold=True)
ops = [
    ['O0', '今天', '恢复 7 条采集 + 7 条审核定时任务（当前 CronList = 0）；同时提交 9-15 那批未提交前端改动，避免重新部署回退'],
    ['O1', '今天', '回填审核积压 484 条（events 215 / products 210 / cases 59），一次性批量过审'],
    ['O2', '今天', 'Token 福利：阿里云 PAI（9-30 已过期）下架；硅基流动 ¥14 补领取入口与有效期说明'],
    ['O3', '今天', '前台过滤 X 级 + 修正排序；api/short 解除 locked 或补可见领取说明'],
    ['O4', '本周', '接入 T3 大厂平台官方 5 源：百炼、火山方舟、混元、千帆、星火（控制台活动页可稳定抓）'],
    ['O5', '本周', '接入 T2 国产厂商官方 3 源：智谱 GLM、Moonshot Kimi、MiniMax（需登录态，走人工月度补录）'],
    ['O6', '本周', '清理低质：直接删 {} 条，重写 {} 条（模板描述 / 标题当摘要 / 无产品信息）'.format(DEL_CNT, FIX_CNT)],
    ['O7', '本周', 'AIGC 板块补源：现有 2 条且均已过期，等于空板块'],
    ['O8', '下周', 'T1 一线厂商（Gemini 免费层优先；OpenAI / Claude / Grok 无免费额度，只做官方公告巡检）'],
    ['O9', '下周', '采集器拆字段：报名截止 / 开赛 / 结束分开存；额度数值 / 是否绑卡 / 有效期分开存'],
]
for i, h in enumerate(['序', '时间', '动作']):
    c = ws0.cell(r3 + 1, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
for j, rr in enumerate(ops):
    for i, v in enumerate(rr):
        c = ws0.cell(r3 + 2 + j, i + 1, v)
        c.font = BODY; c.border = BOX
    c2 = ws0.cell(r3 + 2 + j, 3)
    ws0.merge_cells(start_row=r3 + 2 + j, start_column=3, end_row=r3 + 2 + j, end_column=4)
    c2.alignment = Alignment(vertical='center', wrap_text=True)

ws0.column_dimensions['A'].width = 12
ws0.column_dimensions['B'].width = 34
ws0.column_dimensions['C'].width = 44
ws0.column_dimensions['D'].width = 18

# ---------- Sheet2 台账 ----------
ws = wb.create_sheet('分级台账')
ws.append(HEAD)
for c in ws[1]:
    c.font = H_FONT
    c.fill = H_FILL
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    c.border = BOX
ws.row_dimensions[1].height = 26

for row in data:
    ws.append(row)
    i = ws.max_row
    fill = TIER_FILL.get(row[0])
    for j, cell in enumerate(ws[i], start=1):
        cell.font = BODY
        cell.border = BOX
        cell.alignment = Alignment(vertical='center', wrap_text=(j in (7, 11, 12, 13)),
                                   horizontal='center' if j in (1, 3, 4, 5, 8, 14, 15) else 'left')
    ws.cell(i, 1).fill = fill
    ws.cell(i, 1).font = Font(name='微软雅黑', size=9, bold=True)
    if row[3] == '低':
        ws.cell(i, 4).font = Font(name='微软雅黑', size=9, bold=True, color='C00000')

widths = [8, 9, 8, 6, 7, 17, 46, 11, 14, 42, 16, 40, 26, 11, 7]
for idx, w in enumerate(widths, start=1):
    ws.column_dimensions[get_column_letter(idx)].width = w
ws.freeze_panes = 'A2'
ws.auto_filter.ref = 'A1:O{}'.format(ws.max_row)

# ---------- Sheet3 待核与低质 ----------
ws2 = wb.create_sheet('待办清单')
need = [x for x in data if x[0] == '?']
low = [x for x in data if x[3] == '低']

ws2['A1'] = '一、待核（缺截止日期/不可核验）'
ws2['A1'].font = Font(name='微软雅黑', size=11, bold=True)
H2 = ['优先级', '板块', '标题', '链接', '核验结论 / 待补内容', '处置建议', 'ID']
for i, h in enumerate(H2):
    c = ws2.cell(2, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
for j, x in enumerate(need, start=3):
    vals = [x[0], x[5], x[6], x[9], x[11] or '缺截止日期，需回填', x[12], x[14]]
    for i, v in enumerate(vals, start=1):
        c = ws2.cell(j, i, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=(i in (3, 5, 6)))
    ws2.cell(j, 1).fill = TIER_FILL['?']

start2 = 3 + len(need) + 2
ws2.cell(start2 - 1, 1, '二、低质条目（建议清理或重写）').font = Font(name='微软雅黑', size=11, bold=True)
for i, h in enumerate(H2):
    c = ws2.cell(start2, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
for j, x in enumerate(low, start=start2 + 1):
    vals = [x[0], x[5], x[6], x[9], x[11] or '信息不足', x[12], x[14]]
    for i, v in enumerate(vals, start=1):
        c = ws2.cell(j, i, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=(i in (3, 5, 6)))
    ws2.cell(j, 1).fill = TIER_FILL['X']

for idx, w in enumerate([8, 17, 46, 40, 42, 24, 7], start=1):
    ws2.column_dimensions[get_column_letter(idx)].width = w
ws2.freeze_panes = 'A3'

# ---------- Sheet4 API福利专项 ----------
API_A = {31, 35}              # 真正的大模型 Token/额度
API_B = {81, 85, 95, 96, 98, 769}   # AI/ML 相关免费层
API_D = {84, 130, 131}        # 空壳：无额度信息 / 疑似停服
api_rows = [r for r in rows if r.get('main_cat') == 'api']


def vlevel(r):
    if r['id'] in API_A:
        return 'A 核心'
    if r['id'] in API_B:
        return 'B 相关'
    if r['id'] in API_D:
        return 'D 空壳'
    return 'C 外围'


def api_tier(r):
    d = r.get('end_date') or ''
    dd = parse(d)
    if dd and dd < TODAY:
        return 'X', '已过期'
    if r['id'] in API_D:
        return '?', '待核'
    return 'P3', '常青'


def bind_card(r):
    t = (r.get('description') or '') + (r.get('tags') or '')
    if re.search(r'无需绑卡|no card|不用绑卡', t, re.I):
        return '否'
    if re.search(r'需绑信用卡|need.{0,6}card', t, re.I):
        return '是'
    return '未标注'


def api_action(r, lv, tr):
    if lv == 'A 核心':
        if tr == 'X':
            return '下架归档：9-30 已过期'
        return '置顶为核心福利；补领取入口、额度有效期口径'
    if lv == 'B 相关':
        return '保留；归入「AI 工具」子类，不占 Token 板块'
    if lv == 'C 外围':
        return '保留；归入「开发者 API 额度」子类，不占 Token 板块'
    return '删除或重写：无具体额度信息 / 疑似停服'


API_SRC = {
    31: ('T4 第三方平台', '第三方平台'),
    35: ('T3 大厂平台官方', '大厂平台官方'),
}


def src_tier(r):
    """来源梯队 / 渠道性质。"""
    if r['id'] in API_SRC:
        return API_SRC[r['id']]
    lv = vlevel(r)
    if lv == 'B 相关':
        return ('—', '第三方工具')
    if lv == 'C 外围':
        return ('—', '第三方服务商')
    return ('—', '—')


ws3 = wb.create_sheet('API福利专项')
ws3['A1'] = '大模型 Token 福利专项盘点'
ws3['A1'].font = TITLE_FONT
ws3['A2'] = '统计时间：{}　|　api 板块共 {} 条　|　其中真正的大模型 Token 福利 2 条'.format(NOW, len(api_rows))
ws3['A2'].font = Font(name='微软雅黑', size=9, color='777777')

api_c = Counter(vlevel(r) for r in api_rows)
ws3.cell(4, 1, '一、结论').font = Font(name='微软雅黑', size=11, bold=True)
lines = [
    '1. 35 条里，A 核心（真送大模型 Token/额度）只有 2 条：硅基流动 ¥14（有效）、阿里云 PAI 100 万 Token（9-30 已过期）。',
    '2. 按来源分：模型厂商官方 0 条、大厂平台官方 1 条（阿里云 PAI，已过期）、第三方平台 1 条（硅基流动）。',
    '3. 即 T1 一线厂商（Gemini / OpenAI / Claude / Grok）0 覆盖，T2 国产厂商（DeepSeek / 智谱 / Kimi / MiniMax）0 覆盖。',
    '4. 这 2 条都是 7 月人工整理的；9–10 月自动采集新增的大模型 Token 福利为 0 条。',
    '5. 根因：采集源只有 free-for-dev + GitHub/OpenAI/InfoQ 三个 RSS，没有任何大模型厂商或大厂平台的额度页。',
]
for i, t in enumerate(lines):
    c = ws3.cell(5 + i, 1, t)
    c.font = Font(name='微软雅黑', size=10)
    ws3.merge_cells(start_row=5 + i, start_column=1, end_row=5 + i, end_column=6)
    c.alignment = Alignment(vertical='center', wrap_text=True)

r4 = 10
ws3.cell(r4, 1, '二、价值层级定义').font = Font(name='微软雅黑', size=11, bold=True)
lv_head = ['层级', '定义', '条数', '处理']
lv_rows = [
    ['A 核心', '大模型 API，明确赠送 Token / 额度 / 免费模型', api_c.get('A 核心', 0), '置顶，占 Token 板块'],
    ['B 相关', 'AI/ML 工具或平台的免费层，但不直接送 Token', api_c.get('B 相关', 0), '归「AI 工具」子类'],
    ['C 外围', '通用开发者 API 免费额度（天气/PDF/汇率等）', api_c.get('C 外围', 0), '归「开发者 API 额度」子类'],
    ['D 空壳', '无具体额度、模板描述、疑似停服', api_c.get('D 空壳', 0), '删除或重写'],
]
for i, h in enumerate(lv_head):
    c = ws3.cell(r4 + 1, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center')
for j, rr in enumerate(lv_rows):
    for i, v in enumerate(rr):
        c = ws3.cell(r4 + 2 + j, i + 1, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=(i == 1))
    ws3.cell(r4 + 2 + j, 1).fill = PatternFill('solid', fgColor={
        'A 核心': 'F8CBAD', 'B 相关': 'FFE2CC', 'C 外围': 'F2F2F2', 'D 空壳': 'E7E6E6'}[rr[0]])

r5 = r4 + 2 + len(lv_rows) + 2
ws3.cell(r5, 1, '三、逐条明细').font = Font(name='微软雅黑', size=11, bold=True)
AH = ['ID', '时效级别', '价值层级', '来源梯队', '渠道性质', '平台', '标题', '具体额度', '需绑卡', '截止日', '状态', '处置建议', '链接']
for i, h in enumerate(AH):
    c = ws3.cell(r5 + 1, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)

ordered = sorted(api_rows, key=lambda r: ({'A 核心': 0, 'B 相关': 1, 'C 外围': 2, 'D 空壳': 3}[vlevel(r)], r['id']))
for j, r in enumerate(ordered, start=r5 + 2):
    tr, st = api_tier(r)
    lv = vlevel(r)
    st_tier, channel = src_tier(r)
    vals = [r['id'], tr, lv, st_tier, channel, r.get('platform') or '', (r.get('title') or '')[:60],
            r.get('benefit_amount') or '', bind_card(r), r.get('end_date') or '',
            st, api_action(r, lv, tr), r.get('source_url') or '']
    for i, v in enumerate(vals, start=1):
        c = ws3.cell(j, i, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=(i in (7, 12)),
                                horizontal='center' if i in (1, 2, 3, 4, 5, 9, 10, 11) else 'left')
    ws3.cell(j, 1).fill = TIER_FILL.get(tr, PatternFill())
    ws3.cell(j, 3).font = Font(name='微软雅黑', size=9, bold=True,
                               color={'A 核心': 'C00000', 'D 空壳': '8C8C8C'}.get(lv, '333333'))
    if lv == 'A 核心':
        for i in range(1, 14):
            ws3.cell(j, i).fill = PatternFill('solid', fgColor='FFF2CC')

for idx, w in enumerate([7, 9, 9, 10, 13, 15, 40, 15, 8, 11, 8, 38, 36], start=1):
    ws3.column_dimensions[get_column_letter(idx)].width = w
ws3.freeze_panes = 'A{}'.format(r5 + 2)

# ---------- Sheet5 Token 源矩阵 ----------
# 额度形态为 2026-11 口径，厂商政策随时调整，接入前须逐页复核
MATRIX = [
    ('P0 必接', 'T1 一线厂商官方', '模型厂商官方', 'Google Gemini（AI Studio / Gemini API）', '全球', '有免费层，按 RPM/RPD 限速', '未接入', '官方定价页 + AI Studio 公告；无 RSS', 'https://ai.google.dev/gemini-api/docs/pricing'),
    ('P1 应接', 'T1 一线厂商官方', '模型厂商官方', 'OpenAI Platform', '全球', '无常驻免费额度，仅付费 / 活动券', '未接入', 'pricing + changelog；无 RSS', 'https://platform.openai.com/docs/pricing'),
    ('P1 应接', 'T1 一线厂商官方', '模型厂商官方', 'Anthropic Claude API', '全球', '无常驻免费额度，偶发试用金', '未接入', 'pricing + release notes', 'https://www.anthropic.com/pricing'),
    ('P2 观察', 'T1 一线厂商官方', '模型厂商官方', 'xAI Grok API', '全球', '促销制，无长期免费额度', '未接入', '官方公告，人工巡检', 'https://x.ai/api'),
    ('P0 必接', 'T2 国产厂商官方', '模型厂商官方', '智谱 GLM 开放平台', '中国', '新用户资源包（额度随活动变）', '未接入', '控制台活动页，需登录态', 'https://open.bigmodel.cn'),
    ('P0 必接', 'T2 国产厂商官方', '模型厂商官方', 'Moonshot Kimi 开放平台', '中国', '新用户赠送额度', '未接入', '控制台活动页，需登录态', 'https://platform.moonshot.cn'),
    ('P1 应接', 'T2 国产厂商官方', '模型厂商官方', 'MiniMax 开放平台', '中国', '新用户赠送额度', '未接入', '控制台活动页', 'https://platform.minimaxi.com'),
    ('P2 观察', 'T2 国产厂商官方', '模型厂商官方', 'DeepSeek 开放平台', '中国', '充值制，无长期免费额度', '未接入', '仅监控价格页 / 公告', 'https://platform.deepseek.com'),
    ('P2 观察', 'T2 国产厂商官方', '模型厂商官方', '阶跃星辰 StepFun', '中国', '待核', '未接入', '控制台活动页', 'https://platform.stepfun.com'),
    ('P2 观察', 'T2 国产厂商官方', '模型厂商官方', '零一万物 01.AI', '中国', '待核', '未接入', '控制台活动页', 'https://platform.lingyiwanwu.com'),
    ('P0 必接', 'T3 大厂平台官方', '大厂平台官方', '阿里云百炼', '中国', '新用户各模型免费额度', '未接入', '控制台活动页 + 帮助文档', 'https://bailian.console.aliyun.com'),
    ('P0 必接', 'T3 大厂平台官方', '大厂平台官方', '火山方舟（字节）', '中国', '新用户 token 包', '未接入', '控制台活动页', 'https://console.volcengine.com/ark'),
    ('P1 应接', 'T3 大厂平台官方', '大厂平台官方', '腾讯混元', '中国', '免费额度包', '未接入', '控制台活动页', 'https://cloud.tencent.com/product/hunyuan'),
    ('P1 应接', 'T3 大厂平台官方', '大厂平台官方', '百度千帆', '中国', '新用户免费资源', '未接入', '控制台活动页', 'https://qianfan.cloud.baidu.com'),
    ('P1 应接', 'T3 大厂平台官方', '大厂平台官方', '讯飞星火开放平台', '中国', '新用户免费包', '未接入', '控制台活动页', 'https://xinghuo.xfyun.cn'),
    ('P2 观察', 'T3 大厂平台官方', '大厂平台官方', '华为云 ModelArts / 盘古', '中国', '待核', '未接入', '控制台活动页', 'https://www.huaweicloud.com/product/modelarts.html'),
    ('X 下架', 'T3 大厂平台官方', '大厂平台官方', '阿里云 PAI', '中国', '100 万 Token', '已入库·已过期', '已采集，9-30 到期', 'https://help.aliyun.com/product/pai'),
    ('P0 必接', 'T4 第三方平台', '第三方平台', '硅基流动 SiliconFlow', '中国', '¥14 新用户额度 + 常驻免费模型', '已入库·有效', '已采集，需补领取入口', 'https://cloud.siliconflow.cn'),
    ('P1 应接', 'T4 第三方平台', '第三方平台', 'OpenRouter', '全球', ':free 免费模型（限速）', '未接入', '官方模型列表页', 'https://openrouter.ai/models?max_price=0'),
    ('P2 观察', 'T4 第三方平台', '第三方平台', 'Groq', '全球', '免费层（限速）', '未接入', '官方 pricing', 'https://groq.com/pricing'),
    ('P2 观察', 'T4 第三方平台', '第三方平台', 'Together AI', '全球', '注册赠金（待核）', '未接入', '官方 pricing', 'https://www.together.ai/pricing'),
    ('P2 观察', 'T4 第三方平台', '第三方平台', 'Fireworks AI', '全球', '待核', '未接入', '官方 pricing', 'https://fireworks.ai/pricing'),
]

ws4 = wb.create_sheet('Token源矩阵')
ws4['A1'] = '大模型 Token 源矩阵（应接入 vs 已覆盖）'
ws4['A1'].font = TITLE_FONT
ws4['A2'] = '统计时间：{}　|　目标源 {} 个　|　已入库 {} 个　|　有效 {} 个　|　缺口 {} 个'.format(
    NOW,
    len(MATRIX),
    sum(1 for m in MATRIX if m[6].startswith('已入库')),
    sum(1 for m in MATRIX if m[6] == '已入库·有效'),
    sum(1 for m in MATRIX if m[6] != '已入库·有效'))
ws4['A2'].font = Font(name='微软雅黑', size=9, color='777777')

ws4.cell(4, 1, '一、梯队覆盖缺口').font = Font(name='微软雅黑', size=11, bold=True)
g_head = ['来源梯队', '应有源数', '已入库', '其中有效', '缺口', '结论']
g_rows = []
for tier in ['T1 一线厂商官方', 'T2 国产厂商官方', 'T3 大厂平台官方', 'T4 第三方平台']:
    ms = [m for m in MATRIX if m[1] == tier]
    got = [m for m in ms if m[6].startswith('已入库')]
    ok = [m for m in ms if m[6] == '已入库·有效']
    concl = '零覆盖：一条都没有' if not got else ('仅 {} 条且已过期'.format(len(got)) if not ok else '仅 {} 条有效'.format(len(ok)))
    g_rows.append([tier, len(ms), len(got), len(ok), len(ms) - len(ok), concl])
for i, h in enumerate(g_head):
    c = ws4.cell(5, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center')
for j, rr in enumerate(g_rows):
    for i, v in enumerate(rr):
        c = ws4.cell(6 + j, i + 1, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', horizontal='center' if i in (1, 2, 3, 4) else 'left')
    fill = 'FFC7CE' if rr[3] == 0 else 'FFEB9C'
    ws4.cell(6 + j, 5).fill = PatternFill('solid', fgColor=fill)
    ws4.cell(6 + j, 6).fill = PatternFill('solid', fgColor=fill)

r6 = 6 + len(g_rows) + 2
ws4.cell(r6, 1, '二、目标源清单（按梯队排序）').font = Font(name='微软雅黑', size=11, bold=True)
MH = ['接入优先级', '来源梯队', '渠道性质', '平台 / 产品', '市场', '额度形态（2026-11 口径）', '当前状态', '接入方式', '官网']
for i, h in enumerate(MH):
    c = ws4.cell(r6 + 1, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)

PRI_FILL = {'P0 必接': 'F8CBAD', 'P1 应接': 'FFE2CC', 'P2 观察': 'F2F2F2', 'X 下架': 'D9D9D9'}
for j, m in enumerate(MATRIX, start=r6 + 2):
    for i, v in enumerate(m, start=1):
        c = ws4.cell(j, i, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='center', wrap_text=(i in (4, 6, 8)),
                                horizontal='center' if i in (1, 2, 3, 5, 7) else 'left')
    ws4.cell(j, 1).fill = PatternFill('solid', fgColor=PRI_FILL.get(m[0], 'FFFFFF'))
    if m[6] == '已入库·有效':
        ws4.cell(j, 7).font = Font(name='微软雅黑', size=9, bold=True, color='006100')
    elif m[6] == '已入库·已过期':
        ws4.cell(j, 7).font = Font(name='微软雅黑', size=9, bold=True, color='9C0006')

for idx, w in enumerate([11, 15, 13, 32, 7, 30, 14, 30, 40], start=1):
    ws4.column_dimensions[get_column_letter(idx)].width = w
ws4.freeze_panes = 'A{}'.format(r6 + 2)

# ---------- Sheet6 站点上线审查 ----------
ws5 = wb.create_sheet('站点上线审查')
ws5['A1'] = 'Cloudflare 站点上线审查'
ws5['A1'].font = TITLE_FONT
ws5['A2'] = '审查时间：{}　|　站点：rhinoloot.pages.dev　|　全量 337 条'.format(NOW)
ws5['A2'].font = Font(name='微软雅黑', size=9, color='777777')

s_head = ['级别', '检查项', '实测证据', '影响', '建议']
s_rows = [
    ['S1', '供给断流', 'D1 最后入库 2026-10-23 03:10；11 月新增 0 条；平台定时任务查询 0 条', '停更 38 天，库存只会继续变旧', '恢复 14 条定时任务（O0）'],
    ['S1', '审核积压', 'pending_review 484 条（events 215 / products 210 / cases 59），横跨 9-15~10-23；products 自 9-18 起 210 条一条未过审', '采到的绝大部分没上线，10 月通过率仅 27%（9 月 52%）', '一次性批处理过审（O1）'],
    ['S1', '过期内容占 76%', '337 条中过期 257；events 64 条里 57 条已过期，有效仅 1 条', '前台大量陈旧内容，首屏即过期', '前台加过期过滤（O3）'],
    ['S2', '代码漂移', '线上构建含 tagchips / entry-thumb，而 git HEAD（fd7eeef5）不含；9-15 部署用的是未提交工作区', '下次从干净仓库重新部署会静默回退这些已上线功能', '补齐提交后再发布（O0 附带）'],
    ['S2', '排序反向', '注释写「临近的排前面」，实现为 end_date 升序，导致过期最久的排最前', '用户第一眼看到的是最老的活动', '改为「未来日期优先，过期沉底」'],
    ['S2', '首页默认空板块', '默认 events/hackathon，仅 2 条，其中 Caltech Mathathon 官网标注 10-30~11-1、已办完', '首屏就展示已结束活动，观感直接崩', '默认落到条目最多的板块，或按有效数排序'],
    ['S2', '登录墙吞掉 Token 福利', 'api/short 2 条均 locked，未登录显示「登录后查看短期活动」，正文/额度全被 blur', '唯一的 Token 福利对匿名访客不可见', '取消 locked 或补一段可见的领取说明'],
    ['S2', 'AIGC 空板块', 'events/aigc 2 条，全部过期', '板块名存实亡', '补源（O7），或先隐藏该子类'],
    ['S3', '唯一有效条目缺深链', 'Kaggle 2026 AI 黑客松（12-31 截止）链接指向 kaggle.com/competitions 列表页', '点进去找不到该赛事', '补赛事详情深链'],
]
for i, h in enumerate(s_head):
    c = ws5.cell(4, i + 1, h)
    c.font = H_FONT; c.fill = H_FILL; c.border = BOX
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
SEV_FILL = {'S1': 'FFC7CE', 'S2': 'FFEB9C', 'S3': 'E2EFDA'}
for j, rr in enumerate(s_rows, start=5):
    for i, v in enumerate(rr, start=1):
        c = ws5.cell(j, i, v)
        c.font = BODY; c.border = BOX
        c.alignment = Alignment(vertical='top', wrap_text=(i in (3, 4, 5)),
                                horizontal='center' if i == 1 else 'left')
    ws5.cell(j, 1).fill = PatternFill('solid', fgColor=SEV_FILL[rr[0]])
    ws5.cell(j, 1).font = Font(name='微软雅黑', size=9, bold=True)

r7 = 5 + len(s_rows) + 1
ws5.cell(r7, 1, '状态摘要').font = Font(name='微软雅黑', size=11, bold=True)
summary = [
    '· 可达性：HTTP 200，Cloudflare Pages production，最新部署 2026-09-15 22:52 CST（fd7eeef5），76 天未发布。',
    '· 数据：D1 共 822 行 → approved 337 / pending_review 484 / rejected 1，上线率 41%。',
    '· 内容：337 条里有效 1 条（Kaggle，12-31），过期 257，无截止日 79（多为资讯与常青 API）。',
    '· 与 11-29 快照比对：新增 0、消失 0、字段无变化——一整天没有任何动静。',
    '· 2026-11-30 已按新标准重置：旧库 822 行全量清空（备份 backup/apifree_20261130.sql），现库内 1 条（硅基流动）。本表为重置前快照。',
]
for i, t in enumerate(summary):
    c = ws5.cell(r7 + 1 + i, 1, t)
    c.font = Font(name='微软雅黑', size=10)
    ws5.merge_cells(start_row=r7 + 1 + i, start_column=1, end_row=r7 + 1 + i, end_column=5)
    c.alignment = Alignment(vertical='center', wrap_text=True)

for idx, w in enumerate([7, 20, 52, 30, 30], start=1):
    ws5.column_dimensions[get_column_letter(idx)].width = w
ws5.freeze_panes = 'A5'

wb.save(OUT)
print('saved:', OUT)
print('tiers:', dict(cnt), '| quality:', dict(qcnt))
print('pending:', len(need), '| low:', len(low))
