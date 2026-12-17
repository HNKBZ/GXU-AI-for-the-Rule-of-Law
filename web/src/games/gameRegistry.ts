import type { ComponentType } from 'react'
import type { ChannelId, ThemeMode } from '../data/siteData'

export type GameId = 'border' | 'story' | 'hearing'

export interface GameCompletionRecord {
  completed: boolean
  score?: number
  rankTitle?: string
  completedAt?: string
}

export type GameProgressMap = Partial<Record<GameId, GameCompletionRecord>>

/**
 * 未来每个具体游戏模块挂载到全屏舞台时统一接收的运行时接口。
 * 开发具体游戏时，只需实现接收此 Props 的组件并注册到 GAME_REGISTRY 即可。
 */
export interface GameRuntimeProps {
  gameId: GameId
  theme: ThemeMode
  soundEnabled: boolean
  resetNonce: number
  onExit: () => void
  onComplete: (result: { score?: number; rankTitle?: string }) => void
  onUpdateStatus: (statusText: string) => void
}

export interface GameMeta {
  id: GameId
  channel: ChannelId
  channelLabel: string
  badge: string
  title: string
  subtitle: string
  roleTitle: string
  estimatedTime: string
  stageMode: string
  metrics: { label: string; color: string }[]
  statutes: string[]
  briefingSteps: { step: string; title: string; detail: string }[]
  accentGradient: string
}

export const GAME_METAS: Record<GameId, GameMeta> = {
  border: {
    id: 'border',
    channel: 'global',
    channelLabel: '频道二 · 全球与东盟',
    badge: '边境检察官',
    title: '边境检察官',
    subtitle: '边境检察官涉外 AI 合规审查互动 · 核查跨境申报并作出合规放行或违法拦截裁决',
    roleTitle: '跨境 AI 边境合规审查官',
    estimatedTime: '跨境涉外实景演练',
    stageMode: '边境检察官风格互动',
    metrics: [
      { label: '法治安全值', color: '#f59e0b' },
      { label: '创新发展值', color: '#34d399' },
    ],
    statutes: [
      '《人工智能生成合成内容标识办法》第 4、10 条',
      '《个人信息保护法》第 24 条',
      '《中华人民共和国民法典》第 1023 条',
      '《全球人工智能治理倡议》',
    ],
    briefingSteps: [
      {
        step: '01',
        title: '查验过境证据包',
        detail: '依次调阅 4 份广西/东盟跨境 AI 申报案卷，查验图片元数据、算法片段、语音证据与跨境文案。',
      },
      {
        step: '02',
        title: '对照案头法典签',
        detail: '依据我国 AI 治理法规与东盟跨境规则识别违规红线，避免“一刀切”或“失守底线”。',
      },
      {
        step: '03',
        title: '落印裁决与评估',
        detail: '加盖【合规放行】或【违法拦截】印章，动态平衡安全与发展双指标并生成执勤评定。',
      },
    ],
    accentGradient: 'radial-gradient(circle at 20% 20%, rgba(168, 28, 36, 0.34), transparent 52%), radial-gradient(circle at 82% 78%, rgba(212, 155, 47, 0.25), transparent 50%)',
  },
  story: {
    id: 'story',
    channel: 'lawaid',
    channelLabel: '频道三 · 普法与民权',
    badge: '橙光情景互动',
    title: '互动情景剧场',
    subtitle: '多角色、多剧本橙光式情景互动舞台 · 支持自由扮演不同法治角色并导入扩展剧本',
    roleTitle: '可自由选择剧本角色',
    estimatedTime: '多角色 · 支持剧本扩展',
    stageMode: '橙光情景剧场',
    metrics: [
      { label: '法治底线', color: '#34d399' },
      { label: '民权温度', color: '#f7df96' },
      { label: '创新发展', color: '#93c5fd' },
    ],
    statutes: [
      '《个人信息保护法》第 24 条（反自动化价格歧视）',
      '《中华人民共和国民法典》第 1023 条（声音权保护）',
      '《人工智能生成合成内容标识办法》第 10 条',
      '《生成式人工智能服务管理暂行办法》第 4 条',
    ],
    briefingSteps: [
      {
        step: '01',
        title: '置身南宁真实职场',
        detail: '化身初入南宁琅东科技公司的西大 AI 实习生，亲历“三月三”杀熟、非遗盗声、抹除水印与跨境偏见四幕考验。',
      },
      {
        step: '02',
        title: '关键节点合规抉择',
        detail: '在商业施压与法治原则间作出判断，实时触发三维数值波动并弹出对应权威法条溯源卡。',
      },
      {
        step: '03',
        title: '解锁专属命运档案',
        detail: '四幕完结后根据三维度综合轨迹解锁专属称号结局，并支持接入 DeepSeek 生成定制评语。',
      },
    ],
    accentGradient: 'radial-gradient(circle at 76% 24%, rgba(235, 193, 94, 0.28), transparent 48%), radial-gradient(circle at 18% 82%, rgba(23, 107, 72, 0.28), transparent 50%)',
  },
  hearing: {
    id: 'hearing',
    channel: 'compliance',
    channelLabel: '频道四 · 合规与伦理',
    badge: 'AI 模拟法庭',
    title: 'AI 治理听证法庭',
    subtitle: 'AI 法庭听证质询互动 · 围绕算法争议案与涉案 AI 角色展开盘问、举证与整改裁决',
    roleTitle: 'AI 法庭首席质询官',
    estimatedTime: '多席位听证质询',
    stageMode: 'AI 法庭互动质询',
    metrics: [
      { label: '算法总监席', color: '#fca5a5' },
      { label: '调度引擎席', color: '#fcd34d' },
      { label: '数据运营席', color: '#93c5fd' },
    ],
    statutes: [
      '《互联网信息服务算法推荐管理规定》第 17、20、21 条',
      '《个人信息保护法》第 6、29 条',
      '《消费者权益保护法》第 55 条',
      '依法治国与以德治国相结合原则',
    ],
    briefingSteps: [
      {
        step: '01',
        title: '听取三席位初始陈述',
        detail: '直面平台算法总监、黑箱调度引擎代理与区域数据运营主管三方陈述，锁定技术推诿话术。',
      },
      {
        step: '02',
        title: '定向追问与法条举证',
        detail: '选择快捷法条弹药或自由输入盘问问题，层层攻破“算法中立”“默认勾选”等伪合规借口。',
      },
      {
        step: '03',
        title: '敲响法槌宣判整改',
        detail: '完成三席位质询后出具《算法向善听证整改令》，推动黑箱算法回归公开公平轨道。',
      },
    ],
    accentGradient: 'radial-gradient(circle at 50% 14%, rgba(212, 155, 47, 0.26), transparent 52%), radial-gradient(circle at 20% 80%, rgba(168, 28, 36, 0.26), transparent 50%)',
  },
}

/**
 * 具体游戏组件注册表：
 * 协作者或 AI 开发完具体游戏后，只需在此映射表中注册 1 行代码即可自动接入全屏沉浸舞台。
 * 详细接口规范与 AI Prompt 模板见同目录：GAME_INTEGRATION_GUIDE.md
 * 最小可运行参考代码见：_template/ExampleGameTemplate.tsx
 *
 * 示例：
 *   import { BorderGame } from './border/BorderGame'
 *   export const GAME_REGISTRY: Partial<Record<GameId, ComponentType<GameRuntimeProps>>> = {
 *     border: BorderGame,
 *   }
 */
export const GAME_REGISTRY: Partial<Record<GameId, ComponentType<GameRuntimeProps>>> = {}

export function isValidGameId(value: string | null | undefined): value is GameId {
  return value === 'border' || value === 'story' || value === 'hearing'
}
