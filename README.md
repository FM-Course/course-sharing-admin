# 管理后台（admin）

CourseSharing 管理后台，由 Vue 3 + Naive UI 前端（`client/`）和 Express.js API 服务（`server/`）组成，用于管理课程、课程文件、站点页面以及触发站点更新。

## 功能

- 课程管理：创建、编辑、删除课程（支持上传 ZIP 导入课程资料）
- 文件管理：浏览课程文件树、上传文件、新建/重命名/删除文件或目录
- 页面管理：编辑首页、使用指南、贡献指南、致谢等站点页面
- 站点更新：触发 `content:scan` → 变化检测 → `content:prepackage` → 前端生成与构建
- 内容变更历史：记录课程、文件、目录和页面变更事件
- 仪表盘统计：读取下载/访问日志展示每日访问和下载趋势
- 压缩包校验：拒绝所有文件位于单个顶层文件夹的 ZIP，避免课程目录嵌套
- 上传界面提示：提示正确打包方式和 `内容类型-年份学期` 目录命名规范

## 目录结构

```text
admin/
├── client/                  # Vue 3 + Vite SPA
│   └── src/
│       ├── api/index.js     # axios 实例（生产 base 为 /admin/），401 自动登出
│       ├── stores/          # auth、changes（待更新内容状态）
│       ├── router/          # 路由和登录守卫
│       ├── components/      # AppLayout、CourseForm、FileTree、FileUpload、LineChart
│       └── views/           # Dashboard、CourseList、CourseEditor、FileManager、Login、PageList、PageEditor、HistoryList
├── server/                  # Express.js API 服务
│   ├── src/
│   │   ├── index.js         # Express 入口、session、路由挂载
│   │   ├── config.js        # .env 配置
│   │   ├── routes/          # auth、courses、files、pages、update、stats、history
│   │   ├── services/        # 课程/文件/页面/更新/预打包/历史/统计业务逻辑
│   │   ├── middleware/      # requireAuth、errorHandler
│   │   └── utils/path.js    # resolveSafe 路径安全校验
│   └── tests/               # vitest + supertest 集成测试
└── README.md
```

## 开发

```bash
cd admin
npm install

cd client && npm install && cd ..
cd server && npm install && cd ..

# 同时启动后端 (3001) + 前端 (5174)
npm run dev

# 仅启动后端 / 前端
npm run dev:server
npm run dev:client
```

前端开发服务器（5174）会将 `/api` 代理到 `http://localhost:3001`。

## 配置

服务端读取 `admin/server/.env`（从 `.env.example` 复制）：

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3001` | API 服务端口 |
| `ADMIN_PASSWORD` | `admin` | 管理后台登录密码，生产环境务必修改 |
| `SESSION_SECRET` | 内置默认值 | session 签名密钥，生产环境务必修改为随机值 |
| `CONTENT_DIR` | `../../content` | 课程资料目录（相对于 `admin/server/`） |
| `PREPACKED_DIR` | `../../prepacked` | 预打包 ZIP 目录 |
| `BUILD_DATA_DIR` | `../../build-data` | 构建状态与变更历史目录 |
| `UPLOAD_MAX_SIZE` | `209715200` | 单文件上传大小上限（字节） |
| `UPLOAD_ALLOW_TYPES` | `*` | 上传类型配置 |

`.env` 不进入 git，部署时也不会被覆盖。

## 测试

```bash
cd admin/server
npm test                # 运行全部测试
npm run test:watch      # 监听模式
npx vitest tests/history.test.js  # 单个测试文件
```

## 构建与生产

```bash
cd admin
npm run build   # 构建前端到 admin/client/dist/
npm start       # 启动后端 API（3001）
```

生产环境由 Nginx 提供 `/admin/` 静态页面（`admin/client/dist/`），并将 `/admin/api/` 代理到 Express 的 `/api/`。后端服务通常由 PM2 托管为 `admin-server`。

## API 概览

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/auth/login` | 密码登录 |
| `POST` | `/api/auth/logout` | 退出登录 |
| `GET` | `/api/auth/session` | 查询登录状态 |
| `GET/POST` | `/api/courses` | 课程列表 / 创建课程（可携带 `zipfile`） |
| `GET/PUT/DELETE` | `/api/courses/:name` | 查询 / 修改 / 删除课程 |
| `GET/PUT` | `/api/courses/:name/readme` | 读写课程 README |
| `GET` | `/api/courses/:name/files` | 文件列表 |
| `POST` | `/api/courses/:name/files/upload` | 上传文件 |
| `POST` | `/api/courses/:name/files/mkdir` | 新建目录 |
| `PUT` | `/api/courses/:name/files/rename` | 重命名 |
| `DELETE` | `/api/courses/:name/files` | 删除文件/目录 |
| `GET/PUT` | `/api/pages`、`/api/pages/:name` | 列表 / 读写站点页面 |
| `POST` | `/api/update` | 触发站点更新（支持 `{ force: true }`） |
| `GET` | `/api/update/status` | 查询更新状态 |
| `GET` | `/api/update/check` | 快速检查内容/页面是否变化 |
| `GET` | `/api/history` | 查询内容变更历史（支持 `course`、`action`、`limit`、`offset`） |
| `GET` | `/api/stats/daily` | 每日访问/下载统计 |
| `GET` | `/health` | 服务健康检查 |

## 数据与安全说明

- 内容变更历史写入 `build-data/events/YYYY-MM.jsonl`，状态写入 `build-data/state/`。
- 上传/删除/重命名等文件操作均通过 `resolveSafe` 防止目录穿越。
- 课程名称禁止包含 `/`、`\`、`..` 等路径片段。
- 课程资料以服务器上的 `content/` 为准，前端页面在服务器上构建。
- 生产环境建议修改默认密码、设置强 `SESSION_SECRET`、限制 `.env` 文件权限并使用 HTTPS 访问管理后台。

部署与服务器架构说明见项目根目录 [README.md](../README.md) 和 [COMMANDS.md](../COMMANDS.md)。
