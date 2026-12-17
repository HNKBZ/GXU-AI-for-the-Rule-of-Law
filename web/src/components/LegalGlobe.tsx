import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import worldAtlas50m from 'world-atlas/countries-50m.json'

interface CityNode {
  id: string
  name: string
  lat: number
  lng: number
  role: 'hub' | 'domestic' | 'asean'
  ox?: number
  oy?: number
}

// 精准呈现广西核心战略：“北上广深研发 → 广西南宁集成 → 东盟应用”
const CITY_NODES: CityNode[] = [
  { id: 'nanning', name: '广西南宁', lat: 22.82, lng: 108.37, role: 'hub', ox: -10, oy: -20 },
  { id: 'beijing', name: '北京', lat: 39.9, lng: 116.4, role: 'domestic', ox: 0, oy: -14 },
  { id: 'shanghai', name: '上海', lat: 31.23, lng: 121.47, role: 'domestic', ox: 22, oy: -6 },
  { id: 'shenzhen', name: '深圳', lat: 22.54, lng: 114.06, role: 'domestic', ox: 26, oy: 4 },
  { id: 'hanoi', name: '河内', lat: 21.03, lng: 105.85, role: 'asean', ox: -28, oy: 6 },
  { id: 'bangkok', name: '曼谷', lat: 13.75, lng: 100.5, role: 'asean', ox: -24, oy: 8 },
  { id: 'kl', name: '吉隆坡', lat: 3.14, lng: 101.69, role: 'asean', ox: -28, oy: -4 },
  { id: 'singapore', name: '新加坡', lat: 1.35, lng: 103.82, role: 'asean', ox: 26, oy: 8 },
  { id: 'jakarta', name: '雅加达', lat: -6.2, lng: 106.85, role: 'asean', ox: 8, oy: 16 },
  { id: 'manila', name: '马尼拉', lat: 14.6, lng: 120.98, role: 'asean', ox: 24, oy: 2 },
]

// 严格合并中国大陆(156)与台湾省(158)，完整统一呈现中国版图
const CHINA_IDS = new Set(['156', '158'])
const ASEAN_IDS = new Set(['704', '764', '458', '702', '360', '116', '418', '104', '608', '096'])

// 严格与 Three.js SphereGeometry 默认 UV 映射 100% 一致的经纬度转球面坐标
function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const theta = ((90 - lat) / 180) * Math.PI
  const phi = ((lng + 180) / 360) * Math.PI * 2
  const x = -radius * Math.cos(phi) * Math.sin(theta)
  const y = radius * Math.cos(theta)
  const z = radius * Math.sin(phi) * Math.sin(theta)
  return new THREE.Vector3(x, y, z)
}

function ringCrossesAntimeridian(ring: number[][]): boolean {
  for (let i = 1; i < ring.length; i++) {
    if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) return true
  }
  return false
}

// 100% 精确无穿帮的等距圆柱多边形绘制（彻底解决俄罗斯楚科奇、斐济、南极洲跨 ±180° 经线问题）
function tracePolygonClean(
  ctx: CanvasRenderingContext2D,
  rings: number[][][],
  width: number,
  height: number,
  isAntarctica: boolean,
  xShift = 0,
  unwrapAntimeridian = false,
) {
  ctx.beginPath()
  for (const ring of rings) {
    if (ring.length === 0) continue

    if (isAntarctica) {
      // 南极洲沿南极底边无缝闭合，绝不横向切穿海面
      const pts: [number, number][] = []
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i]
        const x = ((lng + 180) / 360) * width
        const y = ((90 - lat) / 180) * height
        if (i > 0 && Math.abs(lng - ring[i - 1][0]) > 180) {
          // 遇到 180° 接缝先绕南极底边闭合
          const prevX = pts[pts.length - 1][0]
          ctx.lineTo(prevX > width / 2 ? width : 0, height)
          ctx.lineTo(x > width / 2 ? width : 0, height)
        }
        pts.push([x, y])
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      continue
    }

    for (let i = 0; i < ring.length; i++) {
      const [rawLng, lat] = ring[i]
      const lng = unwrapAntimeridian && rawLng < 0 ? rawLng + 360 : rawLng
      const x = ((lng + 180) / 360) * width + xShift
      const y = ((90 - lat) / 180) * height
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
  }
}

function buildEarthMaps(): {
  colorMap: THREE.CanvasTexture
  specularMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
} {
  const width = 2048
  const height = 1024

  // 1. Color Map Canvas
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = width
  colorCanvas.height = height
  const cCtx = colorCanvas.getContext('2d')!

  // 2. Specular Map Canvas（海洋高光反光，陆地哑光）
  const specCanvas = document.createElement('canvas')
  specCanvas.width = width
  specCanvas.height = height
  const sCtx = specCanvas.getContext('2d')!

  // 3. Bump Map Canvas（大陆与高原立体微浮雕）
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = width
  bumpCanvas.height = height
  const bCtx = bumpCanvas.getContext('2d')!

  // 海洋底色：自然卫星级深蔚蓝海沟梯度
  const oceanGrad = cCtx.createLinearGradient(0, 0, 0, height)
  oceanGrad.addColorStop(0.0, '#629fc8')
  oceanGrad.addColorStop(0.12, '#2a6ea3')
  oceanGrad.addColorStop(0.32, '#18548c')
  oceanGrad.addColorStop(0.5, '#13497c')
  oceanGrad.addColorStop(0.68, '#18548c')
  oceanGrad.addColorStop(0.88, '#2a6ea3')
  oceanGrad.addColorStop(1.0, '#6ea7cc')
  cCtx.fillStyle = oceanGrad
  cCtx.fillRect(0, 0, width, height)

  // 海洋细微光影纹理（模拟深海洋盆质感）
  const basins = [
    [0.82, 0.45, 280, 'rgba(10, 48, 88, 0.32)'], // 太平洋西部
    [0.14, 0.52, 260, 'rgba(10, 48, 88, 0.28)'], // 太平洋东部
    [0.42, 0.44, 200, 'rgba(14, 58, 102, 0.28)'], // 大西洋
    [0.71, 0.62, 210, 'rgba(12, 54, 96, 0.28)'], // 印度洋
  ] as const
  for (const [rx, ry, rad, col] of basins) {
    const g = cCtx.createRadialGradient(rx * width, ry * height, 10, rx * width, ry * height, rad)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    cCtx.fillStyle = g
    cCtx.fillRect(0, 0, width, height)
  }

  // 极淡经纬线
  cCtx.strokeStyle = 'rgba(255, 255, 255, 0.065)'
  cCtx.lineWidth = 1
  for (let lng = -150; lng <= 180; lng += 30) {
    const x = ((lng + 180) / 360) * width
    cCtx.beginPath()
    cCtx.moveTo(x, 0)
    cCtx.lineTo(x, height)
    cCtx.stroke()
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height
    cCtx.beginPath()
    cCtx.moveTo(0, y)
    cCtx.lineTo(width, y)
    cCtx.stroke()
  }

  // Specular & Bump 海洋底色
  sCtx.fillStyle = '#c0d4e6'
  sCtx.fillRect(0, 0, width, height)
  bCtx.fillStyle = '#1a1a1a'
  bCtx.fillRect(0, 0, width, height)

  // 解析 50m 超高清世界地理 TopoJSON（完整精细七大洲、日本34岛、中国13多边形、东南亚群岛）
  const topo = worldAtlas50m as unknown as Topology<{ countries: GeometryCollection }>
  const countriesGeo = feature(topo, topo.objects.countries)

  // 自然地貌陆地垂直色带
  const landGrad = cCtx.createLinearGradient(0, 0, 0, height)
  landGrad.addColorStop(0.0, '#edf3f7')
  landGrad.addColorStop(0.11, '#c7d8c5')
  landGrad.addColorStop(0.22, '#62955e')
  landGrad.addColorStop(0.35, '#89aa67')
  landGrad.addColorStop(0.49, '#48884d')
  landGrad.addColorStop(0.62, '#86a764')
  landGrad.addColorStop(0.76, '#719b60')
  landGrad.addColorStop(0.89, '#dce7ee')
  landGrad.addColorStop(1.0, '#f2f7fa')

  // 通用绘制辅助：自动处理跨日界线多边形双边渲染
  const renderCountryPolys = (
    ctx: CanvasRenderingContext2D,
    geom: GeoJSON.Geometry,
    isAntarctica: boolean,
    doFill: boolean,
    doStroke: boolean,
  ) => {
    const polys =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : []

    for (const poly of polys) {
      const crosses = !isAntarctica && poly.some(ringCrossesAntimeridian)
      if (crosses) {
        // 跨越 ±180° 经线（如俄罗斯楚科奇半岛、斐济）：展开后在左右两边缘各画一次，100% 无撕裂！
        for (const shift of [0, -width]) {
          tracePolygonClean(ctx, poly, width, height, false, shift, true)
          if (doFill) ctx.fill()
          if (doStroke) ctx.stroke()
        }
      } else {
        tracePolygonClean(ctx, poly, width, height, isAntarctica, 0, false)
        if (doFill) ctx.fill()
        if (doStroke) ctx.stroke()
      }
    }
  }

  // Pass 1：近岸碧蓝浅滩大陆架光晕
  cCtx.save()
  cCtx.shadowColor = 'rgba(104, 212, 238, 0.72)'
  cCtx.shadowBlur = 14
  cCtx.fillStyle = '#3b8fb8'
  for (const feat of countriesGeo.features) {
    const idStr = String(feat.id ?? '').padStart(3, '0')
    renderCountryPolys(cCtx, feat.geometry, idStr === '010', true, false)
  }
  cCtx.restore()

  // Pass 2：绘制超清自然地貌七大洲 + Specular 哑光陆地 + Bump 陆地高程
  for (const feat of countriesGeo.features) {
    const idStr = String(feat.id ?? '').padStart(3, '0')
    const isAntarctica = idStr === '010'
    const isChina = CHINA_IDS.has(idStr)
    const isAsean = ASEAN_IDS.has(idStr)

    // Color Map
    if (isAntarctica) {
      cCtx.fillStyle = '#edf3f8'
      cCtx.strokeStyle = 'rgba(215, 230, 242, 0.6)'
      cCtx.lineWidth = 0.8
    } else if (isChina) {
      cCtx.fillStyle = '#5f9f63'
      cCtx.strokeStyle = 'rgba(248, 220, 128, 0.92)'
      cCtx.lineWidth = 1.6
    } else if (isAsean) {
      cCtx.fillStyle = '#4f925b'
      cCtx.strokeStyle = 'rgba(240, 212, 130, 0.72)'
      cCtx.lineWidth = 1.1
    } else {
      cCtx.fillStyle = landGrad
      cCtx.strokeStyle = 'rgba(255, 255, 255, 0.24)'
      cCtx.lineWidth = 0.65
    }
    renderCountryPolys(cCtx, feat.geometry, isAntarctica, true, true)

    // Specular Map（陆地完全低反光）
    sCtx.fillStyle = '#181818'
    renderCountryPolys(sCtx, feat.geometry, isAntarctica, true, false)

    // Bump Map（陆地整体隆起高度）
    bCtx.fillStyle = isAntarctica ? '#a8a8a8' : '#8a8a8a'
    renderCountryPolys(bCtx, feat.geometry, isAntarctica, true, false)
  }

  // Pass 3：在真实地理坐标上叠加温和自然荒漠/高原生态肌理（撒哈拉、阿拉伯、青藏/中亚、澳洲内陆），只在陆地区域内混合！
  cCtx.save()
  cCtx.globalCompositeOperation = 'source-atop'
  const biomes: [number, number, number, number, string][] = [
    // [lng, lat, rx, ry, rgba]
    [15, 23, 190, 62, 'rgba(202, 178, 122, 0.52)'], // 撒哈拉暖沙
    [45, 24, 95, 52, 'rgba(200, 175, 118, 0.48)'], // 阿拉伯半岛
    [86, 35, 130, 56, 'rgba(176, 160, 112, 0.42)'], // 青藏高原与塔里木
    [134, -25, 110, 58, 'rgba(196, 152, 102, 0.46)'], // 澳洲红土内陆
    [-110, 35, 90, 55, 'rgba(178, 158, 112, 0.34)'], // 北美西部高原
  ]
  for (const [lng, lat, rx, ry, col] of biomes) {
    const cx = ((lng + 180) / 360) * width
    const cy = ((90 - lat) / 180) * height
    const g = cCtx.createRadialGradient(cx, cy, 8, cx, cy, rx)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    cCtx.fillStyle = g
    cCtx.beginPath()
    cCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    cCtx.fill()
  }
  cCtx.restore()

  // Bump Map 高原山脉微浮雕（青藏/喜马拉雅、安第斯、落基山、阿尔卑斯）
  const ridges: [number, number, number, number][] = [
    [88, 33, 120, 48],
    [-70, -18, 36, 140],
    [-112, 44, 48, 120],
    [10, 46, 52, 24],
  ]
  for (const [lng, lat, rx, ry] of ridges) {
    const cx = ((lng + 180) / 360) * width
    const cy = ((90 - lat) / 180) * height
    const g = bCtx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry))
    g.addColorStop(0, 'rgba(255,255,255,0.85)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    bCtx.fillStyle = g
    bCtx.beginPath()
    bCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    bCtx.fill()
  }

  // 再在 Color Map 上轻描一层中国与东盟的鎏金外缘，确保清晰高亮且不把大陆和台湾分开描黑线
  cCtx.save()
  for (const feat of countriesGeo.features) {
    const idStr = String(feat.id ?? '').padStart(3, '0')
    if (CHINA_IDS.has(idStr)) {
      cCtx.strokeStyle = 'rgba(255, 229, 138, 0.92)'
      cCtx.lineWidth = 1.65
      renderCountryPolys(cCtx, feat.geometry, false, false, true)
    } else if (ASEAN_IDS.has(idStr)) {
      cCtx.strokeStyle = 'rgba(244, 212, 126, 0.65)'
      cCtx.lineWidth = 1.0
      renderCountryPolys(cCtx, feat.geometry, false, false, true)
    }
  }
  cCtx.restore()

  const colorMap = new THREE.CanvasTexture(colorCanvas)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.anisotropy = 16

  const specularMap = new THREE.CanvasTexture(specCanvas)
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)

  return { colorMap, specularMap, bumpMap }
}

function buildCloudTexture(): THREE.CanvasTexture {
  const width = 1024
  const height = 512
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, width, height)

  for (let i = 0; i < 80; i++) {
    const cx = Math.random() * width
    const cy = 50 + Math.random() * (height - 100)
    const rx = 26 + Math.random() * 78
    const ry = 7 + Math.random() * 18
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)')
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, (Math.random() - 0.5) * 0.35, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function LegalGlobe() {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const resetFocusRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const width = container.clientWidth || 560
    const height = container.clientHeight || 470

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)
    camera.position.set(0, 0, 5.55)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const globeGroup = new THREE.Group()
    // 精准面向中国（含广西南宁）、日本及东盟全域
    globeGroup.rotation.y = 2.75
    globeGroup.rotation.x = 0.26
    scene.add(globeGroup)

    const radius = 1.44

    // 1. PBR 级真实 50m 高清地貌球体（Color + Ocean Specular + Terrain Bump）
    const { colorMap, specularMap, bumpMap } = buildEarthMaps()
    const sphereGeo = new THREE.SphereGeometry(radius, 72, 72)
    const sphereMat = new THREE.MeshPhongMaterial({
      map: colorMap,
      specularMap,
      specular: new THREE.Color(0x88c4ef),
      shininess: 34,
      bumpMap,
      bumpScale: 0.028,
    })
    const earthMesh = new THREE.Mesh(sphereGeo, sphereMat)
    globeGroup.add(earthMesh)

    // 2. 独立缓慢飘动的柔和云层
    const cloudTexture = buildCloudTexture()
    const cloudGeo = new THREE.SphereGeometry(radius + 0.018, 56, 56)
    const cloudMat = new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat)
    globeGroup.add(cloudMesh)

    // 3. 自定义 GLSL Fresnel 大气层璀璨边缘辉光 Shader（蓝金双重光晕！）
    const atmoGeo = new THREE.SphereGeometry(radius + 0.105, 64, 64)
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
          float intensity = pow(rim, 3.1);
          vec3 skyBlue = vec3(0.42, 0.78, 1.0);
          vec3 royalGold = vec3(0.98, 0.84, 0.45);
          vec3 col = mix(skyBlue, royalGold, smoothstep(0.45, 0.95, rim) * 0.55);
          gl_FragColor = vec4(col, intensity * 0.88);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    })
    scene.add(new THREE.Mesh(atmoGeo, atmoMat))

    // 4. 双层交错旋转的鎏金天仪星轨环
    const outerRingGeo = new THREE.RingGeometry(radius + 0.17, radius + 0.188, 128)
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf4d378,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    })
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat)
    outerRing.rotation.x = Math.PI / 2.25
    outerRing.rotation.y = 0.24
    scene.add(outerRing)

    const innerRingGeo = new THREE.RingGeometry(radius + 0.23, radius + 0.238, 128)
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xffeeb5,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.26,
    })
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRing.rotation.x = Math.PI / 1.75
    innerRing.rotation.y = -0.35
    scene.add(innerRing)

    // 5. 外围环绕星河微金星尘
    const starCount = 150
    const starPos = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const r = radius + 0.32 + Math.random() * 0.65
      const t = Math.random() * Math.PI * 2
      const p = Math.acos(2 * Math.random() - 1)
      starPos[i * 3] = r * Math.sin(p) * Math.cos(t)
      starPos[i * 3 + 1] = r * Math.cos(p)
      starPos[i * 3 + 2] = r * Math.sin(p) * Math.sin(t)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const starMat = new THREE.PointsMaterial({
      color: 0xffe9a6,
      size: 0.026,
      transparent: true,
      opacity: 0.72,
    })
    const starField = new THREE.Points(starGeo, starMat)
    scene.add(starField)

    // 6. 精确城市坐标点 + 南宁鎏金灯塔光柱 + 流星拖尾弧线
    const nanningPos = latLngToVector3(CITY_NODES[0].lat, CITY_NODES[0].lng, radius + 0.018)
    const cityVectors: THREE.Vector3[] = []
    const comets: {
      dots: THREE.Mesh[]
      curve: THREE.QuadraticBezierCurve3
      t: number
      speed: number
    }[] = []
    let pulseRingMesh: THREE.Mesh | null = null

    CITY_NODES.forEach((city, idx) => {
      const pos = latLngToVector3(city.lat, city.lng, radius + 0.02)
      cityVectors.push(pos)

      const isHub = city.role === 'hub'
      const isDomestic = city.role === 'domestic'

      const pinGeo = new THREE.SphereGeometry(isHub ? 0.036 : 0.022, 16, 16)
      const pinMat = new THREE.MeshBasicMaterial({
        color: isHub ? 0xff3b3b : isDomestic ? 0xfff3c4 : 0xffe082,
      })
      const pin = new THREE.Mesh(pinGeo, pinMat)
      pin.position.copy(pos)
      globeGroup.add(pin)

      if (isHub) {
        // 广西南宁垂直向外升起的鎏金灯塔光柱
        const beaconHeight = 0.18
        const beaconGeo = new THREE.CylinderGeometry(0.005, 0.018, beaconHeight, 12)
        const beaconMat = new THREE.MeshBasicMaterial({
          color: 0xffdf7a,
          transparent: true,
          opacity: 0.9,
        })
        const beacon = new THREE.Mesh(beaconGeo, beaconMat)
        const normal = pos.clone().normalize()
        beacon.position.copy(pos).addScaledVector(normal, beaconHeight / 2)
        beacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)
        globeGroup.add(beacon)

        // 南宁扩散脉冲鎏金光环
        const haloGeo = new THREE.RingGeometry(0.04, 0.068, 32)
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0xffe89e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
        })
        pulseRingMesh = new THREE.Mesh(haloGeo, haloMat)
        pulseRingMesh.position.copy(pos).addScaledVector(normal, 0.006)
        pulseRingMesh.lookAt(pos.clone().multiplyScalar(2))
        globeGroup.add(pulseRingMesh)
      } else {
        // 国内研发节点流向南宁集成；东盟节点由南宁向外辐射！
        const fromPt = isDomestic ? pos : nanningPos
        const toPt = isDomestic ? nanningPos : pos
        const mid = fromPt.clone().add(toPt).multiplyScalar(0.5)
        const dist = fromPt.distanceTo(toPt)
        mid.normalize().multiplyScalar(radius + 0.1 + dist * 0.28)
        const curve = new THREE.QuadraticBezierCurve3(fromPt, mid, toPt)
        const pts = curve.getPoints(56)
        const arcGeo = new THREE.BufferGeometry().setFromPoints(pts)
        const arcMat = new THREE.LineBasicMaterial({
          color: isDomestic ? 0xfff0b3 : 0xf7d87c,
          transparent: true,
          opacity: isDomestic ? 0.88 : 0.78,
        })
        globeGroup.add(new THREE.Line(arcGeo, arcMat))

        // 3 颗递减尺寸的鎏金流星光尾
        const tailDots = [0.022, 0.015, 0.01].map((sz, ti) => {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(sz, 10, 10),
            new THREE.MeshBasicMaterial({
              color: ti === 0 ? 0xffffff : 0xffdf7a,
              transparent: true,
              opacity: 1 - ti * 0.28,
            }),
          )
          globeGroup.add(m)
          return m
        })
        comets.push({
          dots: tailDots,
          curve,
          t: (idx * 0.13) % 1,
          speed: 0.0014 + (idx % 3) * 0.00035,
        })
      }
    })

    // 电影级三点太阳光照（主暖阳光 + 环境柔和光 + 蓝金轮廓补光）
    const ambient = new THREE.AmbientLight(0xf6f8fc, 1.35)
    scene.add(ambient)
    const sunLight = new THREE.DirectionalLight(0xfff5dc, 1.55)
    sunLight.position.set(5, 3.2, 6)
    scene.add(sunLight)
    const rimLight = new THREE.DirectionalLight(0xffd27d, 0.65)
    rimLight.position.set(-5, -2.5, -3.5)
    scene.add(rimLight)

    // 鼠标拖拽惯性旋转
    let isDragging = false
    let prevX = 0
    let prevY = 0
    let velX = 0
    let resetting = false

    resetFocusRef.current = () => {
      resetting = true
      velX = 0
    }

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      resetting = false
      prevX = e.clientX
      prevY = e.clientY
      velX = 0
      renderer.domElement.style.cursor = 'grabbing'
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return
      const dx = e.clientX - prevX
      const dy = e.clientY - prevY
      velX = dx * 0.006
      globeGroup.rotation.y += velX
      globeGroup.rotation.x = Math.max(-0.75, Math.min(0.85, globeGroup.rotation.x + dy * 0.005))
      prevX = e.clientX
      prevY = e.clientY
    }
    const onPointerUp = () => {
      isDragging = false
      renderer.domElement.style.cursor = 'grab'
    }

    const dom = renderer.domElement
    dom.style.cursor = 'grab'
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    const onResize = () => {
      if (!container) return
      const w = container.clientWidth || 560
      const h = container.clientHeight || 470
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    let frameId = 0
    let tick = 0
    const worldPos = new THREE.Vector3()
    const projPos = new THREE.Vector3()
    const camDir = new THREE.Vector3()

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      tick += 0.02

      if (!isDragging) {
        if (resetting) {
          // 丝滑归位到广西南宁与亚太正面视角
          const targetY = 2.75
          const targetX = 0.26
          const curY = ((globeGroup.rotation.y % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
          let diffY = targetY - curY
          if (diffY > Math.PI) diffY -= Math.PI * 2
          if (diffY < -Math.PI) diffY += Math.PI * 2
          globeGroup.rotation.y = curY + diffY * 0.1
          globeGroup.rotation.x += (targetX - globeGroup.rotation.x) * 0.1
          if (Math.abs(diffY) < 0.01 && Math.abs(targetX - globeGroup.rotation.x) < 0.01) {
            globeGroup.rotation.y = targetY
            globeGroup.rotation.x = targetX
            resetting = false
          }
        } else {
          velX *= 0.94
          // 极其优雅缓慢的自转，让中国与东盟长时间留在正面视野，且支持随时自由拖拽看全球
          globeGroup.rotation.y += 0.00055 + velX
        }
      }
      cloudMesh.rotation.y += 0.00055
      outerRing.rotation.z += 0.0022
      innerRing.rotation.z -= 0.0016
      starField.rotation.y -= 0.0005

      // 南宁呼吸扩散光环（从容舒缓）
      if (pulseRingMesh) {
        const s = 1 + ((tick * 0.35) % 1.4)
        pulseRingMesh.scale.set(s, s, s)
        const mat = pulseRingMesh.material as THREE.MeshBasicMaterial
        mat.opacity = Math.max(0, 1 - (s - 1) / 1.4)
      }

      // 更新流星拖尾弧线
      for (const c of comets) {
        c.t = (c.t + c.speed) % 1
        c.dots.forEach((dot, ti) => {
          const tt = (c.t - ti * 0.018 + 1) % 1
          dot.position.copy(c.curve.getPoint(tt))
        })
      }

      globeGroup.updateMatrixWorld()

      // 实时精确投影球面城市中文标签（背面丝滑隐藏）
      const curW = container.clientWidth || width
      const curH = container.clientHeight || height
      cityVectors.forEach((localVec, idx) => {
        const el = labelRefs.current[idx]
        if (!el) return
        worldPos.copy(localVec).applyMatrix4(globeGroup.matrixWorld)
        camDir.copy(camera.position).sub(worldPos).normalize()
        const normal = worldPos.clone().normalize()
        const facing = normal.dot(camDir)

        if (facing > 0.16) {
          projPos.copy(worldPos).project(camera)
          const city = CITY_NODES[idx]
          const sx = (projPos.x * 0.5 + 0.5) * curW + (city.ox ?? 0)
          const sy = (-projPos.y * 0.5 + 0.5) * curH + (city.oy ?? 0)
          const alpha = Math.min(1, (facing - 0.16) * 2.8)
          el.style.opacity = alpha.toFixed(2)
          el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`
          el.style.zIndex = city.role === 'hub' ? '20' : city.role === 'domestic' ? '15' : '10'
          el.style.visibility = 'visible'
        } else {
          el.style.opacity = '0'
          el.style.visibility = 'hidden'
        }
      })

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frameId)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', onResize)
      colorMap.dispose()
      specularMap.dispose()
      bumpMap.dispose()
      cloudTexture.dispose()
      renderer.dispose()
    }
  }, [])

  return (
    <div className="w-full flex flex-col items-center select-none">
      <div className="relative w-full h-[420px] sm:h-[470px]">
        <div ref={mountRef} className="w-full h-full" />

        {/* 球面实时跟随中文城市名称标牌 */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {CITY_NODES.map((city, idx) => (
            <div
              key={city.id}
              ref={(el) => {
                labelRefs.current[idx] = el
              }}
              style={{ opacity: 0, visibility: 'hidden' }}
              className="absolute left-0 top-0 will-change-transform transition-opacity duration-100"
            >
              {city.role === 'hub' ? (
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[#fff8dc] bg-[#a81c24]/95 border border-[#fae39c] shadow-lg whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#fff1b5]" />
                  <span>{city.name}</span>
                </div>
              ) : city.role === 'domestic' ? (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold text-[#5c161b] bg-[#fff5d6]/95 border border-[#e2b245] shadow-md whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#a81c24]" />
                  <span>{city.name}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold text-[#2a1516] bg-[#fffdf7]/92 border border-[#dbb254]/80 shadow-md whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#c99228]" />
                  <span>{city.name}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 置于球体正下方，附“一键聚焦南宁”按钮 */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full text-[11px] bg-black/35 text-[#faeac2] border border-[#e6c163]/45 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#ff3b3b] ring-2 ring-[#fae39c]" />
          北上广深研发 → 广西南宁集成 → 东盟应用
        </span>
        <span className="opacity-40">|</span>
        <button
          onClick={() => resetFocusRef.current?.()}
          className="px-2.5 py-0.5 rounded-full gold-foil-badge font-bold text-[10.5px] cursor-pointer hover:scale-105 transition-transform"
        >
          聚焦广西与东盟
        </button>
      </div>
    </div>
  )
}
