# rhinoloot_skills

洞犀 Rhinoloot 的 AI 技能集合。

## rhino-publish

一键发布技能：把任意素材提炼成结构化内容，自动发布到洞犀。

### 使用方式

直接对 AI 说：

```
我要投稿 https://www.xiaohongshu.com/explore/xxx
```
或
```
帮我发这条到洞犀 https://openai.com/blog/xxx
```
或
```
发到洞犀：[粘贴文字]
```

AI 会：读取凭据 → 登录 → 提取信息 → 询问缺失字段 → 展示确认卡 → 等你确认 → 发布

发布后返回链接：https://rhinoloot.pages.dev/content/<id>

### 目录结构

```
├── SKILL.md              # Skill 定义
├── auth.example.md       # 凭据模板
└── README.md
```
