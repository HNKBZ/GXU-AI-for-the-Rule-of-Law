import { useState } from 'react'
import { Stamp, Volume2, Square, Loader2 } from 'lucide-react'
import { AUTHORITY_NEWS, ASEAN_REGIONS } from '../data/siteData'
import { AseanRealMap } from '../components/AseanRealMap'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'
import { GameLaunchBar } from '../components/GameLaunchBar'
import { useMandarinTTS } from '../hooks/useMandarinTTS'

const GOVERNANCE_MATRIX = [
  {
    region: '中国方案（广西—东盟前沿窗口）',
    philosophy: '统筹发展与安全 · 以人民为中心',
    legislation: '全链条敏捷专项立法（算法/深伪/生成式 AI/标识办法）+ 分类分级监管',
    highlight: '推动《全球人工智能治理倡议》，反对算法霸权，弥合全球南方智能鸿沟',
    isChina: true,
  },
  {
    region: '欧盟（EU AI Act）',
    philosophy: '强合规优先 · 风险四级刚性约束',
    legislation: '全球首部综合性《人工智能法案》，重罚高风险违规系统',
    highlight: '伦理和隐私门槛最高，但中小企业合规创新成本较重',
    isChina: false,
  },
  {
    region: '美国',
    philosophy: '产业创新优先 · 行业分散自律',
    legislation: '缺乏统一联邦综合 AI 立法，依赖行政令、州法与企业自律承诺',
    highlight: '算力与资本驱动突出，但算法偏见与数字民权保障易滞后',
    isChina: false,
  },
  {
    region: '东盟（ASEAN）',
    philosophy: '务实包容 · 软法指引与能力建设',
    legislation: '发布《东盟 AI 治理与伦理指南》，各国个人数据法加速完善',
    highlight: '高度重视文化多样性保护与数字基建，与中国合作空间广阔',
    isChina: false,
  },
]

export function GlobalPage() {
  const tts = useMandarinTTS()
  const [newsTab, setNewsTab] = useState<'全部' | '国内法治' | '国际涉外' | 'AI 治理' | '广西本土'>('全部')
  const [activeRegionId, setActiveRegionId] = useState('nanning')

  const activeRegion = ASEAN_REGIONS.find((r) => r.id === activeRegionId) ?? ASEAN_REGIONS[0]
  const filteredNews =
    newsTab === '全部' ? AUTHORITY_NEWS : AUTHORITY_NEWS.filter((n) => n.category === newsTab)

  return (
    <div className="w-full">
      {/* 全宽破框头屏 */}
      <section className="hero-fullbleed w-full">
        <GoldParticleField density={36} />
        <div className="page-container pt-10 pb-8 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                频道二 · 全球与东盟
              </span>
              <span className="text-xs text-white/75">锚定维度：统筹推进国内法治和涉外法治 × 面向东盟战略</span>
            </div>
            <h1 className="font-serif-cn text-3xl sm:text-4xl xl:text-[42px] font-bold tracking-wide hero-title-fx">
              全球法眼 · 中国—东盟涉外法治枢纽
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              基于真实世界地理数据呈现中国华南与东盟跨境法治协作格局，汇聚人工审校的国内外权威热点，对比全球四大治理模式。
            </p>
          </div>
          <div className="text-xs text-[#f6e09e] border-l-2 border-[#e6c471] pl-4 py-1 shrink-0">
            <div>真实地理投影东盟地图 · 权威热点审校库</div>
            <div className="text-white/65 mt-0.5">全球治理模式对比 · 涉外合规实践</div>
          </div>
        </div>
        <HeroWave />
      </section>

      {/* ==================== 通栏一：真实地理中国—东盟涉外法治交互地图 ==================== */}
      <section className="band-primary py-12 lg:py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                CHINA-ASEAN DIGITAL CORRIDOR · 涉外法治地理视图
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                中国—东盟涉外法治与跨境合规交互地图
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ASEAN_REGIONS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setActiveRegionId(r.id)}
                  className="text-xs font-semibold px-3.5 py-1.5 rounded-full cursor-pointer transition-all"
                  style={
                    r.id === activeRegionId
                      ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                      : { backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }
                  }
                >
                  {r.name.split('（')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <AseanRealMap activeRegionId={activeRegionId} onSelectRegion={setActiveRegionId} />
            </div>

            {/* 右侧：360° 环绕流光金边国别详情卡 */}
            <div className="lg:col-span-5">
              <SpotlightCard goldBorder tilt={false} className="p-6 sm:p-7 space-y-5">
                <div>
                  <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                    {activeRegion.policyLevel}
                  </span>
                  <h3 className="font-serif-cn text-2xl sm:text-3xl font-bold mt-3" style={{ color: 'var(--text-primary)' }}>
                    {activeRegion.name}
                  </h3>
                  <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                    {activeRegion.role}
                  </p>
                </div>

                <div className="h-[2.5px] w-full rounded-full energy-track" />

                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-bold mb-1" style={{ color: 'var(--accent-main)' }}>
                      AI 治理与跨境数据政策要点
                    </div>
                    <p className="text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
                      {activeRegion.highlight}
                    </p>
                  </div>

                  <div className="pl-4 py-1.5 border-l-3" style={{ borderLeftColor: 'var(--accent-red)' }}>
                    <div className="text-xs font-bold mb-1" style={{ color: 'var(--accent-red)' }}>
                      广西—东盟涉外法治合作切入点
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {activeRegion.cooperation}
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏二：权威热点杂志流 + 中欧美东盟对比长表 ==================== */}
      <section className="band-alt py-12 lg:py-14 border-y" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="page-container space-y-14">
          {/* 权威法治热点中心 */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b mb-6" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-red)' }}>
                  VERIFIED LEGAL HOTSPOTS · 严审资讯库
                </span>
                <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                  审核版权威法治热点中心
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['全部', '国内法治', '国际涉外', 'AI 治理', '广西本土'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setNewsTab(tab)}
                    className="text-xs font-semibold px-3.5 py-1.5 rounded-full cursor-pointer"
                    style={
                      newsTab === tab
                        ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                        : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }
                    }
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-6">
              {filteredNews.map((n) => (
                <article
                  key={n.id}
                  className="pt-4 border-t-2 space-y-2.5 flex flex-col justify-between"
                  style={{ borderTopColor: 'var(--border-strong)' }}
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-bold" style={{ color: 'var(--accent-red)' }}>
                        {n.category} · {n.tag}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>| {n.source}</span>
                      <span className="ml-auto" style={{ color: 'var(--text-muted)' }}>{n.date}</span>
                    </div>
                    <h3 className="font-serif-cn text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {n.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {n.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold-solid)' }}>
                      依据：{n.lawRef}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void tts.speak(
                          `global-news-${n.id}`,
                          `${n.title}。来源：${n.source}。${n.summary}适用法条：${n.lawRef}。微评：${n.commentary}`,
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer shrink-0"
                      style={
                        tts.speakingKey === `global-news-${n.id}`
                          ? { backgroundColor: 'var(--accent-main)', borderColor: 'var(--accent-main)', color: '#fff' }
                          : { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
                      }
                    >
                      {tts.loadingKey === `global-news-${n.id}` ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : tts.speakingKey === `global-news-${n.id}` ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3 h-3" style={{ color: 'var(--accent-gold-solid)' }} />
                      )}
                      <span>{tts.speakingKey === `global-news-${n.id}` ? '停止' : '语音'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* 开放式宽屏中欧美东盟 AI 治理对比长表 */}
          <div>
            <div className="mb-5">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                GLOBAL BENCHMARK · 制度优势对比
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                中 / 欧 / 美 / 东盟 AI 治理模式对比矩阵
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b-2" style={{ borderColor: 'var(--accent-main)' }}>
                    <th className="py-3 pr-4 font-serif-cn font-bold" style={{ color: 'var(--text-primary)' }}>治理体系</th>
                    <th className="py-3 px-4 font-serif-cn font-bold" style={{ color: 'var(--text-primary)' }}>核心理念</th>
                    <th className="py-3 px-4 font-serif-cn font-bold" style={{ color: 'var(--text-primary)' }}>立法与监管路径</th>
                    <th className="py-3 pl-4 font-serif-cn font-bold" style={{ color: 'var(--text-primary)' }}>格局特点</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-xs sm:text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
                  {GOVERNANCE_MATRIX.map((row) => (
                    <tr
                      key={row.region}
                      style={row.isChina ? { backgroundColor: 'var(--accent-red-soft)' } : undefined}
                    >
                      <td className="py-4 pr-4 font-serif-cn font-bold whitespace-nowrap" style={{ color: row.isChina ? 'var(--accent-red)' : 'var(--text-primary)' }}>
                        {row.region}
                      </td>
                      <td className="py-4 px-4 font-semibold" style={{ color: 'var(--text-primary)' }}>{row.philosophy}</td>
                      <td className="py-4 px-4" style={{ color: 'var(--text-secondary)' }}>{row.legislation}</td>
                      <td className="py-4 pl-4" style={{ color: 'var(--text-secondary)' }}>{row.highlight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏三：边境检察官风格游戏入口（待游戏上线后完善） ==================== */}
      <section className="band-primary py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full gold-foil-badge flex items-center justify-center shrink-0">
                <Stamp className="w-5 h-5" />
              </div>
              <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                边境检察官
              </h2>
            </div>

            <GameLaunchBar gameId="border" label="进入全屏沉浸演练" />
          </div>

          <div
            className="rounded-3xl border border-dashed min-h-[240px] flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span className="font-serif-cn text-lg font-semibold tracking-[0.28em]" style={{ color: 'var(--text-secondary)' }}>
              待完善
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
