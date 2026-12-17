import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Sparkles, BookOpen, ShieldCheck } from 'lucide-react'
import type { ThemeMode } from '../data/siteData'

interface PillarData {
  id: number
  code: string
  title: string
  en: string
  subtitle: string
  laws: { name: string; year: string }[]
  coreRule: string
  guangxiNote: string
  targetAngle: number // Y 轴精确锁定该面朝正前方的弧度
}

const PILLARS: PillarData[] = [
  {
    id: 0,
    code: '壹',
    title: '人工智能法治',
    en: 'AI RULE OF LAW',
    subtitle: '以良法善治筑牢智能时代制度根基',
    laws: [
      { name: '中华人民共和国宪法', year: '根本法' },
      { name: '网络安全法', year: '2017' },
      { name: '生成式 AI 暂行办法', year: '2023' },
      { name: 'AI 生成合成内容标识办法', year: '2025' },
    ],
    coreRule: '构建“统筹发展与安全、分类分级监管”的全链条法律规范，2025 施行的《标识办法》确立显式提示 + 隐式元数据双标识硬底线。',
    guangxiNote: '推动广西政务与文旅 AIGC 内容全面落实国标溯源标识，守护清朗网络生态。',
    targetAngle: 0,
  },
  {
    id: 1,
    code: '贰',
    title: '数字民权保护',
    en: 'DIGITAL CIVIC RIGHTS',
    subtitle: '践行以人民为中心，守护人格与声像尊严',
    laws: [
      { name: '民法典（人格权编）', year: '2021' },
      { name: '个人信息保护法', year: '2021' },
      { name: '深度合成管理规定', year: '2023' },
      { name: '全国首例 AI 声音侵权案', year: '2024 判例' },
    ],
    coreRule: '《民法典》第 1019 / 1023 条严禁信息技术伪造侵害肖像与声音权益；处理人脸、声纹等敏感生物信息须取得个人单独同意。',
    guangxiNote: '守护广西非遗传承人声音版权，强化针对壮乡群众的桂柳话 AI 拟声防诈保护。',
    targetAngle: -Math.PI / 2,
  },
  {
    id: 2,
    code: '叁',
    title: '算法公平规范',
    en: 'ALGORITHMIC FAIRNESS',
    subtitle: '撬开商业算法黑箱，捍卫交易与劳动正义',
    laws: [
      { name: '个人信息保护法 第24条', year: '2021' },
      { name: '算法推荐管理规定', year: '2022' },
      { name: '消费者权益保护法', year: '现行有效' },
      { name: '清朗·算法典型问题治理', year: '2025 专项' },
    ],
    coreRule: '明文禁止利用自动化决策实施大数据杀熟等不合理价格差别待遇，保障用户一键关闭推荐权与外卖骑手等新就业群体合法权益。',
    guangxiNote: '护航南宁“三月三”文旅住宿透明定价，关注电动车骑手调度算法安全边界。',
    targetAngle: -Math.PI,
  },
  {
    id: 3,
    code: '肆',
    title: '智能伦理与涉外',
    en: 'ETHICS & ASEAN COOP',
    subtitle: '德法共治科技向善，贡献全球治理中国方案',
    laws: [
      { name: '数据安全法', year: '2021' },
      { name: '科技伦理审查办法', year: '2023' },
      { name: '全球人工智能治理倡议', year: '中国倡议' },
      { name: '中国—东盟跨境合规实践', year: '2025+ 前沿' },
    ],
    coreRule: '坚持依法治国与以德治国相结合，倡导以人为本、智能向善，反对算法霸权与技术壁垒，推动全球南方平等共享 AI 发展红利。',
    guangxiNote: '立足广西大学与东盟信息港，推进面向东盟小语种算法无偏见与跨境数据合规互认。',
    targetAngle: -Math.PI * 1.5,
  },
]

// 用 1024×1024 高清 Canvas 铸造每一面“朱砂/浅茶金鎏金法典铭牌贴图”
function createFaceTexture(pillar: PillarData, theme: ThemeMode): THREE.CanvasTexture {
  const w = 768
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // 宫阙红金 / 浅金宣纸釉面背景
  const bg = ctx.createLinearGradient(0, 0, w, h)
  if (theme === 'parchment') {
    bg.addColorStop(0, '#5a4334')
    bg.addColorStop(0.5, '#765946')
    bg.addColorStop(1, '#4d382b')
  } else {
    bg.addColorStop(0, '#540a0f')
    bg.addColorStop(0.5, '#86151c')
    bg.addColorStop(1, '#4a080c')
  }
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // 柔和中央聚光金辉
  const glow = ctx.createRadialGradient(w / 2, h * 0.36, 30, w / 2, h * 0.36, 420)
  glow.addColorStop(0, 'rgba(255, 232, 152, 0.24)')
  glow.addColorStop(1, 'rgba(255, 232, 152, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // 极细壮锦几何暗纹
  ctx.strokeStyle = 'rgba(242, 206, 114, 0.08)'
  ctx.lineWidth = 1.5
  for (let y = 60; y < h; y += 90) {
    for (let x = 60; x < w; x += 90) {
      ctx.beginPath()
      ctx.moveTo(x, y - 28)
      ctx.lineTo(x + 28, y)
      ctx.lineTo(x, y + 28)
      ctx.lineTo(x - 28, y)
      ctx.closePath()
      ctx.stroke()
    }
  }

  // 双层鎏金装饰外框
  const goldGrad = ctx.createLinearGradient(0, 0, w, h)
  goldGrad.addColorStop(0, '#c6932e')
  goldGrad.addColorStop(0.35, '#fff0b3')
  goldGrad.addColorStop(0.65, '#dca93f')
  goldGrad.addColorStop(1, '#9d6b14')

  ctx.strokeStyle = goldGrad
  ctx.lineWidth = 7
  ctx.strokeRect(28, 28, w - 56, h - 56)
  ctx.lineWidth = 2
  ctx.strokeRect(46, 46, w - 92, h - 92)

  // 四角回纹金角饰
  const corners = [
    [46, 46, 1, 1],
    [w - 46, 46, -1, 1],
    [46, h - 46, 1, -1],
    [w - 46, h - 46, -1, -1],
  ]
  ctx.lineWidth = 4
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath()
    ctx.moveTo(cx, cy + sy * 44)
    ctx.lineTo(cx, cy)
    ctx.lineTo(cx + sx * 44, cy)
    ctx.stroke()
  }

  // 顶部圆形鎏金章编号
  ctx.beginPath()
  ctx.arc(w / 2, 165, 58, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(244, 210, 120, 0.14)'
  ctx.fill()
  ctx.lineWidth = 3.5
  ctx.strokeStyle = goldGrad
  ctx.stroke()

  ctx.fillStyle = '#fff1bc'
  ctx.font = 'bold 54px "STZhongsong", "SimSun", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(pillar.code, w / 2, 168)

  // 英文副眉
  ctx.fillStyle = 'rgba(250, 224, 152, 0.78)'
  ctx.font = '600 22px "Microsoft YaHei", sans-serif'
  ctx.fillText(pillar.en, w / 2, 268)

  // 主标题烫金大字
  ctx.fillStyle = goldGrad
  ctx.font = 'bold 74px "STZhongsong", "SimSun", serif'
  ctx.fillText(pillar.title, w / 2, 355)

  // 中央细金分隔线
  ctx.beginPath()
  ctx.moveTo(140, 418)
  ctx.lineTo(w - 140, 418)
  ctx.lineWidth = 2.5
  ctx.strokeStyle = goldGrad
  ctx.stroke()

  // 一句话立意
  ctx.fillStyle = 'rgba(255, 248, 232, 0.92)'
  ctx.font = '500 26px "Microsoft YaHei", sans-serif'
  ctx.fillText(pillar.subtitle, w / 2, 470)

  // 4 部核心法规鎏金铭牌列表
  pillar.laws.forEach((law, i) => {
    const y = 550 + i * 96
    ctx.fillStyle = 'rgba(255, 246, 214, 0.1)'
    ctx.strokeStyle = 'rgba(236, 194, 96, 0.45)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(96, y, w - 192, 72, 14)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff8e2'
    ctx.font = 'bold 30px "STZhongsong", "SimSun", serif'
    ctx.fillText(law.name, 128, y + 37)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#f5d47a'
    ctx.font = '600 24px "Microsoft YaHei", sans-serif'
    ctx.fillText(law.year, w - 128, y + 37)
  })

  // 底部印记
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(246, 222, 152, 0.65)'
  ctx.font = '600 22px "Microsoft YaHei", sans-serif'
  ctx.fillText('桂法智鉴 · 主题四核心支柱', w / 2, h - 78)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

interface LegalPrism3DProps {
  theme: ThemeMode
}

export function LegalPrism3D({ theme }: LegalPrism3DProps) {
  const [activeIdx, setActiveIdx] = useState(0)
  const mountRef = useRef<HTMLDivElement | null>(null)
  const targetAngleRef = useRef<number>(0)
  const isManualRef = useRef<boolean>(false)

  const current = PILLARS[activeIdx]

  useEffect(() => {
    targetAngleRef.current = PILLARS[activeIdx].targetAngle
    isManualRef.current = false
  }, [activeIdx])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const width = container.clientWidth || 460
    const height = container.clientHeight || 420

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100)
    camera.position.set(0, 0.35, 6.2)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const prismGroup = new THREE.Group()
    scene.add(prismGroup)

    // 1. 四面高清法典棱柱贴图（BoxGeometry 面序：+X右=1, -X左=3, +Y顶, -Y底, +Z前=0, -Z后=2）
    const tex0 = createFaceTexture(PILLARS[0], theme)
    const tex1 = createFaceTexture(PILLARS[1], theme)
    const tex2 = createFaceTexture(PILLARS[2], theme)
    const tex3 = createFaceTexture(PILLARS[3], theme)

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xd9aa44,
      metalness: 0.85,
      roughness: 0.22,
    })

    const faceMat = (map: THREE.CanvasTexture) =>
      new THREE.MeshStandardMaterial({
        map,
        metalness: 0.18,
        roughness: 0.32,
      })

    const prismGeo = new THREE.BoxGeometry(1.78, 2.38, 1.78)
    const prismMaterials = [
      faceMat(tex1), // +X（向右转 -90° 朝前）
      faceMat(tex3), // -X（向右转 -270° 朝前）
      capMat,
      capMat,
      faceMat(tex0), // +Z（初始正前）
      faceMat(tex2), // -Z（转 -180° 朝前）
    ]
    const prismMesh = new THREE.Mesh(prismGeo, prismMaterials)
    prismGroup.add(prismMesh)

    // 2. 棱柱四周发光鎏金金属棱线
    const edges = new THREE.EdgesGeometry(prismGeo)
    const edgeLine = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xffe69b, transparent: true, opacity: 0.9 }),
    )
    prismGroup.add(edgeLine)

    // 3. 顶部鎏金宝冠与底部八角鎏金承托台
    const crownGeo = new THREE.CylinderGeometry(0.18, 0.92, 0.26, 4)
    const crownMesh = new THREE.Mesh(crownGeo, capMat)
    crownMesh.position.y = 1.34
    crownMesh.rotation.y = Math.PI / 4
    prismGroup.add(crownMesh)

    const spireGeo = new THREE.OctahedronGeometry(0.16, 0)
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0xfff0b3,
      emissive: 0xd49b2f,
      emissiveIntensity: 0.65,
      metalness: 0.9,
      roughness: 0.12,
    })
    const spireMesh = new THREE.Mesh(spireGeo, spireMat)
    spireMesh.position.y = 1.62
    prismGroup.add(spireMesh)

    const baseGeo = new THREE.CylinderGeometry(1.06, 1.24, 0.2, 8)
    const baseMesh = new THREE.Mesh(baseGeo, capMat)
    baseMesh.position.y = -1.3
    prismGroup.add(baseMesh)

    // 4. 底部双层逆向旋转鎏金星轨环
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(1.48, 1.56, 96),
      new THREE.MeshBasicMaterial({
        color: 0xe6b94c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      }),
    )
    ring1.rotation.x = Math.PI / 2
    ring1.position.y = -1.48
    scene.add(ring1)

    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(1.72, 1.76, 96),
      new THREE.MeshBasicMaterial({
        color: 0xa81c24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      }),
    )
    ring2.rotation.x = Math.PI / 2
    ring2.position.y = -1.52
    scene.add(ring2)

    // 5. 螺旋升腾的 80 颗鎏金微尘粒子
    const pCount = 80
    const pPositions = new Float32Array(pCount * 3)
    const pAngles = new Float32Array(pCount)
    const pRadii = new Float32Array(pCount)
    for (let i = 0; i < pCount; i++) {
      pAngles[i] = Math.random() * Math.PI * 2
      pRadii[i] = 1.35 + Math.random() * 0.9
      pPositions[i * 3] = Math.cos(pAngles[i]) * pRadii[i]
      pPositions[i * 3 + 1] = -1.6 + Math.random() * 3.4
      pPositions[i * 3 + 2] = Math.sin(pAngles[i]) * pRadii[i]
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3))
    const pMat = new THREE.PointsMaterial({
      color: 0xf4cf6b,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
    })
    const dustPoints = new THREE.Points(pGeo, pMat)
    scene.add(dustPoints)

    // 暖金展厅聚光灯
    scene.add(new THREE.AmbientLight(0xfff8eb, 1.55))
    const keyLight = new THREE.DirectionalLight(0xffeec4, 2.2)
    keyLight.position.set(4, 5, 6)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0xe5a744, 1.4)
    rimLight.position.set(-5, 2, -4)
    scene.add(rimLight)

    // 鼠标拖拽 360° 自由把玩
    let dragging = false
    let prevX = 0
    const dom = renderer.domElement
    dom.style.cursor = 'grab'

    const onDown = (e: PointerEvent) => {
      dragging = true
      isManualRef.current = true
      prevX = e.clientX
      dom.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - prevX
      prismGroup.rotation.y += dx * 0.01
      prevX = e.clientX
    }
    const onUp = () => {
      dragging = false
      dom.style.cursor = 'grab'
    }

    dom.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    const onResize = () => {
      if (!container) return
      const w = container.clientWidth || 460
      const h = container.clientHeight || 420
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    let rafId = 0
    let t = 0
    const animate = () => {
      rafId = requestAnimationFrame(animate)
      t += 0.016

      // 失重上下优雅悬浮呼吸
      prismGroup.position.y = Math.sin(t * 1.4) * 0.08
      spireMesh.rotation.y += 0.025
      ring1.rotation.z += 0.008
      ring2.rotation.z -= 0.006

      if (!dragging) {
        if (!isManualRef.current) {
          // 丝滑阻尼转正锁定到当前选中支柱面（并带极轻微优雅摇曳展示 3D 立体厚度）
          const goal = targetAngleRef.current + Math.sin(t * 0.7) * 0.14
          let diff = goal - prismGroup.rotation.y
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          prismGroup.rotation.y += diff * 0.075
        } else {
          prismGroup.rotation.y += 0.003
        }
      }

      // 螺旋升腾鎏金光尘
      const arr = pGeo.attributes.position.array as Float32Array
      for (let i = 0; i < pCount; i++) {
        pAngles[i] += 0.006
        arr[i * 3] = Math.cos(pAngles[i]) * pRadii[i]
        arr[i * 3 + 2] = Math.sin(pAngles[i]) * pRadii[i]
        arr[i * 3 + 1] += 0.007
        if (arr[i * 3 + 1] > 1.85) arr[i * 3 + 1] = -1.6
      }
      pGeo.attributes.position.needsUpdate = true

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(rafId)
      dom.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('resize', onResize)
      tex0.dispose()
      tex1.dispose()
      tex2.dispose()
      tex3.dispose()
      renderer.dispose()
    }
  }, [theme])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
            3D LEGAL MONOLITH · 立体法典棱镜
          </span>
          <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
            中国 AI 法治四大支柱 · 3D 鎏金棱镜
          </h2>
        </div>

        {/* 四大支柱快速转正锁定胶囊 */}
        <div className="flex flex-wrap gap-1.5">
          {PILLARS.map((p, idx) => {
            const active = idx === activeIdx
            return (
              <button
                key={p.id}
                onClick={() => setActiveIdx(idx)}
                className="foil-sheen text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer transition-all"
                style={
                  active
                    ? {
                        background: 'linear-gradient(135deg, var(--bg-hero-via), var(--bg-hero-to))',
                        color: '#fff6d6',
                        boxShadow: '0 4px 14px rgba(154, 28, 36, 0.25)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-subtle)',
                      }
                }
              >
                {p.code} · {p.title}
              </button>
            )
          })}
        </div>
      </div>

      {/* 左 3D 棱镜舞台 + 右 360° 流光金边法典详卡 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
        {/* 3D 悬浮棱镜渲染区 */}
        <div
          className="xl:col-span-6 rounded-3xl relative overflow-hidden gold-foil-ring flex flex-col items-center justify-center"
          style={{
            background:
              theme === 'parchment'
                ? 'radial-gradient(circle at 50% 45%, #8f725c 0%, #614b3c 68%, #47362b 100%)'
                : 'radial-gradient(circle at 50% 45%, #7e151c 0%, #4b090e 68%, #2e0508 100%)',
          }}
        >
          <div ref={mountRef} className="w-full h-[390px] sm:h-[430px]" />
          <div className="pointer-events-none absolute bottom-3 px-3.5 py-1 rounded-full text-[11px] bg-black/35 text-[#faeac2] border border-[#e6c163]/45 backdrop-blur-sm">
            3D 实时渲染 · 点上方支柱自动转正，也可鼠标 360° 自由拖拽把玩
          </div>
        </div>

        {/* 右侧：360° 环绕流光金边法典解析卡 */}
        <div className="xl:col-span-6">
          <div className="conic-gold-border">
            <div className="conic-gold-inner p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="gold-foil-badge px-3 py-0.5 rounded-full text-xs font-bold">
                  支柱 {current.code} · {current.en}
                </span>
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-gold-solid)' }} />
              </div>

              <div>
                <h3 className="font-serif-cn text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {current.title}
                </h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {current.subtitle}
                </p>
              </div>

              <div className="h-[2.5px] w-full rounded-full energy-track" />

              {/* 核心法律法规铭牌 */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-main)' }}>
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>核心法典与规范矩阵</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {current.laws.map((law) => (
                    <div
                      key={law.name}
                      className="px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs"
                      style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
                    >
                      <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                        {law.name}
                      </span>
                      <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--accent-gold-solid)' }}>
                        {law.year}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--text-primary)' }}>核心红线：</strong>
                {current.coreRule}
              </p>

              <div
                className="p-3.5 rounded-xl border-l-3 text-xs leading-relaxed flex items-start gap-2"
                style={{ backgroundColor: 'var(--accent-red-soft)', borderLeftColor: 'var(--accent-red)' }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-red)' }} />
                <span style={{ color: 'var(--text-primary)' }}>
                  <strong>广西落地实践：</strong>
                  {current.guangxiNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
