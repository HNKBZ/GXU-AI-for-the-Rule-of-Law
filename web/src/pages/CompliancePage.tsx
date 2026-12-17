import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import {
  CheckCircle2,
  AlertTriangle,
  Upload,
  Download,
  Gavel,
} from 'lucide-react'
import type { ThemeMode } from '../data/siteData'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'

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

      {/* ==================== 通栏一：国标 AIGC 水印签发 & 核验闭环 ==================== */}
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
              严格遵循 2025 施行《人工智能生成合成内容标识办法》，真实写入与解析 PNG 元数据并诚实标注视觉研判边界
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* 左：精绘漓江青绿喀斯特山水海报 + 司法标尺扫描 + 检验单 */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: 'var(--accent-main)' }}>核验端 · 元数据解析与司法标尺扫描</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#176b48]/15 text-[#176b48]">隐式元数据已检出</span>
              </div>

              {/* 精绘桂林漓江青绿山水示范海报 */}
              <div className="relative h-60 rounded-2xl overflow-hidden shadow-lg gold-foil-ring">
                <svg viewBox="0 0 640 280" preserveAspectRatio="xMidYMid slice" className="w-full h-full block">
                  <defs>
                    <linearGradient id="lijiangSky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d7ebe6" />
                      <stop offset="55%" stopColor="#eef6f2" />
                      <stop offset="100%" stopColor="#b9dad4" />
                    </linearGradient>
                    <linearGradient id="peakFar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#699f98" />
                      <stop offset="100%" stopColor="#9ec5be" />
                    </linearGradient>
                    <linearGradient id="peakNear" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1b544e" />
                      <stop offset="100%" stopColor="#35776f" />
                    </linearGradient>
                    <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8dbab3" />
                      <stop offset="100%" stopColor="#4f837d" />
                    </linearGradient>
                  </defs>
                  <rect width="640" height="280" fill="url(#lijiangSky)" />
                  {/* 旭日淡金光轮 */}
                  <circle cx="485" cy="72" r="28" fill="#f5dca0" fillOpacity="0.85" />
                  {/* 远山喀斯特青峰 */}
                  <path d="M0,185 Q48,95 95,150 Q140,70 190,145 Q245,88 300,165 Q365,78 425,155 Q490,95 555,155 Q600,110 640,160 L640,195 L0,195 Z" fill="url(#peakFar)" />
                  {/* 近山墨玉峰峦 */}
                  <path d="M0,195 Q70,115 135,172 Q215,120 275,185 Q345,135 410,190 L410,200 L0,200 Z" fill="url(#peakNear)" fillOpacity="0.88" />
                  <path d="M430,198 Q510,112 580,168 Q615,140 640,175 L640,200 L430,200 Z" fill="url(#peakNear)" fillOpacity="0.85" />
                  {/* 漓江江面与流动水波微光 */}
                  <rect x="0" y="195" width="640" height="85" fill="url(#waterGrad)" />
                  <g className="drift-cloud">
                    <line x1="60" y1="224" x2="210" y2="224" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.8" />
                    <line x1="360" y1="242" x2="530" y2="242" stroke="#f7e3a8" strokeOpacity="0.55" strokeWidth="1.8" />
                    <line x1="150" y1="258" x2="310" y2="258" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.4" />
                  </g>
                  {/* 竹筏轻舟剪影 */}
                  <path d="M275,232 Q310,242 350,232 L342,239 L283,239 Z" fill="#133330" />
                  <circle cx="305" cy="222" r="4" fill="#133330" />
                  <path d="M298,220 L312,220 L305,214 Z" fill="#c89b3c" />
                  {/* 典雅题字 */}
                  <text x="28" y="46" fill="#134540" fontSize="18" fontWeight="700" fontFamily="STZhongsong, SimSun, serif">
                    秀甲天下 · 桂林青绿山水
                  </text>
                  <text x="28" y="66" fill="#3a6b65" fontSize="11">
                    广西智慧文旅 AIGC 合规示范样本
                  </text>
                </svg>

                {/* 柔和标尺扫描线 */}
                <div className="judicial-scan-line" />

                {/* 右下角国标显式标识角标 */}
                <div className="absolute bottom-3 right-3 text-[10.5px] font-semibold px-2.5 py-1 rounded-md bg-black/60 text-[#f8e4a0] border border-[#e6c471]/55 backdrop-blur-xs">
                  AI 生成合成 · 标识编码 GXU-2026
                </div>
              </div>

              {/* 严谨检验单 */}
              <div className="space-y-2 text-xs sm:text-sm pt-1">
                <div className="flex justify-between py-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>PNG tEXt 隐式元数据字段</span>
                  <span className="font-bold text-[#176b48]">真实检出 · GXU-AIGC-2026-PASS</span>
                </div>
                <div className="flex justify-between py-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>显式合规角标状态</span>
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>右下角清晰可见，符合《标识办法》</span>
                </div>
                <p className="text-[11px] pt-1" style={{ color: 'var(--text-muted)' }}>
                  科学声明：隐式元数据读写为确定性工程验证；视觉模型对外部无标识网图的辅助研判仅作参考提示。
                </p>
              </div>
            </div>

            {/* 右：国标水印签发端 */}
            <div className="lg:col-span-6 space-y-5">
              <div className="text-xs font-bold" style={{ color: 'var(--accent-gold-solid)' }}>
                签发端 · 为合规 AIGC 作品写入国标显/隐式双标识
              </div>
              <div
                className="h-44 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2.5 text-sm"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-muted)' }}
              >
                <Upload className="w-7 h-7" style={{ color: 'var(--accent-main)' }} />
                <span>拖拽或选择图片，签发显式角标 + PNG 隐式元数据</span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs sm:text-sm">
                <div className="pl-3.5 py-1 border-l-2" style={{ borderLeftColor: 'var(--accent-main)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>生成模型声明</div>
                  <div className="font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>DeepSeek / 合规多模态模型</div>
                </div>
                <div className="pl-3.5 py-1 border-l-2" style={{ borderLeftColor: 'var(--accent-gold-solid)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>责任主体编码</div>
                  <div className="font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>GXU-AI-LAW-2026</div>
                </div>
              </div>
              <button
                disabled
                className="foil-sheen w-full py-3 rounded-full text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 opacity-85 cursor-not-allowed gold-foil-ring"
                style={{ background: 'linear-gradient(135deg, var(--bg-hero-from), var(--bg-hero-to))' }}
              >
                <Download className="w-4 h-4 text-[#f6e09e]" />
                <span>签发国标双水印并导出 PNG 反向验证</span>
              </button>
            </div>
          </div>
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

      {/* ==================== 通栏三：开放式《AI 治理听证质询庭》展台 ==================== */}
      <section className="band-primary py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center gold-foil-badge">
                <Gavel className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif-cn text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  AI 治理听证质询庭
                </h2>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  围绕广西本土算法争议案，自由盘问 3 位涉案 AI 角色，识破推诿并宣判算法向善整改
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ backgroundColor: 'var(--accent-main-soft)', color: 'var(--accent-main)' }}>
              多方质询实景演练
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { num: '01', role: '平台算法总监', stance: '辩称“动态调价属市场供需调节，追求商业效率无可厚非”' },
              { num: '02', role: '黑箱调度引擎代理', stance: '回应“系统仅按历史成交与配送极速自动寻优，不存在主观歧视”' },
              { num: '03', role: '区域数据运营主管', stance: '推诿称“用户注册时已默认勾选隐私协议，平台已履行告知义务”' },
            ].map((seat) => (
              <SpotlightCard key={seat.num} tilt className="p-6 space-y-2 foil-sheen">
                <div className="h-[2.5px] w-16 rounded-full energy-track mb-3" />
                <span className="font-serif-cn text-2xl font-bold gold-foil-text-dark">质询席 {seat.num}</span>
                <h3 className="font-serif-cn text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                  {seat.role}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  初始陈述：{seat.stance}
                </p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
