import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  RotateCcw,
  ExternalLink,
  Scale,
  BookOpen,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Award,
} from 'lucide-react'
import type { ThemeMode } from '../data/siteData'
import { GAME_METAS, GAME_REGISTRY } from '../games/gameRegistry'
import { useGameStage } from '../games/GameStageContext'
import { GoldParticleField } from './GoldParticleField'

interface GameStageOverlayProps {
  theme: ThemeMode
}

export function GameStageOverlay({ theme }: GameStageOverlayProps) {
  const {
    activeGameId,
    soundEnabled,
    records,
    closeGame,
    openGameStandalone,
    toggleSound,
    recordCompletion,
  } = useGameStage()

  const stageRef = useRef<HTMLDivElement | null>(null)
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [resetNonce, setResetNonce] = useState(0)
  const [liveStatus, setLiveStatus] = useState('沉浸舞台已就绪')
  const [resetFeedback, setResetFeedback] = useState(false)

  // 切换游戏时重置动态状态文案
  useEffect(() => {
    if (!activeGameId) return
    setLiveStatus('沉浸舞台已就绪')
    setResetNonce(0)
    // 聚焦舞台容器以确保快捷键响应稳定
    stageRef.current?.focus()
  }, [activeGameId])

  // 监听原生全屏状态变化（包括用户按 ESC 或 F11 退出全屏）
  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // ESC 快捷键：原生全屏下由浏览器先退出原生全屏；非原生全屏下直接平滑退出返回频道
  useEffect(() => {
    if (!activeGameId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        e.preventDefault()
        closeGame()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeGameId, closeGame])

  if (!activeGameId) return null

  const meta = GAME_METAS[activeGameId]
  const GameComponent = GAME_REGISTRY[activeGameId]
  const existingRecord = records[activeGameId]

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await stageRef.current?.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // 部分受限环境不支持 Fullscreen API 时静默回退为页内 100vw×100vh 视窗
    }
  }

  const handleReset = () => {
    setResetNonce((n) => n + 1)
    setResetFeedback(true)
    window.setTimeout(() => setResetFeedback(false), 1600)
  }

  const backdropStyle =
    theme === 'parchment'
      ? { backgroundColor: '#1f1813' }
      : { backgroundColor: '#16080a' }

  const headerStyle =
    theme === 'parchment'
      ? {
          backgroundColor: 'rgba(34, 26, 20, 0.92)',
          borderColor: 'rgba(218, 180, 98, 0.28)',
        }
      : {
          backgroundColor: 'rgba(30, 8, 12, 0.92)',
          borderColor: 'rgba(230, 193, 99, 0.28)',
        }

  return createPortal(
    <div
      ref={stageRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      className="fixed inset-0 z-[100] w-screen h-screen flex flex-col text-white outline-none stage-enter select-none"
      style={backdropStyle}
    >
      {/* 顶部极细流光金线 */}
      <div className="gold-foil-line shrink-0" />

      {/* ==================== 顶部沉浸指挥栏（固定 56px，把 92%+ 画面留给演练舞台） ==================== */}
      <header
        className="h-14 shrink-0 px-4 sm:px-6 border-b backdrop-blur-md flex items-center justify-between gap-3 relative z-20"
        style={headerStyle}
      >
        {/* 左侧：退出返回 + 演练标题 + 动态状态 */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={closeGame}
            className="foil-sheen inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border border-[#e6c471]/45 bg-white/8 hover:bg-white/15 text-[#fff4d2] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#f7df96]" />
            <span>返回频道</span>
            <kbd className="hidden md:inline-block ml-0.5 px-1.5 py-0.2 rounded bg-black/35 border border-white/15 text-[10px] font-mono text-white/65">
              ESC
            </kbd>
          </button>

          <div className="h-5 w-px bg-white/15 hidden sm:block shrink-0" />

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full gold-foil-badge hidden sm:flex items-center justify-center shrink-0">
              <Scale className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif-cn text-sm sm:text-base font-bold text-[#fff8e6] truncate">
                  {meta.title}
                </span>
                <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#e6c471]/18 text-[#f7df96] border border-[#e6c471]/35 shrink-0">
                  {meta.badge}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 右侧：实时状态 + 音效 + 重置 + 原生全屏 + 独立窗口 */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] px-3 py-1 rounded-full bg-white/8 border border-white/12 text-[#e8d9b5]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34d399]" />
            <span>{resetFeedback ? '舞台状态已重置' : liveStatus}</span>
          </span>

          <button
            onClick={toggleSound}
            title={soundEnabled ? '关闭音效' : '开启音效'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-white/18 bg-white/8 hover:bg-white/16 text-white/90 transition-colors cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#f7df96]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/50" />
            )}
            <span className="hidden md:inline">{soundEnabled ? '音效开' : '已静音'}</span>
          </button>

          <button
            onClick={handleReset}
            title="重置演练舞台"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-white/18 bg-white/8 hover:bg-white/16 text-white/90 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#f7df96]" />
            <span className="hidden md:inline">重置</span>
          </button>

          <button
            onClick={handleToggleFullscreen}
            title={isNativeFullscreen ? '退出全屏' : '浏览器全屏演示'}
            className="foil-sheen inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
          >
            {isNativeFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{isNativeFullscreen ? '退出全屏' : '全屏演示'}</span>
          </button>

          <button
            onClick={() => openGameStandalone(activeGameId)}
            title="在新标签页独立打开此演练链接"
            className="p-2 rounded-full border border-white/18 bg-white/8 hover:bg-white/16 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ==================== 全屏演练主舞台视口 ==================== */}
      <div className="flex-1 min-h-0 relative overflow-y-auto overflow-x-hidden flex flex-col">
        {GameComponent ? (
          <GameComponent
            gameId={activeGameId}
            theme={theme}
            soundEnabled={soundEnabled}
            resetNonce={resetNonce}
            onExit={closeGame}
            onComplete={(result) => recordCompletion(activeGameId, result)}
            onUpdateStatus={setLiveStatus}
          />
        ) : (
          /* 基础舞台挂载视图：任务简报大厅（具体游戏模块接入 GAME_REGISTRY 后将自动替换此处） */
          <div className="relative flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-10">
            <GoldParticleField density={38} />
            <div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundImage: meta.accentGradient }}
            />

            <div className="relative z-10 w-full max-w-6xl space-y-6 select-text">
              {/* 主舞台外框：360° 流光金边 */}
              <div className="conic-gold-border">
                <div
                  className="rounded-[18px] p-6 sm:p-8 lg:p-10 backdrop-blur-md space-y-7"
                  style={{ backgroundColor: 'rgba(15, 11, 12, 0.88)' }}
                >
                  {/* 头部任务档案信息 */}
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-white/12">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                          {meta.channelLabel}
                        </span>
                        <span className="text-xs px-3 py-0.5 rounded-full bg-white/10 border border-[#f0d68a]/35 text-[#f7e5b2]">
                          {meta.stageMode}
                        </span>
                        <span className="text-xs text-white/65">{meta.estimatedTime}</span>
                      </div>

                      <h1 className="font-serif-cn text-2xl sm:text-4xl font-bold tracking-wide hero-title-fx">
                        {meta.title}
                      </h1>
                      <p className="text-xs sm:text-sm text-white/80 max-w-3xl leading-relaxed">
                        {meta.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <div className="text-xs text-white/60">当前执勤身份</div>
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/8 border border-[#e6c471]/40">
                        <Sparkles className="w-4 h-4 text-[#f7df96]" />
                        <span className="font-serif-cn text-sm font-bold text-[#fff3ce]">
                          {meta.roleTitle}
                        </span>
                      </div>
                      {existingRecord?.completed && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6ee7b7]">
                          <Award className="w-3.5 h-3.5" />
                          <span>
                            历史评定：{existingRecord.rankTitle ?? '已完成演练'}
                            {existingRecord.score !== undefined ? ` · ${existingRecord.score} 分` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 三步演练流程简报 */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {meta.briefingSteps.map((st) => (
                      <div
                        key={st.step}
                        className="rounded-2xl p-5 bg-white/[0.045] border border-white/12 hover:border-[#e6c471]/45 transition-colors space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-serif-cn text-2xl font-bold gold-foil-text">
                            {st.step}
                          </span>
                          <div className="h-[2px] w-14 rounded-full energy-track" />
                        </div>
                        <h2 className="font-serif-cn text-base font-bold text-[#fff7e2]">
                          {st.title}
                        </h2>
                        <p className="text-xs leading-relaxed text-white/75">{st.detail}</p>
                      </div>
                    ))}
                  </div>

                  {/* 底部：核心法条与评估维度 + 全屏舞台运行接口面板 */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                    <div className="lg:col-span-7 rounded-2xl p-5 bg-white/[0.04] border border-white/10 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#f7df96]">
                          <BookOpen className="w-4 h-4" />
                          <span>本舞台核心法治依据与评估指标</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {meta.metrics.map((m) => (
                            <span
                              key={m.label}
                              className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/40 border border-white/15"
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: m.color }}
                              />
                              <span className="text-white/90">{m.label}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {meta.statutes.map((law) => (
                          <div
                            key={law}
                            className="pl-3 py-1.5 border-l-2 border-[#e6c471]/70 text-xs text-white/85 bg-white/[0.03] rounded-r-lg"
                          >
                            {law}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-5 rounded-2xl p-5 bg-black/35 border border-[#e6c471]/30 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#f7df96]">
                          <ShieldCheck className="w-4 h-4" />
                          <span>全屏沉浸演练舞台 · 运行底座就绪</span>
                        </div>
                        <ul className="space-y-2 text-xs text-white/80">
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                            <span>独立 100vw × 100vh 视窗挂载，主站滚动位置自动记忆</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                            <span>
                              直达路由 <code className="text-[#f7df96]">#game={meta.id}</code> 与原生全屏 API 已连通
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                            <span>
                              音效开关（{soundEnabled ? '开启' : '静音'}）、舞台重置与通关回写通道已就绪
                            </span>
                          </li>
                        </ul>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/10">
                        <button
                          onClick={handleToggleFullscreen}
                          className="foil-sheen flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
                        >
                          {isNativeFullscreen ? (
                            <Minimize2 className="w-3.5 h-3.5" />
                          ) : (
                            <Maximize2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isNativeFullscreen ? '退出原生全屏' : '体验大屏原生全屏'}</span>
                        </button>
                        <button
                          onClick={closeGame}
                          className="px-4 py-2.5 rounded-full text-xs font-semibold border border-white/25 bg-white/8 hover:bg-white/16 text-white cursor-pointer transition-colors"
                        >
                          返回原频道
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
