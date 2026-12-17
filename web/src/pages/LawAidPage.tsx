import { useState } from 'react'
import {
  ScanEye,
  FileSignature,
  TrafficCone,
  Sparkles,
  BookMarked,
  Send,
  Drama,
} from 'lucide-react'
import { HeroWave } from '../components/HeroWave'
import { GoldParticleField } from '../components/GoldParticleField'
import { SpotlightCard } from '../components/SpotlightCard'
import { GameLaunchBar } from '../components/GameLaunchBar'
import { ComplaintDocWorkbench } from '../components/ComplaintDocWorkbench'
import { AcademicTrafficLight } from '../components/AcademicTrafficLight'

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

          {toolTab === 'document' && <ComplaintDocWorkbench />}

          {toolTab === 'academic' && <AcademicTrafficLight />}
        </div>
      </section>

      {/* ==================== 通栏三：橙光风格情景互动入口（待游戏上线后完善） ==================== */}
      <section className="band-primary py-14">
        <div className="page-container">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full gold-foil-badge flex items-center justify-center shrink-0">
                <Drama className="w-5 h-5" />
              </div>
              <h2 className="font-serif-cn text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                互动情景剧场
              </h2>
            </div>
            <GameLaunchBar gameId="story" label="进入全屏沉浸演练" />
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
