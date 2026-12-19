// 在浏览器内生成 Word 文书。姓名、联系方式和案情不离开本机。
import { crc32 } from './aigc.js';

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml';

// XML 1.0 不接受大部分控制字符和孤立代理项，粘贴的文本里可能带有。
const escape = text => String(text)
  .replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// 字号单位为半磅，缩进单位为 1/20 磅。对应 letterBlocks 的段落类型。
const STYLES = {
  title: { name: '文书标题', font: '黑体', size: 44, p: '<w:spacing w:before="0" w:after="360"/><w:jc w:val="center"/>', next: 'line' },
  line: { name: '文书信息', p: '<w:spacing w:line="520" w:lineRule="exact"/>' },
  heading: { name: '文书小标题', font: '黑体', p: '<w:keepNext/><w:spacing w:before="200" w:line="520" w:lineRule="exact"/><w:outlineLvl w:val="0"/>', next: 'para' },
  para: { name: '文书正文', p: '<w:spacing w:line="520" w:lineRule="exact"/><w:ind w:firstLineChars="200" w:firstLine="560"/><w:jc w:val="both"/>' },
  sign: { name: '文书落款', p: '<w:keepNext/><w:spacing w:line="520" w:lineRule="exact"/><w:jc w:val="right"/>' },
  check: { name: '取证清单', p: '<w:spacing w:line="520" w:lineRule="exact"/><w:ind w:left="420" w:hanging="420"/>' },
  note: { name: '文书提示', size: 21, p: '<w:spacing w:before="240" w:line="360" w:lineRule="exact"/>' },
};

const fonts = east => `<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="${east}"/>`;

function stylesXml() {
  const styles = Object.entries(STYLES).map(([id, s]) =>
    `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${s.name}"/><w:basedOn w:val="Normal"/>` +
    `<w:next w:val="${s.next || id}"/><w:qFormat/><w:pPr>${s.p}</w:pPr>` +
    `<w:rPr>${s.font ? fonts(s.font) : ''}${s.size ? `<w:sz w:val="${s.size}"/><w:szCs w:val="${s.size}"/>` : ''}</w:rPr></w:style>`).join('');
  return `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr>${fonts('仿宋')}<w:sz w:val="28"/><w:szCs w:val="28"/>` +
    '<w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>' +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${styles}</w:styles>`;
}

const paragraph = ({ kind, text, page }) =>
  `<w:p><w:pPr><w:pStyle w:val="${kind}"/>${page ? '<w:pageBreakBefore/>' : ''}</w:pPr>` +
  `<w:r><w:t xml:space="preserve">${escape(text).replace(/[\t\r\n]+/g, ' ')}</w:t></w:r></w:p>`;

const field = code => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r>` +
  '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';

// 仅打包，不压缩。文书只有几十 KB，省去一个压缩库。
function zip(files) {
  const encoder = new TextEncoder();
  const entries = files.map(([name, text]) => ({ name: encoder.encode(name), data: encoder.encode(text) }));
  const size = entries.reduce((sum, e) => sum + 76 + e.name.length * 2 + e.data.length, 22);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let at = 0;
  const u16 = n => { view.setUint16(at, n, true); at += 2; };
  const u32 = n => { view.setUint32(at, n, true); at += 4; };
  const put = bytes => { out.set(bytes, at); at += bytes.length; };
  // 版本 2.0，UTF-8 文件名，存储方式，固定日期 1980-01-01。
  const common = e => { u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.name.length); u16(0); };
  for (const e of entries) {
    e.offset = at;
    e.crc = crc32(e.data);
    u32(0x04034b50); common(e); put(e.name); put(e.data);
  }
  const start = at;
  for (const e of entries) {
    u32(0x02014b50); u16(20); common(e); u16(0); u16(0); u16(0); u32(0); u32(e.offset); put(e.name);
  }
  const length = at - start;
  u32(0x06054b50); u16(0); u16(0); u16(entries.length); u16(entries.length); u32(length); u32(start); u16(0);
  return out;
}

// blocks: [{ kind, text, page }]，kind 见 STYLES，page 表示另起一页。
export function buildDocx(title, blocks) {
  const footer = `${XML}<w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${field('PAGE')}</w:p></w:ftr>`;
  const body = `${XML}<w:document ${W}><w:body>${blocks.map(paragraph).join('')}` +
    '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1440" w:right="1588" w:bottom="1440" w:left="1588" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr></w:body></w:document>';
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="${MIME}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${MIME}.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${MIME}.footer+xml"/>` +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ['_rels/.rels', `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="word/document.xml"/>` +
      `<Relationship Id="rId2" Type="${PACKAGE}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escape(title)}</dc:title></cp:coreProperties>`],
    ['word/document.xml', body],
    ['word/styles.xml', stylesXml()],
    ['word/footer1.xml', footer],
    ['word/_rels/document.xml.rels', `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${OFFICE}/footer" Target="footer1.xml"/></Relationships>`],
  ]);
}

export const DOCX_TYPE = MIME + '.document';
