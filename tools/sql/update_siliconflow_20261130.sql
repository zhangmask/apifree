-- 审核修正：硅基流动福利由「新用户 ¥14 自动到账」更正为「实名认证后手动领 ¥16 代金券」
-- 依据：官方活动页（认证专享礼，16 元通用代金券，领取截止 2026-12-31，券有效期 180 天）
-- 核实时间：2026-11-30

UPDATE activities SET
  title = 'SiliconFlow 硅基流动 · 实名领 ¥16 代金券与常驻免费模型',
  description = '国产一站式大模型云平台：完成实名认证后在「活动中心 → 认证专享礼」手动领取 16 元通用代金券，领取截止 2026-12-31、券有效期 180 天，可抵扣 API 调用、批量推理与微调；另有多款 Qwen、GLM 等常驻免费模型，接口兼容 OpenAI SDK，无需绑定信用卡。',
  benefit_type = 'credit',
  benefit_amount = '¥16 实名认证代金券',
  quota_amount = '¥16',
  deadline = '2026-12-31',
  end_date = '2026-12-31',
  is_time_limited = 1,
  tier_code = 'P2',
  value_level = 'A',
  quality_grade = '高',
  status = 'approved',
  verified_at = '2026-11-30 09:25:00',
  tags = '送 Token,免费额度,无需绑卡,实名认证,国产模型',
  extra_data = '{"model": "Qwen / GLM 等", "base_url": "https://api.siliconflow.cn/v1", "verify": "2026-11-30 官方活动页核实：认证专享礼 16 元，领取截止 2026-12-31"}',
  content_md = '# SiliconFlow 硅基流动

## 领取方式

1. 打开官网，用手机号或邮箱注册
2. 完成实名认证
3. 进入「活动中心 → 认证专享礼」，手动领取 16 元通用代金券
4. 在控制台「API 密钥」页创建 Key，即可调用

## 可用范围

- 代金券全平台通用，可用于 API 调用、批量推理、微调，含 Pro 与高速模型
- 券自领取起 180 天内有效；活动领取截止 2026-12-31
- 邀请好友注册并完成实名认证，双方各得 16 元（推荐官计划）
- 另有 Qwen、GLM 等多款常驻免费模型，按平台限速免费调用
- 接口兼容 OpenAI SDK，改 base_url 即可迁移
'
WHERE id = 1;
