# 《桂法智鉴》项目开发进度与待完善台账

> **最后更新**：2026-12-18  
> **所属课程**：广西大学人工智能专业 · 《习近平新时代中国特色社会主义思想概论》主题四《法治建设与 AI 治理规范》实践项目（目标 1.25 挑战级 · 40 分钟汇报）  
> **Git 状态**：同步维护于个人库 `origin/master` 与协作者库独立分支 `upstream/feat/web-guifa-ui`；独立后端置于 `backend_web/`，与协作者 `upstream/master` 的 `backend/` 完全隔离零冲突。

---

## 一、已完成工作明细（已通过构建与端到端实测）

### 1. 前端高规格视觉原型与纯前端交互（`web/`）
- **双尊享皮肤与全宽视觉底座**：完整实现「朱砂鎏金（默认）」与「浅金宣纸」一键切换，全宽无白边，内置鎏金粒子、液态流光大字、360° 旋转金边与 3D 磁吸聚光灯卡。
- **首页（`HomePage.tsx`）**：50m 精准自然色 3D 涉外法治地球（北上广深研发 → 广西南宁集成 → 东盟应用）、完整“十一个坚持”三层旋转鎏金星盘、审校热榜 Top 5 速读弹窗、四大频道长廊。
- **频道一 · 法脉与典例（`HistoryPage.tsx`）**：严格时间序双轨编年史、广西日常维权今昔年代滑块、Three.js 3D 悬浮鎏金四面法治棱镜、全国典藏判例筛选与精读展厅。
- **频道二 · 全球与东盟（`GlobalPage.tsx`）**：50m 精准中国—东盟交互地图（动态飞行金珠）、审核版权威热点分类流、中/欧/美/东盟治理对比矩阵。
- **频道三 · 普法与民权（`LawAidPage.tsx`）**：严谨版/广西山歌体切换视图框架、数字民权自救三件套交互台。
- **频道四 · 合规与伦理（`CompliancePage.tsx`）**：全格式国标 AIGC 水印闭环工作台、双栏代码 Diff 视觉框架、ECharts 四维雷达图框架。

### 2. 全屏沉浸游戏舞台基础架构与协作者接入包（`web/src/games/`）
- **统一运行契约与注册表**：`web/src/games/gameRegistry.ts`，定义 `GameId`（`border` / `story` / `hearing`）、`GameRuntimeProps` 与 `GAME_REGISTRY`（1 行注册即插即用）。
- **全局调度与持久化上下文**：`web/src/games/GameStageContext.tsx`，实现主页面滚动位置记忆、URL Hash 直达同步（`#game=border|story|hearing`）、新标签页独立演示及通关称号 `localStorage` 持久化回写。
- **全屏沉浸舞台外壳**：`web/src/components/GameStageOverlay.tsx`（Portal 顶层挂载、56px 紧凑指挥栏、ESC 退出、音效总控、舞台重置、浏览器原生 `Fullscreen API`）与统一启动条 `GameLaunchBar.tsx`。
- **三频道统一极简展位**：已按要求精简为无括号单标题 + 统一鎏金圆形徽标 + 启动按钮 + 居中清晰「待完善」留白区，待具体游戏上线后补充：
  - 频道二：**边境检察官**（`border`）
  - 频道三：**互动情景剧场**（`story`，支持多角色扮演与多剧本上传）
  - 频道四：**AI 治理听证法庭**（`hearing`）
- **协作者 & AI 通用接入包**：
  - `web/src/games/GAME_INTEGRATION_GUIDE.md`（防冲突目录规范、接口手册、3 款游戏专属 AI Prompt 与提交自检清单）
  - `web/src/games/_template/ExampleGameTemplate.tsx`（纳入 `tsc -b` 严格编译检查的最小可运行模板）

### 3. 独立 FastAPI 后端与 4 项零 Key 真实工程功能全线联调（`backend_web/` + `web/`）
- **后端基础架构**：`backend_web/app/main.py`（FastAPI + CORS + `GET /api/v1/health` + 独立虚拟环境 `backend_web/.venv` + `.env.example`），并在 `web/vite.config.ts` 中为 `server`（5173）和 `preview`（4173）同步配置 `/api -> http://127.0.0.1:8000` 代理。
- **已完成 ① · 国标 AIGC 全格式显/隐式水印签发与真实元数据核验闭环（总表序号 9）**：
  - 后端：`backend_web/app/routers/watermark.py`
    - `POST /api/v1/watermark/sign`：支持上传 **JPG / JPEG / PNG / WebP / BMP / TIFF** 等任意常见照片（自动校正手机 EXIF 方向）；在右下角绘制按图幅自适应缩放的国标显式角标；支持「保持原格式 / PNG / JPG / WebP」导出，分别真实写入 **PNG `iTXt/tEXt` 块**、**JPEG `EXIF + COM` 注释段**、**WebP `EXIF`** 隐式 `AIGC` JSON 元数据，并附带 HMAC-SHA256 防篡改签名（PNG 同步写入像素级 SHA-256 摘要）。
    - `POST /api/v1/watermark/verify`：全格式 100% 确定性解析隐式元数据与签名，PNG 同步检测像素是否遭二次篡改，兼容扫描第三方 AIGC/C2PA 线索，并附诚实科学边界声明。
    - `GET /api/v1/watermark/sample-lijiang`：实时生成并签发带真实国标双标识的漓江青绿山水示范图（PNG / JPG / WebP）。
  - 前端：`web/src/components/WatermarkWorkbench.tsx` 接入频道四，支持拖拽/上传任意格式照片签发导出、一键送入左侧核验端反向验证、一键实测漓江 PNG/JPG/WebP 样图。
- **已完成 ② · 普通话播音级语音导读 TTS（总表序号 3）**：
  - 后端：`backend_web/app/routers/tts.py`（`POST /api/v1/tts/speak`、`GET /api/v1/tts/voices`），采用 `edge-tts`（`zh-CN-YunxiNeural` 等标准普通话播音音色）+ SHA-256 本地音频缓存。
  - 前端：`web/src/hooks/useMandarinTTS.ts`（断网自动回落浏览器原生 `speechSynthesis`），已接入频道一编年史、频道一典藏判例、首页热点速读弹窗与频道二权威热点卡片。
- **已完成 ③ · 一键维权文书生成器 & 真实 Word (`.docx`) 导出（总表序号 7）**：
  - 后端：`backend_web/app/routers/legal_tools.py`（`POST /api/v1/tools/complaint-doc`、`POST /api/v1/tools/complaint-doc/export`、`GET /api/v1/tools/complaint-presets`），覆盖 5 类典型 AI/数字民权侵权场景，自动匹配准确现行法条、官方受理单位与电子固证清单，使用 `python-docx` 生成标准 A4 红头 Word 文档。
  - 前端：`web/src/components/ComplaintDocWorkbench.tsx` 接入频道三，支持 3 步填报、实时 A4 排版预览、勾选固证清单、一键导出 `.docx`、打印/存 PDF、复制全文。
- **已完成 ④ · 西大校园 AI 学术红绿灯实时核验台（总表序号 8）**：
  - 后端：`POST /api/v1/tools/academic-check`，根据作业/论文 AI 使用场景判定红/黄/绿灯，给出《学位法》依据并自动生成可复制的《AI 辅助使用规范声明》模板。
  - 前端：`web/src/components/AcademicTrafficLight.tsx` 接入频道三，含 3 键快捷示例与实时亮灯判定。

---

## 二、待完善与未开发工作清单

### 1. 待接 DeepSeek API 与权威法条 RAG 的核心后端模块（P0）
| 总表序号 | 模块 | 所属页面 | 待完成工作说明 |
| :-: | :--- | :--- | :--- |
| 1 | **全站 AI 法治超级搜索（DeepSeek-R1 法理推演板）** | 首页 `HomePage.tsx` | 接入本地法条 RAG + DeepSeek-R1，升级当前静态三步推演卡片 |
| 2 | **审校版权威法治热点库（15–20 条）& AI 速读** | 首页 & 频道二 | 扩充人工审校热点 JSON 库并接 DeepSeek 实时速读（严禁外网自动爬虫） |
| 4 | **典藏判例卷宗库扩充 & DeepSeek 白话讲案** | 频道一 `HistoryPage.tsx` | 增加后端判例库接口及 DeepSeek 通俗“白话讲案”生成 |
| 5 | **权威法条 RAG 智慧普法台（严谨版 / 广西山歌体）** | 频道三 `LawAidPage.tsx` | 构建精选法条 `laws.json` + 轻量 BM25/向量检索 + DeepSeek 生成，开放自由提问与法条原文溯源 |
| 6 | **隐私协议“照妖镜”** | 频道三 `LawAidPage.tsx` | 开放粘贴任意隐私政策，输出风险评分、红/黄/绿逐句标注与《个保法》依据 |
| 10 | **算法代码 / Prompt 双栏 Diff 合规审计台** | 频道四 `CompliancePage.tsx` | 支持贴入任意代码/Prompt，DeepSeek-R1 逐行标红违规风险并渲染真实重构 Diff |
| 11 | **大模型“法治 CT 体检舱”** | 频道四 `CompliancePage.tsx` | 双路并发调用「无护栏裸模型」与「挂载中国法规护栏模型」，实时刷新左右对比与 ECharts 四维雷达图 |
| 15–16 | **统一模型网关、思政红线护栏与断网兜底** | 公共后端 `backend_web/` | 统一托管 DeepSeek/视觉模型密钥（`.env` 隔离），增加思政安全护栏与离线降级演示模式 |

### 2. 三款全屏互动游戏具体玩法（待上线后注册到 `GAME_REGISTRY`）
| 总表序号 | 游戏入口 | 归属频道 | 现状与待完善内容 |
| :-: | :--- | :--- | :--- |
| 12 | **边境检察官**（`border`） | 频道二 | 展位与全屏外壳已就绪，待开发具体边境审查玩法并注册 |
| 13 | **互动情景剧场**（`story`） | 频道三 | 展位与全屏外壳已就绪，待开发多角色/多剧本上传引擎与后端存储接口 |
| 14 | **AI 治理听证法庭**（`hearing`） | 频道四 | 展位与全屏外壳已就绪，待开发多角色 AI 听证盘问、法条举证与裁决书生成 |

### 3. P1 彩蛋与课程交付物
- **P1 锦上添花彩蛋**：烫金电子荣誉证书（总表序号 17）、首页三大角色视角切换、30 秒预制广西法治山歌音频彩蛋。
- **课程汇报交付物**：40 分钟课堂汇报 PPT 与逐字稿、小组分工与人机协同过程迭代留痕归档。

---

## 二（续）、当前已完成工作的可升级完善方向

| 已完成模块 | 当前水准 | 建议后续升级完善方向 |
| :--- | :--- | :--- |
| **国标 AIGC 全格式水印闭环** | 已支持 JPG/PNG/WebP/BMP/TIFF 真实显式角标绘制 + 隐式元数据读写 + HMAC 签名 + PNG 像素 SHA-256 校验 | ① 接入视觉大模型（VLM）对外部无隐式标识网图增加“画面物理/光影逻辑疑点辅助研判”；<br>② 支持自定义角标位置（四角可选）与透明度，支持批量核验及导出《司法核验报告单 PDF》；<br>③ 对 JPEG/WebP 增补感知哈希（pHash）辅助检测裁剪与局部 PS 篡改。 |
| **普通话语音导读 TTS** | 已接入 `edge-tts` 播音级男声 + 本地哈希缓存 + 浏览器离线兜底 | ① 将默认音色升级为更庄重权威的 **`zh-CN-YunyangNeural`（云扬新闻播音腔）**，并在前端提供男/女声与语速切换；<br>② 增加一键离线预缓存脚本，提前把编年史/判例/热点全部生成本地 MP3，彻底避免教室断网回落机械音；<br>③ 补齐播报进度条与暂停/续播控制。 |
| **一键维权文书生成 & Word 导出** | 5 类侵权场景规范模板 + A4 红头预览 + 真实 `.docx` 导出与打印 | ① 接入 DeepSeek 后自动将用户口语化案情润色为严谨法律叙事；<br>② 增加“上传证据截图自动编号并嵌附在 `.docx` 附录页”的证据打包能力；<br>③ 同步补充 12348 / 12315 / 12377 官方在线举报直达入口。 |
| **西大 AI 学术红绿灯** | 关键词规则判定红/黄/绿灯 + 《学位法》依据 + 规范声明复制 | ① 接入 DeepSeek 语义判别，识别更复杂的“半代写/混合改写”灰色学术场景；<br>② 按广西大学本科/研究生论文格式增加可下载的 Word 声明附页。 |
| **全屏游戏舞台框架** | Portal 全屏遮罩 + 原生全屏 + ESC 退出 + 滚动恢复 + Hash 直达 + 通关持久化 | ① 增加三款游戏总进度徽章条，全部通关后一键联动触发 P1 烫金荣誉证书；<br>② 接入后端用户/课堂演示存档接口，支持多终端同步或演示一键清空记录。 |
| **前端构建性能与工程化** | 功能完整通过构建，但单 chunk 体积约 2.7MB（含 Three.js + ECharts） | ① 在 `vite.config.ts` 中通过 `manualChunks` 拆分 `three`、`echarts` 与路由级懒加载（`React.lazy`），将首屏 JS 体积压缩 60%+；<br>② 补充 `backend_web` 自动化 `pytest` 接口测试套件与 GitHub Actions CI 自动构建检查。 |

---

## 三、本地联调启动命令（Windows PowerShell）

```powershell
# 终端 1：启动独立后端（端口 8000）
cd C:\Users\15923\Desktop\GXU-AI-for-the-Rule-of-Law\backend_web
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# 终端 2：启动前端开发或预览服务（已自动代理 /api -> 127.0.0.1:8000）
cd C:\Users\15923\Desktop\GXU-AI-for-the-Rule-of-Law\web
npm run dev
```

---

## 四、GitHub 规范化上传操作清单（Conventional Commits）

> **仓库安全守则**：
> 1. **严禁**向 `upstream/master` 推送或覆盖协作者分支代码；仅推送个人库 `origin/master` 与协作者库独立分支 `upstream/feat/web-guifa-ui`。
> 2. 已通过 `.gitignore` 严格隔离 `backend_web/.venv/`、`backend_web/.cache/`、`__pycache__/`、`web/node_modules/`、`web/dist/` 及 `.env`，环境变量统一通过 `*.env.example` 示范。
> 3. 建议按职责拆分为 **3 条规范 Conventional Commits**，让 GitHub 提交历史清晰可读，也更利于课程过程留痕得分：

```powershell
cd C:\Users\15923\Desktop\GXU-AI-for-the-Rule-of-Law

# 上传前安全核对（确认不包含 .venv / .cache / .env / 密钥）
git status -u

# Commit 1：全屏游戏舞台框架与协作者接入包
git add web/src/App.tsx web/src/index.css web/src/games/ web/src/components/GameLaunchBar.tsx web/src/components/GameStageOverlay.tsx
git commit -m "feat(web): add fullscreen game stage shell and collaborator integration kit"

# Commit 2：独立后端 backend_web 与前端真实业务联调（全格式水印 / TTS / 维权文书 / 学术红绿灯）
git add backend_web/ web/vite.config.ts web/src/vite-env.d.ts web/.env.example web/src/services/ web/src/hooks/ web/src/components/WatermarkWorkbench.tsx web/src/components/ComplaintDocWorkbench.tsx web/src/components/AcademicTrafficLight.tsx web/src/pages/
git commit -m "feat(backend,web): implement multi-format AIGC watermark, Mandarin TTS, complaint docx export and academic check"

# Commit 3：GitHub 规范变更日志与项目进度台账
git add CHANGELOG.md docs/PROGRESS_LOG.md
git commit -m "docs: add CHANGELOG and project progress log for GitHub handoff"

# 推送到个人库与协作者库独立分支（绝不触碰 upstream/master）
git push origin master
git push upstream master:feat/web-guifa-ui
```
