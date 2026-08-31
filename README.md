# rhinoloot_skills

洞犀 Rhinoloot 的 AI 技能集合。

## Skills

### rhino-publish
洞犀一键发布技能：把任意素材（文字/URL/文件）提炼成结构化内容，通过管理员 API 自动发布到洞犀。

---

## 使用方式

直接对 Claude CLI 说你想发布的内容：

```
我要投稿 https://www.xiaohongshu.com/explore/xxx
```
或
```
帮我发这条到洞犀 https://openai.com/blog/xxx
```
或
```
发到洞犀：[粘贴文字内容]
```

AI 会自动：
1. 读取 `.trae/skills/rhino-publish/auth.local.md` 获取管理员账号
2. 登录 https://rhinoloot.pages.dev/api/auth/login
3. 提取素材信息（标题、分类、正文、图片等）
4. 询问缺失的关键信息（官方来源链接、时间等）
5. 展示确认卡，等你确认
6. 发布到 https://rhinoloot.pages.dev/api/admin/add
7. 返回发布链接 https://rhinoloot.pages.dev/content/<id>

---

## 目录结构

```
├── SKILL.md              # Skill 定义文件（给 AI 看的指令）
├── auth.example.md       # 凭据模板
└── README.md             # 本文件
```
