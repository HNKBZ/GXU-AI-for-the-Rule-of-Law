import { useRef, useState, type DragEvent } from 'react'
import {
  Upload,
  Download,
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
  Sparkles,
  ArrowLeftRight,
  Loader2,
  FileCheck2,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  fetchLijiangSample,
  signWatermarkImage,
  triggerBlobDownload,
  verifyWatermarkImage,
  type WatermarkOutputFormat,
  type WatermarkSignResult,
  type WatermarkVerifyResult,
} from '../services/api'

const FORMAT_OPTIONS: { id: WatermarkOutputFormat; label: string; hint: string }[] = [
  { id: 'auto', label: '保持原格式', hint: 'JPG→JPG / WebP→WebP / PNG→PNG' },
  { id: 'png', label: 'PNG 无损', hint: '支持像素级 SHA-256 校验' },
  { id: 'jpeg', label: 'JPG 照片', hint: 'EXIF + COM 隐式元数据' },
  { id: 'webp', label: 'WebP 轻量', hint: 'EXIF 隐式元数据' },
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function WatermarkWorkbench() {
  // 签发端状态
  const [sourceFile, setSourceFile] = useState<File | null>(null)
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null)
  const [modelName, setModelName] = useState('DeepSeek / 合规多模态模型')
  const [entityCode, setEntityCode] = useState('GXU-AI-LAW-2026')
  const [explicitLabel, setExplicitLabel] = useState('')
  const [outputFormat, setOutputFormat] = useState<WatermarkOutputFormat>('auto')
  const [signing, setSigning] = useState(false)
  const [signResult, setSignResult] = useState<WatermarkSignResult | null>(null)
  const [signError, setSignError] = useState<string | null>(null)

  // 核验端状态
  const [verifyPreviewUrl, setVerifyPreviewUrl] = useState<string | null>(null)
  const [verifyFileName, setVerifyFileName] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [verifyResult, setVerifyResult] = useState<WatermarkVerifyResult | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [showRawJson, setShowRawJson] = useState(false)

  const signInputRef = useRef<HTMLInputElement | null>(null)
  const verifyInputRef = useRef<HTMLInputElement | null>(null)

  const handleSelectSignFile = (file: File | null | undefined) => {
    if (!file) return
    setSignError(null)
    setSignResult(null)
    setSourceFile(file)
    setSourcePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
  }

  const runVerifyFile = async (file: File, previewUrl?: string) => {
    setVerifyError(null)
    setVerifying(true)
    setVerifyFileName(file.name)
    setShowRawJson(false)
    setVerifyPreviewUrl((prev) => {
      if (prev && prev !== previewUrl) URL.revokeObjectURL(prev)
      return previewUrl || URL.createObjectURL(file)
    })

    try {
      const res = await verifyWatermarkImage(file)
      setVerifyResult(res)
    } catch (err) {
      setVerifyResult(null)
      setVerifyError(err instanceof Error ? err.message : '核验请求失败，请确认本地后端已启动')
    } finally {
      setVerifying(false)
    }
  }

  const handleSignSubmit = async () => {
    if (!sourceFile) {
      setSignError('请先选择或拖入任意格式照片（支持 JPG / PNG / WebP / BMP / TIFF）')
      return
    }
    setSignError(null)
    setSigning(true)
    try {
      const res = await signWatermarkImage({
        file: sourceFile,
        modelName,
        entityCode,
        explicitLabel,
        outputFormat,
      })
      setSignResult((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl)
        return res
      })
      triggerBlobDownload(res.blob, res.filename)
    } catch (err) {
      setSignError(err instanceof Error ? err.message : '签发失败，请检查本地后端服务')
    } finally {
      setSigning(false)
    }
  }

  const handleDemoSample = async (fmt: 'png' | 'jpeg' | 'webp') => {
    setVerifyError(null)
    setVerifying(true)
    try {
      const sample = await fetchLijiangSample(fmt)
      await runVerifyFile(sample.file, sample.objectUrl)
    } catch (err) {
      setVerifying(false)
      setVerifyError(err instanceof Error ? err.message : '示范样图请求失败，请确认后端服务运行在 8000 端口')
    }
  }

  const onDropSign = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    handleSelectSignFile(e.dataTransfer.files?.[0])
  }

  const onDropVerify = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file) void runVerifyFile(file)
  }

  const statusBadge = (() => {
    if (verifying) {
      return { text: '正在解析隐式元数据...', bg: 'rgba(184, 132, 36, 0.16)', color: 'var(--accent-gold-solid)' }
    }
    if (!verifyResult) {
      return { text: '支持 PNG / JPG / WebP / BMP / TIFF 实测', bg: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }
    }
    if (verifyResult.verdict === 'compliant') {
      return { text: '隐式元数据已检出 · 校验通过', bg: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }
    }
    if (verifyResult.verdict === 'tampered') {
      return { text: '检出标识但疑似被篡改', bg: 'var(--accent-red-soft)', color: 'var(--accent-red)' }
    }
    if (verifyResult.verdict === 'third_party_aigc') {
      return { text: '发现外部元数据线索', bg: 'var(--accent-gold-soft)', color: 'var(--accent-gold-solid)' }
    }
    return { text: '未检出国标隐式元数据', bg: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }
  })()

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      {/* ==================== 左：核验端 · 全格式元数据解析与司法标尺扫描 ==================== */}
      <div className="lg:col-span-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span style={{ color: 'var(--accent-main)' }}>核验端 · 全格式隐式元数据解析与司法标尺扫描</span>
          <span
            className="px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: statusBadge.bg, color: statusBadge.color }}
          >
            {statusBadge.text}
          </span>
        </div>

        {/* 图片核验预览区（支持直接拖拽或点击上传任意格式照片） */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDropVerify}
          onClick={() => verifyInputRef.current?.click()}
          className="relative h-64 rounded-2xl overflow-hidden shadow-lg gold-foil-ring cursor-pointer group bg-[#0e1c1a]"
        >
          <input
            ref={verifyInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void runVerifyFile(f)
              e.target.value = ''
            }}
          />

          {verifyPreviewUrl ? (
            <img
              src={verifyPreviewUrl}
              alt={verifyFileName || '待核验图片'}
              className="w-full h-full object-contain bg-[#10191e]"
            />
          ) : (
            /* 默认漓江青绿山水视觉展板 */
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
              <circle cx="485" cy="72" r="28" fill="#f5dca0" fillOpacity="0.85" />
              <path d="M0,185 Q48,95 95,150 Q140,70 190,145 Q245,88 300,165 Q365,78 425,155 Q490,95 555,155 Q600,110 640,160 L640,195 L0,195 Z" fill="url(#peakFar)" />
              <path d="M0,195 Q70,115 135,172 Q215,120 275,185 Q345,135 410,190 L410,200 L0,200 Z" fill="url(#peakNear)" fillOpacity="0.88" />
              <path d="M430,198 Q510,112 580,168 Q615,140 640,175 L640,200 L430,200 Z" fill="url(#peakNear)" fillOpacity="0.85" />
              <rect x="0" y="195" width="640" height="85" fill="url(#waterGrad)" />
              <g className="drift-cloud">
                <line x1="60" y1="224" x2="210" y2="224" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.8" />
                <line x1="360" y1="242" x2="530" y2="242" stroke="#f7e3a8" strokeOpacity="0.55" strokeWidth="1.8" />
                <line x1="150" y1="258" x2="310" y2="258" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.4" />
              </g>
              <path d="M275,232 Q310,242 350,232 L342,239 L283,239 Z" fill="#133330" />
              <circle cx="305" cy="222" r="4" fill="#133330" />
              <path d="M298,220 L312,220 L305,214 Z" fill="#c89b3c" />
              <text x="28" y="46" fill="#134540" fontSize="18" fontWeight="700" fontFamily="STZhongsong, SimSun, serif">
                秀甲天下 · 桂林青绿山水
              </text>
              <text x="28" y="66" fill="#3a6b65" fontSize="11">
                点击或拖拽任意格式照片至此进行真实元数据核验
              </text>
            </svg>
          )}

          {/* 柔和标尺扫描线 */}
          <div className="judicial-scan-line" />

          {/* 悬停上传提示条 */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-black/55 text-white border border-white/20 backdrop-blur-xs">
            <ScanSearch className="w-3.5 h-3.5 text-[#f8e4a0]" />
            <span>{verifyFileName ? `已载入：${verifyFileName}` : '点击或拖入任意照片核验'}</span>
          </div>

          {!verifyPreviewUrl && (
            <div className="absolute bottom-3 right-3 text-[10.5px] font-semibold px-2.5 py-1 rounded-md bg-black/60 text-[#f8e4a0] border border-[#e6c471]/55 backdrop-blur-xs">
              AI 生成合成 · 标识编码 GXU-AI-LAW-2026
            </div>
          )}
        </div>

        {/* 快捷核验操作条 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => verifyInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold border cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent-main)' }} />
            <span>上传照片核验</span>
          </button>

          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleDemoSample('png')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-gold-soft)', color: 'var(--accent-gold-solid)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>实测漓江 PNG</span>
          </button>

          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleDemoSample('jpeg')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
          >
            <span>实测漓江 JPG</span>
          </button>

          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleDemoSample('webp')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
          >
            <span>实测漓江 WebP</span>
          </button>
        </div>

        {verifyError && (
          <div className="rounded-xl px-4 py-3 text-xs border bg-[#a62424]/10 border-[#a62424]/30 text-[#a62424]">
            {verifyError}
          </div>
        )}

        {/* 实时严谨检验单 */}
        <div
          className="rounded-2xl p-5 border space-y-2.5 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          {verifying ? (
            <div className="flex items-center gap-2.5 py-6 justify-center" style={{ color: 'var(--text-secondary)' }}>
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-gold-solid)' }} />
              <span>正在执行多格式二进制隐式元数据与防篡改签名校验...</span>
            </div>
          ) : verifyResult ? (
            <>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-serif-cn font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                  {verifyResult.verdict === 'compliant' ? (
                    <ShieldCheck className="w-4 h-4 text-[#176b48]" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-[#a62424]" />
                  )}
                  <span>{verifyResult.verdictLabel}</span>
                </span>
                <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  {verifyResult.format} · {verifyResult.width}×{verifyResult.height} · {formatBytes(verifyResult.fileSizeBytes)}
                </span>
              </div>

              <div className="flex justify-between gap-4 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>元数据承载容器</span>
                <span className="font-semibold text-right" style={{ color: 'var(--text-primary)' }}>{verifyResult.carrier}</span>
              </div>

              {verifyResult.metadata && (
                <>
                  <div className="flex justify-between gap-4 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>国标标识流水号</span>
                    <span className="font-mono font-bold text-[#176b48]">{verifyResult.metadata.produceId}</span>
                  </div>
                  <div className="flex justify-between gap-4 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>模型声明 / 责任主体</span>
                    <span className="font-semibold text-right" style={{ color: 'var(--text-primary)' }}>
                      {verifyResult.metadata.model} · {verifyResult.metadata.entity}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>签发时间（北京时间）</span>
                    <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>{verifyResult.metadata.signedAt}</span>
                  </div>
                  <div className="flex justify-between gap-4 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>防篡改密码学校验</span>
                    <span
                      className="font-bold text-right"
                      style={{
                        color:
                          verifyResult.metadata.metaSigValid && verifyResult.metadata.pixelIntact !== false
                            ? '#176b48'
                            : '#a62424',
                      }}
                    >
                      {verifyResult.metadata.pixelIntact === true
                        ? 'HMAC 签名有效 + PNG 像素 SHA-256 100% 完整'
                        : verifyResult.metadata.pixelIntact === false
                          ? '像素 SHA-256 不匹配（存在篡改）'
                          : verifyResult.metadata.metaSigValid
                            ? 'EXIF/COM 元数据 HMAC 签名有效'
                            : '元数据签名校验失败'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowRawJson((s) => !s)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer pt-1"
                    style={{ color: 'var(--accent-gold-solid)' }}
                  >
                    {showRawJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    <span>{showRawJson ? '收起原始 AIGC 元数据 JSON' : '展开查看原始 AIGC 隐式元数据 JSON'}</span>
                  </button>
                  {showRawJson && (
                    <pre className="p-3 rounded-xl bg-[#161c24] text-[#dbeafe] text-[11px] font-mono overflow-x-auto leading-relaxed">
                      {verifyResult.metadata.rawAigcJson}
                    </pre>
                  )}
                </>
              )}

              {verifyResult.thirdPartyHints.length > 0 && (
                <div className="pt-1 space-y-1">
                  <div className="text-[11px] font-bold" style={{ color: 'var(--accent-gold-solid)' }}>
                    检出的外部元数据线索：
                  </div>
                  {verifyResult.thirdPartyHints.map((h, i) => (
                    <div key={i} className="text-[11px] font-mono break-all" style={{ color: 'var(--text-secondary)' }}>
                      · {h}
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] leading-relaxed pt-1 flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold-solid)' }} />
                <span>{verifyResult.scientificNotice}</span>
              </p>
            </>
          ) : (
            <>
              <div className="flex justify-between py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>隐式元数据兼容范围</span>
                <span className="font-bold text-[#176b48]">PNG (iTXt/tEXt) · JPG (EXIF/COM) · WebP (EXIF)</span>
              </div>
              <div className="flex justify-between py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                <span style={{ color: 'var(--text-muted)' }}>显式合规角标状态</span>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>支持自动按图幅绘制右下角国标提示</span>
              </div>
              <p className="text-[11px] leading-relaxed pt-1" style={{ color: 'var(--text-muted)' }}>
                点击上方「实测漓江 PNG/JPG/WebP」或在右侧上传任意常见格式照片签发，即可体验真实字节级读写与反向核验闭环。
              </p>
            </>
          )}
        </div>
      </div>

      {/* ==================== 右：签发端 · 全格式照片写入显/隐式双标识 ==================== */}
      <div className="lg:col-span-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span style={{ color: 'var(--accent-gold-solid)' }}>
            签发端 · 为任意格式照片写入国标显/隐式双标识
          </span>
          <span className="text-[11px] font-normal" style={{ color: 'var(--text-muted)' }}>
            支持 JPG / PNG / WebP / BMP / TIFF
          </span>
        </div>

        {/* 拖拽上传照片区 */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDropSign}
          onClick={() => signInputRef.current?.click()}
          className="h-44 rounded-2xl border-2 border-dashed flex items-center justify-center p-4 cursor-pointer transition-colors hover:border-[#c99124]"
          style={{
            borderColor: sourceFile ? 'var(--accent-gold-solid)' : 'var(--border-strong)',
            backgroundColor: 'var(--bg-surface-soft)',
          }}
        >
          <input
            ref={signInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleSelectSignFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          {sourceFile && sourcePreviewUrl ? (
            <div className="flex items-center gap-4 w-full h-full">
              <img
                src={sourcePreviewUrl}
                alt={sourceFile.name}
                className="h-32 w-40 object-cover rounded-xl border shrink-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <div className="min-w-0 flex-1 space-y-1.5 text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176b48]">
                  <FileCheck2 className="w-4 h-4" />
                  <span>待签发照片已就绪</span>
                </div>
                <div className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {sourceFile.name}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {formatBytes(sourceFile.size)} · 点击可重新选择其他照片
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-center">
              <Upload className="w-7 h-7" style={{ color: 'var(--accent-main)' }} />
              <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                拖拽或点击选择照片（JPG / PNG / WebP / BMP / TIFF）
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                自动校正手机照片方向，写入右下角国标显式角标与隐式元数据
              </span>
            </div>
          )}
        </div>

        {/* 签发元数据参数 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5 block">
            <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>生成模型声明</span>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>责任主体编码</span>
            <input
              type="text"
              value={entityCode}
              onChange={(e) => setEntityCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none font-mono"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </label>
        </div>

        <label className="space-y-1.5 block text-xs">
          <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
            右下角显式提示角标文案（留空则自动生成「AI 生成合成 · 责任主体编码」）
          </span>
          <input
            type="text"
            value={explicitLabel}
            onChange={(e) => setExplicitLabel(e.target.value)}
            placeholder={`AI 生成合成 · ${entityCode || 'GXU-AI-LAW-2026'}`}
            className="w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>

        {/* 输出格式选择 */}
        <div className="space-y-2 text-xs">
          <div className="font-semibold" style={{ color: 'var(--text-muted)' }}>导出照片格式</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FORMAT_OPTIONS.map((opt) => {
              const active = outputFormat === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setOutputFormat(opt.id)}
                  title={opt.hint}
                  className="px-3 py-2 rounded-xl border text-left cursor-pointer transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-main)',
                          borderColor: 'var(--accent-main)',
                          color: '#fff',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <div className="font-bold text-xs">{opt.label}</div>
                  <div className="text-[10px] opacity-80 truncate mt-0.5">{opt.hint}</div>
                </button>
              )
            })}
          </div>
        </div>

        {signError && (
          <div className="rounded-xl px-4 py-2.5 text-xs border bg-[#a62424]/10 border-[#a62424]/30 text-[#a62424]">
            {signError}
          </div>
        )}

        {/* 主签发按钮 */}
        <button
          type="button"
          disabled={signing}
          onClick={() => void handleSignSubmit()}
          className="foil-sheen w-full py-3.5 rounded-full text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01] disabled:opacity-65 gold-foil-ring"
          style={{ background: 'linear-gradient(135deg, var(--bg-hero-from), var(--bg-hero-to))' }}
        >
          {signing ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#f6e09e]" />
          ) : (
            <Download className="w-4 h-4 text-[#f6e09e]" />
          )}
          <span>{signing ? '正在写入显/隐式双标识...' : '签发国标双水印并导出照片'}</span>
        </button>

        {/* 签发成功回执 + 一键送往左侧反向核验 */}
        {signResult && (
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{
              backgroundColor: 'var(--accent-emerald-soft)',
              borderColor: 'rgba(23, 107, 72, 0.3)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#176b48]">
                已签发并下载：{signResult.filename}
              </span>
              <span className="font-mono text-[11px] text-[#176b48]">
                {signResult.produceId}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void runVerifyFile(signResult.file, signResult.objectUrl)}
                className="foil-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold gold-foil-badge cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>一键送往左侧核验端反向验证</span>
              </button>
              <button
                type="button"
                onClick={() => triggerBlobDownload(signResult.blob, signResult.filename)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-[#176b48]/30 text-[#176b48] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>再次下载</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
