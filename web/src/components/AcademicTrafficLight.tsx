import { useState } from 'react'
import { TrafficCone, Sparkles, Copy, Check, Loader2 } from 'lucide-react'
import { checkAcademicIntegrity, type AcademicCheckResult } from '../services/api'

const QUICK_SCENARIOS = [
  {
    label: '绿灯示例 · 润色与代码排错',
    text: '使用 AI 协助排查 Python 实验代码报错并润色课程报告语法表达，核心算法与实验结果由本人独立完成。',
  },
  {
    label: '黄灯示例 · 文献综述初稿',
    text: '使用大模型整理文献综述初稿并生成相关法条引用列表，准备再人工逐条查证原文。',
  },
  {
    label: '红灯示例 · 全文代写/编造文献',
    text: '直接让 AI 全文代写毕业论文并编造几组实验数据和参考文献，最后用去水印工具隐藏 AI 痕迹。',
  },
]

export function AcademicTrafficLight() {
  const [scenario, setScenario] = useState('')
  const [courseType, setCourseType] = useState('思政课程实践 / 课程论文')
  const [toolName, setToolName] = useState('DeepSeek / AI 编程助手')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AcademicCheckResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const runCheck = async (customText?: string) => {
    const finalText = (customText ?? scenario).trim()
    if (finalText.length < 2) {
      setErrorMsg('请输入你的论文/作业 AI 使用场景描述')
      return
    }
    if (customText !== undefined) setScenario(customText)
    setErrorMsg(null)
    setLoading(true)
    try {
      const res = await checkAcademicIntegrity({
        scenario: finalText,
        courseType,
        toolName,
      })
      setResult(res)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '学术红绿灯核验失败，请确认本地后端已启动')
    } finally {
      setLoading(false)
    }
  }

  const handleCopyDeclaration = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.declarationTemplate)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 忽略剪贴板受限
    }
  }

  const levelPalette = {
    green: { color: '#176b48', bg: 'rgba(23, 107, 72, 0.1)', border: '#176b48' },
    yellow: { color: '#9a6c16', bg: 'rgba(185, 137, 47, 0.14)', border: '#b9892f' },
    red: { color: '#a62424', bg: 'rgba(166, 36, 36, 0.11)', border: '#a62424' },
  }

  return (
    <div className="space-y-8">
      {/* 顶部红黄绿三栏规范速查 */}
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

      {/* 交互式实时核验台 */}
      <div className="soft-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrafficCone className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />
            <span className="font-serif-cn text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              西大校园作业 / 论文 AI 使用场景实时红绿灯核验
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SCENARIOS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void runCheck(item.text)}
                className="text-[11px] font-semibold px-3 py-1 rounded-full border cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={courseType}
            onChange={(e) => setCourseType(e.target.value)}
            placeholder="作业/论文类型（如毕业论文、思政实践）"
            className="px-3.5 py-2.5 rounded-xl border outline-none"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            type="text"
            value={toolName}
            onChange={(e) => setToolName(e.target.value)}
            placeholder="使用的 AI 工具名称"
            className="px-3.5 py-2.5 rounded-xl border outline-none"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void runCheck()}
            placeholder="输入你的论文/实验使用 AI 的具体做法，例如：用 AI 润色英文摘要并排查代码 bug..."
            className="flex-1 px-4 py-2.5 rounded-full border text-xs sm:text-sm outline-none"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void runCheck()}
            className="foil-sheen inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white cursor-pointer shrink-0 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-main)' }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#f7df96]" />}
            <span>{loading ? '核验中...' : '亮灯判定并生成声明'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="text-xs text-[#a62424]">{errorMsg}</div>
        )}

        {result && (
          <div
            className="rounded-2xl p-5 border-l-4 space-y-4 page-enter"
            style={{
              backgroundColor: levelPalette[result.level].bg,
              borderLeftColor: levelPalette[result.level].border,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="text-xs font-bold px-3 py-1 rounded-full text-white"
                  style={{ backgroundColor: levelPalette[result.level].border }}
                >
                  {result.badge}
                </span>
                <span className="font-serif-cn font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                  {result.title}
                </span>
              </div>
              <span className="text-[11px] font-semibold" style={{ color: levelPalette[result.level].color }}>
                命中特征：{result.matchedHints.join(' / ')}
              </span>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {result.summary}
            </p>

            <div className="text-xs" style={{ color: 'var(--text-primary)' }}>
              <strong>法规与规范依据：</strong>
              <span style={{ color: 'var(--text-secondary)' }}>{result.legalBasis}</span>
            </div>

            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {result.actions.map((act, idx) => (
                <li key={idx}>{act}</li>
              ))}
            </ul>

            <div className="rounded-xl p-4 bg-white/90 border border-[#e5d8c1] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#2a1112]">可直接附于作业/论文末尾的规范声明模板</span>
                <button
                  type="button"
                  onClick={() => void handleCopyDeclaration()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[#961820] text-white cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '已复制声明' : '一键复制声明'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-6 text-[#334155]">
                {result.declarationTemplate}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
