import { useEffect, useState } from 'react'
import { Scale } from 'lucide-react'
import { Navbar } from './components/Navbar'
import { HomePage } from './pages/HomePage'
import { HistoryPage } from './pages/HistoryPage'
import { GlobalPage } from './pages/GlobalPage'
import { LawAidPage } from './pages/LawAidPage'
import { CompliancePage } from './pages/CompliancePage'
import { GameStageProvider } from './games/GameStageContext'
import { GameStageOverlay } from './components/GameStageOverlay'
import type { ChannelId, ThemeMode } from './data/siteData'

export default function App() {
  const [activeChannel, setActiveChannel] = useState<ChannelId>('home')
  const [theme, setTheme] = useState<ThemeMode>('crimson')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const handleSelectChannel = (ch: ChannelId) => {
    setActiveChannel(ch)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <GameStageProvider onSyncChannel={setActiveChannel}>
      <div className="min-h-screen flex flex-col w-full">
        <Navbar
          activeChannel={activeChannel}
          onSelectChannel={handleSelectChannel}
          theme={theme}
          onSelectTheme={setTheme}
        />

        {/* 全宽无缝通栏主舞台（彻底消灭左右窄边空白！） */}
        <main key={activeChannel} className="flex-1 w-full page-enter">
          {activeChannel === 'home' && <HomePage onSelectChannel={handleSelectChannel} />}
          {activeChannel === 'history' && <HistoryPage theme={theme} />}
          {activeChannel === 'global' && <GlobalPage />}
          {activeChannel === 'lawaid' && <LawAidPage />}
          {activeChannel === 'compliance' && <CompliancePage theme={theme} />}
        </main>

        {/* 全宽庄重统一页脚 */}
        <footer
          className="w-full border-t transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="gold-foil-line" />
          <div className="page-container py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5">
              <Scale className="w-4 h-4" style={{ color: 'var(--accent-gold-solid)' }} />
              <span className="font-serif-cn font-bold text-sm gold-foil-text-dark">
                桂法智鉴
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                | 广西大学人工智能专业 · 《习近平新时代中国特色社会主义思想概论》主题四实践平台
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3" style={{ color: 'var(--text-muted)' }}>
              <span>公共法律服务：12348</span>
              <span>·</span>
              <span>消费维权：12315</span>
              <span>·</span>
              <span>中央网信办举报中心：12377</span>
            </div>
          </div>
        </footer>
      </div>

      {/* 页内全屏沉浸演练视窗（Portal 挂载，覆盖全视口，支持 ESC 与原生全屏） */}
      <GameStageOverlay theme={theme} />
    </GameStageProvider>
  )
}
