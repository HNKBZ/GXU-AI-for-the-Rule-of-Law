// AI 生成合成内容标识：读取和写入 PNG 元数据中的隐式标识，并对图片做线索式鉴真。
// 隐式标识字段参照《人工智能生成合成内容标识办法》配套国家标准的元数据结构（AIGC 字段）。

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

let crcTable;
function crc32(bytes) {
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
  if (isPng(bytes)) {
    const texts = readPngText(bytes);
    if (texts.AIGC) {
      let label = null;
      try { label = JSON.parse(texts.AIGC); } catch { /* 字段格式不规范 */ }
      clues.push({ level: 'info', title: '检出隐式标识（AIGC 元数据）', detail: label ? '内容属性 Label=' + label.Label + '，生成方：' + (label.ContentProducer || '未填写') + '，编号：' + (label.ProduceID || '未填写') : '存在 AIGC 字段，但格式不规范。' });
      verdict = 'labeled';
    }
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
      verdict = 'suspect';
    }
    if (hasExif) {
      const camera = ascii.match(/(Canon|NIKON|SONY|Apple|HUAWEI|Xiaomi|OPPO|vivo|FUJIFILM|Panasonic|samsung)/i);
      clues.push({ level: 'ok', title: '包含 EXIF 拍摄信息', detail: camera ? '检出设备厂商：' + camera[1] + '。注意 EXIF 可被编辑，仅作参考。' : '包含 EXIF，但未识别出设备厂商。' });
      if (verdict === 'unknown' && camera) verdict = 'camera';
    } else {
      clues.push({ level: 'warn', title: '缺少 EXIF 拍摄信息', detail: '原始相机照片通常带有 EXIF；缺失可能是经过截图、压缩或生成。' });
    }
  }
  if (width && height && width % 64 === 0 && height % 64 === 0) {
    clues.push({ level: 'warn', title: '尺寸为 64 的整数倍（' + width + '×' + height + '）', detail: '许多扩散模型默认输出此类尺寸，属弱线索。' });
    if (verdict === 'unknown') verdict = 'suspect';
  }
  if (!clues.some(c => c.title.includes('标识'))) {
    clues.push({ level: 'warn', title: '未检出隐式标识', detail: '若该内容由 AI 生成，按规定应含隐式标识；传播平台应提示用户。' });
  }
  return { clues, verdict };
}

export const VERDICTS = {
  labeled: { text: '含合规标识的 AI 生成内容', tone: 'ok' },
  suspect: { text: '存在 AI 生成线索，未见完整合规标识', tone: 'warn' },
  camera: { text: '具有拍摄设备特征，未见生成线索', tone: 'ok' },
  unknown: { text: '线索不足，无法判断来源', tone: 'info' },
};
