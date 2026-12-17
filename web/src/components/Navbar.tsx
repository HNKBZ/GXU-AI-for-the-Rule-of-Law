import { Scale, Compass, BookOpen, Globe2, ShieldCheck, Cpu } from 'lucide-react'
import type { ChannelId, ThemeMode } from '../data/siteData'

interface NavbarProps {
  activeChannel: ChannelId
  onSelectChannel: (ch: ChannelId) => void
  theme: ThemeMode
  onSelectTheme: (t: ThemeMode) => void
}

const NAV_ITEMS: { id: ChannelId; label: string; icon: typeof Compass }[] = [
  { id: 'home', label: '全景中枢', icon: Compass },
  { id: 'history', label: '法脉与典例', icon: BookOpen },
  { id: 'global', label: '全球与东盟', icon: Globe2 },
  { id: 'lawaid', label: '普法与民权', icon: ShieldCheck },
  { id: 'compliance', label: '合规与伦理', icon: Cpu },
]

const THEME_OPTIONS: { id: ThemeMode; label: string; swatch: string; ring: string }[] = [
  { id: 'crimson', label: '朱砂鎏金', swatch: '#9c1b22', ring: '#e6c163' },
  { id: 'parchment', label: '浅金宣纸', swatch: '#9c7d64', ring: '#dfc06e' },
]

export function Navbar({ activeChannel, onSelectChannel, theme, onSelectTheme }: NavbarProps) {
  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-md border-b transition-colors duration-300"
      style={{
        backgroundColor: 'var(--nav-bg)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* 极细动态流动鎏金顶线 */}
      <div className="gold-foil-line" />

      <div className="page-container h-16 flex items-center justify-between gap-4">
        {/* 左侧品牌：鎏金浮雕脉冲法徽 */}
        <button
          onClick={() => onSelectChannel('home')}
          className="flex items-center gap-3 text-left group cursor-pointer shrink-0"
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center relative gold-foil-ring pulse-gold-aura transition-transform duration-300 group-hover:scale-110"
            style={{ background: 'linear-gradient(135deg, var(--bg-hero-from), var(--bg-hero-to))' }}
          >
            <Scale className="w-5 h-5 text-[#fff0b3]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif-cn text-xl font-bold tracking-widest gold-foil-text-dark">
                桂法智鉴
              </span>
              <span
                className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--accent-red-soft)',
                  color: 'var(--accent-red)',
                  borderColor: 'rgba(168, 28, 36, 0.25)',
                }}
              >
                广西大学 · AI
              </span>
            </div>
            <p className="text-[11px] leading-tight" style={{ color: 'var(--text-muted)' }}>
              AI 赋能法治建设与智能治理综合平台
            </p>
          </div>
        </button>

        {/* 中部频道主导航（鎏金流光指示条） */}
        <nav className="hidden lg:flex items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeChannel === item.id
            return (
              <button
                key={item.id}
                onClick={() => onSelectChannel(item.id)}
                className="relative flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all duration-250 cursor-pointer foil-sheen"
                style={
                  active
                    ? {
                        color: 'var(--accent-main)',
                        backgroundColor: 'var(--accent-main-soft)',
                      }
                    : {
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <Icon
                  className="w-4 h-4"
                  style={{ color: active ? 'var(--accent-gold-solid)' : 'var(--text-muted)' }}
                />
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-3.5 right-3.5 h-[2.5px] rounded-full gold-foil-line" />
                )}
              </button>
            )
          })}
        </nav>

        {/* 右侧：两套尊享国风皮肤切换器（朱砂鎏金 / 浅金宣纸） */}
        <div
          className="flex items-center gap-1 p-1 rounded-full border shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-soft)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => onSelectTheme(opt.id)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all duration-250 cursor-pointer foil-sheen"
                style={
                  active
                    ? {
                        background: 'linear-gradient(135deg, var(--bg-hero-via), var(--bg-hero-to))',
                        color: '#fff6d6',
                        boxShadow: '0 3px 12px rgba(130, 30, 30, 0.25)',
                      }
                    : {
                        color: 'var(--text-secondary)',
                      }
                }
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: opt.swatch,
                    boxShadow: `0 0 0 1.5px ${opt.ring}`,
                  }}
                />
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 移动端导航条 */}
      <div
        className="lg:hidden overflow-x-auto border-t px-4 py-2 flex items-center gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {NAV_ITEMS.map((item) => {
          const active = activeChannel === item.id
          return (
            <button
              key={item.id}
              onClick={() => onSelectChannel(item.id)}
              className="px-3.5 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer"
              style={
                active
                  ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                  : { backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }
              }
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </header>
  )
}
