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

登录调用 `/api/auth/login`，只提交邮箱和密码。注册调用 `/api/auth/send-code` 和 `/api/auth/register`，核对两次输入的密码和邮箱验证码。旧账号可从注册页首次设置密码。登录页在 `#/login`，门户无需登录即可浏览。

## 桂法智鉴门户

门户代码在 `src/portal/`，按《桂法智鉴系统构成说明》实现 1 个首页和 5 个频道，使用 hash 路由（`#/history` 等），不需要服务器改写规则。

- `pages/`：首页、法脉长河、全球法眼、桂智普法、合规工坊、智理伦理、法治徽章页。
- `components/`：3D 地球、知识星图、雷达图、热词球、悬浮助手等，均为原生 Canvas/SVG，没有额外依赖。
- `data/laws.js`：法条知识库。`verbatim: true` 的条目为原文，其余标为“要点”，页面会区分显示。修改前请到国家法律法规数据库核对。
- `data/content.js`：编年史、判例、资讯、东盟政策、辩题等内容。资讯为整理的示例，接入后端接口后替换。
- `engine/`：法理推演、隐私协议扫描、代码审计、AIGC 隐式标识读写、维权文书等本地规则引擎，`test/portal.test.mjs` 覆盖。接入大模型时，在这些函数里改为调用接口，返回结构保持不变。
- `store.js`：皮肤、角色、徽章和使用次数，保存在浏览器 localStorage。

各频道的互动游戏还在组内商定，页面上以“互动游戏 · 待定”占位。
