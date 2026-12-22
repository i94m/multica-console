# Multica Console

独立部署的 Multica 只读管理控制台，用于管理部署在服务器上的 `multica.i94m.com` 实例。
访问入口：**https://multica.i94m.com/console/**（由主站 nginx 反代到控制台容器，前端 base path 为 `/console/`）。

- 独立账号体系（用户名 + 密码 + 会话 Cookie），与 Multica 登录完全分离
- 通过只读数据库角色 `console_ro` + curated views 读取 Multica 数据，不修改主站数据
- 独立控制台数据库 `multica_console` 保存管理员、会话与审计日志
- 前端：React + Vite + Tailwind + **shadcn/ui（Radix UI 原语）** 组件（Select / Dialog / DropdownMenu / Tabs / Input / Button / Label / Alert / Avatar 等）；后端：Go 单二进制（内嵌前端资源）
- 功能：数据概览、用量分析（含客户端活跃）、排行榜（工作区/用户/Agent/Skill/模型/项目）、工作区、用户、Agent、Skill、运行时
- 排行榜时间范围：默认「近 7 天」，可一键切换「近 1 个月」「全部」三档 Tab
- 数据概览默认展示近 7 天，可在右上角下拉切换 7/14/30/90/180 天
- 镜像：GitHub Actions 自动构建多架构镜像并推送到 GHCR，可直接 `docker compose` 拉取部署

## 目录结构

```
.github/workflows/publish-ghcr.yml   GitHub Actions：构建并推送 GHCR 镜像
server/                 Go 后端（API + 内嵌前端）
  pricing/              Multica 模型价目表（用于成本估算）
  webdist/              前端构建产物占位（Docker 构建时覆盖）
web/                    React 前端源码
deploy/views.sql        Multica 库只读视图
deploy/nginx-console-location.conf  主站 nginx 挂载 /console/ 的配置片段
Dockerfile              multi-stage 构建（支持 linux/amd64、linux/arm64）
docker-compose.yml      部署编排：拉取 ghcr.io/i94m/multica-console 镜像
docker-compose.build.yml  本地源码构建覆盖文件（可选）
```

## 数据库准备

1. 先在 Multica 的 PostgreSQL 中创建角色与独立数据库；
2. 再以拥有 Multica 业务表的角色执行 `deploy/views.sql`（脚本会给 `console_ro` 授权视图 SELECT）。

```sql
CREATE ROLE console_ro LOGIN PASSWORD '<readonly-password>';
CREATE ROLE console_app LOGIN PASSWORD '<app-password>';
CREATE DATABASE multica_console OWNER console_app;
-- 可选：仅当需要「删除已归档 Agent」功能时创建
CREATE ROLE console_rw LOGIN PASSWORD '<write-password>';
GRANT USAGE ON SCHEMA public TO console_rw;
GRANT SELECT, DELETE ON TABLE public.agent TO console_rw;
```

```bash
docker exec -i multica-postgres-1 psql -U multica -d multica -v ON_ERROR_STOP=1 < deploy/views.sql
```

`console_ro` 只被授予 `console_ro` schema 的 USAGE 与视图 SELECT，不能访问 `public` 下的业务表。`console_rw` 仅用于删除已归档 Agent，只授予 `public.agent` 的 SELECT、DELETE 权限；不配置 `WRITE_DATABASE_URL` 时删除功能自动禁用。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `APP_DATABASE_URL` | 控制台自身数据库连接串（`console_app` → `multica_console`） |
| `READONLY_DATABASE_URL` | Multica 只读连接串（`console_ro` → `multica`） |
| `WRITE_DATABASE_URL` | 可选：Multica 可写连接串（`console_rw` → `multica`，仅用于删除已归档 Agent；不配置则禁用删除） |
| `INITIAL_ADMIN_USER` | 首次启动创建的管理员用户名，默认 `admin` |
| `INITIAL_ADMIN_PASSWORD` | 首次启动创建的管理员密码（至少 8 位） |
| `COOKIE_SECURE` | 是否仅 HTTPS 发送会话 Cookie，默认 `true` |
| `COOKIE_PATH` | 会话 Cookie 作用路径，默认 `/`；挂载 `/console/` 时设为 `/console` |
| `MULTICA_VERSION` | 页面上展示的 Multica 版本号，默认 `v0.17.0` |
| `CONSOLE_IMAGE_TAG` | GHCR 镜像标签，默认 `latest`；也可固定为 `sha-xxxxxxx` 或版本号 |
| `NPM_REGISTRY` / `GOPROXY` | 仅在本地源码构建（`docker-compose.build.yml`）时使用的构建源 |
| `PORT` | 容器内监听端口，默认 `8092` |

## 部署（GHCR 镜像，推荐）

```bash
cp .env.example .env   # 填写数据库连接串、初始管理员密码、COOKIE_PATH 等
docker compose --env-file .env pull
docker compose --env-file .env up -d
```

`docker-compose.yml` 使用 `ghcr.io/i94m/multica-console:${CONSOLE_IMAGE_TAG:-latest}`，`pull_policy: always`，无需本机克隆源码构建。容器监听 `127.0.0.1:8092`，通过主站 nginx 的 `/console/` location 暴露为 `https://multica.i94m.com/console/`（配置片段见 `deploy/nginx-console-location.conf`，`.env` 中设置 `COOKIE_PATH=/console`）。

### 本地从源码构建

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml --env-file .env up -d --build
```

### 镜像发布（GitHub Actions）

`.github/workflows/publish-ghcr.yml` 仅在推送 `v*` tag 时触发，构建 `linux/amd64` + `linux/arm64` 并推送到 GHCR。

生成的镜像标签：`latest`、`sha-<短提交>`、`vX.Y.Z` / `X.Y.Z` / `X.Y`。部署时可通过 `CONSOLE_IMAGE_TAG=sha-xxxxxxx` 或版本号固定版本。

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
