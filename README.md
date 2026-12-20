# 洞犀 Rhinoloot

[在线网站](https://rhinoloot.pages.dev/) · [每日更新的资源目录](https://github.com/zhangmask/awesome-free-ai-apis)

主站使用 Cloudflare Pages、D1 和 R2。管理后台、内容列表、专题、RSS、站点地图及访问统计位于 `src/`。独立的定时任务位于 `cron/`。

## 构建与测试

使用 Node.js 24 和 Python 3.12。以下命令不需要生产账号或数据库。

```sh
npm ci
npm run build
npx tsc --noEmit
node tools/test_traffic.mjs
python -m unittest discover -s tools -p "test_import_items.py"
```

## 环境配置

复制 `wrangler.example.toml` 为 `wrangler.toml`，配置自己的 D1 和 R2 绑定。运行定时任务时也要复制 `cron/wrangler.example.toml` 到同目录的 `wrangler.toml`，使用同一个 D1。公开联系邮箱可通过 `PUBLIC_CONTACT_EMAIL` 设置。

本地开发在未跟踪的 `.dev.vars` 中设置随机的 `JWT_SECRET`。生产环境使用 Pages 的加密 Secret，预览环境使用独立的值。不要在 TOML、源码或提交记录中填写真实密钥。Google、Bing 和 IndexNow 的站点验证标识按协议公开，部署到其他域名时需替换。

空库先执行 `schema.sql` 和 `tools/sql/010_add_columns.sql`，再按顺序应用 `migrations/add_analytics_20261219.sql`、`migrations/add_click_content_region_20261219.sql`、`migrations/add_bot_declarations_20261219.sql` 和 `migrations/add_bot_login_gate_20261219.sql`。这些初始化步骤只适用于空库。上线前核对绑定和目标账号，导入器的 `--apply` 会写入远端数据库。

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
