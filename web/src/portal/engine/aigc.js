// AI 生成合成内容标识：在 PNG、JPG、WebP 元数据中读写隐式标识，并对图片做线索式鉴真。
// 字段参照 GB 45438-2025 的元数据结构，写入 XMP 的 TC260:AIGC 属性。

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

let crcTable;
export function crc32(bytes) {
  crcTable ??= Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function isPng(bytes) {
  return PNG_SIGNATURE.every((value, i) => bytes[i] === value);
}

export function readPngChunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    chunks.push({ type, data, offset });
    offset += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

// 读取 tEXt / iTXt 文本块，返回 { keyword: text }。
export function readPngText(bytes) {
  const result = {};
  const decoder = new TextDecoder();
  for (const chunk of readPngChunks(bytes)) {
    if (chunk.type !== 'tEXt' && chunk.type !== 'iTXt') continue;
    const zero = chunk.data.indexOf(0);
    if (zero < 0) continue;
    const keyword = decoder.decode(chunk.data.subarray(0, zero));
    let rest = chunk.data.subarray(zero + 1);
    if (chunk.type === 'iTXt') {
      // 跳过压缩标志、压缩方法、语言标签和翻译关键字。
      if (rest[0] !== 0) continue;
      rest = rest.subarray(2);
      const langEnd = rest.indexOf(0);
      rest = rest.subarray(langEnd + 1);
      const transEnd = rest.indexOf(0);
      rest = rest.subarray(transEnd + 1);
    }
    result[keyword] = decoder.decode(rest);
  }
  return result;
}

// 在 IEND 之前插入一个 UTF-8 的 iTXt 文本块。
export function addPngText(bytes, keyword, text) {
  const encoder = new TextEncoder();
  const body = new Uint8Array([...encoder.encode(keyword), 0, 0, 0, 0, 0, ...encoder.encode(text)]);
  const typeAndBody = new Uint8Array([...encoder.encode('iTXt'), ...body]);
  const chunk = new Uint8Array(12 + body.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, body.length);
  chunk.set(typeAndBody, 4);
  view.setUint32(8 + body.length, crc32(typeAndBody));
  const iend = readPngChunks(bytes).find(c => c.type === 'IEND');
  const out = new Uint8Array(bytes.length + chunk.length);
  out.set(bytes.subarray(0, iend.offset), 0);
  out.set(chunk, iend.offset);
  out.set(bytes.subarray(iend.offset), iend.offset + chunk.length);
  return out;
}

const XMP_HEAD = 'http://ns.adobe.com/xap/1.0/\0';
const PNG_XMP = 'XML:com.adobe.xmp';
const encode = text => new TextEncoder().encode(text);
const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
const concat = parts => {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
};

export function imageFormat(bytes) {
  if (isPng(bytes)) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'webp';
  return '';
}

// 图像数据开始（SOS）之前的各段。start 到 end 含标记和长度。
function jpegSegments(bytes) {
  const segments = [];
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) { at++; continue; }
    if (marker === 0xda || marker === 0xd9) break;
    const end = at + 2 + (bytes[at + 2] << 8 | bytes[at + 3]);
    if (end > bytes.length || end < at + 4) break;
    segments.push({ marker, start: at, end, data: bytes.subarray(at + 4, end) });
    at = end;
  }
  return { segments, rest: at };
}

function webpChunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + 4, true);
    chunks.push({ type: ascii(bytes, at, at + 4), data: bytes.subarray(at + 8, at + 8 + size) });
    at += 8 + size + (size & 1);
  }
  return chunks;
}

const isXmp = segment => segment.marker === 0xe1 && ascii(segment.data, 0, XMP_HEAD.length) === XMP_HEAD;

function xmpPacket(label) {
  const json = JSON.stringify(label).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  return '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/">' +
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:TC260="http://www.tc260.org.cn/ns/AIGC/1.0/">' +
    '<TC260:AIGC>' + json + '</TC260:AIGC></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
}

// 写入隐式标识。输入是画布刚导出的图片，没有其他 XMP 信息。
export function writeLabel(bytes, label) {
  const format = imageFormat(bytes);
  const packet = xmpPacket(label);
  if (format === 'png') return addPngText(bytes, PNG_XMP, packet);
  if (format === 'jpeg') {
    const body = encode(XMP_HEAD + packet);
    const length = body.length + 2;
    if (length > 0xffff) throw new Error('LABEL_TOO_LONG');
    // 放在 APP0（JFIF）之后，其他段之前。
    const { segments } = jpegSegments(bytes);
    const at = segments[0]?.marker === 0xe0 ? segments[0].end : 2;
    return concat([bytes.subarray(0, at), new Uint8Array([0xff, 0xe1, length >> 8, length & 0xff]), body, bytes.subarray(at)]);
  }
  if (format === 'webp') return writeWebp(bytes, encode(packet));
  throw new Error('UNSUPPORTED_IMAGE');
}

function writeWebp(bytes, xmp) {
  const chunks = webpChunks(bytes).filter(c => c.type !== 'XMP ');
  let header = chunks.find(c => c.type === 'VP8X');
  if (!header) {
    // 简单格式没有扩展头，从图像数据里读出宽高后补一个。
    const image = chunks.find(c => c.type === 'VP8 ' || c.type === 'VP8L');
    if (!image) throw new Error('UNSUPPORTED_IMAGE');
    const d = image.data;
    const lossless = image.type === 'VP8L';
    const bits = lossless ? (d[1] | d[2] << 8 | d[3] << 16 | d[4] << 24) >>> 0 : 0;
    // 扩展头存的是减一后的宽高，VP8L 也是，VP8 存实际宽高。
    const w = lossless ? bits & 0x3fff : ((d[6] | d[7] << 8) & 0x3fff) - 1;
    const h = lossless ? bits >>> 14 & 0x3fff : ((d[8] | d[9] << 8) & 0x3fff) - 1;
    const alpha = lossless && bits >>> 28 & 1 ? 0x10 : 0;
    header = { type: 'VP8X', data: new Uint8Array([alpha, 0, 0, 0, w & 255, w >> 8 & 255, w >> 16, h & 255, h >> 8 & 255, h >> 16]) };
    chunks.unshift(header);
  }
  header.data = header.data.slice();
  header.data[0] |= 0x04;
  chunks.push({ type: 'XMP ', data: xmp });
  const parts = chunks.flatMap(({ type, data }) => {
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, data.length, true);
    return [encode(type), size, data, new Uint8Array(data.length & 1)];
  });
  const body = concat([encode('WEBP'), ...parts]);
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, body.length, true);
  return concat([encode('RIFF'), size, body]);
}

// XMP 里的标识可能写成元素或属性，属性里的引号会被转义。
function parseLabel(text) {
  const plain = text.replace(/&(quot|apos|lt|gt|amp|#34|#x22);/gi, (_, name) => ({ quot: '"', apos: "'", lt: '<', gt: '>', amp: '&', '#34': '"', '#x22': '"' }[name.toLowerCase()]));
  const json = plain.match(/AIGC[^{<]{0,40}>?[^{<]{0,40}(\{[^{}]*\})/)?.[1];
  if (!json) return null;
  try {
    const label = JSON.parse(json);
    return label && typeof label === 'object' && 'Label' in label ? label : null;
  } catch { return null; }
}

// 返回标识内容；没有标识时返回 null。
export function readLabel(bytes) {
  const decoder = new TextDecoder();
  const format = imageFormat(bytes);
  if (format === 'png') {
    const texts = readPngText(bytes);
    return parseLabel('AIGC' + (texts.AIGC || '')) || parseLabel(texts[PNG_XMP] || '');
  }
  if (format === 'jpeg') {
    for (const s of jpegSegments(bytes).segments) {
      // XMP 之外，也有工具把标识写进 EXIF 或注释段。
      if (!isXmp(s) && s.marker !== 0xe1 && s.marker !== 0xfe) continue;
      const label = parseLabel(decoder.decode(s.data));
      if (label) return label;
    }
    return null;
  }
  if (format === 'webp') {
    for (const c of webpChunks(bytes)) {
      if (c.type !== 'XMP ' && c.type !== 'EXIF') continue;
      const label = parseLabel(decoder.decode(c.data));
      if (label) return label;
    }
  }
  return null;
}

// 只取图像数据，不含元数据。改动画面或重新压缩都会让它变化。
function imageData(bytes) {
  const format = imageFormat(bytes);
  if (format === 'png') return concat(readPngChunks(bytes).filter(c => ['IHDR', 'PLTE', 'tRNS', 'IDAT'].includes(c.type)).map(c => c.data));
  if (format === 'webp') return concat(webpChunks(bytes).filter(c => ['VP8 ', 'VP8L', 'ALPH'].includes(c.type)).map(c => c.data));
  const { segments, rest } = jpegSegments(bytes);
  return concat([...segments.filter(s => s.marker < 0xe0 || s.marker > 0xef && s.marker !== 0xfe).map(s => bytes.subarray(s.start, s.end)), bytes.subarray(rest)]);
}

const CHECK_PREFIX = 'GFZJ-SHA256:';
// 只能发现改动，不能证明签发者身份：没有密钥，任何人都可以重新计算。
async function checksum(bytes, label) {
  // 非 HTTPS 的局域网地址下浏览器不提供摘要接口。
  if (!globalThis.crypto?.subtle) return '';
  const tail = encode('\n' + [label.Label, label.ContentProducer, label.ProduceID].join('\n'));
  const digest = await crypto.subtle.digest('SHA-256', concat([imageData(bytes), tail]));
  return CHECK_PREFIX + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

// ReservedCode1 是留给生成方保护内容和标识完整性的字段，这里存放校验值。
export async function signImage(bytes, label) {
  const complete = { ...label, ReservedCode1: await checksum(bytes, label) };
  return { bytes: writeLabel(bytes, complete), label: complete };
}

// intact 未改动；altered 已改动；unknown 没有本平台的校验值或当前环境无法计算。
export async function checkIntegrity(bytes, label = readLabel(bytes)) {
  if (!label || !String(label.ReservedCode1 ?? '').startsWith(CHECK_PREFIX)) return 'unknown';
  const actual = await checksum(bytes, label);
  if (!actual) return 'unknown';
  return actual === label.ReservedCode1 ? 'intact' : 'altered';
}

export function makeLabel({ producer, produceId }) {
  return {
    Label: '1',
    ContentProducer: producer,
    ProduceID: produceId,
    ReservedCode1: '',
    ContentPropagator: '',
    PropagateID: '',
    ReservedCode2: '',
  };
}

function asciiText(bytes, limit = 200000) {
  let text = '';
  const end = Math.min(bytes.length, limit);
  for (let i = 0; i < end; i++) {
    const b = bytes[i];
    text += b >= 32 && b < 127 ? String.fromCharCode(b) : ' ';
  }
  return text;
}

// 对图片做线索式鉴真。返回检验单条目，不做“真/假”的绝对判断。
export function inspectImage(bytes, { width, height } = {}) {
  const clues = [];
  let verdict = 'unknown';
  const label = readLabel(bytes);
  if (label) {
    clues.push({ level: 'info', title: '检出隐式标识（AIGC 元数据）', detail: '内容属性：' + (LABEL_TEXT[label.Label] || 'Label=' + label.Label) + '，生成方：' + (label.ContentProducer || '未填写') + '，编号：' + (label.ProduceID || '未填写') });
    verdict = 'labeled';
  }
  if (isPng(bytes)) {
    const texts = readPngText(bytes);
    if (!label && texts.AIGC) clues.push({ level: 'warn', title: '隐式标识格式不规范', detail: '存在 AIGC 字段，但读不出内容。' });
    for (const key of ['parameters', 'prompt', 'workflow', 'Dream', 'sd-metadata']) {
      if (texts[key]) {
        clues.push({ level: 'warn', title: '检出生成工具参数（' + key + '）', detail: '元数据中包含常见 AI 绘图工具写入的提示词或工作流信息。' });
        if (verdict === 'unknown') verdict = 'suspect';
      }
    }
    if (texts.Software) clues.push({ level: 'info', title: '软件字段', detail: texts.Software });
  } else {
    const ascii = asciiText(bytes);
    const hasExif = ascii.includes('Exif');
    if (/c2pa|jumbf/i.test(ascii)) {
      clues.push({ level: 'info', title: '检出内容凭证（C2PA）', detail: '文件包含内容来源凭证，可进一步用专门工具核验。' });
    }
    if (/trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia/.test(ascii)) {
      clues.push({ level: 'warn', title: '元数据声明为算法生成', detail: 'XMP 中的 DigitalSourceType 标明内容由训练算法生成或合成。' });
      if (!label) verdict = 'suspect';
    }
    if (hasExif) {
      const camera = ascii.match(/(Canon|NIKON|SONY|Apple|HUAWEI|Xiaomi|OPPO|vivo|FUJIFILM|Panasonic|samsung)/i);
      clues.push({ level: 'ok', title: '包含 EXIF 拍摄信息', detail: camera ? '检出设备厂商：' + camera[1] + '。注意 EXIF 可被编辑，仅作参考。' : '包含 EXIF，但未识别出设备厂商。' });
      if (verdict === 'unknown' && camera) verdict = 'camera';
    } else if (!label) {
      clues.push({ level: 'warn', title: '缺少 EXIF 拍摄信息', detail: '原始相机照片通常带有 EXIF；缺失可能是经过截图、压缩或生成。' });
    }
  }
  if (!label && width && height && width % 64 === 0 && height % 64 === 0) {
    clues.push({ level: 'warn', title: '尺寸为 64 的整数倍（' + width + '×' + height + '）', detail: '许多扩散模型默认输出此类尺寸，属弱线索。' });
    if (verdict === 'unknown') verdict = 'suspect';
  }
  if (!clues.some(c => c.title.includes('标识'))) {
    clues.push({ level: 'warn', title: '未检出隐式标识', detail: '若该内容由 AI 生成，按规定应含隐式标识。截图、聊天软件转发和平台压缩也会清除标识，所以没有标识不代表是真实照片。' });
  }
  return { clues, verdict };
}

// 在线索检验之外核对完整性。
export async function verifyImage(bytes, size) {
  const result = inspectImage(bytes, size);
  if (result.verdict !== 'labeled') return result;
  const integrity = await checkIntegrity(bytes);
  if (integrity === 'intact') result.clues.splice(1, 0, { level: 'ok', title: '完整性校验通过', detail: '画面、生成方和编号与签发时一致。' });
  if (integrity === 'altered') {
    result.clues.splice(1, 0, { level: 'bad', title: '完整性校验未通过', detail: '签发之后，画面被修改或重新压缩过，或者标识内容被改动过。' });
    result.verdict = 'altered';
  }
  if (integrity === 'unknown') result.clues.splice(1, 0, { level: 'info', title: '未核对完整性', detail: '标识里没有本平台的校验值，或当前浏览器环境无法计算，只能确认带有标识。' });
  return result;
}

const LABEL_TEXT = { 1: '属于 AI 生成合成内容', 2: '可能为 AI 生成合成内容', 3: '疑似 AI 生成合成内容' };

export const VERDICTS = {
  labeled: { text: '带有隐式标识的 AI 生成内容', tone: 'ok' },
  altered: { text: '带有 AI 标识，但签发后被改动过', tone: 'warn' },
  suspect: { text: '存在 AI 生成线索，未见完整合规标识', tone: 'warn' },
  camera: { text: '具有拍摄设备特征，未见生成线索', tone: 'ok' },
  unknown: { text: '线索不足，无法判断来源', tone: 'info' },
};
