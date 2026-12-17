import { useState } from 'react'
import {
  ScanEye,
  FileSignature,
  TrafficCone,
  Sparkles,
  BookMarked,
  Send,
} from 'lucide-react'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'

type ToolTab = 'privacy' | 'document' | 'academic'

export function LawAidPage() {
  const [qaStyle, setQaStyle] = useState<'formal' | 'folk'>('formal')
  const [toolTab, setToolTab] = useState<ToolTab>('privacy')

  return (
    <div className="w-full">
      {/* 全宽破框头屏 */}
      <section className="hero-fullbleed w-full">
        <GoldParticleField density={36} />
        <div className="page-container pt-10 pb-8 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="gold-foil-badge text-[11px] font-bold px-3 py-0.5 rounded-full">
                频道三 · 普法与民权
              </span>
              <span className="text-xs text-white/75">锚定维度：以人民为中心 × AI 赋能全民守法 × 数字民权</span>
            </div>
            <h1 className="font-serif-cn text-3xl sm:text-4xl xl:text-[42px] font-bold tracking-wide hero-title-fx">
              桂智普法 · 民权自救与角色剧场
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              面向高校师生与广西群众的一站式法治助手：整合权威法条 RAG 普法、隐私协议照妖镜、A4 维权文书生成、西大校园学术规范与情景法治实践。
            </p>
          </div>
          <div className="text-xs text-[#f6e09e] border-l-2 border-[#e6c471] pl-4 py-1 shrink-0">
            <div>权威法条 RAG · 民权自救三件套</div>
            <div className="text-white/65 mt-0.5">学术诚信规范 · 情景法治实践</div>
          </div>
        </div>
        <HeroWave />
      </section>

      {/* ==================== 通栏一：开放式权威法条 RAG 普法台 ==================== */}
      <section className="band-primary py-12 lg:py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b mb-8" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-gold-solid)' }}>
                AUTHORITATIVE RAG ASSISTANT · 智能普法
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                权威法条 RAG 智慧普法台
              </h2>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-full border" style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}>
              <button
                onClick={() => setQaStyle('formal')}
                className="px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all"
                style={
                  qaStyle === 'formal'
                    ? { backgroundColor: 'var(--accent-main)', color: '#fff' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                严谨法典版
              </button>
              <button
                onClick={() => setQaStyle('folk')}
                className="px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all"
                style={
                  qaStyle === 'folk'
                    ? { backgroundColor: '#b9892f', color: '#fff' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                广西山歌体押韵文案
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-5">
              {/* 用户提问 */}
              <div className="flex justify-end">
                <div
                  className="max-w-[82%] rounded-3xl rounded-tr-sm px-5 py-3 text-sm text-white shadow-sm"
                  style={{ backgroundColor: 'var(--accent-main)' }}
                >
                  如果有人未经同意，用 AI 合成我的桂柳话声音去拍带货视频，这算不算违法？该怎么维权？
                </div>
              </div>

              {/* 回答展示（360° 流光金边 + 聚光灯） */}
              <SpotlightCard goldBorder tilt={false} className="p-6 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent-main)' }}>
                    <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-gold-solid)' }} />
                    桂智普法助手 · {qaStyle === 'formal' ? '严谨法典解答' : '广西山歌体押韵普法'}
                  </span>
                  <span style={{ color: 'var(--accent-emerald)' }}>已严格锚定真实法条原文</span>
                </div>

                {qaStyle === 'formal' ? (
                  <p className="text-sm leading-7" style={{ color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>明确构成民事侵权。</strong>
                    依据《中华人民共和国民法典》第 1023 条，自然人声音的保护参照适用肖像权保护的有关规定。即便采用 AI 深度合成，只要社会公众能识别出指向您个人的声纹特征，未经许可商业使用即构成侵权；若同时抹除 AI 标识，更违反《人工智能生成合成内容标识办法》。建议立即录屏固证并向平台及网信部门投诉维权。
                  </p>
                ) : (
                  <div
                    className="p-4 rounded-2xl border-l-4 text-sm leading-8 font-serif-cn"
                    style={{
                      backgroundColor: 'var(--accent-gold-soft)',
                      borderLeftColor: 'var(--accent-gold-solid)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    唱山歌来把法讲，桂柳乡音莫乱仿；
                    <br />
                    AI 合成虽逼真，未经授权触法网！
                    <br />
                    民法典里写得明，声音权益有保障；
                    <br />
                    快把证据留存好，依法维权心里亮！
                  </div>
                )}
              </SpotlightCard>

              {/* 底部圆润搜索式输入条 */}
              <div
                className="flex items-center gap-2 p-1.5 rounded-full border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
              >
                <input
                  type="text"
                  readOnly
                  placeholder="输入日常消费、劳动、隐私或 AI 侵权问题，获取权威法条解答..."
                  className="flex-1 px-4 py-2 text-xs sm:text-sm bg-transparent outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button
                  disabled
                  className="px-5 py-2 rounded-full text-xs font-bold text-white flex items-center gap-1.5 opacity-80 cursor-not-allowed"
                  style={{ backgroundColor: 'var(--accent-main)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>提问</span>
                </button>
              </div>
            </div>

            {/* 右侧：开放无外盒的法条溯源纵栏 */}
            <div className="lg:col-span-4 space-y-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-gold-solid)' }}>
                <BookMarked className="w-4 h-4" />
                <span>RAG 命中法条原文溯源</span>
              </div>
              <div className="pl-4 py-1 border-l-2 space-y-1.5" style={{ borderLeftColor: 'var(--accent-main)' }}>
                <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  《中华人民共和国民法典》第 1023 条
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  对自然人声音的保护，参照适用肖像权保护的有关规定。
                </p>
              </div>
              <div className="pl-4 py-1 border-l-2 space-y-1.5" style={{ borderLeftColor: 'var(--accent-gold-solid)' }}>
                <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  《互联网信息服务深度合成管理规定》第 14 条
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  提供人脸、人声等生物识别信息编辑功能的，应当提示使用者依法告知被编辑个人并取得其单独同意。
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 通栏二：数字民权自救三件套 ==================== */}
      <section className="band-alt py-12 lg:py-14 border-y" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-red)' }}>
                CIVIC SELF-HELP TOOLKIT · 实用工具箱
              </span>
              <h2 className="font-serif-cn text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                数字民权自救三件套
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'privacy' as const, label: '隐私协议“照妖镜”', icon: ScanEye },
                { id: 'document' as const, label: '一键维权文书生成', icon: FileSignature },
                { id: 'academic' as const, label: '西大 AI 学术红绿灯', icon: TrafficCone },
              ].map((t) => {
                const Icon = t.icon
                const active = toolTab === t.id
                return (
                  <button
                    key={t.id}
                    onClick={() => setToolTab(t.id)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-all"
                    style={
                      active
                        ? { backgroundColor: 'var(--accent-main)', color: '#fff', boxShadow: '0 4px 14px rgba(0,0,0,0.12)' }
                        : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {toolTab === 'privacy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 soft-panel rounded-2xl p-6 space-y-3">
                <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  待检《某 App 用户隐私政策》摘录（示例）
                </div>
                <div className="text-xs sm:text-sm leading-7 space-y-2.5" style={{ color: 'var(--text-secondary)' }}>
                  <p>
                    <span className="px-1.5 py-0.5 rounded bg-[#a62424]/15 text-[#a62424] font-medium">
                      【高风险】您一经登录即视为授权本平台永久采集您的人脸特征、相册及通讯录，并有权同步共享给所有关联商业合作伙伴用于精准营销。
                    </span>
                  </p>
                  <p>
                    <span className="px-1.5 py-0.5 rounded bg-[#b9892f]/18 text-[#8c6111] font-medium">
                      【中风险】平台将基于您的消费记录与设备型号动态调整商品展示及优惠券额度，关闭个性化推荐需联系人工客服排队审核。
                    </span>
                  </p>
                  <p>
                    <span className="px-1.5 py-0.5 rounded bg-[#176b48]/15 text-[#176b48] font-medium">
                      【合规项】您可通过账户安全中心随时查询、复制并申请删除您的基本注册信息。
                    </span>
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="font-serif-cn text-base font-bold" style={{ color: 'var(--text-primary)' }}>照妖镜合规风险评级</span>
                  <span className="text-sm font-extrabold px-3.5 py-1 rounded-full bg-[#a62424] text-white">高危 · 38 分</span>
                </div>
                <div className="pl-4 py-1.5 border-l-3" style={{ borderLeftColor: '#a62424' }}>
                  <div className="text-sm font-bold text-[#a62424]">违反《个保法》第 6 条、第 29 条（过度采集敏感生物信息）</div>
                  <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    处理人脸特征须具有特定目的与充分必要性，且必须取得个人“单独同意”，不得一揽子捆绑授权。
                  </p>
                </div>
                <div className="pl-4 py-1.5 border-l-3" style={{ borderLeftColor: '#b9892f' }}>
                  <div className="text-sm font-bold" style={{ color: 'var(--accent-gold-solid)' }}>违反《算法推荐规定》第 17、21 条（价格歧视与关闭受阻）</div>
                  <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    严禁依设备型号差异化杀熟，须提供便捷的一键关闭个性化推荐选项。
                  </p>
                </div>
              </div>
            </div>
          )}

          {toolTab === 'document' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-4 text-xs sm:text-sm">
                <div className="font-serif-cn text-base font-bold" style={{ color: 'var(--text-primary)' }}>三步填报侵权要素</div>
                <div className="space-y-3">
                  <div className="soft-panel rounded-xl p-3.5">
                    <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>1. 侵权类型</div>
                    <div className="font-semibold">AI 换脸 / 声音克隆侵权（肖像权、声音权）</div>
                  </div>
                  <div className="soft-panel rounded-xl p-3.5">
                    <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>2. 事发经过简述</div>
                    <div style={{ color: 'var(--text-secondary)' }}>某短视频账号未经授权使用本人公开演讲录音进行 AI 克隆带货，且未标注 AI 生成标识……</div>
                  </div>
                  <div className="soft-panel rounded-xl p-3.5">
                    <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>3. 核心诉求</div>
                    <div className="font-semibold">立即下架侵权内容 · 依法查处违规账号 · 赔礼道歉</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl p-8 bg-white text-[#1e293b] shadow-lg border border-[#e2d6be] space-y-3">
                <div className="text-center border-b-2 border-[#a62424] pb-3">
                  <div className="font-serif-cn text-lg font-bold text-[#a62424] tracking-[0.2em]">
                    网络侵权与违规 AI 内容投诉举报书（样例）
                  </div>
                </div>
                <div className="text-xs sm:text-sm leading-7 space-y-2">
                  <p><strong>受理单位：</strong>中央网信办违法和不良信息举报中心 / 广西壮族自治区网信办</p>
                  <p><strong>法律依据：</strong>《中华人民共和国民法典》第 1019、1023 条；《人工智能生成合成内容标识办法》第 4、10 条。</p>
                  <p><strong>电子固证建议：</strong>① 完整录屏侵权账号主页及视频链接；② 通过可信时间戳固定传播数据；③ 留存原始声音/图像权属证明。</p>
                </div>
              </div>
            </div>
          )}

          {toolTab === 'academic' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="pl-5 py-2 border-l-4 space-y-2" style={{ borderLeftColor: '#176b48' }}>
                <div className="font-serif-cn text-lg font-bold text-[#176b48]">绿灯 · 鼓励合规赋能</div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  使用 AI 检索文献线索、代码排错、语言润色与思路启发，并在作业附录<strong>如实声明工具名称与人机迭代留痕</strong>。
                </p>
              </div>
              <div className="pl-5 py-2 border-l-4 space-y-2" style={{ borderLeftColor: '#b9892f' }}>
                <div className="font-serif-cn text-lg font-bold" style={{ color: 'var(--accent-gold-solid)' }}>黄灯 · 必须人工核验</div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  AI 生成的法条编号、参考文献与实验分析初稿极易产生<strong>“幻觉伪造”</strong>，必须逐条核查原始权威文献并自担学术责任。
                </p>
              </div>
              <div className="pl-5 py-2 border-l-4 space-y-2" style={{ borderLeftColor: '#a62424' }}>
                <div className="font-serif-cn text-lg font-bold text-[#a62424]">红灯 · 严禁学术不端</div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  直接用 AI 全文代写毕业论文、伪造实验数据或刻意抹除 AI 生成标识以假乱真，违反《学位法》与高校学术规范。
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==================== 通栏三：16:9 宽银幕沉浸式橙光剧场舞台 ==================== */}
      <section className="band-primary py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-emerald)' }}>
                SCENARIO PRACTICE THEATRE · 情景沉浸实训
              </span>
              <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
                《西大 AI 实习生的 72 小时》情景合规抉择
              </h2>
            </div>
            <span className="text-xs px-3 py-1 rounded-full border" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}>
              四幕真实职场情景 · 同步法条溯源
            </span>
          </div>

          {/* 16:9 宽银幕剧场画框（精绘南宁琅东黄昏天际线落地窗 + 鎏金微尘 + 矢量立绘 + 经典底部橙光烫金对话框） */}
          <div className="relative rounded-3xl overflow-hidden shadow-2xl gold-foil-ring min-h-[460px] flex flex-col justify-between bg-[#15253d]">
            <GoldParticleField density={26} />
            {/* 精绘南宁琅东写字楼黄昏天际线 SVG 场景背景 */}
            <svg
              viewBox="0 0 1200 500"
              preserveAspectRatio="xMidYMid slice"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <defs>
                <linearGradient id="nanningSunset" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#162b4d" />
                  <stop offset="48%" stopColor="#2c4e74" />
                  <stop offset="82%" stopColor="#b07c4f" />
                  <stop offset="100%" stopColor="#261f2b" />
                </linearGradient>
                <radialGradient id="sunsetGlow" cx="68%" cy="62%" r="36%">
                  <stop offset="0%" stopColor="#ffdca0" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#ffdca0" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="1200" height="500" fill="url(#nanningSunset)" />
              <rect width="1200" height="500" fill="url(#sunsetGlow)" />
              {/* 缓慢漂移的黄昏彩云 */}
              <g className="drift-cloud" fill="#ffe8c2" fillOpacity="0.16">
                <ellipse cx="260" cy="110" rx="140" ry="22" />
                <ellipse cx="760" cy="88" rx="180" ry="26" />
                <ellipse cx="1040" cy="135" rx="110" ry="18" />
              </g>
              {/* 远景青秀山剪影 */}
              <path d="M0,335 Q180,275 380,320 T780,305 T1200,325 L1200,500 L0,500 Z" fill="#1b2c44" fillOpacity="0.55" />
              {/* 琅东现代写字楼天际线剪影 */}
              <g fill="#0e1b2f" fillOpacity="0.82">
                <rect x="70" y="210" width="75" height="290" />
                <rect x="165" y="165" width="90" height="335" />
                <rect x="280" y="235" width="60" height="265" />
                <rect x="820" y="140" width="85" height="360" />
                <polygon points="862,90 895,140 830,140" />
                <rect x="930" y="195" width="110" height="305" />
                <rect x="1065" y="240" width="80" height="260" />
              </g>
              {/* 写字楼呼吸闪烁灯火点缀 */}
              <g fill="#f7dd9c" className="twinkle-light">
                <rect x="182" y="190" width="10" height="14" />
                <rect x="206" y="190" width="10" height="14" />
                <rect x="182" y="220" width="10" height="14" />
                <rect x="842" y="170" width="12" height="16" />
                <rect x="868" y="170" width="12" height="16" />
                <rect x="955" y="225" width="14" height="14" />
                <rect x="985" y="225" width="14" height="14" />
              </g>
              {/* 办公室落地窗玻璃细格 */}
              <line x1="400" y1="0" x2="400" y2="500" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="2" />
              <line x1="800" y1="0" x2="800" y2="500" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="2" />
            </svg>

            {/* 顶部悬浮半透明幕数 & 三维度数值条 */}
            <div className="relative z-10 px-6 py-3.5 bg-gradient-to-b from-black/65 to-transparent flex flex-wrap items-center justify-between gap-4 text-xs text-white">
              <div className="flex items-center gap-2.5">
                <span className="gold-foil-badge px-2.5 py-0.5 rounded-full text-[11px] font-bold">第一幕 / 四幕</span>
                <span className="font-serif-cn tracking-wide text-[#f7e3a8]">南宁琅东 · 某科技公司算法研发部 · 18:40</span>
              </div>
              <div className="flex flex-wrap items-center gap-5 bg-black/35 backdrop-blur-md px-4 py-1.5 rounded-full border border-[#e6c471]/35">
                <span className="flex items-center gap-2">
                  <span className="text-white/75">法治底线</span>
                  <strong className="text-[#7ee2b4]">85</strong>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-white/75">民权温度</span>
                  <strong className="text-[#f7df96]">80</strong>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-white/75">创新发展</span>
                  <strong className="text-[#9ac6f7]">75</strong>
                </span>
              </div>
            </div>

            {/* 中景：精致矢量人物立绘 + 右侧悬浮同步法条卡 */}
            <div className="relative z-10 px-6 sm:px-10 pt-4 flex flex-col lg:flex-row items-end justify-between gap-6">
              {/* 精致现代风格人物半身立绘（陈总监） */}
              <div className="flex items-end gap-6">
                <svg viewBox="0 0 180 210" className="w-36 h-44 sm:w-44 sm:h-52 drop-shadow-2xl shrink-0">
                  <defs>
                    <linearGradient id="suitGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#1e3557" />
                      <stop offset="100%" stopColor="#0f1d33" />
                    </linearGradient>
                  </defs>
                  {/* 西装肩身 */}
                  <path d="M22,210 C25,152 52,135 90,135 C128,135 155,152 158,210 Z" fill="url(#suitGrad)" stroke="#d6b166" strokeOpacity="0.45" strokeWidth="1.5" />
                  {/* 衬衫领与领带 */}
                  <polygon points="74,135 90,174 106,135" fill="#f3f6fa" />
                  <polygon points="86,144 94,144 96,178 90,192 84,178" fill="#a62424" />
                  {/* 脖颈与面庞 */}
                  <rect x="79" y="114" width="22" height="24" rx="8" fill="#f0cbb0" />
                  <ellipse cx="90" cy="84" rx="31" ry="37" fill="#f4d4bc" />
                  {/* 沉稳发型与眼镜 */}
                  <path d="M58,78 C56,42 124,42 122,78 C116,58 66,56 58,78 Z" fill="#1c2430" />
                  <rect x="66" y="79" width="20" height="12" rx="4" fill="none" stroke="#c8a04b" strokeWidth="2" />
                  <rect x="94" y="79" width="20" height="12" rx="4" fill="none" stroke="#c8a04b" strokeWidth="2" />
                  <line x1="86" y1="84" x2="94" y2="84" stroke="#c8a04b" strokeWidth="2" />
                  <circle cx="76" cy="85" r="2.2" fill="#1c2430" />
                  <circle cx="104" cy="85" r="2.2" fill="#1c2430" />
                  <path d="M82,102 Q90,107 98,101" fill="none" stroke="#9e6d57" strokeWidth="2" strokeLinecap="round" />
                </svg>

                {/* 浮动在舞台中部的优雅选项条预览 */}
                <div className="hidden md:flex flex-col gap-2.5 mb-4 max-w-md">
                  <div className="foil-sheen px-5 py-3 rounded-2xl bg-[#0b192e]/82 border border-[#e6c471]/65 text-xs text-white backdrop-blur-md cursor-not-allowed">
                    <span className="font-bold text-[#f7df96] mr-2">A.</span>
                    援引《个保法》第 24 条拒绝“杀熟”，提出透明阶梯会员替代方案
                  </div>
                  <div className="px-5 py-3 rounded-2xl bg-[#0b192e]/68 border border-white/25 text-xs text-white/85 backdrop-blur-md cursor-not-allowed">
                    <span className="font-bold text-white/75 mr-2">B.</span>
                    顾及实习转正名额，暂时照改上线，心想责任由公司承担……
                  </div>
                </div>
              </div>

              {/* 右上悬浮法理提示卡 */}
              <div className="mb-4 max-w-xs rounded-2xl bg-[#0b192e]/78 border border-[#e6c471]/40 p-4 text-xs text-[#e5eef9] backdrop-blur-md space-y-1.5">
                <div className="font-bold gold-foil-text">本幕关联考点 · 算法公平</div>
                <p className="leading-relaxed text-white/80">
                  《个人信息保护法》第 24 条：不得通过自动化决策在交易价格上实行不合理差别待遇。
                </p>
              </div>
            </div>

            {/* 底部经典橙光 360° 流光鎏金边框对话栏 */}
            <div className="relative z-10 mx-4 sm:mx-6 mb-5 conic-gold-border">
              <div className="rounded-[18px] bg-[#0a1628]/92 px-6 py-4 backdrop-blur-md text-white shadow-2xl">
                <div className="inline-block -mt-8 mb-1.5 px-4 py-1 rounded-full gold-foil-badge font-serif-cn text-xs font-bold">
                  业务部 · 陈总监
                </div>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[#f2f6fc]">
                  “小韦，‘三月三’文旅旺季马上到了，你把酒店推荐定价模型的权重微调一下——检测到高端机型或外地常旅客老用户，房费自动上浮 12%。干完这票，下个月的转正名额肯定有你！”
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
