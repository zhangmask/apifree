# 洞犀 Rhinoloot

[在线网站](https://rhinoloot.pages.dev/) · [每日更新的资源目录](https://github.com/zhangmask/awesome-free-ai-apis)

主站使用 Cloudflare Pages、D1 和 R2。管理后台、内容列表、专题、RSS、站点地图及访问统计位于 `src/`。独立的定时任务位于 `cron/`。

## 构建与测试

使用 Node.js 24 和 Python 3.12。以下命令不需要生产账号或数据库。

```sh
npm ci
npm test
python -m unittest discover -s tools -p "test_import_items.py"
```

安装 [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) 并加入 PATH，首次克隆后执行 `npm run hooks:install`。提交前自动扫描暂存内容，缺少扫描器时阻止提交。主分支推送和拉取请求还会触发历史扫描、依赖审计和测试。

## 环境配置

复制 `wrangler.example.toml` 为 `wrangler.toml`，配置自己的 D1 和 R2 绑定。运行定时任务时也要复制 `cron/wrangler.example.toml` 到同目录的 `wrangler.toml`，使用同一个 D1。公开联系邮箱可通过 `PUBLIC_CONTACT_EMAIL` 设置。

本地开发在未跟踪的 `.dev.vars` 中分别设置随机的 `JWT_SECRET`（服务端会话摘要）和 `KEY_POOL_SECRET`（32 字节随机数据的标准 Base64 编码，AES-256-GCM）。更改前者会使所有会话失效，更改后者会导致原有共享 Key 无法解密。生产环境使用 Pages 的加密 Secret，预览环境使用独立的值。不要在 TOML、源码或提交记录中填写真实密钥。Google、Bing 和 IndexNow 的站点验证标识按协议公开，部署到其他域名时需替换。

空库先执行 `schema.sql` 和 `tools/sql/010_add_columns.sql`，再按顺序应用 `migrations/add_analytics_20261219.sql`、`migrations/add_click_content_region_20261219.sql`、`migrations/add_bot_declarations_20261219.sql` 和 `migrations/add_bot_login_gate_20261219.sql`。这些初始化步骤只适用于空库。上线前核对绑定和目标账号，导入器的 `--apply` 会写入远端数据库。

## 账号安全

- 新注册账号一律为普通用户。空库首次建站时，由站长核对账号 ID 后在 D1 中为首位站长同时设置 `admin_level=2` 和 `is_admin=1`。后续任免通过管理后台完成。
- 登录和注册的响应仅通过 HttpOnly Cookie 建立会话。脚本保持同一 HTTP 会话，完成后 POST `/api/auth/logout`。普通会话有效期 7 天，管理员 8 小时。角色变更后重新登录。
- 每 5 分钟为一个固定窗口，每个 IP 最多登录 20 次、注册 5 次，每个账号最多登录 10 次。超限时按 `Retry-After` 等待。安全计数仅保存短期摘要与汇总，在后台「操作日志」查看最近 24 小时数据。每类事件在窗口内达到 10 次和每 100 次时写入 Worker 警告。
- 共享 Key 在提交时发送到用户指定的 HTTPS 服务验证。仅分享者和已领取者在有效期内可查看，撤回后停止展示。已经复制的 Key 需要去服务商处撤销。

## 批量注册与抓取保护

- 同一 IP 在 5 分钟固定窗口内前两次注册无需验证。之后需拖动滑块，让画面中星星、圆环的数量都符合提示。题目由服务端生成，关联邮箱和 IP，5 分钟内有效，答案只可提交一次。每个窗口最多 5 次提交（含错误答案）、12 次请求（含换图）。这是轻量的滥用防护，无法保证访问者一定是真人。
- 未通过来源验证且可识别的自动化客户端按来源 IP 计数。每自然分钟第 31 次起返回 429，第 91 次起暂停到该分钟结束后 15 分钟。普通浏览器不走此限流。仅靠客户端标识不能可靠识别伪装流量。
- 匿名 GPTBot 跨 IP 合计每自然分钟第 61 次起，内容请求返回 401 和登录入口，登录页返回 429 防止循环，持续到该分钟结束后 15 分钟。有效会话可立即继续访问。该规则不要求其他 AI 客户端共享 GPTBot 的额度。
- 静态资源、robots.txt 和认证接口不计入抓取限流。后台「操作日志」统计近 24 小时发题次数和触发限流的窗口数，受限请求不重复写入 Bot 访问明细。

## 行为防御和安全事件

- 以 Cloudflare 验证信号或 Google、Bing、OAI-SearchBot 的官方地址段核验爬虫。来源核验只用于免除抓取限制，后台和私有接口仍校验会话与权限。GPTBot 保留独立规则。
- 匿名浏览按 IP 和浏览器标识的组合计数。同一自然分钟内，动态请求从第 61 次起提示滑块验证，验证通过后 10 分钟内免重复验证。超过 180 次暂停至分钟结束。第 25 篇不同详情开始提示登录，网页与 API 按内容 ID 合并。有效登录会话免除这层限制。
- 同一分钟访问 12 条不同的失效路径，暂停 2 分钟。探测 3 次敏感配置，或未登录访问 4 个不同后台接口被拒，暂停 10 分钟。解除后 1 小时内再次触发，暂停 30 分钟。冷却期间重复访问不续期。登录、验证、静态资源、站点地图和 robots.txt 不受这层限制。
- 在管理后台「安全事件」按时间和风险筛选。安全事件按分钟、匿名来源、原因和动作合并，保留最近 7 天，按小时清理。来源使用带密钥的摘要，同一出口和相同浏览器标识可能合并，不能据此计算独立用户。触发记录不包含原始 IP、完整路径、查询参数、凭据或请求体。
- 上线前确保 D1 已创建 `schema.sql` 中的 `security_counts`、`security_events` 和索引。匿名动态请求会增加 D1 读写量。行为计数不可用时继续执行原有登录和权限检查。

## 资源额度与降级

在管理后台「资源额度」查看账号和本站的请求、D1 读写、存储和采集时间。按 [Workers / Pages 免费版](https://developers.cloudflare.com/pages/functions/pricing/) 和 [D1 免费版](https://developers.cloudflare.com/d1/platform/pricing/) 上限估算，不查询订阅或账单。请求、读写按 UTC 自然日统计，存储不清零。

- 任一指标达到 70% 时提示。85% 起暂停自动浏览量和 Bot 访问明细，目录、相关推荐缓存从 1 分钟延长至 5 分钟。95% 起暂停自动点击统计，缓存延长至 10 分钟。仍受理用户主动反馈。缓存仅复用内容数据，不缓存登录结果和个性化响应。
- 采集端离线超过 15 分钟时标记过期，当天已触发的保护继续有效。跨 UTC 日不沿用昨日用量。新读数低于阈值后自动恢复。统计延迟和突发流量仍可能耗尽额度。
- 详情 ID 按来源和分钟合并为一行，最多记录 25 个。不同请求仍在 D1 原子计数。短时间重复触发同一验证或登录提示在同一 Worker 实例只记一次，超过硬上限后本地直接限速。安全事件的记录数不能用作被拒请求总量。
- 部署前创建 `schema.sql` 中的 `quota_usage` 和 `browse_windows`。在受信任的电脑上每 5 分钟运行 `python tools/quota.py <本地配置文件>`，需要 requests 和环境变量 `CLOUDFLARE_API_TOKEN`，权限为读取账号分析和读写目标 D1。JSON 配置包含 `account`（账号 ID）、`database`（D1 ID）、`scripts`（本站的 Pages 正式、预览及定时 Worker 脚本名数组）。配置和令牌不放入仓库或 Pages。程序仅覆盖一行数字汇总，采集失败时保留旧值。

## 投稿工具

## rhino-publish

一键发布到洞犀：把小红书/知乎/任意链接或文字，提炼后自动投稿。

### 使用方式

直接说你想发什么：

```
我要投稿 https://www.xiaohongshu.com/explore/xxx
```

```
帮我发这条到洞犀 https://openai.com/blog/xxx
```

```
发到洞犀：[粘贴内容]
```

AI 会自动：提取信息 → 询问缺失字段（如官方来源链接）→ 展示确认卡 → 等你确认 → 发布

发布后返回链接：https://rhinoloot.pages.dev/content/<id>

### 文件结构

```
SKILL.md          # Skill 定义（给 AI 看的指令）
auth.example.md   # 凭据模板
README.md         # 本文件
```
