import { useState } from 'react'
import {
  Search,
  Sparkles,
  BookOpen,
  Globe2,
  ShieldCheck,
  Cpu,
  ArrowUpRight,
  ChevronRight,
  X,
  Flame,
  Volume2,
  Square,
  Loader2,
} from 'lucide-react'
import { AUTHORITY_NEWS, type ChannelId, type NewsItem } from '../data/siteData'
import { LegalGlobe } from '../components/LegalGlobe'
import { ThoughtCompass } from '../components/ThoughtCompass'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'
import { useMandarinTTS } from '../hooks/useMandarinTTS'

interface HomePageProps {
  onSelectChannel: (ch: ChannelId) => void
}

const DEMO_QUERIES = [
  '未经授权用 AI 克隆广西非遗传承人声音带货违法吗？',
  '“三月三”旅游订酒店遭遇算法大数据杀熟怎么维权？',
  '2025 施行的《AI 生成合成内容标识办法》有哪些硬性要求？',
]

const MARQUEE_QUOTES = [
  '习近平法治思想：坚持以人民为中心，依法保障数字时代公民人格尊严与合法权益',
  '2025 重磅新规：《人工智能生成合成内容标识办法》施行，显式提示 + 隐式元数据全面落地',
  '广西面向东盟开放前沿：探索中国—东盟多语种 AI 治理合作与跨境数据安全评估底座',
  '最高法标杆判例：全国首例 AI 声音侵权案明确可识别 AI 合成声音受《民法典》声音权保护',
  '《全球人工智能治理倡议》：坚持以人为本、智能向善，反对算法霸权，弥合智能鸿沟',
]

const CHANNEL_CORRIDOR: {
  id: ChannelId
  num: string
  en: string
  title: string
  desc: string
  icon: typeof BookOpen
}[] = [
  {
    id: 'history',
    num: '01',
    en: 'LEGAL HERITAGE',
    title: '法脉与典例',
    desc: '新中国法治建设与 AI 治理双轨编年史、发光飞线径向知识星图与全国真实判例卷宗库。',
    icon: BookOpen,
  },
  {
    id: 'global',
    num: '02',
    en: 'GLOBAL & ASEAN',
    title: '全球与东盟',
    desc: '人工审校国内外及广西热点、50m 地理中国—东盟涉外地图、中外治理对比与《边境检察官》互动。',
    icon: Globe2,
  },
  {
    id: 'lawaid',
    num: '03',
    en: 'CIVIC RIGHTS',
    title: '普法与民权',
    desc: '权威法条 RAG 普法台、民权自救三件套、西大 AI 学术红绿灯与支持多角色多剧本的互动情景剧场。',
    icon: ShieldCheck,
  },
  {
    id: 'compliance',
    num: '04',
    en: 'COMPLIANCE LAB',
    title: '合规与伦理',
    desc: '国标 AIGC 水印签发核验闭环、双栏代码 Diff 合规审计、大模型法治 CT 体检与 AI 治理听证法庭。',
    icon: Cpu,
  },
]

export function HomePage({ onSelectChannel }: HomePageProps) {
  const tts = useMandarinTTS()
  const [query, setQuery] = useState('')
  const [showReasoning, setShowReasoning] = useState(false)
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null)

  const handleSearch = (q?: string) => {
    const finalQ = (q ?? query).trim() || DEMO_QUERIES[0]
    setQuery(finalQ)
    setSubmittedQuery(finalQ)
    setShowReasoning(true)
  }

  const headlineNews = AUTHORITY_NEWS[0]
  const restNews = AUTHORITY_NEWS.slice(1, 5)

  return (
    <div className="w-full">
      {/* ==================== 通栏一：全宽破框 Hero 主舞台 ==================== */}
      <section className="hero-fullbleed w-full">
        <GoldParticleField density={62} />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 75% 48%, rgba(252, 222, 128, 0.24), transparent 46%), radial-gradient(circle at 18% 22%, rgba(255, 228, 148, 0.16), transparent 42%)',
          }}
        />

        <div className="page-container pt-8 pb-10 lg:pt-10 lg:pb-12 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* 左侧主叙事 + 超级搜索框 */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="gold-foil-badge text-[11px] font-bold px-3.5 py-1 rounded-full tracking-wider">
                  主题四 · 法治建设与 AI 治理规范
                </span>
                <span className="text-xs px-3 py-1 rounded-full border border-[#f0d68a]/45 text-[#f7e5b2] bg-white/8 backdrop-blur-xs">
                  广西大学人工智能专业 · 课程实践平台
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="font-serif-cn text-4xl sm:text-5xl xl:text-[62px] font-bold tracking-[0.12em] leading-[1.15] hero-title-fx">
                  良法善治
                  <span className="mx-3 gold-foil-text">·</span>
                  <span className="gold-foil-text">智护壮乡</span>
                </h1>
                <div className="gold-foil-line w-64 rounded-full" />
                <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl pt-1">
                  以<strong className="text-[#f7e2a4] font-semibold">习近平法治思想</strong>为魂，贯通
                  <strong className="text-white">“AI 赋能法治建设”</strong>与
                  <strong className="text-white">“法治规范 AI 发展”</strong>
                  双主线，立足广西、面向东盟，打造庄重可信的新时代智慧法治综合平台。
                </p>
              </div>

              {/* 圆润鎏金搜索胶囊 */}
              <div className="max-w-2xl pt-1">
                <div className="flex items-center bg-white rounded-full p-1.5 shadow-2xl border-2 border-[#e0be69]/80 focus-within:border-[#fff0b3]">
                  <Search className="w-5 h-5 text-[#961820] ml-4 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="输入任意法治或 AI 治理问题，展开 DeepSeek-R1 法理推演..."
                    className="w-full px-3.5 py-2.5 text-sm text-[#2a1112] placeholder:text-[#8c6365] bg-transparent outline-none"
                  />
                  <button
                    onClick={() => handleSearch()}
                    className="px-6 py-2.5 rounded-full text-sm font-bold shrink-0 transition-transform hover:scale-[1.03] cursor-pointer flex items-center gap-1.5 gold-foil-badge foil-sheen"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>法理速答</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3.5">
                  <span className="text-[11px] text-white/70">试试问：</span>
                  {DEMO_QUERIES.map((dq, i) => (
                    <button
                      key={i}
                      onClick={() => handleSearch(dq)}
                      className="text-[11px] px-3 py-1 rounded-full bg-white/10 hover:bg-white/22 text-white/95 border border-white/20 transition-colors cursor-pointer truncate max-w-[270px]"
                    >
                      {dq}
                    </button>
                  ))}
                </div>
              </div>

              {/* 展开的 DeepSeek-R1 法理推演板 */}
              {showReasoning && (
                <div className="max-w-2xl rounded-2xl bg-black/40 border border-[#f0cf78]/65 p-4 backdrop-blur-md space-y-3 page-enter">
                  <div className="flex items-center justify-between border-b border-white/15 pb-2">
                    <span className="text-xs font-bold gold-foil-text tracking-wide">
                      DeepSeek-R1 法理推演板
                    </span>
                    <button onClick={() => setShowReasoning(false)} className="text-white/65 hover:text-white cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-white/95">
                    <span className="text-white/60">问题：</span>
                    {submittedQuery}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                      <div className="text-[#f7e2a4] font-semibold mb-0.5">① 要素提取</div>
                      <div className="text-white/80">界定主体权益边界与 AI 技术侵权形态。</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                      <div className="text-[#f7e2a4] font-semibold mb-0.5">② 法条溯源</div>
                      <div className="text-white/80">定位《民法典》/《个保法》/《AI 标识办法》。</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
                      <div className="text-[#f7e2a4] font-semibold mb-0.5">③ 原则校验</div>
                      <div className="text-white/80">落实以人民为中心，给出合规与维权指引。</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 右侧：50m 高清自然地貌 3D 真实地球 */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <LegalGlobe />
            </div>
          </div>
        </div>

        <HeroWave />
      </section>

      {/* ==================== 动态鎏金法治金句与要闻跑马灯播报带 ==================== */}
      <div
        className="w-full py-2.5 border-y overflow-hidden relative"
        style={{
          backgroundColor: 'var(--bg-surface-soft)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="marquee-track flex items-center gap-12 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
          {[...MARQUEE_QUOTES, ...MARQUEE_QUOTES].map((txt, idx) => (
            <span key={idx} className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <span className="w-2 h-2 rotate-45 inline-block gold-foil-badge shrink-0" />
              <span>{txt}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ==================== 通栏二：11 节点动态旋转星盘 + 360° 流光金边热榜 ==================== */}
      <section className="band-primary py-12 lg:py-16 relative overflow-hidden">
        {/* 下半屏飘动的柔和鎏金/朱砂环境光球，让画面彻底活起来！ */}
        <div
          className="ambient-orb w-96 h-96 -left-24 top-10"
          style={{ background: 'radial-gradient(circle, rgba(235, 193, 94, 0.18), transparent 70%)' }}
        />
        <div
          className="ambient-orb w-80 h-80 right-10 bottom-8"
          style={{
            background: 'radial-gradient(circle, rgba(168, 28, 36, 0.12), transparent 70%)',
            animationDelay: '-5s',
          }}
        />

        <div className="page-container relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-start">
            {/* 左 7 列：完整 11 节点三层旋转天文鎏金罗盘 */}
            <div className="lg:col-span-7">
              <ThoughtCompass onNavigate={onSelectChannel} />
            </div>

            {/* 右 5 列：360° 流光金边头条 + 悬停流光杂志热榜 */}
            <div className="lg:col-span-5 flex flex-col justify-between h-full">
              <div className="flex items-end justify-between pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <span className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                    AUTHORITY DISPATCH · 审校热点
                  </span>
                  <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                    权威法治热榜 Top 5
                  </h2>
                </div>
                <button
                  onClick={() => onSelectChannel('global')}
                  className="text-xs font-bold inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                  style={{ color: 'var(--accent-main)' }}
                >
                  全部热点
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 头条大要闻：360° 永动旋转鎏金流光边框 + 鼠标聚光灯 */}
              <div className="mt-5">
                <SpotlightCard goldBorder tilt onClick={() => setSelectedNews(headlineNews)} className="p-5 cursor-pointer group">
                  <div className="flex items-center gap-2 text-[11px] mb-2">
                    <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full bg-[#a81c24] text-white">
                      <Flame className="w-3 h-3 text-[#ffe599]" />
                      头条 · 01
                    </span>
                    <span className="font-bold" style={{ color: 'var(--accent-gold-solid)' }}>{headlineNews.tag}</span>
                    <span style={{ color: 'var(--text-muted)' }}>· {headlineNews.source}</span>
                  </div>
                  <h3
                    className="font-serif-cn text-base sm:text-lg font-bold leading-snug group-hover:underline"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {headlineNews.title}
                  </h3>
                  <p className="text-xs sm:text-sm mt-2 leading-relaxed line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {headlineNews.summary}
                  </p>
                </SpotlightCard>
              </div>

              {/* 2-5 条悬停扫光列表 */}
              <div className="divide-y mt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                {restNews.map((item, idx) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedNews(item)}
                    className="foil-sheen w-full text-left py-4 px-3 rounded-xl flex items-start gap-4 group cursor-pointer transition-all hover:translate-x-1"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="font-serif-cn text-2xl font-bold gold-foil-text-dark leading-none pt-0.5 shrink-0">
                      0{idx + 2}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-sm font-bold leading-snug group-hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.title}
                      </div>
                      <div className="flex items-center gap-2.5 mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-bold" style={{ color: 'var(--accent-main)' }}>
                          {item.tag}
                        </span>
                        <span>{item.source}</span>
                        <span className="ml-auto">{item.date}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏三：3D 磁吸聚光灯 · 四大核心业务频道长廊 ==================== */}
      <section className="band-alt py-14 lg:py-16 border-t relative overflow-hidden" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="ambient-orb w-96 h-96 left-1/3 -top-24"
          style={{ background: 'radial-gradient(circle, rgba(235, 193, 94, 0.2), transparent 70%)' }}
        />

        <div className="page-container relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                PLATFORM ARCHITECTURE · 频道长廊
              </span>
              <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                四大核心业务频道
              </h2>
            </div>
            <p className="text-xs sm:text-sm max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              悬停体验 3D 磁吸鎏金聚光灯交互——前三频道聚焦“AI 赋能法治建设”，第四频道专攻“法治伦理规范 AI”。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CHANNEL_CORRIDOR.map((ch) => {
              const Icon = ch.icon
              return (
                <SpotlightCard
                  key={ch.id}
                  tilt
                  onClick={() => onSelectChannel(ch.id)}
                  className="p-6 flex flex-col justify-between cursor-pointer group foil-sheen"
                >
                  <div>
                    {/* 顶部奔涌能量流光条 */}
                    <div className="h-[3px] w-full rounded-full energy-track mb-5" />
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-serif-cn text-3xl font-bold gold-foil-text-dark">{ch.num}</span>
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110 gold-foil-badge"
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="text-[10px] font-bold tracking-[0.18em] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {ch.en}
                    </div>
                    <h3 className="font-serif-cn text-xl font-bold mb-2.5 flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                      <span>{ch.title}</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style={{ color: 'var(--accent-gold-solid)' }} />
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed mb-5" style={{ color: 'var(--text-secondary)' }}>
                      {ch.desc}
                    </p>
                  </div>

                  <div
                    className="pt-3 border-t flex items-center justify-between text-xs font-bold"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-gold-solid)' }}
                  >
                    <span>进入频道探索</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </SpotlightCard>
              )
            })}
          </div>
        </div>
      </section>

      {/* 热点速读弹窗 */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            tts.stop()
            setSelectedNews(null)
          }}
        >
          <div className="conic-gold-border max-w-xl w-full" onClick={(e) => e.stopPropagation()}>
            <div className="conic-gold-inner p-6 sm:p-7 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="gold-foil-badge text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                      {selectedNews.category} · {selectedNews.tag}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {selectedNews.source} · {selectedNews.date}
                    </span>
                  </div>
                  <h3 className="font-serif-cn text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                    {selectedNews.title}
                  </h3>
                </div>
                <button
                  onClick={() => {
                    tts.stop()
                    setSelectedNews(null)
                  }}
                  className="p-1 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {selectedNews.summary}
              </p>
              <div className="pl-4 py-1 border-l-2 text-xs" style={{ borderLeftColor: 'var(--accent-gold-solid)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>适用法条依据：</strong>
                <span style={{ color: 'var(--text-secondary)' }}>{selectedNews.lawRef}</span>
              </div>
              <div className="p-4 rounded-2xl text-xs sm:text-sm leading-relaxed" style={{ backgroundColor: 'var(--accent-red-soft)', color: 'var(--text-primary)' }}>
                <strong style={{ color: 'var(--accent-red)' }}>习近平法治思想微评：</strong>
                {selectedNews.commentary}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void tts.speak(
                      `home-news-${selectedNews.id}`,
                      `${selectedNews.title}。来源：${selectedNews.source}。${selectedNews.summary}适用法条依据：${selectedNews.lawRef}。法治思想微评：${selectedNews.commentary}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border cursor-pointer"
                  style={
                    tts.speakingKey === `home-news-${selectedNews.id}`
                      ? { backgroundColor: 'var(--accent-main)', borderColor: 'var(--accent-main)', color: '#fff' }
                      : { backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }
                  }
                >
                  {tts.loadingKey === `home-news-${selectedNews.id}` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-gold-solid)' }} />
                  ) : tts.speakingKey === `home-news-${selectedNews.id}` ? (
                    <Square className="w-3.5 h-3.5 fill-current text-[#f7df96]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold-solid)' }} />
                  )}
                  <span>
                    {tts.loadingKey === `home-news-${selectedNews.id}`
                      ? '正在合成语音...'
                      : tts.speakingKey === `home-news-${selectedNews.id}`
                        ? '停止播报'
                        : '普通话语音速听'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    tts.stop()
                    setSelectedNews(null)
                    onSelectChannel('global')
                  }}
                  className="foil-sheen px-5 py-2 rounded-full text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-main)' }}
                >
                  进入全球与东盟频道 →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
