import { useMemo } from 'react'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import worldAtlas50m from 'world-atlas/countries-50m.json'
import { ASEAN_REGIONS } from '../data/siteData'

interface AseanRealMapProps {
  activeRegionId: string
  onSelectRegion: (id: string) => void
}

const LNG_MIN = 91
const LNG_MAX = 134
const LAT_MIN = -11
const LAT_MAX = 31
const SVG_W = 660
const SVG_H = 540

function project(lng: number, lat: number): [number, number] {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * SVG_W
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * SVG_H
  return [x, y]
}

const REGION_GEO_COORDS: Record<string, [number, number]> = {
  nanning: [108.37, 22.82],
  vietnam: [105.85, 21.03],
  thailand: [100.5, 13.75],
  malaysia: [101.69, 3.14],
  singapore: [103.82, 1.35],
  indonesia: [106.85, -6.2],
}

// 严格合并 156 与 158 统一呈现中国主权领土完整
const CHINA_IDS = new Set(['156', '158'])
const ISO_TO_REGION: Record<string, string> = {
  '156': 'nanning',
  '158': 'nanning',
  '704': 'vietnam',
  '764': 'thailand',
  '458': 'malaysia',
  '702': 'singapore',
  '360': 'indonesia',
}
const OTHER_ASEAN = new Set(['116', '418', '104', '608', '096'])

function ringToPath(ring: number[][]): string {
  return (
    ring
      .map(([lng, lat], idx) => {
        const [x, y] = project(lng, lat)
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ') + ' Z'
  )
}

export function AseanRealMap({ activeRegionId, onSelectRegion }: AseanRealMapProps) {
  const shapes = useMemo(() => {
    const topo = worldAtlas50m as unknown as Topology<{ countries: GeometryCollection }>
    const geo = feature(topo, topo.objects.countries)
    const list: { key: string; d: string; regionId?: string; isChina: boolean; isAsean: boolean }[] = []

    geo.features.forEach((feat, fIdx) => {
      const idStr = String(feat.id ?? '').padStart(3, '0')
      const regionId = ISO_TO_REGION[idStr]
      const isChina = CHINA_IDS.has(idStr)
      const isAsean = Boolean(regionId && !isChina) || OTHER_ASEAN.has(idStr)
      const geom = feat.geometry

      const addPolys = (polys: number[][][][]) => {
        polys.forEach((poly, pIdx) => {
          const inView = poly[0].some(
            ([lng, lat]) => lng >= LNG_MIN - 12 && lng <= LNG_MAX + 12 && lat >= LAT_MIN - 10 && lat <= LAT_MAX + 10,
          )
          if (!inView) return
          const d = poly.map(ringToPath).join(' ')
          list.push({ key: `${fIdx}-${pIdx}`, d, regionId, isChina, isAsean })
        })
      }

      if (geom.type === 'Polygon') addPolys([geom.coordinates])
      else if (geom.type === 'MultiPolygon') addPolys(geom.coordinates)
    })
    return list
  }, [])

  const nanningXY = project(REGION_GEO_COORDS.nanning[0], REGION_GEO_COORDS.nanning[1])

  return (
    <div
      className="relative w-full rounded-3xl overflow-hidden gold-foil-ring shadow-xl"
      style={{
        background: 'linear-gradient(155deg, #d4e8f5 0%, #b8d9ed 52%, #a2cae3 100%)',
      }}
    >
      <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} className="w-full h-[400px] sm:h-[440px] block">
        <defs>
          <linearGradient id="aseanGoldArc" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a81c24" />
            <stop offset="50%" stopColor="#e6b74c" />
            <stop offset="100%" stopColor="#946212" />
          </linearGradient>
        </defs>

        {/* 柔和测绘经纬网 */}
        {[100, 110, 120, 130].map((lng) => {
          const [x] = project(lng, 0)
          return (
            <line key={lng} x1={x} y1={0} x2={x} y2={SVG_H} stroke="#194772" strokeOpacity="0.12" strokeDasharray="3 4" />
          )
        })}
        {[0, 10, 20].map((lat) => {
          const [, y] = project(100, lat)
          return (
            <line key={lat} x1={0} y1={y} x2={SVG_W} y2={y} stroke="#194772" strokeOpacity="0.12" strokeDasharray="3 4" />
          )
        })}

        {/* 50m 超高清真实自然地貌国境轮廓 */}
        {shapes.map((s) => {
          const isSelected = s.regionId && s.regionId === activeRegionId
          let fill = '#dde4dc'
          let stroke = '#9eb1a0'
          if (s.isChina) {
            fill = isSelected ? '#66a36e' : '#80b586'
            stroke = '#d4a13b'
          } else if (s.isAsean) {
            fill = isSelected ? '#62a186' : '#94c0a4'
            stroke = isSelected ? '#c6922c' : '#58826b'
          }
          return (
            <path
              key={s.key}
              d={s.d}
              fill={fill}
              stroke={stroke}
              strokeWidth={isSelected ? 1.8 : 0.9}
              className={s.regionId ? 'cursor-pointer transition-colors duration-200 hover:brightness-95' : ''}
              onClick={() => s.regionId && onSelectRegion(s.regionId)}
            />
          )
        })}

        {/* 广西南宁雷达脉冲光圈动画 */}
        <circle cx={nanningXY[0]} cy={nanningXY[1]} r="28" fill="#a81c24" fillOpacity="0.12">
          <animate attributeName="r" values="12;38" dur="2.8s" repeatCount="indefinite" />
          <animate attributeName="fill-opacity" values="0.28;0" dur="2.8s" repeatCount="indefinite" />
        </circle>
        <circle cx={nanningXY[0]} cy={nanningXY[1]} r="16" fill="none" stroke="#e6b74c" strokeWidth="1.4">
          <animate attributeName="r" values="8;32" dur="2.8s" repeatCount="indefinite" />
          <animate attributeName="stroke-opacity" values="0.9;0" dur="2.8s" repeatCount="indefinite" />
        </circle>

        {/* 持续流动的鎏金跨境法治航线 + 沿线飞行的璀璨金珠 */}
        {ASEAN_REGIONS.filter((r) => r.id !== 'nanning').map((r, idx) => {
          const coords = REGION_GEO_COORDS[r.id]
          if (!coords) return null
          const [tx, ty] = project(coords[0], coords[1])
          const mx = (nanningXY[0] + tx) / 2 + 30
          const my = (nanningXY[1] + ty) / 2 - 14
          const active = r.id === activeRegionId
          const pathD = `M ${nanningXY[0]} ${nanningXY[1]} Q ${mx} ${my} ${tx} ${ty}`
          return (
            <g key={r.id}>
              <path
                d={pathD}
                fill="none"
                stroke="#f5db93"
                strokeWidth={active ? 4.4 : 1.6}
                strokeOpacity={active ? 0.42 : 0.22}
              />
              <path
                d={pathD}
                fill="none"
                stroke="url(#aseanGoldArc)"
                strokeWidth={active ? 2.6 : 1.5}
                strokeDasharray="6 6"
                className="flow-arc"
              />
              {/* 沿曲线从容飞行的璀璨鎏金光点 */}
              <circle r={active ? 4.2 : 3} fill="#fff7d1" stroke="#b88422" strokeWidth="1.2">
                <animateMotion dur={`${5.4 + (idx % 3) * 1.1}s`} repeatCount="indefinite" path={pathD} />
              </circle>
            </g>
          )
        })}

        {/* 城市标点与鎏金胶囊名称（零碰撞精准错位） */}
        {ASEAN_REGIONS.map((r) => {
          const coords = REGION_GEO_COORDS[r.id]
          if (!coords) return null
          const [x, y] = project(coords[0], coords[1])
          const isNanning = r.id === 'nanning'
          const active = r.id === activeRegionId
          const shortName = r.name.replace('（核心枢纽）', '')
          const labelW = shortName.length * 11 + 12
          const putLeft = r.id === 'malaysia' || r.id === 'vietnam' || r.id === 'thailand'
          const tx = putLeft ? x - labelW - 10 : x + 10
          const ty = r.id === 'vietnam' ? y + 12 : r.id === 'singapore' ? y + 6 : y - 4

          return (
            <g key={r.id} className="cursor-pointer" onClick={() => onSelectRegion(r.id)}>
              {active && (
                <circle cx={x} cy={y} r={isNanning ? 12 : 10} fill="none" stroke="#a81c24" strokeWidth="1.8" strokeOpacity="0.85" />
              )}
              <circle
                cx={x}
                cy={y}
                r={isNanning ? 6.5 : 4.8}
                fill={isNanning ? '#a81c24' : active ? '#c6922c' : '#5e3c28'}
                stroke="#fff9e6"
                strokeWidth="2"
              />
              <g transform={`translate(${tx}, ${ty})`}>
                <rect
                  x="-4"
                  y="-12"
                  width={labelW}
                  height="20"
                  rx="10"
                  fill={isNanning ? '#9c1b22' : active ? '#6e4e39' : 'rgba(255,253,247,0.94)'}
                  stroke={isNanning || active ? '#f6df96' : '#cfa44c'}
                  strokeWidth="1.1"
                />
                <text
                  x="2"
                  y="2"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={isNanning || active ? '#fff9e6' : '#3a1a1c'}
                >
                  {shortName}
                </text>
              </g>
            </g>
          )
        })}
      </svg>

      <div className="absolute top-3.5 left-4 px-3.5 py-1 rounded-full text-[11px] font-bold bg-[#fffdf7]/90 text-[#5c161b] border border-[#d8b158]/70 shadow-sm backdrop-blur-sm">
        50m 超清地理投影 · 中国华南（广西南宁）↔ 东盟跨境法治航线图
      </div>
    </div>
  )
}
