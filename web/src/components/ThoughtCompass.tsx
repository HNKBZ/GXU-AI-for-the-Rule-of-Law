import { useState } from 'react'
import { ArrowRight, MapPin, Sparkles } from 'lucide-react'
import { XI_PRINCIPLES, type ChannelId } from '../data/siteData'
import { SpotlightCard } from './SpotlightCard'

interface ThoughtCompassProps {
  onNavigate: (ch: ChannelId) => void
}

export function ThoughtCompass({ onNavigate }: ThoughtCompassProps) {
  const [activeIdx, setActiveIdx] = useState(1) // 默认“坚持以人民为中心”
  const current = XI_PRINCIPLES[activeIdx]
  const total = XI_PRINCIPLES.length // 完整 11 个坚持

  const activeAngle = (activeIdx * 360) / total - 90
  const activeRad = (activeAngle * Math.PI) / 180
  const beamX2 = 210 + 148 * Math.cos(activeRad)
  const beamY2 = 210 + 148 * Math.sin(activeRad)

  return (
    <div className="flex flex-col h-full justify-between">
      {/* 开放式标题栏 + 流动鎏金光轨 */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div>
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: 'var(--accent-red)' }}>
            CORE IDEOLOGY · 习近平法治思想完整十一个坚持
          </span>
          <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            习近平法治思想 · 十一个坚持星盘
          </h2>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold-solid)' }}>
          当前聚焦：{activeIdx + 1} / {total}
        </span>
      </div>

      {/* 殿堂级 11 节点动态旋转星盘 + 右侧 360° 流光金边解读卡 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-center py-6 flex-1">
        {/* 左 6 列：放大版 420px 三层旋转天文鎏金星盘（完整 11 节点零重叠） */}
        <div className="xl:col-span-6 flex items-center justify-center">
          <div className="relative w-[360px] h-[360px] sm:w-[430px] sm:h-[430px]">
            <svg viewBox="0 0 420 420" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="compassGold11" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#9c6c1a" />
                  <stop offset="28%" stopColor="#f0cd70" />
                  <stop offset="50%" stopColor="#fff8d1" />
                  <stop offset="76%" stopColor="#d19c34" />
                  <stop offset="100%" stopColor="#8a5d12" />
                </linearGradient>
                <radialGradient id="compassCenterGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(235, 193, 94, 0.34)" />
                  <stop offset="65%" stopColor="rgba(168, 28, 36, 0.1)" />
                  <stop offset="100%" stopColor="rgba(235, 193, 94, 0)" />
                </radialGradient>
              </defs>

              {/* 中心环境光晕 */}
              <circle cx="210" cy="210" r="175" fill="url(#compassCenterGlow)" />

              {/* 第 1 层：最外圈顺时针缓旋鎏金天仪刻度环 */}
              <g className="spin-slow" style={{ transformOrigin: '210px 210px' }}>
                <circle
                  cx="210"
                  cy="210"
                  r="190"
                  fill="none"
                  stroke="url(#compassGold11)"
                  strokeOpacity="0.58"
                  strokeWidth="1.5"
                  strokeDasharray="2 7"
                />
                <circle
                  cx="210"
                  cy="210"
                  r="180"
                  fill="none"
                  stroke="url(#compassGold11)"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                  strokeDasharray="18 10"
                />
              </g>

              {/* 第 2 层：中圈逆向旋转的流光弧段 */}
              <g className="spin-slow-reverse" style={{ transformOrigin: '210px 210px' }}>
                <circle
                  cx="210"
                  cy="210"
                  r="102"
                  fill="none"
                  stroke="url(#compassGold11)"
                  strokeOpacity="0.6"
                  strokeWidth="1.8"
                  strokeDasharray="22 14 6 14"
                />
                <circle
                  cx="210"
                  cy="210"
                  r="82"
                  fill="none"
                  stroke="#a81c24"
                  strokeOpacity="0.32"
                  strokeWidth="1.2"
                  strokeDasharray="4 6"
                />
              </g>

              {/* 主鎏金星轨（11 个节点环绕其上） */}
              <circle
                cx="210"
                cy="210"
                r="152"
                fill="none"
                stroke="url(#compassGold11)"
                strokeWidth="2.4"
                strokeOpacity="0.88"
              />

              {/* 11 条极淡辐射细线 */}
              {XI_PRINCIPLES.map((item, idx) => {
                const a = ((idx * 360) / total - 90) * (Math.PI / 180)
                const x2 = 210 + 150 * Math.cos(a)
                const y2 = 210 + 150 * Math.sin(a)
                return (
                  <line
                    key={item.id}
                    x1="210"
                    y1="210"
                    x2={x2}
                    y2={y2}
                    stroke="#c89635"
                    strokeOpacity={idx === activeIdx ? 0 : 0.16}
                    strokeWidth="1"
                  />
                )
              })}

              {/* 指向当前选中节点的发光鎏金能量射线 + 沿线飞行的能量金珠 */}
              <g>
                <line
                  x1="210"
                  y1="210"
                  x2={beamX2}
                  y2={beamY2}
                  stroke="#ffe699"
                  strokeOpacity="0.45"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <line
                  x1="210"
                  y1="210"
                  x2={beamX2}
                  y2={beamY2}
                  stroke="url(#compassGold11)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* 沿射线持续从中心射向选中节点的发光金珠 */}
                <circle r="4.5" fill="#fff8d1" stroke="#c98e22" strokeWidth="1.5">
                  <animateMotion
                    key={activeIdx}
                    dur="1.6s"
                    repeatCount="indefinite"
                    path={`M210,210 L${beamX2.toFixed(1)},${beamY2.toFixed(1)}`}
                  />
                </circle>
              </g>
            </svg>

            {/* 中心脉冲法徽核 */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120px] h-[120px] rounded-full flex flex-col items-center justify-center text-center px-2 gold-foil-ring pulse-gold-aura"
              style={{
                background: 'linear-gradient(145deg, var(--bg-hero-from), var(--bg-hero-to))',
              }}
            >
              <span className="font-serif-cn text-[15px] font-bold leading-snug gold-foil-text">
                习近平
                <br />
                法治思想
              </span>
              <span className="text-[10px] text-[#f9e7b2] mt-1 tracking-widest font-semibold">
                十一个坚持
              </span>
            </div>

            {/* 完整 11 个可点击关键词节点（均匀分布 32.7°，精炼 4 字标牌，100% 零重叠！） */}
            {XI_PRINCIPLES.map((item, idx) => {
              const angle = (idx * 360) / total - 90
              const rad = (angle * Math.PI) / 180
              const pctX = 50 + (164 / 420) * 100 * Math.cos(rad)
              const pctY = 50 + (164 / 420) * 100 * Math.sin(rad)
              const active = idx === activeIdx
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveIdx(idx)}
                  style={{
                    left: `${pctX}%`,
                    top: `${pctY}%`,
                    background: active
                      ? 'linear-gradient(135deg, #9c1b22 0%, #c82b33 100%)'
                      : 'var(--bg-surface)',
                    color: active ? '#fff8df' : 'var(--text-primary)',
                    borderColor: active ? '#f6df96' : 'var(--border-strong)',
                    zIndex: active ? 25 : 10,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap transition-all duration-200 cursor-pointer shadow-sm ${
                    active ? 'scale-110 shadow-lg' : 'hover:scale-105 hover:border-[#d49b2f]'
                  }`}
                  title={`${item.id}. ${item.fullTitle}`}
                >
                  <span className="opacity-75 mr-1 text-[10px]">{idx + 1}.</span>
                  {item.shortTitle}
                </button>
              )
            })}
          </div>
        </div>

        {/* 右 6 列：360° 环绕流光鎏金边框 + 3D 聚光灯详情解读卡 */}
        <div className="xl:col-span-6">
          <SpotlightCard goldBorder tilt={false} className="p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 shrink-0">
                <span className="gold-foil-badge px-3 py-0.5 rounded-full text-xs font-bold whitespace-nowrap">
                  第 {String(current.id).padStart(2, '0')} 项坚持
                </span>
                <span className="text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap" style={{ color: 'var(--accent-red)' }}>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  全面依法治国核心遵循
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setActiveIdx((prev) => (prev - 1 + total) % total)}
                  className="px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  上一项
                </button>
                <button
                  onClick={() => setActiveIdx((prev) => (prev + 1) % total)}
                  className="px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  下一项
                </button>
              </div>
            </div>

            <h3
              key={current.id}
              className="font-serif-cn text-xl sm:text-2xl font-bold leading-snug page-enter"
              style={{ color: 'var(--text-primary)' }}
            >
              {current.fullTitle}
            </h3>

            {/* 能量流光细条 */}
            <div className="h-[2.5px] w-full rounded-full energy-track" />

            <p className="text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
              {current.summary}
            </p>

            <div
              className="p-4 rounded-xl border-l-3 space-y-1"
              style={{
                backgroundColor: 'var(--bg-surface-soft)',
                borderLeftColor: 'var(--accent-gold-solid)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent-red)' }} />
                <span>广西与广西大学 AI 落地实践</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {current.guangxiPractice}
              </p>
            </div>

            {/* 11 项微型序号快切点 */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                {XI_PRINCIPLES.map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => setActiveIdx(idx)}
                    className="h-2 rounded-full transition-all duration-300 cursor-pointer"
                    style={{
                      width: idx === activeIdx ? '22px' : '7px',
                      backgroundColor: idx === activeIdx ? 'var(--accent-red)' : 'var(--border-strong)',
                    }}
                    title={p.fullTitle}
                  />
                ))}
              </div>

              <button
                onClick={() => onNavigate(current.targetChannel)}
                className="foil-sheen inline-flex items-center gap-2 text-xs font-bold px-5 py-2.5 rounded-full text-white transition-transform hover:scale-105 cursor-pointer gold-foil-ring"
                style={{
                  background: 'linear-gradient(135deg, var(--bg-hero-via), var(--bg-hero-to))',
                }}
              >
                <span>{current.targetLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#fff0b3]" />
              </button>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </div>
  )
}
