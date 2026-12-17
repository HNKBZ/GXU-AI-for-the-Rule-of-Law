# 《桂法智鉴》全屏沉浸游戏接入指南（协作者 & AI 开发通用）

> 本文档面向参与《桂法智鉴》互动游戏开发的协作者，以及协作者使用的各类 AI 编程助手（Cursor / Claude / Antigravity / Copilot / ChatGPT 等）。  
> 按照本规范开发的游戏模块，**只需修改 1 行注册代码**即可零冲突接入平台的全屏沉浸演练舞台（自动获得全屏切换、ESC 退出、滚动恢复、音效总控、重置触发、Hash 独立直达、通关勋章持久化回写能力）。

---

## 一、三步极速接入流程

### 第 1 步：在独立子目录开发（防多人 Git 冲突）

请在 `web/src/games/` 下以你的游戏 ID 新建目录，所有组件、数据、音效工具、样式都放在该目录内：

| 游戏 ID | 对应演练名称 | 归属频道 | 专属开发目录 | 静态资源目录（图片/音频） |
| :--- | :--- | :--- | :--- | :--- |
| `border` | 边境检察官 | 频道二 · 全球与东盟 | `web/src/games/border/` | `web/public/games/border/` |
| `story` | 互动情景剧场（多角色/支持上传剧本） | 频道三 · 普法与民权 | `web/src/games/story/` | `web/public/games/story/` |
| `hearing` | AI 治理听证法庭 | 频道四 · 合规与伦理 | `web/src/games/hearing/` | `web/public/games/hearing/` |

> **协作红线**：请勿修改 `App.tsx`、`GameStageOverlay.tsx`、`GameStageContext.tsx`、`GlobalPage.tsx`、`LawAidPage.tsx`、`CompliancePage.tsx` 或全局 `index.css`，以免与其他组员产生合并冲突。

### 第 2 步：实现标准入口组件（参考模板）

可以直接复制 [ExampleGameTemplate.tsx](./_template/ExampleGameTemplate.tsx) 作为起点。你的主入口组件只需接收框架传入的 `GameRuntimeProps`：

```tsx
import type { GameRuntimeProps } from '../gameRegistry'

export function BorderGame({
  theme,
  soundEnabled,
  resetNonce,
  onExit,
  onComplete,
  onUpdateStatus,
}: GameRuntimeProps) {
  // 你的游戏主逻辑...
}
```

### 第 3 步：注册 1 行代码即生效

打开 [gameRegistry.ts](./gameRegistry.ts)，导入你的入口组件并注册到 `GAME_REGISTRY`：

```ts
import { BorderGame } from './border/BorderGame'
// import { StoryGame } from './story/StoryGame'
// import { HearingGame } from './hearing/HearingGame'

export const GAME_REGISTRY: Partial<Record<GameId, ComponentType<GameRuntimeProps>>> = {
  border: BorderGame,
}
```

注册完成后，无需任何额外配置，对应频道的启动按钮与 `#game=<id>` 链接就会自动渲染你的游戏！

---

## 二、标准运行时接口（`GameRuntimeProps`）详解

外壳组件 `GameStageOverlay` 已经提供了 **顶部 56px 沉浸指挥栏**，并通过以下 Props 与你的游戏实时通信：

| Prop 名称 | 类型 | 必填响应 | 说明与最佳实践 |
| :--- | :--- | :---: | :--- |
| `gameId` | `'border' \| 'story' \| 'hearing'` | 可选 | 当前挂载的游戏 ID |
| `theme` | `'crimson' \| 'parchment'` | 推荐 | 当前主站皮肤：`crimson`（朱砂鎏金，默认）或 `parchment`（浅金宣纸） |
| `soundEnabled` | `boolean` | **必须** | 顶部指挥栏的音效开关。播放任何 Web Audio / `<audio>` / `window.speechSynthesis` 前必须判断此值；变为 `false` 时应立即停止正在播报的语音或音频 |
| `resetNonce` | `number` | **必须** | 用户点击顶部「重置」按钮时自增（`0 -> 1 -> 2...`）。请用 `useEffect(..., [resetNonce])` 将关卡、数值、对话框、弹窗状态重置回初始态 |
| `onUpdateStatus` | `(statusText: string) => void` | **必须** | 向顶部指挥栏实时推送当前进度文案（建议 12 字以内，如 `待审案卷 2 / 4`、`第 3 幕 · 抹除水印`、`质询席 02 抗辩中`） |
| `onComplete` | `(result: { score?: number; rankTitle?: string }) => void` | **必须** | 游戏通关/结算时调用一次。框架会自动持久化到 `localStorage`，并在用户退出后**自动在频道页点亮对应的通关称号勋章** |
| `onExit` | `() => void` | 推荐 | 主动退出舞台返回原频道（例如结算页的“返回频道”按钮可直接绑定 `onClick={onExit}`） |

---

## 三、布局、视觉与技术规范（避免踩坑）

### 1. 容器尺寸规范（极重要！）
外壳主视口是一个 `flex-1 min-h-0 relative overflow-y-auto overflow-x-hidden flex flex-col` 容器（已扣掉顶部 56px 指挥栏）：
- **正确做法**：你的游戏根节点使用 `className="flex-1 min-h-0 w-full flex flex-col ..."`，在 1280×720（教室投影常见分辨率）到 1920×1080 屏幕下均能铺满且不裁切核心操作按钮。
- **严禁做法**：**不要**在游戏根节点写 `fixed inset-0`、`w-screen h-screen` 或过高的 `z-index`（如 `z-[200]`），否则会盖住顶部指挥栏导致无法点击退出/静音/全屏！游戏内部弹窗请用 `absolute inset-0 z-30`。

### 2. 视觉融合与现成 CSS 特效类
主站已内置一套高端国风鎏金样式类（定义在 `web/src/index.css`），可在你的游戏组件中直接复用，保持全站浑然一体：
- `font-serif-cn`：庄重中文衬线标题字体
- `gold-foil-badge`：流动鎏金浮雕徽章/主按钮（黑金高对比）
- `gold-foil-text`：液态鎏金流光大字（适合深色舞台标题与结局称号）
- `gold-foil-line`：流光金分隔线
- `conic-gold-border`：360° 环绕旋转鎏金边框容器（适合核心法条卡、橙光对话框、结算档案）
- `foil-sheen`：悬停斜掠高光扫过动画（适合选项按钮、印章按钮）
- `energy-track`：流光能量条底轨

### 3. 可用依赖库（已安装，无需新装）
项目 `web/package.json` 已内置以下包，可直接 `import`：
- `react` 19 + `typescript` 5.7 + `tailwindcss` 4
- `lucide-react`（图标库）
- `echarts`（如需结算雷达图/柱状图）
- `three`（如需轻量 3D 动效）
- 如需轻量音效（盖章声、法槌声、提示音），推荐直接用浏览器原生 **Web Audio API** 合成，零外部音频文件依赖、教室离线也能 100% 响。

### 4. 思政红线与静态资源规范
- **法条严格准确**：所有出现的法律名称与条文编号须对照真实中国现行法律（如《中华人民共和国民法典》第 1019/1023 条、《个人信息保护法》第 6/24/28/29 条、《互联网信息服务算法推荐管理规定》第 17/20/21 条、《互联网信息服务深度合成管理规定》第 14 条、《人工智能生成合成内容标识办法》第 4/5/10 条），**绝不可虚构法条**。
- **静态资源路径**：若使用了 AI 生成的立绘/场景图，统一放在 `web/public/games/<gameId>/`，在代码中用 `/games/<gameId>/xxx.png` 引用，注意单张图片尽量压缩在 500KB 以内（WebP/JPG 优先）。
- **无 Key 优雅降级**：若游戏结局评语或听证对话调用了 DeepSeek/后端 API，务必在接口未配置或教室断网时自动降级为内置高质量法理评语，确保 40 分钟课堂演示 **0 报错、0 空白**。

---

## 四、三款内置游戏的专属形态规格与「一键喂给 AI」Prompt

> 组内分工时，负责不同游戏的同学**直接复制对应那一节的 Prompt**，连同 [gameRegistry.ts](./gameRegistry.ts) 和 [_template/ExampleGameTemplate.tsx](./_template/ExampleGameTemplate.tsx) 一起发给自己的 AI 编程助手即可开发；最后只需在 `gameRegistry.ts` 注册 1 行代码。

---

### 1. 边境检察官（`border` · 频道二）

- **目标位置**：`web/src/games/border/BorderGame.tsx`（及同目录数据/子组件）
- **静态资源**：`web/public/games/border/`
- **核心玩法定位**：参考《请出示证件（Papers, Please）》的边境检察官体验——扮演跨境 AI 审查官，核查过境 AI 申报材料与法规要点，作出【合规放行】或【违法拦截】裁决，平衡「法治安全值」与「创新发展值」（具体界面排布与交互细节由协作者自由发挥，只需遵守下方外壳接口规范）。

```text
请为《桂法智鉴》（React 19 + TypeScript + Tailwind CSS 4 + lucide-react）开发「边境检察官」风格的涉外 AI 合规审查互动游戏组件：
- 游戏 ID：border
- 入口文件：web/src/games/border/BorderGame.tsx（组件名 BorderGame）
- 仅新增 web/src/games/border/ 下文件，并在 web/src/games/gameRegistry.ts 的 GAME_REGISTRY 注册 border: BorderGame；禁止修改 App.tsx、GameStageOverlay.tsx、GameStageContext.tsx 及任何频道页面。

【核心玩法与接入要求】：
1. 边境检察官风格体验（根节点 flex-1 min-h-0 w-full flex flex-col，适配 1280×720 ~ 1920×1080，禁止 fixed inset-0 或 h-screen）：
   - 围绕广西—东盟跨境 AI 场景设计多组待审过境对象/申报单（可涵盖 AI 标识缺失、大数据杀熟算法、非遗声音未经授权克隆、合规跨境语料等），支持查看申报详情、核对法规依据，并作出【合规放行 / 违法拦截】裁决。
   - 实时演算「法治安全值」与「创新发展值」双维度指标，审毕展示总评与称号并调用 onComplete({ score, rankTitle })；结算页提供“重新开始”和“返回频道（onExit）”按钮。
2. 接口契约：严格实现 GameRuntimeProps（监听 resetNonce 重置全部状态、遵守 soundEnabled 控制音效/语音、进度变化时调用 onUpdateStatus('简短进度文本')）。
3. 视觉与法条严谨性：延续主站庄重鎏金/宣纸质感，复用 font-serif-cn、gold-foil-badge、gold-foil-text、conic-gold-border、foil-sheen；引用的中国法律法规名称及条款号必须真实准确；完成后确保 `npm run build` 零报错。
```

---

### 2. 互动情景剧场（`story` · 频道三，橙光风格 · 支持多角色与多剧本上传）

- **目标位置**：`web/src/games/story/StoryGame.tsx`（及同目录剧本引擎/子组件）
- **静态资源**：`web/public/games/story/`（存放多套剧本的默认场景图、立绘等）
- **核心玩法定位**：通用橙光 / AVG 情景剧场引擎——不限定单一主角，内置多套法治角色剧本供选择，并支持导入/上传新剧本（JSON/结构化脚本），通过场景切换、角色对话、多分支抉择、属性变化与权威法条卡解锁不同结局。

```text
请为《桂法智鉴》（React 19 + TypeScript + Tailwind CSS 4 + lucide-react）开发「橙光 / AVG 视觉小说」风格的多角色、多剧本互动情景剧场组件：
- 游戏 ID：story
- 入口文件：web/src/games/story/StoryGame.tsx（组件名 StoryGame）
- 仅新增 web/src/games/story/ 下文件（资源放 web/public/games/story/），并在 web/src/games/gameRegistry.ts 的 GAME_REGISTRY 注册 story: StoryGame；禁止修改主站外壳与频道页面。

【核心玩法与接入要求】：
1. 剧本选择与上传大厅 + 橙光演出舞台（根节点 flex-1 min-h-0 w-full flex flex-col relative overflow-hidden，禁止 fixed inset-0 或 h-screen）：
   - 支持选择不同主题与身份的法治剧本（不写死单一角色），并支持导入/上传自定义 JSON 剧本文件运行。
   - 演出态具备背景切换、角色立绘、底部打字机对话框（复用 conic-gold-border）、多分支抉择、属性变化反馈、权威法条卡弹出及多结局结算页。
   - 结局页可预留 DeepSeek 定制评语异步接口并内置离线兜底，通关调用 onComplete({ score, rankTitle })，提供“切换剧本 / 重玩”和“返回频道（onExit）”按钮。
2. 接口契约：严格实现 GameRuntimeProps（监听 resetNonce 重置状态、遵守 soundEnabled 控制音效及 speechSynthesis 播报、推进时调用 onUpdateStatus('当前剧本 · 进度')）。
3. 视觉与法条严谨性：复用 font-serif-cn、gold-foil-badge、gold-foil-text、conic-gold-border、foil-sheen；所有法律条文引用必须真实准确；完成后确保 `npm run build` 零报错。
```

---

### 3. AI 治理听证法庭（`hearing` · 频道四）

- **目标位置**：`web/src/games/hearing/HearingGame.tsx`
- **静态资源**：`web/public/games/hearing/`
- **核心玩法定位**：轻量《逆转裁判》+ AI 听证法庭——围绕广西本土算法侵权争议案，上方 3 个涉案质询席（平台算法总监 / 黑箱调度引擎代理 / 区域数据运营主管）同台就座并带「抗辩防线进度条」，玩家可点击**快捷法条弹药**或**自由打字质询**，由 DeepSeek（带离线智能规则兜底）实时扮演角色推诿狡辩，识破逻辑漏洞后点击 **【法条亮剑 · 举证击破】**，逐一攻破三席并敲响法槌出具《算法向善听证整改令》。

```text
请为《桂法智鉴》（React 19 + TypeScript + Tailwind CSS 4 + lucide-react）开发「AI 法庭 / 听证质询庭（轻量逆转裁判风）」互动组件：
- 游戏 ID：hearing
- 入口文件：web/src/games/hearing/HearingGame.tsx（组件名 HearingGame）
- 仅新增 web/src/games/hearing/ 下文件，并在 web/src/games/gameRegistry.ts 的 GAME_REGISTRY 注册 hearing: HearingGame；禁止修改主站外壳与频道页面。

【核心玩法与界面设计（庄重 AI 法庭对质风）】：
1. 法庭三段式布局（根节点 flex-1 min-h-0 w-full flex flex-col，禁止 fixed inset-0 或 h-screen）：
   - 上部「三席位证人台」：并列展示 01 平台算法总监、02 黑箱调度引擎代理、03 区域数据运营主管；点击切换当前质询对象，每席显示头像/徽记、当前抗辩姿态与「抗辩防线值（100% -> 0% 破防整改）」。
   - 中部「听证庭审记录流」：左右气泡呈现首席质询官提问与涉案角色推诿回复，触发有效法条举证时在舞台中央播放金色【依法亮剑 / 抗辩击破】震撼横幅与 Web Audio 法槌音效（遵守 soundEnabled）。
   - 下部「质询与举证控制台」：
     * 快捷法条弹药区（专为课堂大屏演示防冷场设计）：点击一键发出针对性追问；
     * 自由打字盘问输入框：支持对接后端/DeepSeek API 实时按角色人设生成狡辩回复，且**必须内置关键词+法条匹配离线引擎**，保证断网或未配 API Key 时依然能够流畅质询、识别玩家是否戳中要害并推进破防！
     * 【举证法条】按钮：从案头法规库（《算法推荐管理规定》第 17/20/21 条、《个保法》第 6/29 条、《消保法》第 55 条）选择对应法条击破当前席位。
2. 宣判结算：三席全部击破后触发敲槌动画，生成正式排版的《AI 治理听证整改裁决书》，调用 onComplete({ score, rankTitle }) 并提供“重新开庭”与“返回频道（onExit）”按钮。
3. 接口契约：严格实现 GameRuntimeProps（监听 resetNonce 重置三席防线与庭审记录、遵守 soundEnabled、实时调用 onUpdateStatus('已攻破 X / 3 质询席')）。
4. 视觉融合：庄重法庭深金/朱砂基调，复用 font-serif-cn、gold-foil-badge、gold-foil-text、conic-gold-border、foil-sheen；完成后确保 `npm run build` 零报错。
```

---

## 五、本地调试与提交流程

### 1. 直达调试（无需每次点进频道再滚动）
在 `web/` 目录下启动开发服务器：
```bash
cd web
npm run dev
```
在浏览器中直接打开以下 Hash 地址即可**秒进你的全屏游戏舞台**进行热更新调试：
- 边检站工作台：`http://localhost:5173/#game=border`
- 西大实习生 72 小时：`http://localhost:5173/#game=story`
- AI 治理听证质询庭：`http://localhost:5173/#game=hearing`

### 2. 提交前 6 项自检清单
- [ ] `cd web && npm run build` 零报错通过（含 `tsc -b` 严格类型检查）
- [ ] 仅新增 `web/src/games/<gameId>/`（及可选 `web/public/games/<gameId>/`）并在 `gameRegistry.ts` 注册了 1 行
- [ ] 在 `1280×720` 与 `1920×1080` 下均无按钮被遮挡、未遮住顶部 56px 指挥栏
- [ ] 点击顶部「重置」能真正回到第一关/第一幕；点击顶部「音效开/已静音」能立即控制声音
- [ ] 完整通关后退出舞台，回到原频道页面能看到启动条旁自动点亮你的 `rankTitle` 通关徽章
- [ ] 按 `ESC` 或点击「返回频道」能平滑关闭并停留在原频道滚动位置，控制台 **0 报错**
