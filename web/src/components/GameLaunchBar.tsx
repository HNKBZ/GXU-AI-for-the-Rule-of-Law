import { Play, ExternalLink, Award } from 'lucide-react'
import type { GameId } from '../games/gameRegistry'
import { useGameStage } from '../games/GameStageContext'

interface GameLaunchBarProps {
  gameId: GameId
  label: string
}

export function GameLaunchBar({ gameId, label }: GameLaunchBarProps) {
  const { launchGame, openGameStandalone, records } = useGameStage()
  const record = records[gameId]

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {record?.completed && (
        <span
          className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border"
          style={{
            backgroundColor: 'var(--accent-emerald-soft)',
            color: 'var(--accent-emerald)',
            borderColor: 'rgba(23, 107, 72, 0.28)',
          }}
        >
          <Award className="w-3.5 h-3.5" />
          <span>{record.rankTitle ?? '已完成演练'}</span>
        </span>
      )}

      <button
        onClick={() => launchGame(gameId)}
        className="foil-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold gold-foil-badge cursor-pointer transition-transform hover:scale-[1.03]"
      >
        <Play className="w-4 h-4 fill-current" />
        <span>{label}</span>
      </button>

      <button
        onClick={() => openGameStandalone(gameId)}
        title="在新标签页独立打开演练舞台"
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors hover:opacity-90"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-secondary)',
        }}
      >
        <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold-solid)' }} />
        <span className="hidden sm:inline">独立窗口</span>
      </button>
    </div>
  )
}
