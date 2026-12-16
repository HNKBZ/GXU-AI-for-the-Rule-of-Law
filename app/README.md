# App 与 H5 登录、注册与首页

uni-app（Vue 3）工程，一套代码同时产出 App 和 H5。登录使用邮箱和密码，只有注册和旧账号首次设置密码需要邮件验证码。以下命令在 `app` 目录的 PowerShell 或 cmd 中执行。

```powershell
npm install
```

## H5

| 命令 | 用途 |
| --- | --- |
| `npm run dev:h5` | 打开 `http://127.0.0.1:5174`，`/api` 转发到本机 3000 端口的后端，会发送真实邮件 |
| `npm run dev:h5:mock` | 连接模拟后端。先在 `backend` 目录运行 `npm run mock` |
| `npm run build:h5` | 输出到仓库的 `h5/dist` |

## App

1. 复制 `.env.example` 为 `.env`，把 `VITE_API_BASE` 设为手机能访问的 HTTPS 接口地址。后端默认只监听电脑本机，手机访问不到 `127.0.0.1`。
2. 安装 HBuilderX，把整个 `app` 目录导入为项目。
3. 打开 `src/manifest.json`，登录 DCloud 账号并获取 AppID。
4. 真机调试选择“运行到手机或模拟器”，生成安装包选择“发行 → 原生 App 云打包”。iOS 安装包还需要 Apple 开发者证书。

`npm run build:app` 可在命令行检查 App 能否编译，产物在 `dist/build/app`，它不是安装包。

修改 `VITE_API_BASE` 后需要重新编译。未填写时，App 会提示没有配置接口地址。

## 同步修改

`src/auth/core.js`、`src/auth/useAuth.js` 和 `src/home.js` 必须与 `web/src` 中的同名文件一致，在 `web` 目录运行 `npm test` 会检查。
