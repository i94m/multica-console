# Multica Console

独立部署的 Multica 只读管理控制台，用于管理部署在服务器上的 `multica.i94m.com` 实例。
访问入口：**https://multica.i94m.com/console/**（由主站 nginx 反代到控制台容器，前端 base path 为 `/console/`）。

- 独立账号体系（用户名 + 密码 + 会话 Cookie），与 Multica 登录完全分离
- 通过只读数据库角色 `console_ro` + curated views 读取 Multica 数据，不修改主站数据
- 独立控制台数据库 `multica_console` 保存管理员、会话与审计日志
- 前端：React + Vite + Tailwind + shadcn/ui 风格组件；后端：Go 单二进制（内嵌前端资源）
- 功能：数据概览、用量分析（含客户端活跃）、工作区、用户、Agent、Skill、运行时

## 目录结构

```
server/                 Go 后端（API + 内嵌前端）
  pricing/              Multica 模型价目表（用于成本估算）
  webdist/              前端构建产物占位（Docker 构建时覆盖）
web/                    React 前端源码
deploy/views.sql        Multica 库只读视图
deploy/nginx-console-location.conf  主站 nginx 挂载 /console/ 的配置片段
Dockerfile              multi-stage 构建
docker-compose.yml      部署编排（接入 multica_default 网络）
```

## 数据库准备

在 Multica 的 PostgreSQL 中执行 `deploy/views.sql`（需要以 `multica` 角色执行），然后创建两个角色与独立数据库：

```sql
CREATE ROLE console_ro LOGIN PASSWORD '<readonly-password>';
CREATE ROLE console_app LOGIN PASSWORD '<app-password>';
CREATE DATABASE multica_console OWNER console_app;
\c multica
GRANT USAGE ON SCHEMA console_ro TO console_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA console_ro TO console_ro;
```

`console_ro` 只被授予 `console_ro` schema 的 USAGE 与视图 SELECT，不能访问 `public` 下的业务表。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | 控制台自身数据库连接串（`console_app` → `multica_console`） |
| `READONLY_DATABASE_URL` | Multica 只读连接串（`console_ro` → `multica`） |
| `INITIAL_ADMIN_USER` | 首次启动创建的管理员用户名，默认 `admin` |
| `INITIAL_ADMIN_PASSWORD` | 首次启动创建的管理员密码（至少 8 位） |
| `COOKIE_SECURE` | 是否仅 HTTPS 发送会话 Cookie，默认 `true` |
| `COOKIE_PATH` | 会话 Cookie 作用路径，默认 `/`；挂载 `/console/` 时设为 `/console` |
| `MULTICA_VERSION` | 页面上展示的 Multica 版本号，默认 `v0.17.0` |
| `PORT` | 监听端口，默认 `8092` |

## 构建与部署

```bash
cp .env.example .env   # 填写数据库连接串与初始管理员密码
docker compose --env-file .env up -d --build
```

容器监听 `127.0.0.1:8092`，通过主站 nginx 的 `/console/` location 暴露为 `https://multica.i94m.com/console/`（配置片段见 `deploy/nginx-console-location.conf`，`.env` 中设置 `COOKIE_PATH=/console`）。

## 本地开发

```bash
cd web && npm install && npm run dev
# 后端
go run ./server
```

## 说明与边界

- 本控制台为只读系统，不提供修改 Multica 工作区、用户、Agent 或 Skill 的操作。
- 读取层通过视图隔离，Multica 升级后如有表结构变更，仅需检查/更新 `deploy/views.sql`。
- 成本估算优先使用 Provider 上报值 `cost_usd_ticks`，否则使用 Multica 公开价目表；订阅套餐模型可能无公开价格，会在界面标注为未定价。

## 部署手册

完整的跨服务器部署步骤见 [`DEPLOYMENT.md`](./DEPLOYMENT.md)。
