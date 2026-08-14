# APIFREE · 免费资源指南

聚合 AI 算力、图片、视频、语音、地图、数据库等免费 API 额度与限时活动。
官方采集 + 用户投稿 + 编辑选品。

## 技术栈

- **后端**：Cloudflare Workers（D1 数据库 + Browser Rendering + AI）
- **前端 Web**：原生 HTML/CSS/JS（编辑设计风格，部署于 Workers）
- **前端 App**：Flutter（iOS / 全平台）
- **采集**：AI Agent 驱动浏览器操作（非传统爬虫）

## 架构

```
┌─────────────────────────────────────────────┐
│  开源部分（本仓库）                            │
│  ├── 采集 Agent（社区可贡献采集目标）          │
│  ├── 数据格式定义                             │
│  ├── Web / Flutter 前端                      │
│  └── 后端 API                                │
├─────────────────────────────────────────────┤
│  闭源部分（核心，不开源）                      │
│  ├── 选品 / 评分算法                          │
│  ├── 推荐引擎                                │
│  └── VIP 付费系统                            │
└─────────────────────────────────────────────┘
```

## 目录结构

```
apifree/
├── wrangler.toml          # Cloudflare Workers 配置
├── schema.sql             # D1 数据库表结构
├── src/                   # 后端
│   ├── index.ts           # API 入口 + Cron 定时采集
│   ├── auth.ts            # 认证模块（JWT + PBKDF2）
│   ├── types.ts           # 类型定义
│   ├── pages/             # Web 页面
│   │   ├── home.ts        # 首页
│   │   └── admin.ts       # 管理后台
│   └── agent/             # AI Agent 采集
│       ├── browser-agent.ts
│       └── collector.ts
└── flutter/               # Flutter App
    └── lib/
```

## 后端 API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 首页 |
| GET | `/admin` | 管理后台 |
| GET | `/api/health` | 系统状态 |
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录 |
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/activities` | 活动列表（支持 source/category/duration 过滤） |
| POST | `/api/activities/submit` | 用户投稿（需登录） |
| POST | `/api/activities/:id/upvote` | 点赞 |
| GET | `/api/admin/pending` | 待审核列表（管理员） |
| POST | `/api/admin/review` | 审核（管理员） |
| POST | `/api/agent/run` | 触发采集 |

## 部署

```bash
# 创建 D1 数据库
npx wrangler d1 create apifree-db
npx wrangler d1 execute apifree-db --remote --file=schema.sql

# 部署 Workers
npx wrangler deploy
```

## License

MIT（采集方法开源，选品与推荐引擎闭源）
