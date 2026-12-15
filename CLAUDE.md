# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

CourseSharing Admin 是 CourseSharing 课程资料共享平台的管理后台，提供 Web UI 进行课程管理、文件管理和站点更新。服务端直接操作 Monorepo 中的 `content/`、`frontend/`、`prepacked/` 目录。

## Commands

### 开发
| Command | 说明 |
|---------|------|
| `npm run dev` | 同时启动 server (3001) 和 client (5174) |
| `npm run dev:server` (`cd server && npm run dev`) | 仅启动后端，文件变更自动重启 |
| `npm run dev:client` (`cd client && npm run dev`) | 仅启动前端，含 `/api` → 3001 代理 |
| `npm run build` | 前端生产构建 |

### 测试
| Command | 说明 |
|---------|------|
| `cd server && npm test` | 运行全部测试（vitest run） |
| `cd server && npm run test:watch` | 监听模式 |
| `npx vitest path/to/test.test.js` | 运行单个测试文件 |

### 部署
- `npm run build` 构建前端到 `client/dist/`
- 生产环境由 Nginx 提供 `/admin/` 静态文件（`alias admin/client/dist/`，`try_files ... /admin/index.html` 支持 SPA 路由）
- `npm start` 启动 Express API 服务（端口 3001），Nginx 将 `/admin/api/` 代理到 `/api/`
- 项目根目录 `bash deploy.sh admin` 可一键构建、同步并重启 PM2 进程

## 架构

```
admin/
├── client/                  # Vue 3 + Vite SPA
│   └── src/
│       ├── api/index.js     # axios 实例，baseURL=/admin/api，401 自动登出
│       ├── stores/auth.js   # Pinia 认证状态，session 检查
│       ├── router/index.js  # 登录守卫，未认证重定向 /login
│       ├── components/      # AppLayout（侧栏+顶栏）、CourseForm、FileTree、FileUpload、LineChart
│       └── views/           # Dashboard、CourseList、CourseEditor、FileManager、Login、PageEditor、PageList
├── server/                  # Express.js API 服务
│   ├── src/
│   │   ├── index.js         # 入口：Express 配置、session (SQLite)、路由挂载、生产静态文件 fallback
│   │   ├── config.js        # 从 .env 读取配置（端口、密码、路径等）
│   │   ├── routes/          # RESTful 路由（均返回 {ok, data?, error?}）
│   │   ├── services/        # 业务逻辑（操作文件系统读写 content/、frontend/ 目录）
│   │   ├── middleware/       # auth（requireAuth）、errorHandler
│   │   └── utils/path.js    # resolveSafe — 防路径穿越的安全路径解析
│   └── tests/               # vitest + supertest 集成测试
```

### 后端路由

| 路径 | 说明 |
|------|------|
| `POST /api/auth/login` | 密码登录，创建 session |
| `GET /api/auth/session` | 检查认证状态 |
| `POST /api/auth/logout` | 销毁 session |
| `GET /api/courses` / `GET /api/courses/:name` | 课程列表 / 单课程详情 |
| `POST /api/courses` | 创建课程（支持 `zipfile` 字段上传 ZIP 并解压） |
| `PUT /api/courses/:name` / `DELETE /api/courses/:name` | 修改 / 删除课程 |
| `GET/PUT /api/courses/:name/readme` | 课程 README 读写（frontmatter） |
| `GET /api/courses/:name/files` | 文件树列表 |
| `POST /api/courses/:name/files/upload` | 上传文件 |
| `POST /api/courses/:name/files/mkdir` | 新建目录 |
| `PUT /api/courses/:name/files/rename` | 重命名 |
| `DELETE /api/courses/:name/files` | 删除文件/目录 |
| `GET /api/pages` / `GET /api/pages/:name` | 列出 / 读取可编辑文档页面（index、guide、contribute、thanks） |
| `PUT /api/pages/:name` | 写入页面内容 |
| `POST /api/update` | 触发站点更新，body 可传 `{ force: true }` 强制重建 |
| `GET /api/update/status` | 查询更新状态（running/currentStep/lastResult/lastTime） |
| `GET /api/stats/daily?days=30` | 读取 `server/logs/{access,download}.log` 返回每日访问/下载统计 |
| `GET /api/history?course=&action=&limit=&offset=` | 读取 `build-data/events/YYYY-MM.jsonl` 内容变更历史 |
| `GET /health` | 服务健康检查（Express 自身，未经 Nginx 代理） |

### 关键设计

- **课程元数据**：存储在 `content/<课程名>/README.md` 的 YAML frontmatter 中，字段：`title`、`code`、`category`、`rank`。读取用 `gray-matter` 库。
- **Rank 排名**：`<大类序号>.<年级>.<序号>`（如 `1.3.2`），大类排序 MR=1 > ME=2 > FE=3 > GE=4 > UC=5 > Other=6。
- **路径安全**：所有文件系统操作必须通过 `resolveSafe(base, subpath)` 校验，防止目录穿越攻击。禁止包含 `..`、`/`、`\` 的文件名。
- **预打包**：文件变更时自动调用 `prepackageAfterFileChange()`，重新生成课程级和子文件夹级的 ZIP 文件，并更新 manifest.json 中的 size 字段。
- **站点更新**：`runUpdate()` 串行执行 `content:scan` → 变化检测（manifest 哈希 + 可编辑页面哈希，`force` 可跳过检测）→ `content:prepackage` → `frontend` 的 `npm run deploy`，有内存互斥锁防并发（并发请求返回 409）。
- **测试**：使用 `supertest` 对 Express app 进行 HTTP 级别的集成测试，测试不依赖真实 session store（测试中单独创建 app 实例）。注意：`src/index.js` 直接 `app.listen()` 且未导出 app 工厂，测试通过创建独立 Express 实例/路由完成，改动入口时需保持兼容。

### 数据流

```
用户操作 (Vue) → API 请求 (axios) → Express Route → Service 层
  → 读写文件系统 (content/ prepacked/ frontend/)
  → 响应 {ok, data?, error?}
  → Pinia Store 更新 → Naive UI 渲染
```

### 分类常量

`MR` / `ME` / `FE` / `GE` / `UC` / `Other`（大小写敏感，存储和匹配均使用此格式）。
