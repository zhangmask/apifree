# rhinoloot_skills

洞犀 Rhinoloot 的 AI 技能集合。

## Skills

### rhino-publish
洞犀一键发布技能：把任意素材（文字/URL/文件）提炼成结构化内容，通过管理员 API 自动发布到洞犀。

**功能：**
- 读取本地凭据自动登录
- 从小红书/知乎/36氪等第三方平台提取信息
- 搜索官方来源作为 source_url
- 自动构建发布 JSON
- 验证发布结果

---

## 使用方式

### 场景 1：用户给小红书链接投稿
```
我要投稿 https://www.xiaohongshu.com/explore/xxx
```
AI 会：读取凭据 → 登录 → 提取笔记信息 → 询问官方来源 → 展示确认卡 → 发布

### 场景 2：用户给官方链接投稿
```
帮我发这条：https://openai.com/blog/xxx
```
AI 会：直接提取内容 → 构建发布 JSON → 展示确认卡 → 发布

### 场景 3：用户贴文字内容
```
帮我把这段话发到洞犀：
[粘贴内容]
```
AI 会：提炼结构化内容 → 询问缺失信息 → 展示确认卡 → 发布

### 场景 4：手动指定所有字段
```
发布到洞犀：
标题：xxx
平台：OpenAI
分类：news/release
官方链接：https://openai.com/blog/xxx
```
AI 会：直接构建 JSON → 展示确认卡 → 发布

---

## 发布后效果

发布成功后会返回：
- 内容链接：https://rhinoloot.pages.dev/content/<id>
- 官方来源：source_url（读者可点击查看）
- 线索来源：initial_source_url（后台追溯用）
