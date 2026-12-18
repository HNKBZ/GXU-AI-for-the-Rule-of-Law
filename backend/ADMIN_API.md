# 桂法智鉴后台与首页接口

## 接入顺序

1. 部署前确认 `backend/.env` 的目标库，在 `backend` 执行 `npm run db:init`。新表和旧用户表兼容迁移可重复执行。服务启动时不会自行改表。
2. 后端每次鉴权检查 `users.is_admin` 和 `ADMIN_EMAILS`。数据库中的 1 表示管理员，普通注册默认 0。可在服务端用英文逗号分隔额外授权的邮箱，修改环境变量后重启服务。撤销权限时请检查两个来源。已开通账号使用密码登录。
3. 在服务端配置可选的初始密钥 `DASHSCOPE_API_KEY` 或登录后台后填写。默认模型为 `qwen3.7-plus`。北京业务空间专属域名可填 `DASHSCOPE_WORKSPACE`。未配置密钥仍可手工编辑、审核、发布。启动命令为 `npm start`。
4. 前端登录后调用 `GET /api/admin/me` 判断管理权限。首页加载和访客刷新只调用 `GET /api/portal/content`，学习次数等继续调用 `GET /api/portal/summary`。
5. 管理员手工刷新一个模块或打开自动更新，在任务记录中打开本次草稿，核对原始网页、发布日期、条文效力和摘要，批准后按模块设置展示。

本地联调执行 `npm run mock`，默认地址为 `http://127.0.0.1:3100`。未配置预置账号时可注册 `admin@example.test`，验证码见终端。可选的 `backend/.env.mock.local` 支持 `MOCK_ADMIN_EMAIL` 和 `MOCK_ADMIN_HASH`，重启时从该文件恢复预置管理员，哈希格式与 `src/password.mjs` 一致。自定义 `MOCK_PORT` 时，前端 `web/.env.mock.local` 的 `API_TARGET` 要指向此端口。模拟账号与 MySQL 账号相互独立，其他演示数据重启清空，模拟服务不发邮件、不调用模型。

## 公共接口

所有路径以 `/api` 开头。日期按北京时间，时间戳为 Unix 毫秒。公开内容以纯文本渲染。页面使用 `sources[模块].publishedAt` 显示上次发布时间，值为 `null` 时标注内置内容。不要把加载时间当作内容更新时间。

| 方法和路径 | 返回字段及用途 |
| --- | --- |
| GET /api/portal/content | `day, sources, features, news, hot, laws, quiz`。首页一次取齐，资讯和法条数量取数组长度 |
| GET /api/news?category=domestic | `items, total, day, sources`，省略 category 查询全部四类 |
| GET /api/news/hot | `items, day`，最多五条，按累计阅读次数降序，同分按日期从新到旧 |
| GET /api/news/:id | `item`，仅返回当前展示的资讯 |
| POST /api/news/:id/view | 打开详情时调用一次，返回 `id, views`，每 IP 每 10 分钟最多 60 次 |
| GET /api/laws | `items, total`，返回咨询可引用的法条目录 |
| GET /api/quiz/today | `item, day, source`，含零起始的正确选项下标，供前端本地判断 |

`features` 包含布尔值 `consult, privacy, letter`，分别控制问询、协议复核和文书润色。无密钥时均为 false。后端也校验开关和配额。原有三个 POST 接口及登录方式见 [README](./README.md)。

## 管理接口

以下路径均相对 `/api/admin`，统一带 `Authorization: Bearer <登录返回的 token>`。有请求体时使用 `Content-Type: application/json`，上限 48 KB。分页接口统一接收 `page=1&pageSize=20`，每页最多 100 条，返回 `{total, items}`。

| 方法和路径 | 参数与响应 |
| --- | --- |
| GET /me | `{user:{id,email},role:"admin"}` |
| GET /overview | 北京日期 day，用户总数 users，主页 counters，当前 news 和 laws 数量，累计 views，今日 assistantCount，按状态汇总的 content 和今日 jobs，实际来源 sources，密钥配置状态 aiConfigured |
| GET /settings | `{settings,aiConfigured}`，不返回密钥或管理员名单 |
| PATCH /settings | 带当前 settings.version 和要修改的全局字段，返回新版设置 |
| PATCH /modules/:module | 带同一个 settings.version，修改 autoEnabled 或 source，返回新版设置 |
| POST /modules/:module/refresh | 空请求体或 `{}`，独立手动执行一次，返回 202 和 `{job}` |
| POST /news/sync | `{"category":"domestic"}`，四个资讯模块的手动刷新入口 |
| GET /jobs | 可按 module 过滤，分页查询 |
| GET /jobs/:id | 返回 `{job}`，手动刷新后每 2 至 5 秒查询，完成后停止 |

### AI 服务配置

在「模块与设置」的 AI 服务配置里选择平台、模型并填写密钥。每次只启用一个模型。百炼和 DeepSeek 官方各保留一个独立密钥。密钥留空会沿用同平台已有凭据，不能把两个平台的密钥混用。演示后端只模拟操作，拒收真实密钥。

| provider | 可选模型 | 联网采集与检索 |
| --- | --- | --- |
| qwen | qwen3.7-plus、qwen3.7-flash、qwen3.7-max，以及服务端指定的 QWEN_MODEL | 百炼联网采集和向量检索 |
| deepseek-bailian | deepseek-v4.1-flash、deepseek-v4-pro | 共享百炼密钥、联网采集和向量检索 |
| deepseek | deepseek-flash、deepseek-v4-pro | 使用 DeepSeek 官方密钥和独立网页搜索接口，支持全部资讯和法规采集。问询时按关键词筛选本站法条 |

| 接口 | 行为 |
| --- | --- |
| GET /api/admin/ai-config | 返回 provider、model、独立版本 version、updatedAt、demo 和 providers。每项仅返回平台、模型选项、联网能力、密钥来源及末四位掩码等信息 |
| POST /api/admin/ai-config/test | 传入候选配置，用固定短消息测试对话，成功返回 `{ok:true,demo:false}`，不落库 |
| PATCH /api/admin/ai-config | 传入相同格式，保存成功后下一次问询、下一项任务读取新版本。已发出的请求继续执行 |

例如 `{"provider":"deepseek-bailian","model":"deepseek-v4.1-flash","version":0}` 会沿用百炼密钥。更换时增加 `apiKey` 字段。若 canRestore 为 true，可传 `restore:true` 删除此平台的数据库密钥，恢复对应的 `DASHSCOPE_API_KEY` 或 `DEEPSEEK_API_KEY`。不能同时传入新密钥和 restore。409 STALE_VERSION 表示需重新读取。普通用户不能访问上述接口。

开启 AI 总开关时，保存先验证对话，失败保留原配置。同一进程两分钟内可复用相同配置的成功测试。测试可能产生少量模型费用，不验证向量或联网权限。关闭总开关时只保存，不调用模型。切换平台保留自动采集开关和当日任务记录。

密钥经 AES-256-GCM 加密，仅存于独立的 `ai_config` 表。推荐首次保存前为同库各实例注入同一 `AI_CONFIG_KEY`，使用 32 字节随机值的 64 位十六进制编码。不配置时从 `OTP_SECRET` 通过 HKDF 派生。已保存后切换密钥来源或更换根密钥会导致原密文无法解密，须恢复原密钥或重新输入平台密钥。不要把加密根密钥提交 Git。公网管理入口应使用 HTTPS。

模型接口参见[百炼 DeepSeek](https://help.aliyun.com/zh/model-studio/deepseek-api)、[百炼联网搜索](https://help.aliyun.com/zh/model-studio/web-search/)和[DeepSeek 官方对话接口](https://api-docs.deepseek.com/zh-cn/)。

### 设置与调度

模块名为 `domestic` 国内、`international` 国际、`ai` 人工智能治理、`guangxi` 广西、`laws` 法条、`quiz` 每日题目。每个模块单独配置。示例为开启国内资讯自动采集，版本号取自最近一次设置响应。

```http
PATCH /api/admin/modules/domestic
Content-Type: application/json
Authorization: Bearer <登录返回的 token>

{"version":1,"autoEnabled":true}
```

| 设置 | 默认值 | 规则 |
| --- | --- | --- |
| aiEnabled | true | 总开关，关闭后禁止所有新 AI 调用，保留内容与模块配置 |
| consultEnabled | true | 基础问询 |
| privacyEnabled、letterEnabled | false | 分别控制协议复核和文书润色 |
| explainEnabled | false | 新闻和法规的附带解读及单条重新解读 |
| updateHour | 8 | 北京时间整点，0 至 23 |
| dailyLimit | 24 | 所有模块每天合计的任务上限，含自动、手动和单条解读，0 至 10000 |
| assistantDailyLimit | 300 | 三个访客 AI 接口共享的每日请求上限，0 至 10000 |
| modules[name].autoEnabled | false | 打开时切换到 published，关闭时默认切换到 builtin |
| modules[name].source | builtin | 停用自动采集仍展示审核版可提交 `{"version":2,"autoEnabled":false,"source":"published"}` |

- 自动采集按模块计算。开启当天如果还没有采集任务就立即排队。以后按设定整点运行，当天过点启动可补跑。多实例和重启共用 MySQL 的任务记录。同日已手动采集的模块跳过当天自动任务。全部六项开启时，每天最多六个自动任务。
- 手动刷新无需开启自动更新，不改变展示来源。同模块已有排队或运行任务，或上次创建任务不足 60 秒时返回 409。失败也计入限额，可手动重试。每日计数和任务数不代表实际账单。
- `job` 含 `id,module,kind,state,day,actor,itemId,added,error,createdAt,startedAt,finishedAt`。kind 取 auto、manual、explain。state 从 queued 到 running，再到 succeeded 或 failed。added 为新增或修订的草稿数，全部重复时为 0。中断超过 3 分钟标为 INTERRUPTED，当日不自动重复调用。日志不保存问询原文、模型原始响应或认证信息。
- 资讯和法规使用[百炼联网搜索](https://help.aliyun.com/zh/model-studio/web-search/)或 [DeepSeek 官方网页搜索](https://api-docs.deepseek.com/zh-cn/api/search/)，限定站点并匹配搜索来源。资讯限制近 7 天，法规近 30 天。发布前须核对原文、日期和摘要。题目和单条解读不联网搜索。
- 选择 DeepSeek 官方时，每个联网任务发起一次 `POST /v1/tools/search`。后端核对官网域名、北京时间发布日期并按链接去重，最多将 8 条候选摘要交给所选模型。缺少合格来源时直接返回 NO_VERIFIED_SOURCES，不调用对话模型。搜索与对话分别计费，参见[官方计费说明](https://api-docs.deepseek.com/zh-cn/guides/search/)。两次请求合计占一个后台采集任务。

### 内容审核

| 方法和路径 | 参数与响应 |
| --- | --- |
| GET /content | 分页，可组合 module、status、jobId。用 `?jobId=任务编号` 查看该任务关联的草稿 |
| GET /content/:id | 返回 `{item}`，data 是编辑版，published 是当前发布快照或 null |
| POST /content | `{module,data}`，创建人工草稿，返回 201 和 `{item}` |
| PATCH /content/:id | `{version,data}`，data 仅传变化字段，保存后回到 pending |
| POST /content/:id/review | `{"version":1,"action":"approve","note":"已核对原文"}`。action 可取 approve 发布、reject 驳回、unpublish 下架。note 可省略 |
| POST /content/:id/explain | `{"version":1}`，对新闻或法条生成新解读草稿，返回 202 和 `{job}` |

编辑、审核和解读使用条目自己的 `item.version`。状态依次可为 pending、published、rejected、archived。修改或驳回已发布条目的新草稿时，原发布快照继续提供服务。只有下架才清除原快照。AI 结果始终先进入待审区。

| 模块 | data 必填字段 | 可选字段 |
| --- | --- | --- |
| 四类资讯 | title、brief、date、source | sourceName、comment、words 字符串数组、laws 法条 ID 数组 |
| laws | law 法规名、article 条号、text 正文或要点、date、source | sourceName、tags 字符串数组、plain、song、verbatim 布尔值。模型摘要默认标为 false |
| quiz | q、options 两至四个不重复选项、answer 零起始下标、law 当前有效法条 ID | explanation |

date 为原文发布日期 `YYYY-MM-DD`，不能填未来日期。source 须为 [来源配置](./src/content.mjs) 中对应站点的文章链接。新闻按规范化网址、法规按法名与条号、题目按题干去重。新内容需要独立标识时请新建草稿。

只有选择 published 且有可用发布版的模块才展示数据库内容。每类资讯最多展示最近发布的 100 条。法条与内置库合并，同名同条沿用内置 ID。题目优先取当天批准的最新题目，其他日期从最近 30 道已发布且引用有效的题目中轮换。无可用数据时各模块独立回退内置内容。

### 模拟法庭案件库

以下路径相对于 `/api/admin`。需管理员身份。在模块与设置中用 `PATCH /settings` 提交 `version` 和布尔值 `courtEnabled`，默认关闭。

| 请求 | 用途 |
| --- | --- |
| GET /court/cases | 列出已上架及未上架案卷 |
| GET /court/cases/:id | 读取含教学答案的完整编辑模板，内置案卷为 voice-clone |
| POST /court/cases | 传入 data 和可选 published。自动生成编号，默认不上架 |
| PATCH /court/cases/:id | 必须传版本 version，可更新 data 或 published。过期版本返回 409，已开庭的房间保留原案卷 |

编辑时保留人物槽位、证据和问题编号，使用知识库已有法条编号。上架前检查示例评议、教学辨错项、参考认定、法律依据和讲解是否对应同一案情。

### 模拟法庭评议审核

| 方法和路径 | 参数与响应 |
| --- | --- |
| GET /court/opinions | 分页，status 可取 pending（默认）、approved、rejected、none（没有写理由），返回 id、caseId、side、evidence、reason、status、time |
| POST /court/opinions/:id/review | `{"action":"approve"}` 公开理由，`reject` 不公开。已公开的理由可以再次 reject 撤下。票数不受影响 |

### 多人庭审记录

| 方法和路径 | 响应 |
| --- | --- |
| GET /court/rooms | 分页列表：id、code、caseId、members、votes、result、createdMs、endedMs |
| GET /court/rooms/:id | 单场明细 room，包括 view（步骤、认定、问答）、members（编号和加入时间）、ballots（每一票） |

### 账号管理

| 方法和路径 | 参数与响应 |
| --- | --- |
| GET /users | 分页，可传 email 精确匹配，返回 id、email、createdAt、disabled、isAdmin |
| PATCH /users/:id | `{"disabled":true}` 禁用并注销所有会话，false 解禁，旧会话不会恢复 |
| POST /users/:id/revoke-sessions | 清除普通用户全部会话，保留登录权限 |

管理员账号受保护。管理接口不支持给自己提权、修改管理员名单或读取密码。

### 错误处理

响应格式为 `{"error":"错误码"}`。401 UNAUTHORIZED 需要重新登录，403 FORBIDDEN 表示没有管理权限，403 AI_DISABLED 表示功能已关闭。409 STALE_VERSION 需要重新读取最新版本并核对改动。409 REFRESH_BUSY 提示稍后再试，429 AI_DAILY_LIMIT 表示当天配额用完。503 AI_NOT_CONFIGURED 需要检查服务端密钥，503 DATABASE_NOT_INITIALIZED 需要升级表结构。

任务失败时查看 `job.error`。NO_VERIFIED_SOURCES 表示没有可匹配的来源，AI_INVALID_ANSWER 表示生成结果未通过字段校验，AI_TIMEOUT 表示上游超时，PROVIDER_RATE_LIMITED 表示上游限流，AI_UNAVAILABLE 表示服务调用失败。失败均保留旧发布版。
