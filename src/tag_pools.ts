// ===== 官方标签池（唯一事实源）=====
// 新增标签只改这里：服务端校验、投稿页、后台发布页、首页福利标签会同步生效。
// 赛事标签里的「包机票 / 包酒店 / 大额算力补贴 / 大厂赞助」属于优势标签，后续可按同一方式继续加。

export const EVENT_PERK_TAGS = [
  '包机票',
  '包酒店',
  '大额算力补贴',
  '大厂赞助',
  '报名送额度',
  '送 Token',
  '免费额度',
];

// 大额算力补贴门槛：不低于 20 美元；人民币按 $1≈¥7.2 折算，约 ¥144。
export const BIG_COMPUTE_MIN_USD = 20;
export const BIG_COMPUTE_MIN_CNY = 144;
export const FX_CNY_PER_USD = 7.2;

const COMPUTE_WORD = '(?:算力|GPU|显卡)';
const CURRENCY = '(?:US\\$|USD|美元|美金|\\$|¥|￥|RMB|人民币)';
const NUM = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
const COMPUTE_AMOUNT_RES: RegExp[] = [
  new RegExp(`${COMPUTE_WORD}[^0-9。；\\n]{0,25}${CURRENCY}\\s*(${NUM})`, 'gi'),
  new RegExp(`${CURRENCY}\\s*(${NUM})[^0-9。；\\n]{0,25}${COMPUTE_WORD}`, 'gi'),
  new RegExp(`${COMPUTE_WORD}[^0-9。；\\n]{0,25}(${NUM})\\s*(?:美元|美金|USD)`, 'gi'),
  new RegExp(`(${NUM})\\s*(?:美元|美金|USD)[^0-9。；\\n]{0,25}${COMPUTE_WORD}`, 'gi'),
  new RegExp(`${COMPUTE_WORD}[^0-9。；\\n]{0,25}(${NUM})\\s*(?:元|块|人民币|RMB)`, 'gi'),
  new RegExp(`(${NUM})\\s*(?:元|块|人民币|RMB)[^0-9。；\\n]{0,25}${COMPUTE_WORD}`, 'gi'),
];

export function computeSubsidyUsdValues(text: string): number[] {
  const vals: number[] = [];
  for (const re of COMPUTE_AMOUNT_RES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(String(text || ''))) !== null) {
      const num = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(num)) continue;
      const hit = m[0];
      if (/美元|美金|USD|US\$|\$/i.test(hit)) vals.push(num);
      else if (/元|块|人民币|RMB|¥|￥/i.test(hit)) vals.push(num / FX_CNY_PER_USD);
    }
  }
  return vals;
}

export function hasBigComputeSubsidy(rec: Record<string, any>): boolean {
  const text = ['benefit_amount', 'quota_amount', 'description', 'content_md']
    .map(k => String(rec[k] || ''))
    .concat(rec.extra_data ? [typeof rec.extra_data === 'string' ? rec.extra_data : JSON.stringify(rec.extra_data)] : [])
    .join('\n');
  return computeSubsidyUsdValues(text).some(v => v >= BIG_COMPUTE_MIN_USD);
}

export const TAG_POOLS: Record<string, string[]> = {
  events: [
    '有奖金', '免费参赛', '学生可参赛', '团队参赛', '线上举办', '线下举办',
    '国际赛事', '国内赛事', '提供算力', '新手友好', '就业机会',
    ...EVENT_PERK_TAGS,
  ],
  products: [
    '免费', '开源', '图像生成', '视频生成', '语音合成', '多模态', 'Agent',
    'RAG', '微调', '代码助手', '浏览器插件', '桌面应用', '移动端', '国产',
    '云服务', '建站托管', '数据库', '开发者工具',
  ],
  api: [
    '送 Token', '免费额度', '无需绑卡', '新用户专享', '学生认证', '企业专享',
    '开源模型', '国产模型', '国际模型',
  ],
};

export const OFFICIAL_TAGS: string[] = [...new Set(Object.values(TAG_POOLS).flat())];
