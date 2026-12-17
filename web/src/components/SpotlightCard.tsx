import { useRef, useState, type ReactNode, type MouseEvent } from 'react'

interface SpotlightCardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  tilt?: boolean
  goldBorder?: boolean
}

/**
 * 3D 磁吸倾斜 + 鼠标追踪液态鎏金聚光灯 + 可选 360° 流光金边交互组件
 */
export function SpotlightCard({
  children,
  className = '',
  onClick,
  tilt = true,
  goldBorder = false,
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false })
  const [transform, setTransform] = useState('perspective(900px) rotateX(0deg) rotateY(0deg)')

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * 100
    const py = ((e.clientY - rect.top) / rect.height) * 100
    setSpot({ x: px, y: py, active: true })

    if (tilt) {
      const rx = ((py - 50) / 50) * -4.2
      const ry = ((px - 50) / 50) * 4.2
      setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`)
    }
  }

  const handleLeave = () => {
    setSpot((s) => ({ ...s, active: false }))
    setTransform('perspective(900px) rotateX(0deg) rotateY(0deg)')
  }

  const inner = (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform,
        transition: spot.active
          ? 'transform 0.1s ease-out, box-shadow 0.25s ease'
          : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease',
      }}
      className={`relative overflow-hidden ${goldBorder ? 'conic-gold-inner' : 'soft-panel rounded-2xl'} ${className}`}
    >
      {/* 实时追踪鼠标的液态鎏金聚光灯晕 */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300 z-0"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, rgba(235, 193, 94, 0.26), rgba(168, 28, 36, 0.08) 42%, transparent 72%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  )

  if (goldBorder) {
    return <div className="conic-gold-border">{inner}</div>
  }
  return inner
}
