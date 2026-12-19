# Web 登录、注册与首页

Vue 3 + Vite，面向电脑端，窄屏也可使用。对接 `backend` 的注册和密码登录接口。以下命令在 `web` 目录的 PowerShell 或 cmd 中执行。

```powershell
npm install
npm run dev
```

打开 `http://127.0.0.1:5173`。`/api` 请求会转发到本机 3000 端口的后端，**会发送真实邮件并写入后端所连的数据库**。

## 不发邮件、不连数据库的联调

先在 `backend` 目录运行 `npm run mock`，再在本目录运行 `npm run dev:mock`。验证码打印在模拟后端的终端里，数据在重启后清空。

## 管理后台

地址为 `#/admin`，沿用门户的邮箱注册和登录。邮箱在后端 `ADMIN_EMAILS` 名单中的账号登录后，顶栏会出现“管理后台”入口；模拟后端的管理员邮箱是 `admin@example.test`。后台包括概览、内容审核（新建、编辑、批准、驳回、下架、AI 解读）、采集任务、模块与设置、账号管理，接口说明见 `backend/ADMIN_API.md`。

门户启动时读取 `GET /api/portal/content`：首页热点、热榜、每日题目和全球法眼资讯使用后台已发布的内容，新增法条并入本地法条库，被关闭的千问功能会隐藏入口。后端不可用时继续使用 `src/portal/data` 里的内置内容。

## 法治边境线——南宁智慧边检站（3D 游戏）

主线是全面依法治国，AI 只是其中一类情境：玩家检查旅客，法律也约束玩家。三天主线共 20 关，按主题分配为依法执法 30%、公民权利 25%、权力约束 25%、AI 治理 20%；雨夜班从全部 30 关里随机抽 6 关，四个主题都有，AI 占一关。测试会检查这个比例。

- `data/incidents.js`：执法情境，先核实再四选一。每个错误选项写明后果，越权的选项用 `breach` 标出约束执法者的条文。
- `data/checkpoint.js`、`data/duty.js`：查验案件，以及询问、拦截依据和巡岗点。
- `data/shifts.js`：排班、判分、评价。只要有越权记录，就不能评为金牌。
- 情境、人物和对话为教学虚构，把边检、海关等机关的职责合在一个岗位上。法条原文在 `backend/knowledge/laws.mjs`，都附官方来源链接。理论锚点注明对应课件《专题04》的页码。

素材说明：

人物模型和动画来自 Kenney 的 Animated Characters Protagonists（CC0，www.kenney.nl），放在 `public/models/kenney/`，许可见同目录 `License.txt`。人物外观（制服、发型、头巾等）由 `src/portal/game3d/characters.js` 在运行时绘制，音效由 `sfx.js` 用 WebAudio 合成，不加载音频文件。模型加载失败时自动退回几何体人物。

大厅、窗外街景、X 光图和所有贴图都由代码生成，不加载图片。代码分工：`world.js` 负责人物、输入和镜头，`hall.js`、`stations.js`、`outside.js` 搭建场景，`people.js` 生成人物和导览机器人，`effects.js` 管理画质，`xray.js` 绘制透视图。电脑默认高画质（倒影、环境光遮蔽、泛光），帧率持续偏低时自动降级，最后切换到流畅模式；触屏设备默认流畅模式，点地面走动。

新增查验案件时，`checkpoint.js` 和 `duty.js` 两处都要补；新增情境只改 `incidents.js`，再排进 `shifts.js`。`npm test` 会检查内容是否齐全、引用的法条是否存在。

首页地球使用 NASA Earth Observatory 的 Blue Marble 影像，放在 `public/earth/`，来源和处理方式见同目录 `SOURCE.txt`。渲染代码在 `src/portal/earth.js`，不依赖 three。浏览器不支持 WebGL2 或影像加载失败时，改画 `data/land.js` 的陆地点阵。影像和点阵都不含国界。

## 普法互动影游《试用期》

位于「桂智普法」频道，以 iframe 嵌入外部网站，点击开始后才加载。链接写在 `src/portal/components/ProbationGame.vue` 的 `GAME_URL`。对方取消分享或更换分享码后会打不开，需要更新链接；图片依赖跨站 Cookie，在 Safari 等会拦截的浏览器里可能缺图，页面提供“在新窗口打开”。

## 人机共审 · 模拟法庭

位于「智理伦理」频道。用户可以担任主审法官，或加入公众评议团异步投票。案情、证据结论、AI 助理建议和评分都写在 `src/portal/data/court.js`，不由模型生成；当事人的回答按关键词匹配预设证词。3D 场景在 `src/portal/game3d/courtroom.js`，开庭时才加载。

投票走 `/api/portal/court/:caseId/opinions`，理由需在管理后台「评议审核」通过后公开。后端不可用时显示标注为“示例”的预设意见，不计入票数。

### 多人实时庭审

审判长点「开房间当审判长」得到 6 位房间码，其他人输入房间码或打开带 `?room=` 的网址加入。庭审进度、证据表态、提问支持数和限时投票通过 SSE 实时同步，断线自动重连，刷新后凭浏览器保存的令牌回到原来的编号。每场记录保存在数据库，管理后台「模拟法庭」可以查看和导出 CSV。

同一 Wi-Fi 下试玩：先启动后端，再在 `web/` 运行 `npm run lan`，用本机的局域网地址（如 `http://192.168.1.5:4173`）打开并开房间。Windows 防火墙可能询问是否允许访问。结束后按 Ctrl+C 停止，避免长期对局域网开放。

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
- `data/laws.js` 从 `backend/knowledge/laws.mjs` 引用公开法条。构建时保留该文件的相对路径。标为原文的条目和要点概述在页面上分别显示，更新时请核对权威来源。
- `data/content.js`：编年史、判例、资讯、东盟政策、辩题等内容。资讯为整理的示例，接入后端接口后替换。
- `engine/` 包含本地规则和千问请求。首页、悬浮助手与法条提问共用问答接口。协议复核和案情润色需单独点击才会发送文字。文书的姓名、联系方式由浏览器本地填写。答复仅在当前页面保留。
- `store.js`：皮肤、角色、徽章和使用次数，保存在浏览器 localStorage。

真实联调时在后端配置百炼密钥并重启，前端运行 `npm run dev`。模拟后端默认不接入千问。首页「仅本地速查」和隐私协议「本地扫描」不调用模型。
