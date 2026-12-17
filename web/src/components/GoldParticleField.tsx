import { useEffect, useRef } from 'react'

interface GoldParticleFieldProps {
  density?: number
}

export function GoldParticleField({ density = 52 }: GoldParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = (canvas.width = canvas.offsetWidth || window.innerWidth)
    let height = (canvas.height = canvas.offsetHeight || 520)

    const particles = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.32,
      vy: -0.18 - Math.random() * 0.45,
      alpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      sparkle: Math.random() > 0.72,
    }))

    const mouse = { x: -9999, y: -9999 }
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }

    const onResize = () => {
      if (!canvas) return
      width = canvas.width = canvas.offsetWidth || window.innerWidth
      height = canvas.height = canvas.offsetHeight || 520
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseleave', onLeave)
    window.addEventListener('resize', onResize)

    let rafId = 0
    const render = (time: number) => {
      rafId = requestAnimationFrame(render)
      ctx.clearRect(0, 0, width, height)

      // 柔和微金星尘连线（仅近距离极淡连结，营造高级殿堂星轨感）
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy

        // 鼠标轻柔排斥涟漪
        const dx = p.x - mouse.x
        const dy = p.y - mouse.y
        const distSq = dx * dx + dy * dy
        if (distSq < 15000 && distSq > 1) {
          const dist = Math.sqrt(distSq)
          const force = (122 - dist) / 122
          p.x += (dx / dist) * force * 1.4
          p.y += (dy / dist) * force * 1.4
        }

        if (p.y < -12) {
          p.y = height + 10
          p.x = Math.random() * width
        }
        if (p.x < -12) p.x = width + 10
        if (p.x > width + 12) p.x = -10

        const twinkle = 0.55 + 0.45 * Math.sin(time * 0.0022 + p.phase)
        const a = p.alpha * twinkle

        // 鎏金柔光晕
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.5)
        grad.addColorStop(0, `rgba(255, 246, 204, ${a})`)
        grad.addColorStop(0.45, `rgba(236, 192, 92, ${a * 0.55})`)
        grad.addColorStop(1, 'rgba(236, 192, 92, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * 4.5, 0, Math.PI * 2)
        ctx.fill()

        // 亮点菱形星芒
        if (p.sparkle && twinkle > 0.78) {
          ctx.strokeStyle = `rgba(255, 248, 214, ${a * 0.85})`
          ctx.lineWidth = 0.8
          const arm = p.r * 3.8
          ctx.beginPath()
          ctx.moveTo(p.x - arm, p.y)
          ctx.lineTo(p.x + arm, p.y)
          ctx.moveTo(p.x, p.y - arm)
          ctx.lineTo(p.x, p.y + arm)
          ctx.stroke()
        }

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]
          const lx = p.x - q.x
          const ly = p.y - q.y
          const d = lx * lx + ly * ly
          if (d < 13000) {
            ctx.strokeStyle = `rgba(244, 212, 126, ${(1 - d / 13000) * 0.16})`
            ctx.lineWidth = 0.7
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.stroke()
          }
        }
      }
    }

    rafId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('resize', onResize)
    }
  }, [density])

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
      aria-hidden="true"
    />
  )
}
