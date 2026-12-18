# GXU 法治 AI 后端

Web、H5 和 App 使用同一套接口。注册时填写邮箱、密码和邮件验证码。注册成功后直接进入首页。以后登录只需要邮箱和密码。

原来用验证码登录的账号可以在「注册」页使用原邮箱验证一次并设置密码。账号编号和原有数据保留，旧会话失效。已设密码的账号不能重复注册或通过注册覆盖密码。

## 内容管理后台

[接口与联调说明](./ADMIN_API.md) 包括管理员权限、各模块定时与手动采集、草稿审核、发布回退、账号管理和首页数据接口。管理员权限来自 `users.is_admin=1` 或服务端 `ADMIN_EMAILS` 名单。普通注册默认无管理权限。自动采集默认全部关闭，页面读取不会触发采集。

## 千问、DeepSeek 与法条检索

管理员在「模块与设置」选择通义千问、百炼托管的 DeepSeek 或 DeepSeek 官方接口，测试并保存。数据库配置优先于同平台的环境变量。升级前运行 `npm run db:init`，按照[模型配置说明](./ADMIN_API.md#ai-服务配置)统一各实例加密密钥。三种接入方式都支持资讯与法规采集。选用 DeepSeek 官方接口时，采集通过独立搜索接口取得来源，问询使用本地法条关键词检索。

在后端环境中配置华北 2（北京）百炼的 `DASHSCOPE_API_KEY`，然后重启后端。默认问答模型为 `qwen3.7-plus`，可通过 `QWEN_MODEL` 更换为支持相同参数与 JSON 输出的模型。未配置时，账号与本地普法工具仍可用。密钥只放在服务器环境变量或本机忽略提交的 `backend/.env` 里，切勿放进前端或构建产物。

| POST 接口 | JSON 字段 | 结果 |
| --- | --- | --- |
| /api/ai/consult | text，最多 800 字。可选 lawId | 事实、适用条件、建议、本站法条 ID |
| /api/ai/privacy | text，最多 8000 字 | 协议复核意见、对应原句、风险与建议 |
| /api/ai/letter | text，最多 1500 字。type 为 pricing、deepfake 或 fraud | 案情建议稿与取证建议 |

默认仅启用基础问询。问答与协议复核使用 `knowledge/laws.mjs` 和启用的已审核法条，首次检索时调用 `text-embedding-v4`，在本进程内缓存法条向量。向量服务不可用时改用关键词筛选。指定 lawId 时只提供这一条资料。姓名、联系方式等独立字段不参与文书润色，自由文本仍需先隐去个人信息。模型回答只供学习参考，引用 ID 校验不保证法律适用准确。

三个接口共享访客限流，每 IP 每 10 分钟 12 次，单进程并发上限 4 次，请求超时 45 秒。全站每日请求上限默认 300 次，在 MySQL 按北京时间累计，进程重启保留。上线前请核实代理配置、调用权限和百炼费用告警。自动化测试通过模拟响应验证，不消耗百炼额度。

## 本地启动

使用 Node.js 22.13 及以上版本、MySQL 和一个能发送邮件的 SMTP 账号。在新仓库的 `backend` 目录执行以下命令。

```sh
npm ci
npm run setup
```

`setup` 根据 `.env.example` 创建 `.env`，生成用于保护验证码的随机密钥，保留已有配置。用编辑器修改 `.env`。实际密钥只保存在服务器或开发者自己的电脑上。已经分享过的授权码请先作废再换新。

| 配置项 | 填写内容 |
| --- | --- |
| DB_HOST、DB_PORT | 后端与 MySQL 同机时用 `127.0.0.1` 和 `3306`。本机开发且 Windows SSH 转发已开启时用 `127.0.0.1` 和 `13306`。Navicat 自带的 SSH 连接无法供此后端复用。 |
| DB_NAME、DB_USER | 默认是 `gxu_ai_law`、`gxu_dev`。先确认连接的实例和库名。 |
| DB_PASSWORD | 上述 MySQL 账号的密码。含 # 或空格时用引号包住整个值。 |
| SMTP_USER | 发信人的完整 QQ 邮箱地址 |
| SMTP_PASS | QQ 邮箱为 SMTP 单独生成的授权码 |
| SMTP_HOST、SMTP_PORT | 默认 `smtp.qq.com` 和 `465`，使用 TLS |
| OTP_SECRET | 由 setup 生成。同一服务的多进程必须使用相同的值。 |

```sh
npm run db:init
npm start
```

`db:init` 按需创建账号、门户、内容与任务表，旧版用户表会补齐缺少的 `password_hash`、`disabled`、`is_admin` 和 `created_at` 列。升级时先执行此命令，再启动新版本后端。初始化需要建表、外键引用和修改表结构的权限。日常运行仅需要这些表的增删改查权限。

### 前端联调用的模拟后端

`npm run mock` 在 `http://127.0.0.1:3100` 启动同一套接口，数据只在内存中，验证码打印在终端。它不读取 `.env`，不连接 MySQL，也不发送邮件。

## 接口约定

默认服务地址为 `http://127.0.0.1:3000`。POST 请求使用 `Content-Type: application/json`。邮箱去除两端空白后统一小写。验证码始终使用字符串，保留开头的 0。

| 方法和路径 | 输入 | 成功响应 |
| --- | --- | --- |
| POST /api/auth/send-code | `{"email":"student@example.org"}` | 200，仅给尚未设置密码的邮箱发注册验证码。对已设密码的账号返回相同结果并保留冷却时间 |
| POST /api/auth/register | `{"email":"student@example.org","code":"012345","password":"<设置的密码>"}` | 201 为首次注册，200 为旧账号首次设置密码 |
| POST /api/auth/login | `{"email":"student@example.org","password":"<已设置的密码>"}` | 200，密码登录成功，不发验证码 |
| GET /api/auth/me | 请求头 `Authorization: Bearer <token>` | 200，返回当前用户 |

密码长度为 8 至 128 个字符，不能全为空白字符。服务端保留首尾空格，使用每个密码独立的随机盐和 scrypt 保存哈希。前端只在注册时检查两次密码是否一致，确认密码不发给后端。

注册或登录成功时，响应如下。所有时间间隔均以秒为单位。用户 ID 是字符串。

```json
{
  "isNewUser": true,
  "user": { "id": "1", "email": "student@example.org" },
  "token": "<会话令牌>",
  "tokenType": "Bearer",
  "expiresIn": 604800
}
```

### 门户接口 /api/portal

门户页面（桂法智鉴）使用以下接口。后端没有启动或接口出错时，前端自动改用浏览器本机数据，页面照常可用。门户进度与法庭相关的九张表（`portal_counters`、`portal_pledges`、`user_progress`、`court_opinions`、`court_rooms`、`court_room_members`、`court_room_ballots`、`court_cases`、`court_history`）写在 `sql/schema.sql` 中，已有数据库需要再运行一次 `npm run db:init`。

| 方法和路径 | 输入 | 成功响应 |
| --- | --- | --- |
| GET /api/portal/summary | 无 | 200，`{"counters":{"lessons":0,"checks":0,"pledges":0},"pledges":[{"name":"…","time":1700000000000}]}`，签名墙只返回最近 18 条 |
| POST /api/portal/events | `{"kind":"lessons"}` 或 `{"kind":"checks"}` | 200，`{"counters":{…}}`，全站普法学习或合规体检次数加一 |
| POST /api/portal/pledges | `{"name":"西大学子"}` | 201，返回与 summary 相同的结构。署名为 1 至 12 个汉字、字母、数字或空格，否则 400 |
| GET /api/portal/court/voice-clone/opinions | 无 | 200，`{"total":0,"sides":{"plaintiff":0,"defendant":0,"unsure":0},"evidence":{},"reasons":[]}`，模拟法庭公众评议，`reasons` 只含审核通过的最近 12 条 |
| POST /api/portal/court/voice-clone/opinions | `{"side":"plaintiff","evidence":"drive","reason":"…"}` | 201，返回与上一行相同的结构。票数立即计入；`reason` 可省略，最多 80 字，审核通过后才公开 |
| GET /api/portal/progress | 请求头 `Authorization: Bearer <token>` | 200，`{"actions":{"home":["quiz"]}}`，当前账号的徽章互动记录 |
| PUT /api/portal/progress | 同上，`{"actions":{"history":["case"]}}` | 200，服务器记录与提交内容取并集后返回 |

签名墙只保存署名和时间，不记录 IP。徽章进度只接受六个频道 ID 和小写互动名，每个频道最多 12 项。

### PowerShell 7 联调

启动后在另一个 PowerShell 窗口运行，用自己能收件的邮箱测试。代码只显示当前用户信息，不会把令牌打印到终端。

```powershell
$base = 'http://127.0.0.1:3000/api/auth'
$email = Read-Host '收件邮箱'
$send = @{email=$email} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/send-code" -ContentType 'application/json' -Body $send
$password = Read-Host '设置密码' -MaskInput
$code = Read-Host '邮件中的六位验证码'
$body = @{email=$email;code=$code;password=$password} | ConvertTo-Json
$registration = Invoke-RestMethod -Method Post -Uri "$base/register" -ContentType 'application/json; charset=utf-8' -Body $body
$body = @{email=$email;password=$password} | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$base/login" -ContentType 'application/json; charset=utf-8' -Body $body
Remove-Variable password,body,code
Invoke-RestMethod -Uri "$base/me" -Headers @{Authorization="Bearer $($login.token)"}
```

### 错误与重试

| 状态码 | 前端处理 |
| --- | --- |
| 400 / 413 / 415 | 检查邮箱、密码、六位验证码、JSON 格式及 4 KB 请求体上限 |
| 401 | 邮箱或密码错误，或注册验证码错误、过期、已使用。查当前用户时表示会话无效 |
| 409 | 等待过程中已换发新码，请使用最新邮件 |
| 429 | 按 `Retry-After` 响应头中的秒数倒计时 |
| 503 DATABASE_UNAVAILABLE | 检查 MySQL 连接和 SSH 隧道，恢复后直接重试。若刚收到邮件却无法验证，冷却结束后可申请新码。 |
| 503 MAIL_UNAVAILABLE | 邮件未能发送，检查 SMTP 设置，等本次 60 秒冷却结束后再试 |

### 教学案件与判决练习

请求前缀为 `/api/portal/court`。案卷是面向学生开放的教学材料，包含参考答案，适合练习和复盘。后台可基于现有三方、六份证据、十组问答的 3D 模板编辑新案件。

| 方法和路径 | 用途 |
| --- | --- |
| GET /cases | 已上架案件摘要及 AI 可用标志 `ai` |
| GET /cases/:id | 返回 `data`、`published` 和 `version` |
| POST /ai/question | 传 `caseId, version, who, question, inspected`。模型从角色已解锁的证词中选择编号，查不到时返回空编号 |
| POST /ai/advice | 传 `caseId, version, play, review`。庭前提示使用 findings、asked、inspected，宣判后复盘传完整作答并设 review 为 true |
| POST /judgment/evaluate | 传 `caseId, version, play, attempt`，返回四项规则分和 saved。登录用户携带 Bearer，按账号和练习编号去重 |
| GET /history | 需登录，仅返回本人的最近 30 份判决练习摘要 |

完整作答还包含 stance、flaws、liability、remedies、laws、reason、majority。案卷版本变化时返回 409。访客练习不记入账号，评议员投票仍匿名。AI 默认关闭，由管理员在「模块与设置」启用「模拟法庭」，受 AI 总开关和访客每日额度约束。课堂使用前应提示学生避免在自由问题中输入个人信息。

### 多人实时庭审

路径前缀为 `/api/portal/court/rooms`。开庭后固定使用当时的案卷，加入或恢复时返回 file。进入 rule 步骤后提交判决，由服务端根据已同步的庭审进度评分，审判长可附登录 Bearer 保存个人记录。开房间和加入时返回令牌，之后放在 `X-Room-Token` 请求头中。

| 方法和路径 | 谁能用 | 说明 |
| --- | --- | --- |
| POST / | 所有人 | `{"caseId":"voice-clone"}`，201 返回 code、token、state |
| GET /:code | 审判长 | 刷新后取回进度 |
| POST /:code/join | 所有人 | 返回编号 no、token、mine（自己投过的票）、state。带原令牌可找回编号 |
| GET /:code/events?no=1 | 所有人 | SSE，推送全场状态。未揭晓的投票只有人数，没有分布 |
| PUT /:code/view | 审判长 | 同步庭审步骤、证据认定和问答 |
| POST /:code/vote | 审判长 | `{"action":"open","seconds":60}` 或 `{"action":"close"}`，时长可选 30、60、120、180 秒 |
| POST /:code/ballot | 评议员 | kind 为 finding、question 或 verdict。不在对应步骤时返回 409 |
| GET /:code/reasons，POST /:code/reasons/:no | 审判长 | 投票结束后查看理由，并决定是否向全场展示 |
| POST /:code/result，POST /:code/end | 审判长 | 宣判；结束房间 |

## 部署注意事项

- 多人庭审的推送依赖单个 Node 进程，所有请求必须进入同一进程。房间数据在数据库中，重启后可继续；6 小时没有操作的房间自动结束，记录保留。Nginx 需要为 `/events` 关闭缓冲（后端已发送 `X-Accel-Buffering: no`），并把 `proxy_read_timeout` 设为 60 秒以上。

- 一次验证码有效期 5 分钟，最多试错 5 次，验证成功立即失效。重新申请会废弃旧码。同一邮箱每 60 秒最多申请一次，邮件发送失败也保留冷却时间。
- 每个来源 IP 在 10 分钟内可申请验证码 60 次、提交注册 240 次、登录 60 次。每个邮箱 10 分钟内最多允许 10 次失败登录。限流计数在单个 Node 进程内，验证码和会话保存在 MySQL。部署多个进程时建议将 IP 限流移到共享网关。
- 前端同源访问 `/api`。开发时可用前端代理转发到本机 3000 端口。上线后使用 HTTPS。只有同机可信反向代理覆盖 `X-Forwarded-For` 且服务仍只监听本机时，才设置 `TRUST_LOCAL_PROXY=true`。
- 会话有效期 7 天。验证码只存带密钥的摘要，会话令牌只存哈希。不要把令牌、邮箱授权码和数据库密码写入前端、日志或 Git。

## 测试

`npm test` 执行 HTTP 接口测试，无需连接 MySQL 或发送邮件。

`npm run test:integration` 使用本机临时 MySQL 实例和内存邮件。设置 `MYSQL_TEST_PORT`、`MYSQL_TEST_USER`、`MYSQL_TEST_PASSWORD`，测试账号需要创建和删除临时数据库的权限。测试仅操作随机命名的临时库，并拒绝使用 3306 和 13306 端口。不要使用生产账号。
