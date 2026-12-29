# 高一七班班级事务办公室平台 · PostgreSQL 云端部署版

本版本保留 Node.js 后端、账号权限、多人共享数据、文件上传与下载等功能。数据库使用托管 PostgreSQL，通过 `DATABASE_URL` 连接；应用启动时自动创建所需表和索引，并安全地初始化班级邀请码。上传文件保存在 `DATA_DIR/uploads`，云平台必须为该目录挂载持久化磁盘。

## 云端部署

- Node.js 22 或更新版本。
- 托管 PostgreSQL 数据库，复制服务商提供的连接串。
- 将本项目 ZIP 上传至支持 Node.js 服务的云平台，或连接 Git 仓库。也可使用仓库内 Dockerfile 构建容器。
- 安装命令：`npm install`
- Docker 部署：使用仓库根目录 Dockerfile，容器会自动安装依赖并执行构建。
- 构建命令：`npm run build`
- 启动命令：`npm start`
- 健康检查可访问 `/`。服务监听 `0.0.0.0:$PORT`。

## 必填环境变量

| 变量 | 说明 |
|---|---|
| `DATABASE_URL` | PostgreSQL 连接串，例如 `postgresql://用户:密码@主机:5432/库名?sslmode=require` |
| `SETUP_CODE` | 至少 24 字符随机初始化码；首次创建总管理员时使用，建立后请妥善保管 |

可选环境变量：`DASHSCOPE_API_KEY`（启用 AI 功能）、`DATA_DIR`（上传文件持久化目录，默认 `./data`）、`PGSSL=true`（仅当服务商要求 TLS 且连接串未包含 sslmode 时使用）、`PGPOOL_MAX`（连接池上限）。`PORT` 由云平台自动注入，无需自行设置。

## 数据与安全

- PostgreSQL 表会在每次启动时通过 `CREATE TABLE IF NOT EXISTS` 自动初始化，无需手动导入 SQL。
- 数据库保存账号、角色、帖子、公告、日程、邀请码、会话和审计记录。
- 上传的文件不在 PostgreSQL 内，而在 `DATA_DIR/uploads`；必须配置持久化磁盘，否则实例重建后文件会丢失。
- 不要将 `.env`、`DATABASE_URL`、`SETUP_CODE` 或 API 密钥提交到公开仓库。
- 必须启用 HTTPS。首次设置总管理员后，初始化码不再用于日常登录。
- 旧版 SQLite 数据不会自动迁移；此包从空 PostgreSQL 数据库初始化。

## 本地运行

```bash
npm install
cp .env.example .env
# 编辑 .env，填入 DATABASE_URL 和 SETUP_CODE
npm run build
npm start
```

然后访问 `http://localhost:8080`。生产环境请使用云平台提供的 HTTPS 域名。
