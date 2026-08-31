---
name: "rhino-publish"
description: "Distill raw material (text/URL/file) into a structured post and auto-publish it to 洞犀 Rhinoloot site via admin API. Invoke when user asks to 发布/发帖/发到洞犀/发条资讯/发个活动/提炼发布, or wants content published to rhinoloot.pages.dev."
---

# 洞犀一键发布（rhino-publish）

把任意素材提炼成结构化内容，通过管理员 API 自动发布到洞犀 https://rhinoloot.pages.dev ，并验证发布结果。

---

## ⚠️ 核心原则

**官方来源必须由用户提供，AI 不得猜测或编造。**

- `source_url`：用户必须明确提供官方链接（官网/官方博客/官方活动页）
- `initial_source_url`：用户提供的线索链接（小红书/知乎/36氪等）
- **缺失关键信息时，必须询问用户，禁止直接发布**

---

## 工作流（6 步）

### 第 1 步：获取素材

用户可能提供：
- **场景 A**：直接给文字内容 → 直接使用
- **场景 B**：给 URL（小红书/知乎/36氪等）→ 提取信息，**但需要用户提供官方来源**
- **场景 C**：给本地文件 → 读取
- **场景 D**：给官方链接 → 直接提取

**如果是第三方平台链接，必须向用户确认官方来源：**
```
我收到了这条小红书/知乎链接，但这是线索来源，不是官方来源。
请提供官方公告页面链接（如厂商官网、官方博客、活动页）。
```

### 第 2 步：提取并确认信息

从用户提供的素材中提取以下信息，**缺失的字段必须询问用户**：

| 字段 | 必填 | 说明 |
|---|---|---|
| `platform` | ✅ | 平台/厂商名（如 OpenAI、Greptile） |
| `title` | ✅ | 标题 |
| `main_cat / sub_cat` | ✅ | 分类（见下方映射） |
| `description` | ✅ | 100~160 字简介 |
| `source_url` | ✅ | **官方来源链接**（必须由用户提供） |
| `initial_source_url` | 可选 | 线索来源（小红书/知乎等） |
| `content_md` | 推荐 | Markdown 正文 |
| `cover_image` | 可选 | 封面图 URL |
| `tags` | 可选 | 标签 |
| `end_date` | 活动必填 | 截止日期 YYYY-MM-DD |
| `benefit_amount` | 可选 | 福利金额 |

**如果缺少关键信息（如时间、官方链接），立即询问用户：**
```
还需要以下信息才能发布：
1. 官方来源链接是什么？（如 https://www.xxx.com/event）
2. 活动截止时间是什么时候？（YYYY-MM-DD）
3. 是否有封面图 URL？
```

### 第 3 步：鉴权
1. 读取同目录 `auth.local.md`（格式见文末）取 email / password。文件缺失或为空 → 向用户询问一次管理员账号，写入该文件再继续。
2. API 登录：
   ```powershell
   [IO.File]::WriteAllText("$env:TEMP\rh_login.json", '{"email":"<email>","password":"<password>"}')
   curl.exe -s -X POST https://rhinoloot.pages.dev/api/auth/login -H "Content-Type: application/json" --data-binary "@$env:TEMP\rh_login.json"
   ```
   成功 → 记下 `.token`，并确认响应 `user.is_admin` 为 1。
3. 登录失败 → Plan B 浏览器辅助鉴权。

### 第 4 步：构建发布 JSON 并确认

**向用户展示确认卡，等待确认后再发布：**

```
=== 发布确认 ===
标题：{title}
分类：{main_cat}/{sub_cat}
官方来源：{source_url}
线索来源：{initial_source_url}
简介：{description}
正文预览：{content_md 前 200 字}

是否确认发布？回复"确认"或直接说"发"
```

**用户未确认前，禁止发布。**

### 第 5 步：发布
```powershell
$body = @{
  platform = "..."
  title = "..."
  main_cat = "..."
  sub_cat = "..."
  description = "..."
  source_url = "..."        # 官方来源
  initial_source_url = "..." # 线索来源
  content_md = "..."
  cover_image = "..."        # 可选
  tags = @("标签1","标签2")  # 可选
  end_date = "..."           # 可选，活动必填
} | ConvertTo-Json -Depth 5
[IO.File]::WriteAllText("$env:TEMP\rh_pub.json", $body)
curl.exe -s -X POST https://rhinoloot.pages.dev/api/admin/add \
  -H "Authorization: Bearer $tok" \
  -H "Content-Type: application/json" \
  --data-binary "@$env:TEMP\rh_pub.json"
```

如果 `/api/admin/add` 返回 500，降级使用 `/api/activities/submit`。

### 第 6 步：验证与汇报
- 验证：`curl.exe -s https://rhinoloot.pages.dev/api/content/<id>`
- 汇报：标题 + 链接 + 分类 + 标签

---

## 字段规范

### 分类映射
| main_cat | 板块 | sub_cat |
|---|---|---|
| events | 活动概览 | hackathon 黑客松 / contest 竞赛 / algorithm 算法赛 / aigc AIGC 赛 / other 其他 |
| products | 产品推荐 | hot 热门 / featured 精选 |
| api | API 福利 | long 长期 / short 短期 |
| news | AI 资讯 | release 模型发布 / industry 行业动态 |
| cases | 实践案例 | practice 实战 / tutorial 教程 |

### 标签白名单
- events：有奖金、免费参赛、学生可参赛、团队参赛、线上举办、线下举办、国际赛事、国内赛事、提供算力、新手友好、就业机会
- products：免费、开源、图像生成、视频生成、语音合成、多模态、Agent、RAG、微调、代码助手、浏览器插件、桌面应用、移动端、国产
- api：送 Token、免费额度、无需绑卡、新用户专享、学生认证、开源模型、国产模型、国际模型
- news：开源发布、技术突破、融资动态、政策监管、模型评测、行业分析、AI 安全
- cases：入门级、进阶、完整项目、提示词、工作流、本地部署、避坑指南、效率提升

---

## 信息来源处理规则

### 用户提供的链接类型判断

| 链接类型 | 处理方式 |
|---|---|
| 厂商官网 / 官方博客 | ✅ 可作为 source_url |
| 认证公众号文章 | ⚠️ 需确认是官方号，可作为 source_url |
| 小红书笔记 | ❌ 只能作为 initial_source_url，必须找官方来源 |
| 知乎回答/文章 | ❌ 只能作为 initial_source_url，必须找官方来源 |
| CSDN/36氪/机器之心转载 | ❌ 只能作为 initial_source_url，必须找官方来源 |

### 询问用户的模板

当用户提供第三方平台链接时：
```
收到小红书/知乎链接，这是线索来源。
请提供官方活动页面链接（如厂商官网公告、官方活动页）。
如果没有，我可以帮你搜索，但需要你确认哪个是官方来源。
```

---

## auth.local.md 格式
```markdown
email: someone@example.com
password: xxxxxx
```
首次使用可复制同目录 `auth.example.md` 为 `auth.local.md` 后填写。
