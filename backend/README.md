# GXU 法治 AI 邮箱注册接口

Web、H5 和 App 使用同一套接口。注册时填写邮箱、密码和邮件验证码。注册成功后直接进入首页。以后登录只需要邮箱和密码。

原来用验证码登录的账号可以在「注册」页使用原邮箱验证一次并设置密码。账号编号和原有数据保留，旧会话失效。已设密码的账号不能重复注册或通过注册覆盖密码。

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

`db:init` 在选定的数据库中按需创建 `users`、`auth_email_codes`、`auth_sessions`。对旧版用户表会仅追加可空的 `users.password_hash` 字段。升级时先执行此命令，再启动新版本后端。初始化需要建表、外键引用和修改表结构的权限。日常运行仅需要这些表的增删改查权限。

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

## 部署注意事项

- 一次验证码有效期 5 分钟，最多试错 5 次，验证成功立即失效。重新申请会废弃旧码。同一邮箱每 60 秒最多申请一次，邮件发送失败也保留冷却时间。
- 每个来源 IP 在 10 分钟内可申请验证码 60 次、提交注册 240 次、登录 60 次。每个邮箱 10 分钟内最多允许 10 次失败登录。限流计数在单个 Node 进程内，验证码和会话保存在 MySQL。部署多个进程时建议将 IP 限流移到共享网关。
- 前端同源访问 `/api`。开发时可用前端代理转发到本机 3000 端口。上线后使用 HTTPS。只有同机可信反向代理覆盖 `X-Forwarded-For` 且服务仍只监听本机时，才设置 `TRUST_LOCAL_PROXY=true`。
- 会话有效期 7 天。验证码只存带密钥的摘要，会话令牌只存哈希。不要把令牌、邮箱授权码和数据库密码写入前端、日志或 Git。

## 测试

`npm test` 执行 HTTP 接口测试，无需连接 MySQL 或发送邮件。

`npm run test:integration` 使用本机临时 MySQL 实例和内存邮件。设置 `MYSQL_TEST_PORT`、`MYSQL_TEST_USER`、`MYSQL_TEST_PASSWORD`，测试账号需要创建和删除临时数据库的权限。测试仅操作随机命名的临时库，并拒绝使用 3306 和 13306 端口。不要使用生产账号。
