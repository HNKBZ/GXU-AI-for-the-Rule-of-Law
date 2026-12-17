const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

function extractFilenameFromHeader(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return fallback
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1] || fallback
}

export type WatermarkOutputFormat = 'auto' | 'png' | 'jpeg' | 'webp'

export interface WatermarkSignResult {
  blob: Blob
  file: File
  filename: string
  objectUrl: string
  produceId: string
  sha256: string
  signedAt: string
  entity: string
  model: string
}

export interface WatermarkVerifyMetadata {
  standard: string
  produceId: string
  model: string
  entity: string
  explicitLabel: string
  signedAt: string
  propagator: string
  metaSigValid: boolean
  pixelIntact: boolean | null
  pixelSha256: string | null
  computedSha256: string | null
  rawAigcJson: string
}

export interface WatermarkVerifyResult {
  detected: boolean
  verdict: 'compliant' | 'tampered' | 'third_party_aigc' | 'unmarked'
  verdictLabel: string
  carrier: string
  format: string
  width: number
  height: number
  fileSizeBytes: number
  metadata: WatermarkVerifyMetadata | null
  thirdPartyHints: string[]
  scientificNotice: string
}

export async function signWatermarkImage(params: {
  file: File
  modelName: string
  entityCode: string
  explicitLabel?: string
  outputFormat: WatermarkOutputFormat
}): Promise<WatermarkSignResult> {
  const form = new FormData()
  form.append('file', params.file)
  form.append('model_name', params.modelName)
  form.append('entity_code', params.entityCode)
  form.append('explicit_label', params.explicitLabel ?? '')
  form.append('output_format', params.outputFormat)

  const res = await fetch(apiUrl('/api/v1/watermark/sign'), {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(errText || `水印签发失败（HTTP ${res.status}）`)
  }

  const blob = await res.blob()
  const filename = extractFilenameFromHeader(
    res.headers.get('Content-Disposition'),
    'guifa_aigc_signed.png',
  )
  const signedFile = new File([blob], filename, { type: blob.type || 'image/png' })
  const objectUrl = URL.createObjectURL(blob)

  return {
    blob,
    file: signedFile,
    filename,
    objectUrl,
    produceId: res.headers.get('X-Guifa-Produce-Id') || '',
    sha256: res.headers.get('X-Guifa-Sha256') || '',
    signedAt: res.headers.get('X-Guifa-Signed-At') || '',
    entity: decodeURIComponent(res.headers.get('X-Guifa-Entity') || params.entityCode),
    model: decodeURIComponent(res.headers.get('X-Guifa-Model') || params.modelName),
  }
}

export async function verifyWatermarkImage(file: File): Promise<WatermarkVerifyResult> {
  const form = new FormData()
  form.append('file', file)

  const res = await fetch(apiUrl('/api/v1/watermark/verify'), {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(errText || `元数据核验失败（HTTP ${res.status}）`)
  }
  return (await res.json()) as WatermarkVerifyResult
}

export async function fetchLijiangSample(
  outputFormat: 'png' | 'jpeg' | 'webp' = 'png',
): Promise<{ blob: Blob; file: File; filename: string; objectUrl: string }> {
  const res = await fetch(apiUrl(`/api/v1/watermark/sample-lijiang?output_format=${outputFormat}`))
  if (!res.ok) {
    throw new Error(`示范样图生成失败（HTTP ${res.status}）`)
  }
  const blob = await res.blob()
  const ext = outputFormat === 'jpeg' ? 'jpg' : outputFormat
  const filename = extractFilenameFromHeader(
    res.headers.get('Content-Disposition'),
    `guifa_lijiang_compliant_sample.${ext}`,
  )
  const file = new File([blob], filename, { type: blob.type || `image/${outputFormat}` })
  return { blob, file, filename, objectUrl: URL.createObjectURL(blob) }
}

export async function requestMandarinTTS(
  text: string,
  voice = 'zh-CN-YunxiNeural',
  rate = '+0%',
): Promise<Blob> {
  const res = await fetch(apiUrl('/api/v1/tts/speak'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, rate }),
  })
  if (!res.ok) {
    throw new Error(`TTS HTTP ${res.status}`)
  }
  return await res.blob()
}

export type ViolationType =
  | 'ai_voice'
  | 'ai_face'
  | 'price_discrimination'
  | 'privacy_overreach'
  | 'unmarked_aigc'

export interface ComplaintDocPayload {
  violation_type: ViolationType
  complainant_name: string
  contact_info: string
  target_platform: string
  incident_date: string
  facts: string
  demands: string[]
}

export interface ComplaintDocResult {
  docNo: string
  title: string
  violationLabel: string
  authorities: string
  complainantName: string
  contactInfo: string
  targetPlatform: string
  incidentDate: string
  facts: string
  laws: string[]
  demands: string[]
  evidenceChecklist: string[]
  generatedDate: string
  fullText: string
}

export async function generateComplaintDoc(
  payload: ComplaintDocPayload,
): Promise<ComplaintDocResult> {
  const res = await fetch(apiUrl('/api/v1/tools/complaint-doc'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(`文书生成失败（HTTP ${res.status}）`)
  }
  return (await res.json()) as ComplaintDocResult
}

export async function exportComplaintDocx(payload: ComplaintDocPayload): Promise<void> {
  const res = await fetch(apiUrl('/api/v1/tools/complaint-doc/export'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(`Word 导出失败（HTTP ${res.status}）`)
  }
  const blob = await res.blob()
  const filename = extractFilenameFromHeader(
    res.headers.get('Content-Disposition'),
    '投诉举报书.docx',
  )
  triggerBlobDownload(blob, filename)
}

export interface AcademicCheckResult {
  level: 'red' | 'yellow' | 'green'
  badge: string
  title: string
  matchedHints: string[]
  summary: string
  legalBasis: string
  actions: string[]
  declarationTemplate: string
}

export async function checkAcademicIntegrity(params: {
  scenario: string
  courseType: string
  toolName: string
}): Promise<AcademicCheckResult> {
  const res = await fetch(apiUrl('/api/v1/tools/academic-check'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scenario: params.scenario,
      course_type: params.courseType,
      tool_name: params.toolName,
    }),
  })
  if (!res.ok) {
    throw new Error(`学术规范核验失败（HTTP ${res.status}）`)
  }
  return (await res.json()) as AcademicCheckResult
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
