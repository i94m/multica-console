# Multica Console 部署手册

本文档用于把只读管理控制台 **multica-console** 部署到另一套自建 Multica 实例所在服务器。按顺序执行即可，全程不需要修改 Multica 源码或它现有的容器。

- 代码仓库：`git@github.com:i94m/multica-console.git`（`main` 分支）
- 技术栈：Go 单二进制（内嵌前端） + React/Vite + Tailwind，独立鉴权与独立元数据库
- 访问方式：推荐挂载到现有 Multica 域名的 `/console/` 路径下，例如 `https://multica.example.com/console/`
- 兼容基线：Multica self-host `v0.17.0`（其他版本见「Multica 升级与兼容性」）

---

## 1. 架构总览

```
浏览器
  │  HTTPS
  ▼
主机 nginx（复用 Multica 域名 + 证书）
  │  location /console/  → 去掉 /console 前缀反向代理
  ▼
multica-console 容器（127.0.0.1:8092，Go API + 内嵌 React SPA）
  ├─ 控制台元数据库：PostgreSQL database `multica_console`
  │    管理员账号、会话、审计日志
  ├─ 只读连接：Multica 库角色 `console_ro`
  │    仅能 SELECT `console_ro` schema 下的视图（敏感列已剔除）
  └─ 前端静态资源与 /console/api/* 由同一个 Go 进程提供
```

控制台是**纯只读系统**：

- 不提供修改 Multica 工作区、用户、Agent、Skill 或任务的操作；
- 不写入 Multica 业务表，只读角色甚至没有 `public` schema 的访问权限；
- 不需要挂载 Docker socket，也不需要新增 Redis / 第二个 PostgreSQL 容器。

当前线上参考实例：`https://multica.i94m.com/console/`（Multica `v0.17.0`，控制台 `main` 分支 `1b19f62`）。

---

## 2. 前置条件

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Linux（已在 Ubuntu 24.04 验证） |
| 容器运行时 | Docker 24+，Docker Compose v2（`docker compose` 子命令） |
| 现有服务 | 已运行自建 Multica（至少有 PostgreSQL 与 backend；默认 compose 项目名 `multica`） |
| 数据库 | 可访问 Multica 使用的 PostgreSQL；控制台复用同一个 PG 实例，不新增 PG 容器 |
| 反向代理 | 主机已有 nginx + HTTPS 证书（推荐）；或自备其他反代 |
| 服务器资源 | 额外常驻内存约 5–30 MB、磁盘约 200 MB（仅控制台自身） |
| 网络 | 部署需要能访问 `ghcr.io` 拉取镜像；仅本地源码构建时才需要访问 npm / Go module 源（国内可配镜像源） |
| GHCR 镜像 | 默认使用 `ghcr.io/i94m/multica-console:latest`（GitHub Actions 自动构建，支持 amd64/arm64） |

下文命令中的名称以 Multica 默认 self-host 部署为例：

```bash
PG_CONTAINER=multica-postgres-1     # Multica 的 PostgreSQL 容器名
PG_USER=multica                     # Multica 的 PostgreSQL 超级用户（compose 的 POSTGRES_USER）
PG_DB=multica                       # Multica 的数据库名（compose 的 POSTGRES_DB）
CONSOLE_DB=multica_console          # 新建的控制台元数据库
```

如果目标环境名称不同，用 `docker ps` 和 `/opt/multica/.env` 确认后替换。

---

## 3. 准备数据库

> 顺序很重要：**先创建角色**，再执行 `deploy/views.sql`，因为视图脚本最后会把视图 SELECT 权限授予 `console_ro`。

### 3.1 生成密码

推荐使用纯字母数字密码，避免 URL 编码问题：

```bash
openssl rand -hex 24   # 控制台只读角色 console_ro 的密码
openssl rand -hex 24   # 控制台元数据角色 console_app 的密码
openssl rand -base64 24 | tr -d '/+='   # 控制台初始管理员密码
```

记下这三个值，后面分别填入 `.env`。如果密码包含 `@ : / # ? %` 等字符，写入连接串时必须做 URL 编码。

### 3.2 创建角色与元数据库

在 Multica 的 PostgreSQL 容器里执行（使用拥有建库/建角色权限的 `POSTGRES_USER`）：

```bash
docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d postgres <<'SQL'
CREATE ROLE console_ro LOGIN PASSWORD 'REPLACE_RO_PASSWORD';
CREATE ROLE console_app LOGIN PASSWORD 'REPLACE_APP_PASSWORD';
CREATE DATABASE multica_console OWNER console_app;
-- 可选：仅当需要「删除已归档 Agent」功能时创建
CREATE ROLE console_rw LOGIN PASSWORD 'REPLACE_RW_PASSWORD';
GRANT USAGE ON SCHEMA public TO console_rw;
GRANT SELECT, DELETE ON TABLE public.agent TO console_rw;
SQL
```

如果角色或库已存在，可改用：

```sql
ALTER ROLE console_ro WITH LOGIN PASSWORD 'REPLACE_RO_PASSWORD';
ALTER ROLE console_app WITH LOGIN PASSWORD 'REPLACE_APP_PASSWORD';
-- 库已存在则跳过 CREATE DATABASE
```

说明：

- `console_ro`：给控制台读 Multica 数据用，后续只授予 `console_ro` schema 的 USAGE + 视图 SELECT。
- `console_app`：`multica_console` 数据库的 owner；控制台启动时会自动在该库创建 `admin_user` / `session` / `audit_log` 三张表。
- `console_rw`（可选）：仅用于删除已归档 Agent，只授予 `public.agent` 的 SELECT、DELETE 权限；不配置 `WRITE_DATABASE_URL` 时删除功能禁用。
- 不需要改 Multica 原来的数据库 owner。

### 3.3 创建只读视图

在仓库目录中执行（`deploy/views.sql` 是幂等的，可重复执行）：

```bash
cd /opt/multica-console/repo
docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -v ON_ERROR_STOP=1 < deploy/views.sql
```

看到一系列 `CREATE VIEW` / `GRANT` 且无报错即可。脚本会：

1. 创建 schema `console_ro`；
2. 创建只读视图（工作区、用户、成员、Agent、Skill、Skill 文件、Agent-Skill 关系、Runtime、用量事件、任务、Issue、项目、评论、文档、对话、附件、活动日志、客户端活跃、滚动汇总状态等）；
3. 撤销 PUBLIC 的访问权限；
4. 撤销 `console_ro` 对 `public` schema 的访问权限，并授予 `console_ro` 对视图的 SELECT 权限；
5. 设置该 schema 下未来新增表的默认权限。

### 3.4 验证只读权限

```bash
# 1) 只读角色应能读取视图（应输出数字）
docker exec -e PGPASSWORD='REPLACE_RO_PASSWORD' "$PG_CONTAINER" \
  psql -h 127.0.0.1 -U console_ro -d "$PG_DB" \
  -c "SELECT count(*) FROM console_ro.workspaces;"

# 2) 只读角色必须不能读取业务原表（应报 permission denied）
docker exec -e PGPASSWORD='REPLACE_RO_PASSWORD' "$PG_CONTAINER" \
  psql -h 127.0.0.1 -U console_ro -d "$PG_DB" \
  -c 'SELECT count(*) FROM public."user";'

# 3) 应用角色应能连接控制台元数据库（应输出数字 1）
docker exec -e PGPASSWORD='REPLACE_APP_PASSWORD' "$PG_CONTAINER" \
  psql -h 127.0.0.1 -U console_app -d "$CONSOLE_DB" -c "SELECT 1;"
```

第 2 条如果成功了，说明权限过大，检查是否漏执行 `deploy/views.sql` 末尾的 `REVOKE ALL ON SCHEMA public FROM console_ro` 与 `REVOKE ALL ON ALL TABLES IN SCHEMA console_ro FROM PUBLIC`。

---

## 4. 获取代码并配置环境变量

```bash
sudo mkdir -p /opt/multica-console
cd /opt/multica-console
git clone git@github.com:i94m/multica-console.git repo
cp repo/.env.example .env
chmod 600 .env
```

编辑 `/opt/multica-console/.env`：

```dotenv
# 控制台自己的元数据库（console_app → multica_console）
APP_DATABASE_URL=postgres://console_app:REPLACE_APP_PASSWORD@postgres:5432/multica_console?sslmode=disable

# Multica 只读连接（console_ro → multica）
READONLY_DATABASE_URL=postgres://console_ro:REPLACE_RO_PASSWORD@postgres:5432/multica?sslmode=disable

# 可选：Multica 可写连接（console_rw → multica，仅用于删除已归档 Agent；留空则禁用删除）
WRITE_DATABASE_URL=postgres://console_rw:REPLACE_RW_PASSWORD@postgres:5432/multica?sslmode=disable

# 至少 8 位，建议 20 位以上随机串
INITIAL_ADMIN_USER=admin
INITIAL_ADMIN_PASSWORD=REPLACE_WITH_STRONG_ADMIN_PASSWORD

# 生产环境必须为 true，仅允许 HTTPS 发送会话 Cookie
COOKIE_SECURE=true

# 控制台挂载在 /console/ 下时设为 /console；独立子域名根路径部署时改为 /
COOKIE_PATH=/console

# 仅页面展示用，Multica 升级后手动同步为实际版本
MULTICA_VERSION=v0.17.0

# GHCR 镜像标签：latest / sha-xxxxxxx / v0.1.0；生产可固定为某次提交的 sha
CONSOLE_IMAGE_TAG=latest

# 以下仅本地源码构建（docker-compose.build.yml）时使用；国内服务器可换成镜像源
NPM_REGISTRY=https://registry.npmjs.org
GOPROXY=https://proxy.golang.org,direct
```

说明：

- 连接串里的 `postgres` 是**控制台容器所在 Docker 网络内**的 PostgreSQL 主机名，通常等于 Multica compose 里的服务名/网络别名。
- 如果 Multica 的 PostgreSQL 网络别名不是 `postgres`，改成实际可达的名字（如 `multica-postgres-1`），或后面在 compose 中加 `extra_hosts`。
- `INITIAL_ADMIN_USER` / `INITIAL_ADMIN_PASSWORD` 只在控制台元数据库里还没有任何管理员时生效；首次启动后修改环境变量不会自动改密码，需在 UI 修改（或按「重置管理员」操作）。
- `.env` 包含数据库密码与初始管理员密码，权限应为 `600`，不要提交到仓库。

---

## 5. 对接 Multica 的 Docker 网络

控制台容器监听 `127.0.0.1:8092`，运行时需要能连到 Multica 的 PostgreSQL，因此默认加入名为 `multica_default` 的外部网络。

先确认目标环境的实际网络名与 PostgreSQL 别名：

```bash
docker inspect "$PG_CONTAINER" \
  --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} | aliases={{$v.Aliases}}{{"\n"}}{{end}}'
```

如果网络名不是 `multica_default`，修改 `repo/docker-compose.yml` 末尾：

```yaml
networks:
  multica_default:
    name: <上面查到的实际网络名>
    external: true
```

如果 PostgreSQL 在网络中有别名 `postgres`，`.env` 连接串保持 `@postgres:5432` 即可；否则把 `.env` 中的主机改为容器名/别名。

> 不需要修改 Multica 的 compose 文件，也不需要重启 Multica。

---

## 6. 拉取镜像并启动控制台

控制台镜像由 GitHub Actions 自动构建并推送到 GHCR，目标服务器不需要安装 Go/Node，也不需要本地编译：

```bash
cd /opt/multica-console/repo
docker compose --env-file /opt/multica-console/.env pull
docker compose --env-file /opt/multica-console/.env up -d
```

- 镜像：`ghcr.io/i94m/multica-console:${CONSOLE_IMAGE_TAG:-latest}`，同时支持 `linux/amd64` 与 `linux/arm64`。
- `docker-compose.yml` 中 `pull_policy: always`，直接执行 `up -d` 也会自动拉取最新镜像。
- 如果 GHCR 包在目标网络拉取失败（例如 fork 后包被设为私有），先在服务器登录：`echo <GHCR_TOKEN> | docker login ghcr.io -u <github-user> --password-stdin`，或把该 package 的可见性改为 public。
- 容器内以非 root 用户（uid 10001）运行，`alpine` 基础镜像，已内置 ca-certificates 与 tzdata。

### 6.1 镜像构建 workflow 说明

仓库内的 `.github/workflows/publish-ghcr.yml`：

- 触发时机：仅推送 `v*` tag 时触发，构建 `linux/amd64` + `linux/arm64` 并推送到 GHCR。
- 构建架构：`linux/amd64,linux/arm64`（通过 QEMU + Buildx）。
- 推送标签：`latest`、`sha-<短提交>`、`vX.Y.Z` / `X.Y.Z` / `X.Y`。
- 权限使用内置 `GITHUB_TOKEN`（`packages: write`），无需额外配置 Secret。

### 6.2 本地从源码构建（可选，不使用 GHCR 镜像时）

```bash
cd /opt/multica-console/repo
docker compose -f docker-compose.yml -f docker-compose.build.yml \
  --env-file /opt/multica-console/.env up -d --build
```

源码构建会依次下载 npm 依赖、构建前端、编译 Go 单二进制、打包运行镜像。国内服务器可在 `.env` 设置 `NPM_REGISTRY` / `GOPROXY` 镜像源。构建失败/无外网时优先使用 6 节的 GHCR 镜像部署。

检查启动状态：

```bash
docker compose --env-file /opt/multica-console/.env ps
docker logs --tail 80 multica-console
curl -fsS http://127.0.0.1:8092/api/health
```

正常输出应包含：

- 容器状态 `Up ... (healthy)`；
- 首次启动日志出现 `bootstrap admin created` 与 `multica-console listening`；
- `/api/health` 返回 `{"status":"ok","time":"..."}`。

如果日志出现 `INITIAL_ADMIN_PASSWORD is required when no admin exists`，说明 `.env` 没填初始密码；补上后重新执行 `up -d`。

---

## 7. 通过 nginx 暴露访问

### 7.1 推荐：挂到 Multica 既有域名的 `/console/`

在 Multica 现有域名的 **443 server 块**（已有 SSL 证书的那个）中加入以下配置（仓库内为 `deploy/nginx-console-location.conf`）：

```nginx
# Multica Console — 独立只读控制台
location = /console {
    return 301 /console/;
}

location /console/ {
    # 末尾斜杠会把 /console/ 前缀去掉再转发给控制台后端
    proxy_pass http://127.0.0.1:8092/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
    access_log /var/log/nginx/multica-console.access.log;
    error_log  /var/log/nginx/multica-console.error.log;
}
```

然后：

```bash
nginx -t && systemctl reload nginx
```

验证（把域名换成实际 Multica 域名）：

```bash
curl -sSI https://multica.example.com/console | head -1        # 301 -> /console/
curl -fsS https://multica.example.com/console/api/health       # {"status":"ok",...}
curl -fsS https://multica.example.com/console/ | grep '/console/assets/' | head -2
```

浏览器访问：`https://multica.example.com/console/`。

要点：

- `proxy_pass` 末尾的 `/` 不能省，否则 `/console` 前缀会被原样带到后端，导致 404。
- 不要加 `proxy_redirect off` 之类的干扰；登录、静态资源、SPA 深链都在 `/console` 前缀内完成。
- `.env` 中对应设置 `COOKIE_PATH=/console`。
- 主站原有 `location /` 与 `/api/*` 不需要改动。

### 7.2 可选：独立子域名或不同路径

当前仓库构建默认把前端 base path 设为 `/console/`（见 `web/vite.config.ts`）。如果要部署到：

- 独立子域名根路径（如 `https://console.example.com/`），或
- 其他路径（如 `/ops/`），

需要同步改三处后重新构建：

1. `web/vite.config.ts` 的 `base` 改为 `"/"` 或 `"/ops/"`；
2. nginx 增加对应的独立 `server` 块（或 `location /ops/`），`proxy_pass http://127.0.0.1:8092/` 同样保留末尾斜杠；
3. `.env` 的 `COOKIE_PATH` 改为 `/` 或 `/ops`；前端路由与 `/api` 请求前缀会跟随 `import.meta.env.BASE_URL` 自动变化。

独立子域名需要单独解析 DNS 并申请证书（如 `certbot --nginx -d console.example.com`）。

### 7.3 可选：限制访问来源

控制台目前是单管理员鉴权。若只从固定 IP 访问，可在 nginx 的 `location /console/` 里追加：

```nginx
allow 203.0.113.10;
deny  all;
```

---

## 8. 首次登录与账号安全

1. 打开 `https://<multica-domain>/console/`；
2. 使用 `.env` 中的 `INITIAL_ADMIN_USER` / `INITIAL_ADMIN_PASSWORD` 登录；
3. 登录后点右上角用户名 → **修改密码**，换成新的强密码；
4. 登录态是独立的 `mc_session` Cookie（HttpOnly + Secure + SameSite=Lax），作用域由 `COOKIE_PATH` 控制，不共享 Multica 的登录态；
5. 登录接口带每 IP 限流（10 分钟窗口内最多 20 次尝试），所有登录、改密、退出都会写入 `multica_console.audit_log`。

---

## 9. 部署验收清单

- [ ] `docker compose ... ps` 显示 `multica-console` 为 `healthy`
- [ ] 容器镜像来自 `ghcr.io/i94m/multica-console:<CONSOLE_IMAGE_TAG>`（`docker inspect` 可查）
- [ ] `curl http://127.0.0.1:8092/api/health` 返回 `status: ok`
- [ ] `https://<domain>/console` 301 到 `/console/`，页面正常渲染
- [ ] `/console/api/health` 正常，静态资源路径为 `/console/assets/...`
- [ ] 管理员可登录，顶部导航 7 个页面（概览 / 用量 / 工作区 / 用户 / Agent / Skill / 运行时）均能加载数据
- [ ] 刷新详情页深链（如 `/console/agents/<id>`）不会 404
- [ ] 退出登录后再次访问会回到登录页
- [ ] 主站 `https://<domain>/` 与原 `/api/*` 正常，未受影响
- [ ] 用 `console_ro` 访问 `public."user"` 被拒绝
- [ ] 浏览器 Cookie 中 `mc_session` 的 Path 与 `COOKIE_PATH` 一致，且为 Secure
- [ ] `.env` 权限为 `600`，未被提交到仓库

---

## 10. 日常运维

### 10.1 升级控制台

```bash
cd /opt/multica-console/repo
git pull --ff-only origin main
docker compose --env-file /opt/multica-console/.env pull
docker compose --env-file /opt/multica-console/.env up -d
curl -fsS http://127.0.0.1:8092/api/health
```

- 默认跟踪 `latest`；生产环境建议在 `.env` 将 `CONSOLE_IMAGE_TAG` 固定为某个 `sha-xxxxxxx` 或版本号，确认新版本后再修改并重新 `up -d`。
- 如果服务器使用本地源码构建，则上述命令改为：`docker compose -f docker-compose.yml -f docker-compose.build.yml --env-file /opt/multica-console/.env up -d --build`。
- 控制台升级独立于 Multica，不需要动 Multica 容器。

### 10.2 Multica 升级后的兼容性检查

控制台通过 `deploy/views.sql` 中的视图读取 Multica 表结构（基于 Multica `v0.17.0`）。升级 Multica 后建议执行：

```bash
cd /opt/multica-console/repo
docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -v ON_ERROR_STOP=1 < deploy/views.sql
docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -c "
  SELECT count(*) FROM console_ro.workspaces;
  SELECT count(*) FROM console_ro.usage_events;
  SELECT count(*) FROM console_ro.tasks;
"
```

- 如果 `views.sql` 可重新执行且查询正常：无需其他操作；可选把 `.env` 的 `MULTICA_VERSION` 改成新版本号并重新 `up -d`（仅页面显示用）。
- 如果报 `column ... does not exist`：说明上游改表了。按新表结构更新 `deploy/views.sql` 对应视图；若列类型/顺序变化导致 `CREATE OR REPLACE VIEW` 失败，先 `DROP SCHEMA console_ro CASCADE;` 再重新执行完整的 `deploy/views.sql`，然后刷新控制台页面。
- 视图依赖的主要原表：`workspace`、`user`、`member`、`agent`、`agent_runtime`、`skill`、`skill_file`、`skill_version`、`agent_skill`、`project`、`issue`、`issue_status`、`comment`、`doc`、`chat_session`、`chat_message`、`attachment`、`activity_log`、`agent_task_queue`、`task_usage`、`task_usage_hourly_rollup_state`、`client_usage_daily`。旧版本 Multica 若缺少其中某些表（例如 `client_usage_daily`），需要先在 `views.sql` 中删掉对应视图再部署。

### 10.3 日志与进程

```bash
docker logs -f multica-console                         # 应用日志（API 请求、错误）
docker logs --tail 100 multica-console
tail -f /var/log/nginx/multica-console.access.log      # nginx 访问日志
tail -f /var/log/nginx/multica-console.error.log
```

常用操作：

```bash
cd /opt/multica-console/repo
docker compose --env-file /opt/multica-console/.env restart console
docker compose --env-file /opt/multica-console/.env down      # 停止并删除容器；外部网络与数据不受影响
```

### 10.4 备份

控制台自身的数据只有 `multica_console` 库（管理员、会话、审计日志），体积很小：

```bash
mkdir -p /opt/backup
docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -Fc "$CONSOLE_DB" \
  > "/opt/backup/multica-console-$(date +%F).dump"
```

另需妥善备份 `/opt/multica-console/.env`（加密保存或密码管理器）。Multica 主库、只读视图脚本与业务数据由 Multica 自己的备份策略负责。

恢复示例（先停控制台，再恢复后启动）：

```bash
cd /opt/multica-console/repo
docker compose --env-file /opt/multica-console/.env stop console
docker exec -i "$PG_CONTAINER" pg_restore -U "$PG_USER" -d "$CONSOLE_DB" --clean --if-exists < /opt/backup/multica-console-YYYY-MM-DD.dump
docker compose --env-file /opt/multica-console/.env start console
```

### 10.5 重置管理员密码（忘记密码时）

正常请用右上角菜单修改密码。若确实无法登录：

```bash
# 1) 修改 /opt/multica-console/.env 中的 INITIAL_ADMIN_PASSWORD 为新密码
# 2) 清空管理员表（会级联清掉所有登录会话，审计日志保留）
docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d "$CONSOLE_DB" \
  -c 'TRUNCATE admin_user CASCADE;'
# 3) 重新创建容器以应用新环境变量（首次启动会按 .env 重建唯一管理员）
cd /opt/multica-console/repo
docker compose --env-file /opt/multica-console/.env up -d --force-recreate
docker logs --tail 30 multica-console
```

---

## 11. 常见问题排查

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `docker compose up` 报 `network multica_default declared as external, but could not be found` | Multica compose 项目名/网络名不同 | 用第 5 节命令查实际网络名，改 `docker-compose.yml` 的 `networks.multica_default.name` |
| 容器反复重启 / `connection refused` 连数据库 | `.env` 中数据库主机名、密码或库名不对；或没加入 Multica 网络 | 看 `docker logs multica-console`；确认容器在网络内可解析 `postgres`；检查角色密码与 URL 编码 |
| `database "multica_console" does not exist` | 第 3.2 步未建库，或连到了错误的库 | 重新创建 `multica_console` 并确保 owner 为 `console_app` |
| `permission denied for schema console_ro` / `relation ... does not exist` | 视图脚本未执行，或先执行视图脚本后建角色 | 先确保 `console_ro` 存在，再重新执行 `deploy/views.sql` |
| `CREATE DATABASE ... collation version mismatch` 报错 | PG 集群模板库 collation 版本较旧 | 以超级用户执行 `ALTER DATABASE template1 REFRESH COLLATION VERSION;`（以及 `postgres`、`multica`）后重新建库 |
| `/console/` 显示 404、或跳到了 Multica 前端/308 重定向 | nginx 没加 `/console/` location，或加在了 80 server 块，或没 reload | 确认加在 443 server 块；`nginx -t && systemctl reload nginx`；确认 `proxy_pass http://127.0.0.1:8092/;` 末尾有 `/` |
| 页面白屏 / `/assets/...` 404 | 前端 base path 与访问路径不一致 | 当前代码 base 固定为 `/console/`；若改挂载路径，同时修改 `web/vite.config.ts` 的 `base` 与 nginx location 并重新构建 |
| 登录成功但刷新后又回登录页 / Cookie 不生效 | 通过 HTTP 访问但 `COOKIE_SECURE=true`；或 `COOKIE_PATH` 与访问路径不一致；或浏览器里有旧路径 Cookie | 用 HTTPS 访问；确认 `COOKIE_PATH`（`/console` 或 `/`）与挂载路径一致；清除该域名 Cookie 后重试 |
| 登录提示「用户名或密码错误」 | 初始密码只在首次空库启动时写入；后来改过 `.env` 不会生效 | 用首次密码，或按 10.5 重置管理员 |
| 登录返回 429「登录尝试过于频繁」 | 触发每 IP 登录限流（10 分钟 20 次） | 等待窗口过期，或重启 `console` 容器清空内存计数器 |
| 页面指标全是 0 或图表空 | Multica 没有用量数据，或 `MULTICA_VERSION` 只是展示项 | 确认 `console_ro.usage_events` / `console_ro.tasks` 有数据；版本号只影响页面展示 |
| `pull access denied` / `unauthorized` / `manifest unknown` | GHCR 包为私有且未登录，或 `CONSOLE_IMAGE_TAG` 写错 | 执行 `docker login ghcr.io`，或把包设为 public；核对 `.env` 中 `CONSOLE_IMAGE_TAG`（默认 `latest`） |
| `dial tcp ... registry-1.docker.io` 超时 | 无法直连 Docker Hub / GHCR | 配置 Docker daemon 镜像加速或 HTTP 代理；GHCR 需能访问 `ghcr.io` |
| 本地源码构建卡住 / 下载依赖超时 | 服务器无法直连 npm / proxy.golang.org | 优先改用 GHCR 镜像；或在 `.env` 设置 `NPM_REGISTRY` 与 `GOPROXY`（如腾讯云镜像源）后重试 6.2 的构建命令 |
| 镜像构建后页面仍是旧版 | 本地还缓存旧 tag，或部署未拉新镜像 | `docker compose ... pull` 后 `up -d`；确认 `.env` 或 `CONSOLE_IMAGE_TAG` 指向新 tag；`docker inspect multica-console --format '{{.Config.Image}}'` |
| API 返回 `401 未登录` | Cookie 过期（7 天）或改密后其他会话失效 | 重新登录即可 |

---

## 12. 数据与只读视图说明

`deploy/views.sql` 创建的 schema `console_ro` 包含以下视图（只读）：

| 视图 | 用途 |
| --- | --- |
| `workspaces` | 工作区列表及成员/Agent/Skill/Issue/项目/Runtime 汇总 |
| `users` | 用户资料、最近活跃、客户端版本与 OS |
| `members` | 工作区成员与角色 |
| `agents` | Agent 状态、所属工作区、绑定 Runtime、模型、可见性 |
| `skills` | Skill 主信息、内容、创建者、文件/绑定 Agent 数 |
| `skill_files` | Skill 附加文件内容 |
| `agent_skills` | Agent 与 Skill 的绑定关系、启用状态 |
| `runtimes` | Runtime 节点状态、Provider、设备、心跳 |
| `usage_hourly` | `task_usage_hourly` 原始小时汇总（保留兼容） |
| `usage_events` | 基于 `task_usage` 的任务级用量明细（Token / 成本 / 模型 / Agent / 工作区 / 用户 / 项目），看板与排行榜使用该视图以保证数据完整 |
| `tasks` | `agent_task_queue` 任务记录与耗时 |
| `issues` | Issue 编号、状态、状态分类、优先级、项目等 |
| `projects` | 项目列表及 Issue 数 / 已完成 Issue 数 |
| `comments` | 评论作者、Issue、时间、解决状态（不含正文） |
| `docs` | 文档标题、创建者、版本数、时间（不含正文） |
| `chat_sessions` | Agent 对话会话、创建者、消息数（不含路径与内容） |
| `attachments` | 附件元信息与大小（不含 URL） |
| `activity_log` | 活动日志动作、操作者、时间（不含 details） |
| `task_usage` | `task_usage` 按任务关联用户/工作区/Agent 的用量明细（含发起人归因） |
| `client_usage_daily` | Web/Desktop 客户端日活跃、版本、OS |
| `rollup_state` | 用量小时汇总任务水位，用于概览页健康状态 |

**有意排除的敏感数据**：`personal_access_token` / `daemon_token` 等凭据、`agent.custom_env` / `mcp_config` 等配置、集成安装 token 与密钥、用户密码/验证码相关字段等。`console_ro` 角色没有 `public` schema 的访问权限，只能通过这些视图读取。

---

## 13. 项目文件清单

```
multica-console/
├─ .github/workflows/publish-ghcr.yml # GitHub Actions：多架构构建并推送 GHCR
├─ DEPLOYMENT.md                     # 本部署手册
├─ README.md                         # 项目简介与开发说明
├─ Dockerfile                        # 多阶段构建：npm 构建前端 → Go 编译单二进制 → alpine 运行
├─ .dockerignore                     # 构建上下文排除 node_modules / dist / .env 等
├─ docker-compose.yml                # 部署编排：拉取 ghcr.io/i94m/multica-console 镜像，仅监听 127.0.0.1:8092
├─ docker-compose.build.yml          # 本地源码构建覆盖文件（可选）
├─ .env.example                      # 环境变量模板（复制为 .env 后填入真实值）
├─ deploy/
│  ├─ views.sql                      # Multica 库只读角色视图与权限（幂等）
│  └─ nginx-console-location.conf    # 主站 nginx 挂载 /console/ 的配置片段
├─ server/                           # Go 后端（API、鉴权、只读查询）
│  ├─ main.go / auth.go / helpers.go
│  ├─ api_overview.go / api_usage.go / api_resources.go
│  ├─ pricing/pricing.go             # 公开模型价目表（成本估算）
│  └─ webdist/                       # 前端构建产物占位（Docker 构建时覆盖）
└─ web/                              # React + Vite + Tailwind 前端源码
   ├─ vite.config.ts                 # base: "/console/"
   └─ src/                           # 页面、组件、API 封装
```

---

## 14. 安全基线

- `.env` 等含密码文件权限设为 `600`，不要提交到 Git 或在群聊/工单暴露。
- 生产环境 `COOKIE_SECURE=true`，只通过 HTTPS 访问；不要为了内网调试长期设为 `false`。
- 控制台仅监听 `127.0.0.1:8092`，不要把它改成 `0.0.0.0` 直接暴露公网，统一走 nginx 443。
- 控制台不挂载 Docker socket，不使用宿主机网络；容器以非 root 用户（uid 10001）运行，内存限制 256 MB。
- 如需更强访问控制，在 nginx `location /console/` 增加 IP 白名单，或外层加一层 Basic Auth / VPN。
- 只读角色 `console_ro` 权限已最小化；不要给它额外 `GRANT` 到 `public` 或业务表。
- 管理员账号独立于 Multica 账号；建议使用长随机密码，并定期轮换 `.env` 中数据库角色密码（轮换后同步更新 `.env` 并 `up -d`）。
