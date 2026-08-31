# rhinoloot_skills

洞犀 Rhinoloot 的 AI 技能集合，供 Claude CLI、ZCode 等 AI 工具使用。

## Skills

### rhino-publish
洞犀一键发布技能：把任意素材（文字/URL/文件）提炼成结构化内容，通过管理员 API 自动发布到洞犀。

**功能：**
- 读取本地凭据自动登录
- 从小红书/知乎/36氪等第三方平台提取信息
- 搜索官方来源作为 source_url
- 自动构建发布 JSON
- 验证发布结果

**使用方式：**
```bash
claude -p "用 rhino-publish skill 发布这条小红书笔记：https://..."
```

## 目录结构

```
.rhoe/skills/
└── rhino-publish/
    ├── SKILL.md          # Skill 定义文件
    ├── auth.example.md   # 凭据模板
    └── auth.local.md     # 本地凭据（已加入 .gitignore）
```

## 开发

1. 编辑 `.trae/skills/rhino-publish/SKILL.md`
2. 测试：`claude -p "用 rhino-publish skill ..."`
3. 提交并推送到本仓库
