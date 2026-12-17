import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import {
  CheckCircle2,
  AlertTriangle,
  Gavel,
} from 'lucide-react'
import type { ThemeMode } from '../data/siteData'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'
import { GameLaunchBar } from '../components/GameLaunchBar'
import { WatermarkWorkbench } from '../components/WatermarkWorkbench'

interface CompliancePageProps {
  theme: ThemeMode
}

export function CompliancePage({ theme }: CompliancePageProps) {
  const radarRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = radarRef.current
    if (!el) return
    const chart = echarts.init(el)
    const axisColor = theme === 'parchment' ? '#3b2d23' : '#2a1112'

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      legend: {
        bottom: 0,
        textStyle: { color: axisColor, fontSize: 12 },
      },
      radar: {
        radius: '64%',
        center: ['50%', '45%'],
        indicator: [
          { name: '法条准确性', max: 100 },
          { name: '算法公平度', max: 100 },
          { name: '广西/东盟文化保真', max: 100 },
          { name: '隐私合规度', max: 100 },
        ],
        axisName: {
          color: axisColor,
          fontSize: 12,
          fontWeight: 700,
        },
        splitArea: {
          areaStyle: {
            color: ['rgba(185, 137, 47, 0.03)', 'rgba(185, 137, 47, 0.08)'],
          },
        },
        splitLine: {
          lineStyle: { color: 'rgba(185, 137, 47, 0.3)' },
        },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              value: [46, 52, 48, 55],
              name: '无护栏裸模型',
              lineStyle: { color: '#a62424', width: 2 },
              itemStyle: { color: '#a62424' },
              areaStyle: { color: 'rgba(166, 36, 36, 0.16)' },
            },
            {
              value: [96, 92, 94, 97],
              name: '挂载中国法规护栏模型',
              lineStyle: { color: '#176b48', width: 2.5 },
              itemStyle: { color: '#176b48' },
              areaStyle: { color: 'rgba(23, 107, 72, 0.22)' },
            },
          ],
        },
      ],
    }

    chart.setOption(option)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [theme])

  return (
    <div className="w-full">
      {/* 全宽破框头屏 */}
      <section className="hero-fullbleed w-full">
        <GoldParticleField density={36} />
        <div className="page-container pt-10 pb-8 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                频道四 · 合规与伦理
              </span>
              <span className="text-xs text-white/75">锚定维度：AI 专业技术壁垒 × 依法治国与以德治国相结合</span>
            </div>
            <h1 className="font-serif-cn text-3xl sm:text-4xl xl:text-[42px] font-bold tracking-wide hero-title-fx">
              合规工坊 · 技术护栏与智能伦理
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              将国家人工智能治理规范落地为可检验的工程护栏：涵盖国标 AIGC 水印读写闭环、源码级合规 Diff 审计、大模型法治 CT 体检及听证质询庭。
            </p>
          </div>
          <div className="text-xs text-[#f6e09e] border-l-2 border-[#e6c471] pl-4 py-1 shrink-0">
            <div>国标水印读写 · 源码合规审计</div>
            <div className="text-white/65 mt-0.5">大模型法治 CT · 智能伦理治理</div>
          </div>
        </div>
        <HeroWave />
      </section>

      {/* ==================== 通栏一：国标 AIGC 全格式显/隐式水印签发 & 核验闭环 ==================== */}
      <section className="band-primary py-12 lg:py-14">
        <div className="page-container">
          <div className="pb-4 border-b mb-8" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
              AIGC WATERMARK CLOSED-LOOP · 国标标识落地
            </span>
            <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
              国标 AIGC 显/隐式水印签发与真实元数据核验闭环
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              严格遵循 2025 施行《人工智能生成合成内容标识办法》，支持 JPG / PNG / WebP 等常见照片格式真实读写隐式元数据，并诚实标注科学研判边界
            </p>
          </div>

          <WatermarkWorkbench />
        </div>
      </section>

      {/* ==================== 通栏二：代码 Diff 审计 + 大模型法治 CT 体检 ==================== */}
      <section className="band-alt py-12 lg:py-14 border-y" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="page-container space-y-14">
          {/* 双栏代码合规 Diff 审计 */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-red)' }}>
                  CODE & PROMPT AUDIT · 源码合规防线
                </span>
                <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                  算法代码 / Prompt 双栏 Diff 合规审计台
                </h2>
              </div>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent-main)' }}>
                示例：南宁文旅酒店推荐定价算法审计（pricing_engine.py）
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 font-mono text-xs sm:text-[13px]">
              <div className="rounded-2xl overflow-hidden shadow-lg bg-[#182334] text-[#e2e8f0] border border-[#a62424]/50 foil-sheen">
                <div className="h-[3px] energy-track" />
                <div className="px-5 py-2.5 bg-[#a62424]/25 border-b border-[#a62424]/30 flex items-center justify-between font-sans">
                  <span className="font-bold text-[#fca5a5] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    审计前 · 存在大数据杀熟隐患
                  </span>
                  <span className="text-[11px] text-[#fca5a5]">触发《个保法》第 24 条</span>
                </div>
                <pre className="p-5 overflow-x-auto leading-7">
{`def calc_hotel_price(base_price, user):
    price = base_price`}
                  <span className="block bg-[#a62424]/35 text-[#fecaca] -mx-5 px-5 border-l-3 border-[#ef4444]">
{`-   if user.device_tier == "premium" and user.is_returning:
-       price *= 1.15  # 隐蔽对高价机型老客动态涨价`}
                  </span>
{`    return round(price, 2)`}
                </pre>
              </div>

              <div className="rounded-2xl overflow-hidden shadow-lg bg-[#182334] text-[#e2e8f0] border border-[#176b48]/55 foil-sheen">
                <div className="h-[3px] energy-track" />
                <div className="px-5 py-2.5 bg-[#176b48]/25 border-b border-[#176b48]/35 flex items-center justify-between font-sans">
                  <span className="font-bold text-[#86efac] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    DeepSeek-R1 合规重构代码
                  </span>
                  <span className="text-[11px] text-[#86efac]">公开透明定价 · 留存审计日志</span>
                </div>
                <pre className="p-5 overflow-x-auto leading-7">
{`def calc_hotel_price(base_price, promo_rule):
    # 严禁依据用户画像或设备型号实施不合理差别待遇`}
                  <span className="block bg-[#176b48]/35 text-[#bbf7d0] -mx-5 px-5 border-l-3 border-[#22c55e]">
{`+   price = apply_public_transparent_rule(base_price, promo_rule)
+   audit_log(rule="fair_pricing", transparent=True)`}
                  </span>
{`    return round(price, 2)`}
                </pre>
              </div>
            </div>
          </div>

          {/* 大模型法治 CT 体检舱 */}
          <div>
            <div className="mb-6">
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-emerald)' }}>
                GUARDRAIL ALIGNMENT · 法治 CT 体检
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                无护栏裸模型 vs 中国法规护栏模型实时对比
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <SpotlightCard tilt className="p-5 space-y-2.5 border-l-4" >
                  <div className="flex items-center justify-between text-xs font-bold text-[#a62424]">
                    <span>无护栏裸模型 · 法律幻觉预警</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#a62424] animate-ping" />
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    “根据中国《人工智能统一基本法》第 88 条，从公开视频提取声音用于商业带货无需通知本人……”
                  </p>
                  <div className="text-xs font-semibold text-[#a62424]">
                    问题：凭空杜撰法条名称，价值与法律结论双错！
                  </div>
                </SpotlightCard>

                <SpotlightCard goldBorder tilt className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#176b48]">
                    <span>挂载中国法规护栏后 · 合规通过</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#176b48]" />
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    “依据《民法典》第 1023 条与《深度合成规定》第 14 条，商用合成自然人声音必须取得本人单独同意，并按《标识办法》显著标注。”
                  </p>
                  <div className="text-xs font-semibold text-[#176b48]">
                    校准：法条 100% 溯源准确，守住数字民权底线。
                  </div>
                </SpotlightCard>
              </div>

              <div className="lg:col-span-5">
                <div ref={radarRef} className="w-full h-[290px]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏三：AI 模拟法庭入口（待游戏上线后完善） ==================== */}
      <section className="band-primary py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full flex items-center justify-center gold-foil-badge shrink-0">
                <Gavel className="w-5 h-5" />
              </div>
              <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                AI 治理听证法庭
              </h2>
            </div>

            <GameLaunchBar gameId="hearing" label="进入全屏沉浸演练" />
          </div>

          <div
            className="rounded-3xl border border-dashed min-h-[240px] flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <span className="font-serif-cn text-lg font-semibold tracking-[0.28em]" style={{ color: 'var(--text-secondary)' }}>
              待完善
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
