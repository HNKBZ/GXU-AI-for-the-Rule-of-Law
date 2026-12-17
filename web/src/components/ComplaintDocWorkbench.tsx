import { useEffect, useState } from 'react'
import {
  FileSignature,
  Download,
  Copy,
  Check,
  Printer,
  Loader2,
  Sparkles,
} from 'lucide-react'
import {
  exportComplaintDocx,
  generateComplaintDoc,
  type ComplaintDocPayload,
  type ComplaintDocResult,
  type ViolationType,
} from '../services/api'

const VIOLATION_OPTIONS: {
  id: ViolationType
  label: string
  samplePlatform: string
  sampleFacts: string
  sampleDemands: string[]
}[] = [
  {
    id: 'ai_voice',
    label: 'AI 声音克隆侵权（声音权 / 深度合成）',
    samplePlatform: '某短视频平台账号（@壮乡好物严选，ID 待核查）',
    sampleFacts:
      '近日发现涉事短视频账号未经本人许可，截取本人公开演讲与非遗山歌录音样本，使用 AI 声音克隆技术合成高度可识别的声纹进行商品带货宣传，且视频全程未添加任何人工智能生成合成提示标识，严重误导公众并侵害本人声音权。',
    sampleDemands: [
      '立即下架全部涉嫌未经授权克隆本人声音的违规带货视频',
      '依法核查并处置涉事违规账号，配合披露侵权主体信息',
      '赔礼道歉、消除影响并依法承担相应民事赔偿责任',
    ],
  },
  {
    id: 'ai_face',
    label: 'AI 换脸 / 深度伪造肖像侵权',
    samplePlatform: '某社交与视频平台涉事账号',
    sampleFacts:
      '涉事账号未经本人同意，擅自提取本人社交媒体公开照片进行 AI 换脸合成不实短视频并在网络传播，未按规定作深度合成显著标识，严重侵害本人肖像权与名誉权。',
    sampleDemands: [
      '立即断开链接并永久删除涉案 AI 换脸侵权内容',
      '依法封禁违规制作与传播账号，阻断扩散',
      '依法追究相关责任人赔礼道歉及赔偿损失责任',
    ],
  },
  {
    id: 'price_discrimination',
    label: '算法大数据杀熟（自动化价格歧视）',
    samplePlatform: '某在线酒旅预订平台（南宁文旅酒店预订页）',
    sampleFacts:
      '“三月三”假期预订南宁某酒店同一房型时，本人老用户账号与高端机型端显示房费较同时间新用户端明显高出 15%，平台涉嫌利用自动化决策在交易价格上实施不合理差别待遇，且关闭个性化推荐入口隐蔽受阻。',
    sampleDemands: [
      '依法核查涉事平台动态定价算法规则，查处大数据杀熟行为',
      '退还不合理溢价差额并依据《消保法》第 55 条承担赔偿责任',
      '责令平台公开定价规则并保障一键关闭个性化推荐权',
    ],
  },
  {
    id: 'privacy_overreach',
    label: 'App 强制刷脸 / 过度采集敏感隐私',
    samplePlatform: '某移动应用运营平台（版本号待核查）',
    sampleFacts:
      '该 App 在非必要业务场景下强制要求采集人脸生物特征及通讯录权限，未提供可替代验证方式，并将多项非核心商业营销授权一揽子默认勾选，拒绝授权即退出无法使用基本功能，违反最小必要与单独同意原则。',
    sampleDemands: [
      '责令运营方立即停止超范围强制采集人脸与通讯录等敏感个人信息',
      '提供非刷脸验证方式并彻底删除违规收集的个人生物特征数据',
      '依法通报整改或下架涉事违规版本',
    ],
  },
  {
    id: 'unmarked_aigc',
    label: '恶意抹除 AI 标识 / 传播未标注合成内容',
    samplePlatform: '某图文资讯与跨境推广平台涉事账号',
    sampleFacts:
      '涉事账号发布多张 AI 生成的虚假景区/事件图片，经核验已刻意去除显式提示角标与文件隐式元数据，误导公众认知，违反《人工智能生成合成内容标识办法》强制性规定。',
    sampleDemands: [
      '立即下架未标注且易引发公众误解的 AI 合成内容',
      '依法核查并处罚恶意抹除国标显/隐式标识的责任主体',
      '督促平台履行发布前元数据核验与显著标识提示责任',
    ],
  },
]

export function ComplaintDocWorkbench() {
  const [violationType, setViolationType] = useState<ViolationType>('ai_voice')
  const [complainantName, setComplainantName] = useState('广西大学学生（正式提交前补填实名）')
  const [contactInfo, setContactInfo] = useState('138-XXXX-XXXX')
  const [targetPlatform, setTargetPlatform] = useState(VIOLATION_OPTIONS[0].samplePlatform)
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [facts, setFacts] = useState(VIOLATION_OPTIONS[0].sampleFacts)
  const [demandsText, setDemandsText] = useState(VIOLATION_OPTIONS[0].sampleDemands.join('\n'))

  const [docResult, setDocResult] = useState<ComplaintDocResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [checkedEvidence, setCheckedEvidence] = useState<Record<number, boolean>>({})

  const buildPayload = (): ComplaintDocPayload => ({
    violation_type: violationType,
    complainant_name: complainantName,
    contact_info: contactInfo,
    target_platform: targetPlatform,
    incident_date: incidentDate,
    facts: facts.trim() || VIOLATION_OPTIONS[0].sampleFacts,
    demands: demandsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
  })

  const runGenerate = async (overridePayload?: ComplaintDocPayload) => {
    setErrorMsg(null)
    setLoading(true)
    try {
      const res = await generateComplaintDoc(overridePayload ?? buildPayload())
      setDocResult(res)
      setCheckedEvidence({})
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '文书生成失败，请确认后端服务已启动')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void runGenerate()
    // 仅首次加载生成初始规范预览
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSelectType = (nextType: ViolationType) => {
    const preset = VIOLATION_OPTIONS.find((o) => o.id === nextType) ?? VIOLATION_OPTIONS[0]
    setViolationType(nextType)
    setTargetPlatform(preset.samplePlatform)
    setFacts(preset.sampleFacts)
    setDemandsText(preset.sampleDemands.join('\n'))
    void runGenerate({
      violation_type: nextType,
      complainant_name: complainantName,
      contact_info: contactInfo,
      target_platform: preset.samplePlatform,
      incident_date: incidentDate,
      facts: preset.sampleFacts,
      demands: preset.sampleDemands,
    })
  }

  const handleExportDocx = async () => {
    setErrorMsg(null)
    setExporting(true)
    try {
      await exportComplaintDocx(buildPayload())
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Word 导出失败，请确认后端服务已启动')
    } finally {
      setExporting(false)
    }
  }

  const handleCopy = async () => {
    if (!docResult) return
    try {
      await navigator.clipboard.writeText(docResult.fullText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // 忽略剪贴板权限限制
    }
  }

  const handlePrint = () => {
    if (!docResult) return
    const win = window.open('', '_blank', 'width=900,height=1000')
    if (!win) return
    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    win.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(docResult.title)}</title>
<style>
  body { font-family: "FangSong", "STFangsong", "SimSun", serif; max-width: 720px; margin: 40px auto; color: #1e293b; line-height: 1.85; padding: 0 24px; }
  h1 { text-align: center; color: #a62424; font-size: 22px; border-bottom: 2px solid #a62424; padding-bottom: 12px; letter-spacing: 2px; }
  .meta { font-size: 13px; color: #64748b; text-align: center; margin-bottom: 20px; }
  h2 { font-size: 16px; color: #961820; margin-top: 20px; margin-bottom: 6px; }
  p, li { font-size: 15px; }
  .sign { text-align: right; margin-top: 32px; }
</style>
</head>
<body>
  <h1>${escapeHtml(docResult.title)}</h1>
  <div class="meta">文书参考编号：${escapeHtml(docResult.docNo)} ｜ 生成日期：${escapeHtml(docResult.generatedDate)}</div>
  <p><strong>受理单位：</strong>${escapeHtml(docResult.authorities)}</p>
  <p><strong>投诉举报人：</strong>${escapeHtml(docResult.complainantName)}（联系方式：${escapeHtml(docResult.contactInfo)}）</p>
  <p><strong>被举报主体：</strong>${escapeHtml(docResult.targetPlatform)} ｜ <strong>事发时间：</strong>${escapeHtml(docResult.incidentDate)}</p>
  <h2>一、基本事实与侵权经过</h2>
  <p style="text-indent:2em;">${escapeHtml(docResult.facts)}</p>
  <h2>二、适用法律与规章依据</h2>
  <ol>${docResult.laws.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ol>
  <h2>三、投诉举报核心诉求</h2>
  <ol>${docResult.demands.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ol>
  <h2>四、电子固证核对清单</h2>
  <ul>${docResult.evidenceChecklist.map((e) => `<li>□ ${escapeHtml(e)}</li>`).join('')}</ul>
  <div class="sign">投诉举报人（签章）：${escapeHtml(docResult.complainantName)}<br/>日期：${escapeHtml(docResult.generatedDate)}</div>
  <script>window.onload = () => window.print()</script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* 左侧 5 列：三步真实填报表单 */}
      <div className="lg:col-span-5 space-y-4 text-xs sm:text-sm">
        <div className="flex items-center justify-between">
          <div className="font-serif-cn text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <FileSignature className="w-4 h-4" style={{ color: 'var(--accent-main)' }} />
            <span>三步填报侵权要素</span>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>支持实时预览与 Word 导出</span>
        </div>

        {/* Step 1: 侵权类型 */}
        <div className="soft-panel rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-bold" style={{ color: 'var(--accent-main)' }}>
            1. 选择侵权或违规场景（自动匹配权威法条）
          </div>
          <select
            value={violationType}
            onChange={(e) => handleSelectType(e.target.value as ViolationType)}
            className="w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-soft)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {VIOLATION_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Step 2: 主体与事发经过 */}
        <div className="soft-panel rounded-2xl p-4 space-y-3">
          <div className="text-xs font-bold" style={{ color: 'var(--accent-main)' }}>
            2. 填报当事人与事发经过
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={complainantName}
              onChange={(e) => setComplainantName(e.target.value)}
              placeholder="投诉举报人姓名"
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <input
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="联系方式"
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={targetPlatform}
              onChange={(e) => setTargetPlatform(e.target.value)}
              placeholder="被举报平台 / 账号"
              className="sm:col-span-2 px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <input
              type="date"
              value={incidentDate}
              onChange={(e) => setIncidentDate(e.target.value)}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <textarea
            rows={4}
            value={facts}
            onChange={(e) => setFacts(e.target.value)}
            placeholder="请简要描述侵权时间、经过与造成的后果..."
            className="w-full px-3 py-2 rounded-xl border text-xs leading-relaxed outline-none resize-y"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </div>

        {/* Step 3: 核心诉求 */}
        <div className="soft-panel rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-bold" style={{ color: 'var(--accent-main)' }}>
            3. 核心维权诉求（每行一条）
          </div>
          <textarea
            rows={3}
            value={demandsText}
            onChange={(e) => setDemandsText(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-xs leading-relaxed outline-none resize-y"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl px-4 py-2.5 text-xs border bg-[#a62424]/10 border-[#a62424]/30 text-[#a62424]">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void runGenerate()}
            className="foil-sheen flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-main)' }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#f7df96]" />}
            <span>{loading ? '正在生成...' : '更新规范文书'}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportDocx()}
            className="foil-sheen inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-xs sm:text-sm font-bold gold-foil-badge cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{exporting ? '导出中...' : '导出 Word (.docx)'}</span>
          </button>
        </div>
      </div>

      {/* 右侧 7 列：A4 红头规范文书实时预览与固证核对清单 */}
      <div className="lg:col-span-7 rounded-2xl p-6 sm:p-8 bg-white text-[#1e293b] shadow-lg border border-[#e2d6be] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e9dec9]">
          <span className="text-xs font-mono text-[#8c6365]">
            {docResult ? `参考文号：${docResult.docNo}` : '文书实时排版预览'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!docResult}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-[#d8b580] text-[#5c3436] hover:bg-[#faf3e8] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#176b48]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已复制全文' : '复制全文'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!docResult}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border border-[#d8b580] text-[#5c3436] hover:bg-[#faf3e8] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>打印 / PDF</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportDocx()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#961820] text-white hover:opacity-90 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>下载 Word</span>
            </button>
          </div>
        </div>

        {docResult ? (
          <div className="space-y-4">
            <div className="text-center border-b-2 border-[#a62424] pb-3.5">
              <div className="font-serif-cn text-lg sm:text-xl font-bold text-[#a62424] tracking-[0.12em]">
                {docResult.title}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm bg-[#fdfaf5] rounded-xl p-4 border border-[#efe4d1]">
              <p className="sm:col-span-2">
                <strong className="text-[#2a1112]">受理单位：</strong>
                {docResult.authorities}
              </p>
              <p>
                <strong className="text-[#2a1112]">投诉举报人：</strong>
                {docResult.complainantName}
              </p>
              <p>
                <strong className="text-[#2a1112]">联系方式：</strong>
                {docResult.contactInfo}
              </p>
              <p>
                <strong className="text-[#2a1112]">被举报主体：</strong>
                {docResult.targetPlatform}
              </p>
              <p>
                <strong className="text-[#2a1112]">事发时间：</strong>
                {docResult.incidentDate}
              </p>
            </div>

            <div className="space-y-2 text-xs sm:text-sm leading-7">
              <div className="font-serif-cn font-bold text-[#961820]">一、基本事实与侵权经过</div>
              <p className="indent-7 text-[#334155]">{docResult.facts}</p>
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm leading-6">
              <div className="font-serif-cn font-bold text-[#961820]">二、适用法律与规章依据</div>
              <ol className="list-decimal pl-5 space-y-1 text-[#334155]">
                {docResult.laws.map((law, i) => (
                  <li key={i}>{law}</li>
                ))}
              </ol>
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm leading-6">
              <div className="font-serif-cn font-bold text-[#961820]">三、核心维权诉求</div>
              <ol className="list-decimal pl-5 space-y-1 font-medium text-[#1e293b]">
                {docResult.demands.map((dm, i) => (
                  <li key={i}>{dm}</li>
                ))}
              </ol>
            </div>

            <div className="space-y-2 text-xs sm:text-sm bg-[#faf6ee] rounded-xl p-4 border border-[#e6d5b8]">
              <div className="font-serif-cn font-bold text-[#8c6111]">四、配套电子固证清单（可勾选自查）</div>
              <div className="space-y-1.5">
                {docResult.evidenceChecklist.map((item, idx) => (
                  <label key={idx} className="flex items-start gap-2 cursor-pointer text-[#334155]">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedEvidence[idx])}
                      onChange={(e) =>
                        setCheckedEvidence((prev) => ({ ...prev, [idx]: e.target.checked }))
                      }
                      className="mt-1 accent-[#961820]"
                    />
                    <span className={checkedEvidence[idx] ? 'line-through opacity-60' : ''}>
                      {item}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="text-right text-xs text-[#64748b] pt-2">
              投诉举报人（签章）：{docResult.complainantName} · {docResult.generatedDate}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-sm text-[#8c6365]">
            填写左侧侵权要素并点击「更新规范文书」即可实时生成 A4 红头排版文书
          </div>
        )}
      </div>
    </div>
  )
}
