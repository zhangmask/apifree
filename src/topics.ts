// Only stable, editorially described filters get their own search landing page.
export const topics = [
  {
    query: 'kind=api&q=GPU',
    title: ['免费 GPU 与云算力试用', 'Free GPU access and cloud compute trials'],
    description: ['比较 GPU 机时、云平台试用金和 Notebook 配额。试用金可能只支持部分机型，使用前请确认 GPU 型号与超额收费。', 'Compare GPU hours, notebook quotas and cloud credits. Check which hardware is eligible and what happens when credits run out.'],
  },
  {
    query: 'kind=api&audience=student',
    title: ['学生专属 API 福利', 'API credits for students'],
    description: ['对比需要学生身份或教育认证的福利。申请前先核对学校范围、认证材料和续期要求。', 'Check institution eligibility, student verification and renewal terms before applying.'],
  },
  {
    query: 'kind=events&tag=报名送额度',
    title: ['提供开发额度的赛事', 'Hackathons with developer credits'],
    description: ['部分主办方只向通过审核的队伍发放额度。请核对入选条件、发放时间和使用范围。', 'Some organizers issue credits only to accepted teams. Check eligibility, delivery dates and usage restrictions.'],
  },
  {
    query: 'kind=api&card=no',
    title: ['免绑卡 API 免费额度', 'Free API credits without a credit card'],
    description: ['只列出明确无需绑卡的 API 福利。领取前请核对实名认证、地区限制和赠送额度的有效期。',
      'Compare API offers marked as requiring no payment card. Check identity verification, regional limits and when the credits expire.'],
  },
  {
    query: 'kind=api&scope=llm',
    title: ['大模型 API 免费额度与试用', 'Free LLM API credits and trials'],
    description: ['比较大模型 API 的赠送额度、可用模型和调用限制。一次性试用金和定期刷新的免费额度请分开看。',
      'Compare model access, credits and rate limits. Check whether the offer is a one-time trial or a recurring free allowance.'],
  },
  {
    query: 'kind=events&online=1',
    title: ['线上 AI 赛事与黑客松', 'Online AI competitions and hackathons'],
    description: ['对比线上赛事的参赛资格、奖金和报名截止时间。部分活动另有线下决赛，请查看主办方规则。',
      'Compare eligibility, prizes and registration deadlines for online events. Check the organizer’s rules for in-person finals.'],
  },
] as const;

export function topicFor(url: URL) {
  if (url.pathname !== '/browse') return;
  const params = new URLSearchParams(url.search);
  params.delete('lang');
  for (const key of [...params.keys()]) if (key.startsWith('utm_')) params.delete(key);
  params.sort();
  return topics.find(topic => {
    const expected = new URLSearchParams(topic.query);
    expected.sort();
    return expected.toString() === params.toString();
  });
}
