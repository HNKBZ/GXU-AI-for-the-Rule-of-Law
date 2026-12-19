// 朗读用的音色挑选与断句。

const code = voice => voice.lang.replace('_', '-').toLowerCase();

// 自然音色的名称里带有 Natural、Online 等字样，听感明显好于系统旧音色。
const quality = voice => (/natural|neural|premium|enhanced|siri/i.test(voice.name) ? 4 : 0) + (/online|google/i.test(voice.name) ? 2 : 0) + (voice.default ? 1 : 0);

// 只保留普通话，按听感排序。粤语、台湾口音等不混进来。
export function mandarinVoices(voices) {
  return voices.filter(v => /^zh(-(hans|cn))*$/.test(code(v)) || code(v) === 'cmn-hans-cn')
    .map((voice, i) => ({ voice, i })).sort((a, b) => quality(b.voice) - quality(a.voice) || a.i - b.i).map(x => x.voice);
}

export const voiceName = voice => voice.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*Chinese.*$/i, '').replace(/\s*\(Natural\)/i, '');

// 部分浏览器单次朗读超过十几秒会中断，所以按句分段。没有标点的长句按长度切开。
export function splitText(text, limit = 90) {
  const parts = [];
  for (const sentence of text.replace(/\s+/g, ' ').match(/[^。！？!?；;\n]+[。！？!?；;”’」）)]*|[。！？!?；;]+/g) || []) {
    let rest = sentence.trim();
    while (rest.length > limit) {
      const comma = Math.max(...['，', '、', '：', ',', ' '].map(ch => rest.lastIndexOf(ch, limit - 1)));
      const at = comma >= limit / 3 ? comma + 1 : limit;
      parts.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (!/[\p{L}\p{N}]/u.test(rest)) continue;
    // 短句合并，减少句间停顿。
    if (parts.length && parts.at(-1).length + rest.length <= limit) parts[parts.length - 1] += rest;
    else parts.push(rest);
  }
  return parts;
}
