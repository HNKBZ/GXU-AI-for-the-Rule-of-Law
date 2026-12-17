import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ChannelId } from '../data/siteData'
import {
  GAME_METAS,
  isValidGameId,
  type GameId,
  type GameProgressMap,
} from './gameRegistry'

const PROGRESS_STORAGE_KEY = 'guifa_zhijian_game_progress_v2'

interface GameStageContextValue {
  activeGameId: GameId | null
  soundEnabled: boolean
  records: GameProgressMap
  launchGame: (id: GameId) => void
  closeGame: () => void
  openGameStandalone: (id: GameId) => void
  toggleSound: () => void
  recordCompletion: (id: GameId, result: { score?: number; rankTitle?: string }) => void
  clearRecord: (id: GameId) => void
}

const GameStageContext = createContext<GameStageContextValue | null>(null)

function parseHashGameId(): GameId | null {
  if (typeof window === 'undefined') return null
  const match = window.location.hash.match(/^#game=([a-z0-9_-]+)$/i)
  const candidate = match?.[1]
  return isValidGameId(candidate) ? candidate : null
}

function loadStoredProgress(): GameProgressMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as GameProgressMap
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

interface GameStageProviderProps {
  children: ReactNode
  onSyncChannel?: (channel: ChannelId) => void
}

export function GameStageProvider({
  children,
  onSyncChannel,
}: GameStageProviderProps) {
  const [activeGameId, setActiveGameId] = useState<GameId | null>(() => parseHashGameId())
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [records, setRecords] = useState<GameProgressMap>(() => loadStoredProgress())
  const savedScrollYRef = useRef<number>(0)

  // 若页面带 #game=xxx 初始直达，顺便将底层频道切换到对应频道，退出时无缝落在该频道
  useEffect(() => {
    const initial = parseHashGameId()
    if (initial && onSyncChannel) {
      onSyncChannel(GAME_METAS[initial].channel)
    }
    // 仅在首次挂载时同步一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 监听浏览器前进/后退或手动修改 Hash
  useEffect(() => {
    const handleHashChange = () => {
      const next = parseHashGameId()
      setActiveGameId(next)
      if (next && onSyncChannel) {
        onSyncChannel(GAME_METAS[next].channel)
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [onSyncChannel])

  // 打开沉浸舞台时锁定主页面滚动并在关闭时精准恢复原位置
  useEffect(() => {
    if (!activeGameId) return

    savedScrollYRef.current = window.scrollY
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = prevOverflow
      const restoreY = savedScrollYRef.current
      requestAnimationFrame(() => {
        window.scrollTo({ top: restoreY, behavior: 'auto' })
      })
    }
  }, [activeGameId])

  const launchGame = useCallback((id: GameId) => {
    setActiveGameId(id)
    const targetHash = `#game=${id}`
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
  }, [])

  const closeGame = useCallback(() => {
    // 若当前处于浏览器原生全屏，先平滑退出全屏再关闭舞台
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    setActiveGameId(null)
    if (window.location.hash.startsWith('#game=')) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      )
    }
  }, [])

  const openGameStandalone = useCallback((id: GameId) => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#game=${id}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }, [])

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev)
  }, [])

  const recordCompletion = useCallback(
    (id: GameId, result: { score?: number; rankTitle?: string }) => {
      setRecords((prev) => {
        const next: GameProgressMap = {
          ...prev,
          [id]: {
            completed: true,
            score: result.score,
            rankTitle: result.rankTitle,
            completedAt: new Date().toISOString(),
          },
        }
        try {
          window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next))
        } catch {
          // 忽略隐私模式下存储受限
        }
        return next
      })
    },
    [],
  )

  const clearRecord = useCallback((id: GameId) => {
    setRecords((prev) => {
      const next = { ...prev }
      delete next[id]
      try {
        window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // 忽略存储受限
      }
      return next
    })
  }, [])

  const value = useMemo<GameStageContextValue>(
    () => ({
      activeGameId,
      soundEnabled,
      records,
      launchGame,
      closeGame,
      openGameStandalone,
      toggleSound,
      recordCompletion,
      clearRecord,
    }),
    [
      activeGameId,
      soundEnabled,
      records,
      launchGame,
      closeGame,
      openGameStandalone,
      toggleSound,
      recordCompletion,
      clearRecord,
    ],
  )

  return <GameStageContext.Provider value={value}>{children}</GameStageContext.Provider>
}

export function useGameStage() {
  const ctx = useContext(GameStageContext)
  if (!ctx) {
    throw new Error('useGameStage must be used within a GameStageProvider')
  }
  return ctx
}
