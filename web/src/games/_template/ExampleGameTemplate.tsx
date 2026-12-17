import { useEffect, useState } from 'react'
import { Award, RotateCcw, ArrowRight } from 'lucide-react'
import type { GameRuntimeProps } from '../gameRegistry'

/**
 * 最小可运行游戏接入模板（供协作者与 AI 参考复制）
 * 使用方式：
 * 1. 复制本文件到 web/src/games/<你的gameId>/<YourGame>.tsx
 * 2. 按需替换内部关卡与交互逻辑
 * 3. 在 web/src/games/gameRegistry.ts 的 GAME_REGISTRY 中注册该组件
 */
export function ExampleGameTemplate({
  gameId,
  theme,
  soundEnabled,
  resetNonce,
  onExit,
  onComplete,
  onUpdateStatus,
}: GameRuntimeProps) {
  const [step, setStep] = useState(1)
  const [score, setScore] = useState(80)
  const [finished, setFinished] = useState(false)

  // 1. 响应外壳顶部「重置」按钮：完整恢复初始状态
  useEffect(() => {
    setStep(1)
    setScore(80)
    setFinished(false)
  }, [resetNonce])

  // 2. 实时同步当前进度到外壳顶部 56px 指挥栏
  useEffect(() => {
    if (finished) {
      onUpdateStatus('演练结算完成')
    } else {
      onUpdateStatus(`演示环节 ${step} / 2`)
    }
  }, [step, finished, onUpdateStatus])

  // 3. 静音开关联动示例：静音时立刻中止任何正在播放的语音
  useEffect(() => {
    if (!soundEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }, [soundEnabled])

  const handleFinish = () => {
    const finalScore = Math.min(100, score + 15)
    setScore(finalScore)
    setFinished(true)
    // 4. 通知外壳持久化通关成绩与称号（退出后频道展位自动点亮勋章）
    onComplete({
      score: finalScore,
      rankTitle: '良法善治示范官',
    })
  }

  return (
    /* 根节点务必使用 flex-1 min-h-0 w-full，禁止写 fixed inset-0 或 h-screen */
    <div
      className="flex-1 min-h-0 w-full flex items-center justify-center p-6 sm:p-10"
      data-game-id={gameId}
      data-stage-theme={theme}
    >
      <div className="conic-gold-border w-full max-w-3xl">
        <div
          className="rounded-[18px] p-6 sm:p-8 space-y-6 text-white"
          style={{ backgroundColor: 'rgba(18, 12, 14, 0.92)' }}
        >
          {!finished ? (
            <>
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <span className="gold-foil-badge text-xs font-bold px-3 py-1 rounded-full">
                  接入模板 · 环节 {step} / 2
                </span>
                <span className="text-xs text-[#f7df96]">
                  当前评分：{score} · 音效：{soundEnabled ? '开启' : '静音'}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="font-serif-cn text-2xl font-bold gold-foil-text">
                  全屏舞台接入参考模板
                </h2>
                <p className="text-sm text-white/80 leading-relaxed">
                  此处为你的游戏主交互区域。点击下方按钮体验进度上报与通关称号回写流程。
                </p>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                {step < 2 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="foil-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
                  >
                    <span>进入下一环节</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="foil-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>完成演练并触发通关回写</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-5 text-center py-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full gold-foil-badge mx-auto">
                <Award className="w-7 h-7" />
              </div>
              <h2 className="font-serif-cn text-3xl font-bold gold-foil-text">
                通关称号：良法善治示范官
              </h2>
              <p className="text-sm text-white/80">
                最终评分 {score} 分，已同步回写至频道主界面。
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1)
                    setScore(80)
                    setFinished(false)
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold border border-white/25 bg-white/10 hover:bg-white/16 text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再来一局</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="foil-sheen px-5 py-2.5 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
                >
                  返回频道查看勋章
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
