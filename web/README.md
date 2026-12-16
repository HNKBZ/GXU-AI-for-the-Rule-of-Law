# Web 登录、注册与首页

Vue 3 + Vite，面向电脑端，窄屏也可使用。对接 `backend` 的注册和密码登录接口。以下命令在 `web` 目录的 PowerShell 或 cmd 中执行。

```powershell
npm install
npm run dev
```

打开 `http://127.0.0.1:5173`。`/api` 请求会转发到本机 3000 端口的后端，**会发送真实邮件并写入后端所连的数据库**。

## 不发邮件、不连数据库的联调

先在 `backend` 目录运行 `npm run mock`，再在本目录运行 `npm run dev:mock`。验证码打印在模拟后端的终端里，数据在重启后清空。

## 测试与构建

- `npm test` 用后端的真实路由和内存存储测试注册逻辑，需要先在 `backend` 目录安装依赖。
- `npm run build` 输出到 `dist/`。上线时由同一域名的 Nginx 提供静态文件，并把 `/api` 转发给后端，这样无需配置跨域。

## 代码结构

`src/auth/core.js` 负责接口、校验和会话，`src/auth/useAuth.js` 负责表单状态和倒计时。这两个文件与 `app/src/auth` 中的同名文件必须一致，`npm test` 会检查。请求和本地存储的平台差异写在 `platform.js`。

登录调用 `/api/auth/login`，只提交邮箱和密码。注册调用 `/api/auth/send-code` 和 `/api/auth/register`，核对两次输入的密码和邮箱验证码。旧账号可从注册页首次设置密码。登录后显示 `HomePage.vue`，其中的功能入口目前标为“即将开放”，名称和说明在 `src/home.js` 中修改，该文件同样要与 `app/src/home.js` 一致。
