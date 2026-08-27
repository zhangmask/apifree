# 洞犀 Rhinoloot Skills

[洞犀 Rhinoloot](https://rhinoloot.pages.dev) 的 TRAE AI 技能集合——让 AI 帮你把任意素材一键提炼并发布到洞犀。

## 技能列表

| 技能 | 功能 |
|---|---|
| [rhino-publish](./rhino-publish/) | 把一段文字 / 文章链接 / 本地文件提炼成结构化内容，通过管理员 API 自动发布到洞犀（自动鉴权、字段校验、发布验证、可撤回） |

## 安装（TRAE）

TRAE 技能存放于项目的 `.trae/skills/` 目录，把技能文件夹复制进去即可：

```powershell
# 1. 克隆本仓库到临时目录
git clone https://github.com/zhangmask/rhinoloot_skills.git $env:TEMP\rhinoloot_skills

# 2. 复制技能到你的项目（在项目根目录执行）
xcopy /E /I $env:TEMP\rhinoloot_skills\rhino-publish .trae\skills\rhino-publish
```

Mac / Linux：

```bash
git clone https://github.com/zhangmask/rhinoloot_skills.git /tmp/rhinoloot_skills
mkdir -p .trae/skills && cp -r /tmp/rhinoloot_skills/rhino-publish .trae/skills/
```

装好后重启 TRAE 会话，对 AI 说「把这篇发到洞犀」即可触发。

## 首次使用（管理员鉴权）

发布技能需要洞犀管理员账号，凭据只存本机、不入库：

1. 复制 `rhino-publish/auth.example.md` 为同目录 `auth.local.md`
2. 填入你的管理员 email 和密码
3. `auth.local.md` 已被 `.gitignore`（`*.local.md`）忽略，永远不会被提交

也可以不建文件，首次使用时 AI 会询问一次账号并自动写入。

## 安全说明

- 本仓库**不含任何真实凭据**，`auth.example.md` 仅为模板
- 每位管理员在自己机器上各存一份凭据；多人共用机器请走浏览器手动登录（Plan B，见 SKILL.md）
- 发布记录 `submitted_by` 与审计日志，谁登录谁担责

## 相关仓库

- 主站源码：[zhangmask/apifree](https://github.com/zhangmask/apifree)（Cloudflare Workers + D1）
