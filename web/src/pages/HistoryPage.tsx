import { useState } from 'react'
import { Volume2, Square, Loader2, FileText, SlidersHorizontal, Sparkles } from 'lucide-react'
import {
  DUAL_TIMELINE,
  CLASSIC_CASES,
  TIME_SHUTTLE_SCENARIOS,
  type ThemeMode,
} from '../data/siteData'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'
import { LegalPrism3D } from '../components/LegalPrism3D'
import { useMandarinTTS } from '../hooks/useMandarinTTS'

interface HistoryPageProps {
  theme: ThemeMode
}

export function HistoryPage({ theme }: HistoryPageProps) {
  const tts = useMandarinTTS()
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(5)
  const [scenarioKey, setScenarioKey] = useState<'voice' | 'price'>('voice')
  const [eraIdx, setEraIdx] = useState(3)
  const [caseFilter, setCaseFilter] = useState<'全部' | 'AI 治理判例' | '经典民生判例'>('全部')
  const [activeCaseId, setActiveCaseId] = useState(CLASSIC_CASES[0].id)

  const currentNode = DUAL_TIMELINE[selectedNodeIdx]
  const currentScenario = TIME_SHUTTLE_SCENARIOS[scenarioKey]
  const currentEra = currentScenario.stages[eraIdx]

  const filteredCases =
    caseFilter === '全部' ? CLASSIC_CASES : CLASSIC_CASES.filter((c) => c.type === caseFilter)
  const activeCase = filteredCases.find((c) => c.id === activeCaseId) ?? filteredCases[0]

  return (
    <div className="w-full">
      {/* 全宽破框头屏 */}
      <section className="hero-fullbleed w-full">
        <GoldParticleField density={36} />
        <div className="page-container pt-10 pb-8 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                频道一 · 法脉与典例
              </span>
              <span className="text-xs text-white/75">锚定维度：全面依法治国历程 × 人工智能法治</span>
            </div>
            <h1 className="font-serif-cn text-3xl sm:text-4xl xl:text-[42px] font-bold tracking-wide hero-title-fx">
              法脉长河 · 中国法治与 AI 治理演进
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              回溯新中国法治建设的壮阔脉络与习近平法治思想确立历程，清晰呈现我国在算法、深度合成与大模型标识治理领域的全球领跑实践。
            </p>
          </div>
          <div className="text-xs text-[#f6e09e] border-l-2 border-[#e6c471] pl-4 py-1 shrink-0">
            <div>双轨法治编年史 · 典藏司法判例</div>
            <div className="text-white/65 mt-0.5">分层知识星图 · 历代法治纵深</div>
          </div>
        </div>
        <HeroWave />
      </section>

      {/* ==================== 通栏一：横贯全宽的真烫金星轨编年史（去豆腐块！） ==================== */}
      <section className="band-primary py-12 lg:py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                DUAL-TRACK CHRONICLE · 历史脉络
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                中国法治建设 × AI 治理双轨编年史
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                void tts.speak(
                  `timeline-${currentNode.year}`,
                  `${currentNode.year}年，${currentNode.title}。${currentNode.subtitle}。${currentNode.desc}历史意义：${currentNode.significance}`,
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full border cursor-pointer foil-sheen"
              style={
                tts.speakingKey === `timeline-${currentNode.year}`
                  ? {
                      backgroundColor: 'var(--accent-main)',
                      borderColor: 'var(--accent-main)',
                      color: '#fff',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-soft)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }
              }
            >
              {tts.loadingKey === `timeline-${currentNode.year}` ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-gold-solid)' }} />
              ) : tts.speakingKey === `timeline-${currentNode.year}` ? (
                <Square className="w-3.5 h-3.5 fill-current text-[#f7df96]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold-solid)' }} />
              )}
              <span>
                {tts.loadingKey === `timeline-${currentNode.year}`
                  ? '正在合成普通话...'
                  : tts.speakingKey === `timeline-${currentNode.year}`
                    ? '停止播报'
                    : `普通话语音导读（${currentNode.year}）`}
              </span>
            </button>
          </div>

          {/* 流畅奔涌能量星轨轴 */}
          <div className="relative py-6 mb-8 overflow-x-auto">
            <div className="min-w-[780px] relative">
              <div className="absolute left-6 right-6 top-[44px] h-[4px] rounded-full energy-track" />

              <div className="grid grid-cols-6 gap-4 relative z-10">
                {DUAL_TIMELINE.map((node, idx) => {
                  const active = idx === selectedNodeIdx
                  const isAI = node.track === 'ai'
                  return (
                    <button
                      key={node.year}
                      onClick={() => setSelectedNodeIdx(idx)}
                      className="flex flex-col items-center text-center group cursor-pointer"
                    >
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full mb-2.5"
                        style={{
                          backgroundColor: isAI ? 'var(--accent-gold-soft)' : 'var(--accent-main-soft)',
                          color: isAI ? 'var(--accent-gold-solid)' : 'var(--accent-main)',
                        }}
                      >
                        {isAI ? 'AI 治理轨' : '法治主轨'}
                      </span>

                      {/* 圆形星轨节点 */}
                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center font-serif-cn text-[11px] font-bold transition-all duration-300 border-2 ${
                          active ? 'scale-125 pulse-gold-aura' : 'group-hover:scale-110'
                        }`}
                        style={
                          active
                            ? {
                                background: isAI
                                  ? 'linear-gradient(135deg, #9a6c1d, #e4be64)'
                                  : 'linear-gradient(135deg, var(--bg-hero-from), var(--bg-hero-to))',
                                color: '#ffffff',
                                borderColor: '#f7e2a4',
                              }
                            : {
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-primary)',
                                borderColor: isAI ? '#d4af5a' : 'var(--border-strong)',
                              }
                        }
                      >
                        {idx + 1}
                      </div>

                      <div
                        className="font-serif-cn text-sm font-bold mt-3"
                        style={{ color: active ? 'var(--accent-red)' : 'var(--text-primary)' }}
                      >
                        {node.year}
                      </div>
                      <div
                        className="text-xs mt-1 leading-snug line-clamp-2 max-w-[140px]"
                        style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
                      >
                        {node.title}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 360° 流光鎏金详读面板 */}
          <SpotlightCard goldBorder tilt={false} className="p-6 sm:p-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="font-serif-cn text-3xl font-bold gold-foil-text-dark">{currentNode.year}</span>
                  <span className="gold-foil-badge text-xs font-bold px-3 py-0.5 rounded-full">
                    {currentNode.subtitle}
                  </span>
                </div>
                <h3 className="font-serif-cn text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {currentNode.title}
                </h3>
                <p className="text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
                  {currentNode.desc}
                </p>
              </div>
              <div
                className="lg:col-span-4 pl-5 py-2 border-l-3 space-y-1.5"
                style={{ borderLeftColor: 'var(--accent-red)' }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--accent-red)' }}>
                  历史坐标与时代意义
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  {currentNode.significance}
                </p>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* ==================== 通栏二：时空维权滑块 × 径向分层法治知识星图 ==================== */}
      <section className="band-alt py-12 lg:py-14 border-y" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="page-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* 左 5 列：时空维权年代滑块 */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] uppercase" style={{ color: 'var(--accent-red)' }}>
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  HISTORICAL COMPARISON · 历代维权对照
                </span>
                <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                  法治进程今昔对照
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  拖动指针，直观见证同一广西生活维权难题的法律兜底巨变
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setScenarioKey('voice')}
                  className="text-xs font-semibold px-4 py-2 rounded-full cursor-pointer transition-all"
                  style={
                    scenarioKey === 'voice'
                      ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                      : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }
                  }
                >
                  非遗声音被 AI 盗用带货
                </button>
                <button
                  onClick={() => setScenarioKey('price')}
                  className="text-xs font-semibold px-4 py-2 rounded-full cursor-pointer transition-all"
                  style={
                    scenarioKey === 'price'
                      ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                      : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }
                  }
                >
                  “三月三”酒店大数据杀熟
                </button>
              </div>

              <div className="soft-panel rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span style={{ color: 'var(--text-primary)' }}>{currentEra.era}</span>
                  <span className="gold-foil-badge px-2.5 py-0.5 rounded-full text-[11px]">
                    {currentEra.badge}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={eraIdx}
                  onChange={(e) => setEraIdx(Number(e.target.value))}
                  className="w-full accent-[#b9892f] cursor-pointer"
                />

                <div className="flex justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {currentScenario.stages.map((st, idx) => (
                    <button
                      key={st.era}
                      onClick={() => setEraIdx(idx)}
                      className="cursor-pointer hover:underline"
                      style={{
                        fontWeight: idx === eraIdx ? 700 : 400,
                        color: idx === eraIdx ? 'var(--accent-main)' : undefined,
                      }}
                    >
                      {st.era.split(' ')[0]}
                    </button>
                  ))}
                </div>

                <div className="pt-3 border-t space-y-2.5 text-xs leading-relaxed" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span style={{ color: 'var(--text-muted)' }}>群众当时维权难度</span>
                    <div className="flex items-center gap-2">
                      <div className="w-28 h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${currentEra.difficulty}%`,
                            backgroundColor: currentEra.difficulty > 50 ? '#a62424' : '#176b48',
                          }}
                        />
                      </div>
                      <strong style={{ color: currentEra.difficulty > 50 ? 'var(--accent-red)' : 'var(--accent-emerald)' }}>
                        {currentEra.difficulty}%
                      </strong>
                    </div>
                  </div>
                  <p style={{ color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>法治供给：</strong>
                    {currentEra.lawStatus}
                  </p>
                  <p style={{ color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>维权结果：</strong>
                    {currentEra.outcome}
                  </p>
                  <p style={{ color: 'var(--accent-gold-solid)' }}>
                    <strong>主要依据：</strong>
                    {currentEra.laws}
                  </p>
                </div>
              </div>
            </div>

            {/* 右 7 列：Three.js 3D 悬浮鎏金四面法治棱镜 */}
            <div className="lg:col-span-7">
              <LegalPrism3D theme={theme} />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏三：非对称杂志式典藏判例卷宗展厅 ==================== */}
      <section className="band-primary py-12 lg:py-16">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b mb-8" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-red)' }}>
                LANDMARK RULINGS · 权威判例
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                全国典藏判例卷宗展厅
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              {(['全部', 'AI 治理判例', '经典民生判例'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setCaseFilter(tab)}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                  style={
                    caseFilter === tab
                      ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                      : { backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }
                  }
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* 非对称杂志布局：左 7 列主卷宗精读 + 右 5 列轻盈目录切换 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {activeCase && (
              <div className="lg:col-span-7">
                <SpotlightCard goldBorder tilt={false} className="p-6 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                        {activeCase.type}
                      </span>
                      <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        {activeCase.court} · {activeCase.year}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void tts.speak(
                          `case-${activeCase.id}`,
                          `${activeCase.title}，审理法院：${activeCase.court}。案情还原：${activeCase.facts}裁判要旨：${activeCase.ruling}法条依据：${activeCase.lawBasis}。工程警示：${activeCase.aiLesson}`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors"
                      style={
                        tts.speakingKey === `case-${activeCase.id}`
                          ? { backgroundColor: 'var(--accent-main)', borderColor: 'var(--accent-main)', color: '#fff' }
                          : { backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }
                      }
                    >
                      {tts.loadingKey === `case-${activeCase.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-gold-solid)' }} />
                      ) : tts.speakingKey === `case-${activeCase.id}` ? (
                        <Square className="w-3.5 h-3.5 fill-current text-[#f7df96]" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold-solid)' }} />
                      )}
                      <span>
                        {tts.loadingKey === `case-${activeCase.id}`
                          ? '合成中...'
                          : tts.speakingKey === `case-${activeCase.id}`
                            ? '停止听案'
                            : '普通话语音听案'}
                      </span>
                    </button>
                  </div>

                  <h3 className="font-serif-cn text-2xl sm:text-3xl font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {activeCase.title}
                  </h3>

                  <div className="space-y-4 text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
                    <p>
                      <strong style={{ color: 'var(--text-primary)' }}>案情还原：</strong>
                      {activeCase.facts}
                    </p>
                    <p>
                      <strong style={{ color: 'var(--text-primary)' }}>法院裁判要旨：</strong>
                      {activeCase.ruling}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="pl-4 py-1.5 border-l-2" style={{ borderLeftColor: 'var(--accent-gold-solid)' }}>
                      <div className="text-xs font-bold flex items-center gap-1.5 mb-1" style={{ color: 'var(--accent-gold-solid)' }}>
                        <FileText className="w-3.5 h-3.5" />
                        法条原文依据
                      </div>
                      <div className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {activeCase.lawBasis}
                      </div>
                    </div>
                    <div className="pl-4 py-1.5 border-l-2" style={{ borderLeftColor: 'var(--accent-red)' }}>
                      <div className="text-xs font-bold flex items-center gap-1.5 mb-1" style={{ color: 'var(--accent-red)' }}>
                        <Sparkles className="w-3.5 h-3.5" />
                        给西大 AI 学子的工程警示
                      </div>
                      <div className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {activeCase.aiLesson}
                      </div>
                    </div>
                  </div>
                </SpotlightCard>
              </div>
            )}

            <div className="lg:col-span-5 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredCases.map((item, i) => {
                const isSelected = activeCase?.id === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveCaseId(item.id)}
                    className="w-full text-left py-4 px-4 rounded-xl transition-all cursor-pointer flex items-start gap-4"
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--bg-surface-soft)',
                            borderLeft: '3px solid var(--accent-gold-solid)',
                          }
                        : {}
                    }
                  >
                    <span className="font-serif-cn text-xl font-bold gold-foil-text-dark leading-none pt-0.5">
                      0{i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>
                      <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                        {item.court}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
