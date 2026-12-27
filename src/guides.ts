import { type Entry, localDay, safeUrl } from './catalog';

type Pair = [string, string];
interface Guide {
  slug: string;
  title: Pair;
  intro: Pair;
  advice: Pair;
  matches: (entry: Entry) => boolean;
}

const inference = (e: Entry) => e.row.main_cat === 'api' && !!e.row.is_llm_api &&
  !e.tags.some(tag => ['报名送额度','云算力','企业专享','代码助手','ASR','TTS'].includes(tag)) &&
  !/黑客松|参赛|学生认证|补贴|客户端|小程序成长|内置|代码助手/.test(e.row.title) &&
  (e.tags.includes('免费额度') || /免费|试用额度|代金券|新用户.*送/.test(e.row.title));

export const guides: Guide[] = [
  {
    slug: 'free-ai-apis-no-credit-card',
    title: ['免绑卡的免费 AI API', 'Free AI APIs without a credit card'],
    intro: ['想在支付前跑通第一次调用？这里仅列出已标记无需绑卡的模型接口。实名、手机号或组织认证可能仍有要求。', 'Start a prototype without adding billing details. These API listings explicitly indicate a card-free tier. Phone, identity or organization checks may still apply.'],
    advice: ['先核对目标模型是否包含在免费档，再看是否需要开通计费。部分平台只有特定模型免绑卡。', 'Check the exact model in the provider’s free tier before enabling billing. A provider can have both card-free and paid models.'],
    matches: e => (inference(e) || (e.row.main_cat === 'api' && /API 代金券/.test(e.row.title))) && e.needCard === false && !/部分模型.*(?:支付方式|绑卡)|个别模型要求支付方式/.test(e.summary)
  },
  {
    slug: 'free-llm-apis',
    title: ['免费大模型 API 与试用额度', 'Free LLM APIs and trial credits'],
    intro: ['比较模型推理的长期免费档、新手券和限时额度。先看项目会持续多久，再选请求次数或 Token 上限适合的接口。', 'Compare recurring inference allowances with sign-up credits and limited trials. Choose a quota that fits both your request volume and the lifetime of your project.'],
    advice: ['批量跑评测时看每日 Token 上限，交互式应用还要看每分钟请求数。代金券面额无法直接换算成调用次数。', 'For evaluation runs check daily tokens. For interactive apps check requests per minute too. Credit value depends on the model and input and output prices.'],
    matches: inference
  },
  {
    slug: 'student-ai-offers',
    title: ['学生 AI 工具与模型额度', 'AI tools and credits for students'],
    intro: ['面向学生的开发工具、模型抵扣金和参赛福利。留意在读身份、学校范围和学生认证要求。', 'Find student offers for developer tools and AI services. Check enrollment, supported institutions and student verification requirements.'],
    advice: ['写代码时可以用编辑器积分，搭建自己的服务则要确认额度支持 API。毕业前记得核对有效期和续费方式。', 'Editor credits help with coursework. For an app you host yourself, check that credits cover API calls. Review expiry and renewal terms before graduation.'],
    matches: e => e.audiences.includes('student') || (e.row.main_cat === 'products' && e.tags.includes('学生认证'))
  },
  {
    slug: 'free-gpu-cloud',
    title: ['免费 GPU 算力与云端 Notebook', 'Free GPU cloud credits and notebooks'],
    intro: ['比较 GPU 机时、按金额抵扣的云算力和需要申请的科研资源。标注 GPU 的项目仍可能需要排队。', 'Compare GPU hours, cloud credits and research allocations that require approval. Accelerator availability can depend on capacity.'],
    advice: ['短实验优先看 Notebook 单次会话限制。需要部署服务时，确认空闲计费、存储费用以及额度用完后的行为。', 'For a quick experiment check notebook session limits. For deployments review idle costs, storage charges and what happens when the allowance runs out.'],
    matches: e => e.row.main_cat === 'api' && /GPU/i.test([e.row.title, e.value, ...e.tags].join(' '))
  },
  {
    slug: 'ai-hackathons',
    title: ['本月及近期 AI 黑客松', 'Upcoming AI hackathons'],
    intro: ['按最近截止时间排列的 AI 黑客松，包含线上与线下项目。日期统一为北京时间，详情页保留活动规则。', 'Explore AI hackathons by upcoming deadline, online and in person. Dates use UTC+8. Check the organizer’s time zone before submitting.'],
    advice: ['报名、组队和交付作品经常有不同的截止时间。需要审核的项目应优先提交报名材料。', 'Registration, team formation and submission can close on different days. Apply first when the organizers review participants.'],
    matches: e => e.row.main_cat === 'events' && e.row.sub_cat === 'hackathon' && !!e.deadline &&
      /\bAI\b|智能|大模型|机器学习|人工智能|AIGC|agent|LLM|generative|deep learning/i.test(e.row.title + ' ' + e.summary)
  },
  {
    slug: 'online-coding-prizes',
    title: ['有奖金的线上编程比赛', 'Online coding competitions with cash prizes'],
    intro: ['仅列出标注线上举办、有奖金且能识别现金金额的算法赛和黑客松。金额沿用原始单位，奖金可能由多个奖项分享。', 'Online algorithm contests and hackathons with a listed cash prize and a stated amount. Pools may be split across several awards.'],
    advice: ['先看是否需要参加线下决赛，再核对参赛地区、组队人数和奖金发放条件。', 'Check whether finalists must travel, which regions qualify, how many teammates are allowed and how winners are paid.'],
    matches: e => e.online && !!e.deadline && ['hackathon','algorithm'].includes(e.row.sub_cat) &&
      e.tags.includes('有奖金') && e.amount?.kind === 'cash_prize' &&
      !/实物|混合|奖品|credits?|代币|虚拟币|\b(?:XLM|USDT|USDC|ETH|BTC)\b|非现金|线上.{0,3}线下|hybrid/i.test([e.value,e.extra.prize_pool,e.summary].join(' '))
  },
  {
    slug: 'ai-startup-credits',
    title: ['AI 创业团队与独立开发者扶持计划', 'AI startup credits and founder programs'],
    intro: ['为创业者和早期团队整理的算力、模型补贴与申请计划。不同阶段可申请的额度不同，最高金额通常需要单独审核。', 'Explore compute and model subsidies for founders and early teams. Eligibility varies with company stage and the largest awards often require review.'],
    advice: ['准备好产品演示、企业或个人身份材料和用量预估。申请前核对可用模型、抵扣比例以及有效期。', 'Prepare a demo, your applicant details and a usage estimate. Check eligible models, the share of costs covered and the spending window.'],
    matches: e => e.row.main_cat === 'api' && /初创|创业者|一人公司|startups?/i.test([e.row.title, ...e.tags, e.summary].join(' '))
  }
];

export function publicEntries(entries: Entry[]) {
  return entries.filter(e => e.row.status === 'approved' && e.row.title.trim());
}

export function guideEntries(entries: Entry[], guide: Guide) {
  return entries.filter(e => e.row.status === 'approved' && e.state === 'open' && guide.matches(e) && safeUrl(e.row.source_url))
    .sort((a,b) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity) || b.updated - a.updated || b.row.id - a.row.id);
}

export function guideGroups(entries: Entry[]) {
  return guides.map(guide => ({ guide, items: guideEntries(entries, guide) }));
}

export function dueThisMonth(e: Entry, now: number) {
  return !!e.deadline && localDay(e.deadline).slice(0,7) === localDay(now).slice(0,7);
}
