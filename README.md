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
- 未获 Cloudflare 验证且可识别的自动化客户端按来源 IP 计数。每自然分钟第 31 次起返回 429，第 91 次起暂停到该分钟结束后 15 分钟。普通浏览器不走此限流。仅靠客户端标识不能可靠识别伪装流量。
- 匿名 GPTBot 跨 IP 合计每自然分钟第 61 次起，内容请求返回 401 和登录入口，登录页返回 429 防止循环，持续到该分钟结束后 15 分钟。有效会话可立即继续访问。该规则不要求其他 AI 客户端共享 GPTBot 的额度。
- 静态资源、robots.txt 和认证接口不计入抓取限流。后台「操作日志」统计近 24 小时发题次数和触发限流的窗口数，受限请求不重复写入 Bot 访问明细。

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
