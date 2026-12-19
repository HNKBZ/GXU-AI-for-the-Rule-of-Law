// 门户的本地规则引擎与数据完整性测试。
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { LAWS, LAW_INDEX } from '../src/portal/data/laws.js';
import { CASES, NEWS, QUIZ, HANDBOOK, CT_CASES, STAR_NODES, STAR_LINKS, COMPASS } from '../src/portal/data/content.js';
import { reason, SCENARIOS } from '../src/portal/engine/reason.js';
import { scanPolicy, SAMPLE_POLICY } from '../src/portal/engine/privacy.js';
import { auditCode, SAMPLE_CODE, SAMPLE_PROMPT } from '../src/portal/engine/audit.js';
import { addPngText, checkIntegrity, inspectImage, isPng, makeLabel, readLabel, readPngText, signImage, verifyImage, writeLabel } from '../src/portal/engine/aigc.js';
import { buildDocx } from '../src/portal/engine/docx.js';
import { mandarinVoices, splitText } from '../src/portal/engine/voice.js';
import { ISLANDS, isLand, landDots } from '../src/portal/data/land.js';
import { academicLight, buildLetter, simulateAlgorithm } from '../src/portal/engine/tools.js';

test('所有引用的法条都存在于知识库', () => {
  assert.equal(new Set(LAWS.map(l => l.id)).size, LAWS.length, '法条 id 重复');
  const refs = [
    ...CASES.flatMap(c => c.laws), ...NEWS.flatMap(n => n.laws), ...QUIZ.map(q => q.law),
    ...HANDBOOK.flatMap(h => h.laws), ...CT_CASES.flatMap(c => c.laws), ...SCENARIOS.flatMap(s => s.laws),
  ];
  for (const id of refs) assert.ok(LAW_INDEX[id], '缺少法条 ' + id);
  const nodes = new Set(STAR_NODES.map(n => n.id));
  for (const [a, b] of STAR_LINKS) assert.ok(nodes.has(a) && nodes.has(b), a + '-' + b);
  assert.equal(COMPASS.length, 11);
  for (const q of QUIZ) assert.ok(q.answer < q.options.length);
});

test('法理推演按场景匹配，无法识别时给出兜底建议', () => {
  assert.equal(reason('同一个酒店老会员价格比新用户贵').scenario, 'pricing');
  assert.equal(reason('有人用 AI 换脸做了我的视频').scenario, 'deepfake');
  assert.equal(reason('兼职要先交押金').scenario, 'job');
  assert.equal(reason('论文能用AI写吗').scenario, 'academic');
  const general = reason('今天天气怎么样');
  assert.equal(general.scenario, 'general');
  assert.equal(general.steps.length, 4);
});

test('隐私协议照妖镜识别霸王条款', () => {
  const result = scanPolicy(SAMPLE_POLICY);
  const tags = result.sentences.flatMap(s => s.hits.map(h => h.tag));
  for (const tag of ['强制授权', '永久保存', '免责霸王条款', '敏感信息未单独同意', '向第三方提供', '用户画像', '单方变更条款', '用户权利保障']) {
    assert.ok(tags.includes(tag), '未识别 ' + tag);
  }
  assert.equal(result.grade, '高风险');
  assert.equal(scanPolicy('我们会在取得您的单独同意后处理人脸信息，并进行加密存储。').counts.red, 0);
  assert.equal(scanPolicy('').score, 100);
});

test('代码审计标出杀熟、歧视和过度收集，Prompt 审计标出隐瞒 AI 身份', () => {
  const ids = auditCode(SAMPLE_CODE).findings.map(f => f.id);
  for (const id of ['device-pricing', 'loyalty-pricing', 'sensitive-attr', 'over-collect', 'rider-time']) assert.ok(ids.includes(id), id);
  const prompt = auditCode(SAMPLE_PROMPT).findings.map(f => f.id);
  for (const id of ['prompt-profile-price', 'prompt-hide-ai', 'prompt-jailbreak']) assert.ok(prompt.includes(id), id);
  assert.equal(auditCode('const total = a + b;').findings.length, 0);
});

function tinyPng() {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.from([0, 255, 0, 0]);
  return new Uint8Array(Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]));
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = c ^ (crc >>> 8); }
  return (crc ^ 0xffffffff) >>> 0;
}

test('PNG 隐式标识可写入并被反向验证，CRC 正确', () => {
  const png = tinyPng();
  assert.ok(isPng(png));
  assert.equal(inspectImage(png).verdict, 'unknown');
  const label = makeLabel({ producer: '桂法智鉴演示', produceId: 'GFZJ-001' });
  const signed = addPngText(png, 'AIGC', JSON.stringify(label));
  assert.deepEqual(JSON.parse(readPngText(signed).AIGC), label);
  // 新块的 CRC 应与独立实现一致。
  const view = Buffer.from(signed);
  const start = png.length - 12;
  const length = view.readUInt32BE(start);
  assert.equal(view.readUInt32BE(start + 8 + length), crc32(view.subarray(start + 4, start + 8 + length)));
  const report = inspectImage(signed);
  assert.equal(report.verdict, 'labeled');
  assert.match(report.clues[0].detail, /GFZJ-001/);
});

// 37×21 像素的小图，由 Pillow 编码。
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDACgcHiMeGSgjISMtKygwPGRBPDc3PHtYXUlkkYCZlo+AjIqgtObDoKrarYqMyP/L2u71////m8H////6/+b9//j/2wBDASstLTw1PHZBQXb4pYyl+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj/wAARCAAVACUDASIAAhEBAxEB/8QAGAABAAMBAAAAAAAAAAAAAAAAAAEDBAX/xAAlEAADAAECAwkAAAAAAAAAAAAAAQIDERIEE1EUITFBUlNxkZL/xAAXAQEBAQEAAAAAAAAAAAAAAAAAAgME/8QAFxEBAQEBAAAAAAAAAAAAAAAAAQACIf/aAAwDAQACEQMRAD8Aow4azW5lpNLXvLuwZfVH2yOBqYzN1SlbfN/Bu52L3I/SMNaR5dmtaHlzc2CsG3c09ehUbOPub5e2lWmvg9ehjKyqdryqdgAKqgAEgAEgAEv/2Q==', 'base64');
const WEBP_LOSSY = Buffer.from('UklGRnQAAABXRUJQVlA4IGgAAABQBACdASolABUAPzmQvVevKaYjqqgB4CcJZADFC8LAaBwtcvMOZ4EgBOgAAP5t7ctVKjYCHc2cfZ1Qap1MPKMLMr/2rIDFXIIoAd2mEAUJQmR3hLoFF3HuDlbRTtEYeCmYYWAAAAAAAA==', 'base64');
const WEBP_LOSSLESS = Buffer.from('UklGRjIAAABXRUJQVlA4TCYAAAAvJAAFAA9wCOHLIF/EZf7DA4rZSIDGYP3t1mS/B0FE/yeAvqO7NQ==', 'base64');

test('PNG、JPG、WebP 写入标识后可读回，改动会被发现', async () => {
  const draft = makeLabel({ producer: '桂法 <智鉴> & "演示"', produceId: 'GFZJ-002' });
  for (const [name, source] of Object.entries({ png: tinyPng(), jpeg: JPEG, lossy: WEBP_LOSSY, lossless: WEBP_LOSSLESS })) {
    const image = new Uint8Array(source);
    assert.equal(readLabel(image), null, name);
    const { bytes, label } = await signImage(image, draft);
    assert.deepEqual(readLabel(bytes), label, name);
    assert.equal(await checkIntegrity(bytes), 'intact', name);
    assert.equal((await verifyImage(bytes)).verdict, 'labeled', name);

    // 标识照搬但编号被换掉，或者画面数据被改。
    assert.equal(await checkIntegrity(writeLabel(image, { ...label, ProduceID: 'GFZJ-003' })), 'altered', name);
    const other = image.slice();
    const at = name === 'png' ? other.length - 18 : other.length - 4;
    other[at] ^= 1;
    assert.equal((await verifyImage(writeLabel(other, label))).verdict, 'altered', name);

    // 其他平台的校验值无法核对，不能说成被改动。
    assert.equal(await checkIntegrity(writeLabel(image, { ...label, ReservedCode1: 'd41d8cd98f00b204' })), 'unknown', name);
  }
  for (const lossy of [WEBP_LOSSY, WEBP_LOSSLESS]) {
    const out = Buffer.from(writeLabel(new Uint8Array(lossy), draft));
    assert.equal(out.readUInt32LE(4), out.length - 8);
    assert.equal(out.toString('latin1', 12, 16), 'VP8X');
    assert.equal(out[20] & 4, 4);
    assert.deepEqual([out.readUIntLE(24, 3) + 1, out.readUIntLE(27, 3) + 1], [37, 21]);
  }
});

// 按中央目录逐个读取，校验偏移、长度和校验码。
function unzip(bytes) {
  const buffer = Buffer.from(bytes);
  const end = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(end), 0x06054b50);
  const files = {};
  let at = buffer.readUInt32LE(end + 16);
  assert.equal(at + buffer.readUInt32LE(end + 12), end);
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    assert.equal(buffer.readUInt32LE(at), 0x02014b50);
    const size = buffer.readUInt32LE(at + 24);
    const length = buffer.readUInt16LE(at + 28);
    const offset = buffer.readUInt32LE(at + 42);
    const name = buffer.toString('utf8', at + 46, at + 46 + length);
    assert.equal(buffer.readUInt32LE(offset), 0x04034b50);
    const data = buffer.subarray(offset + 30 + length, offset + 30 + length + size);
    assert.equal(crc32(data), buffer.readUInt32LE(at + 16), name);
    files[name] = data.toString('utf8');
    at += 46 + length;
  }
  return files;
}

test('维权文书导出 Word', () => {
  const letter = buildLetter({
    type: 'deepfake', platform: 'A&B <视频>', date: '2026-12-03', amount: '320', name: '张三',
    facts: '发现换脸视频\n\n联系客服\u0007无果，', evidence: ['聊天记录', '聊天记录'],
  }, LAW_INDEX);
  assert.deepEqual(letter.missing, ['联系方式']);
  assert.doesNotMatch(letter.title, /[\\/:*?"<>|]/);
  assert.match(letter.text, /2026年12月3日，发现换脸视频。\n联系客服/);
  assert.doesNotMatch(letter.text, /，。|要点）（要点/);
  assert.equal(letter.evidence.filter(e => e === '聊天记录').length, 1);

  const files = unzip(buildDocx(letter.title, [...letter.blocks, ...letter.checklist]));
  const xml = files['word/document.xml'];
  assert.match(xml, /A&amp;B &lt;视频&gt;/);
  assert.match(xml, /联系客服无果。/);
  assert.equal(xml.match(/<w:pageBreakBefore\/>/g).length, 1);
  for (const [, id] of xml.matchAll(/<w:pStyle w:val="(\w+)"/g)) assert.ok(files['word/styles.xml'].includes('w:styleId="' + id + '"'), id);
  for (const [, part] of files['[Content_Types].xml'].matchAll(/PartName="\/([^"]+)"/g)) assert.ok(files[part], part);
});

test('维权文书、学术红绿灯与算法模拟', () => {
  const letter = buildLetter({ type: 'pricing', platform: '某旅行平台', amount: '320', facts: '预订酒店价格高于新用户', name: '张三' }, LAW_INDEX);
  assert.match(letter.text, /某旅行平台/);
  assert.match(letter.text, /第二十四条/);
  assert.ok(letter.evidence.length >= 3);
  assert.equal(academicLight(['search', 'polish'], true).light, 'green');
  assert.equal(academicLight(['outline'], false).light, 'yellow');
  assert.equal(academicLight(['paragraph'], false).light, 'red');
  assert.equal(academicLight(['ghost'], true).light, 'red');
  const greedy = simulateAlgorithm({ profit: 100, fairness: 0, privacy: 0, regulation: 0 });
  const balanced = simulateAlgorithm({ profit: 40, fairness: 80, privacy: 80, regulation: 80 });
  assert.ok(greedy.riderRisk > balanced.riderRisk);
  assert.ok(greedy.warnings.length > balanced.warnings.length);
  assert.equal(balanced.warnings.length, 0);
});

test('法治边境线查验案件：法条齐全、正反例都有、计分体现安全与权利', async () => {
  const { PACKAGES, TRAVELERS, BAGS, applyDecision } = await import('../src/portal/data/checkpoint.js');
  const { SHIFTS } = await import('../src/portal/data/shifts.js');
  for (const p of PACKAGES) {
    assert.ok(BAGS[p.id]?.length, p.id + ' 缺少行李');
    assert.equal(BAGS[p.id].some(item => item[3]), p.verdict === 'block', p.id + ' 行李线索与结论不一致');
    for (const id of [...p.laws, ...(p.bagNote?.laws || [])]) assert.ok(LAW_INDEX[id], p.id + ' 引用了不存在的法条 ' + id);
    assert.ok(TRAVELERS[p.id]?.who && TRAVELERS[p.id].line && TRAVELERS[p.id].look.skin, p.id + ' 缺少旅客');
    assert.ok(['pass', 'block'].includes(p.verdict), p.id);
    assert.ok(p.fact && p.norm && p.anchor.title && p.anchor.body && p.scan.length, p.id + ' 缺少锚点');
    if (p.kind === 'data') assert.ok(p.evidence.fields.length && p.evidence.docs.length, p.id);
    if (p.kind === 'form') assert.ok(p.evidence.rows.length && p.carry, p.id);
  }
  assert.equal(new Set(PACKAGES.map(p => p.id)).size, PACKAGES.length);
  // 合规旅客的行李里要有显影但合法的干扰物，防止“见阴影就拦”
  const cases = SHIFTS.flatMap(s => s.events).filter(e => e.verdict);
  assert.ok(cases.some(p => p.verdict === 'pass') && cases.some(p => p.verdict === 'block'));
  assert.ok(cases.filter(p => p.verdict === 'pass').every(p => BAGS[p.id].some(item => item[4] && !item[3])));

  const start = { safety: 60, rights: 60 };
  const bad = PACKAGES.find(p => p.verdict === 'block');
  const good = PACKAGES.find(p => p.verdict === 'pass');
  assert.deepEqual(applyDecision(start, bad, 'pass'), { correct: false, meters: { safety: 40, rights: 60 } });
  assert.deepEqual(applyDecision(start, good, 'block'), { correct: false, meters: { safety: 60, rights: 40 } });
  assert.deepEqual(applyDecision(start, good, 'pass').meters, { safety: 60, rights: 70 });
  assert.equal(applyDecision({ safety: 95, rights: 5 }, bad, 'block').meters.safety, 100);
  assert.equal(applyDecision({ safety: 10, rights: 5 }, bad, 'pass').meters.safety, 0);
});

test('法治边境线执法情境：四选一、主题比例、监督记录和评价', async () => {
  const { INCIDENTS } = await import('../src/portal/data/incidents.js');
  const { decideIncident, evaluate, EVENTS, METERS, nightEvents, SHIFTS, themeScores, THEMES } = await import('../src/portal/data/shifts.js');
  for (const e of INCIDENTS) {
    assert.equal(e.options.length, 4, e.id);
    assert.equal(e.options.filter(o => o.ok).length, 1, e.id + ' 应当只有一个正确处置');
    assert.equal(e.checks.length, 3, e.id);
    for (const o of e.options) {
      assert.ok(o.text && o.why && ['pass', 'review', 'back'].includes(o.exit), e.id + ' ' + o.text);
      if (o.ok) assert.ok(!o.breach && !o.hurt, e.id);
      else assert.ok(o.hurt.length && o.hurt.every(k => METERS[k]), e.id + ' ' + o.text);
      if (o.breach) assert.ok(LAW_INDEX[o.breach], e.id + ' 缺少约束条文 ' + o.breach);
    }
    // 每个情境都要有一个越权选项，否则体现不出“法律也约束执法者”
    assert.ok(e.options.some(o => o.breach), e.id);
    assert.ok(e.norm && e.anchor.title && e.anchor.body && e.slide[0] <= 30, e.id);
    for (const id of e.laws) assert.ok(LAW_INDEX[id], e.id + ' 缺少法条 ' + id);
    if (e.cue) assert.ok(e.voice, e.id);
  }
  // 正确答案不能总在同一个位置
  assert.ok([0, 1, 2, 3].every(i => INCIDENTS.filter(e => e.options[i].ok).length >= 2));

  // 主线 20 关：依法执法 30%、公民权利 25%、权力约束 25%、AI 治理 20%
  const main = SHIFTS.flatMap(s => s.events);
  assert.ok(main.every(Boolean));
  assert.equal(new Set(main.map(e => e.id)).size, 20);
  assert.deepEqual(Object.keys(THEMES).map(t => main.filter(e => e.theme === t).length), [6, 5, 5, 4]);
  assert.equal(new Set(EVENTS.map(e => e.no)).size, EVENTS.length, '编号重复');
  for (let i = 0; i < 200; i++) {
    const night = nightEvents();
    assert.equal(new Set(night.map(e => e.id)).size, 6);
    assert.equal(night.filter(e => e.theme === 'ai').length, 1);
    assert.ok(Object.keys(THEMES).every(t => night.some(e => e.theme === t)));
  }

  const start = { safety: 60, rights: 60, procedure: 60 };
  const alarm = INCIDENTS.find(e => e.id === 'face-alarm');
  const right = decideIncident(start, alarm, 1, 3);
  assert.ok(right.correct && !right.breach);
  assert.deepEqual(right.meters, { safety: 60, rights: 70, procedure: 65 });
  const wrong = decideIncident(start, alarm, 0, 0);
  assert.deepEqual([wrong.correct, wrong.breach, wrong.meters], [false, 'xf37', { safety: 60, rights: 45, procedure: 40 }]);
  // 越权时规范一定下降，即使核实做足了
  for (const e of INCIDENTS) e.options.forEach((o, i) => { if (o.breach) assert.ok(decideIncident(start, e, i, 3).meters.procedure < 60, e.id + ' ' + o.text); });
  assert.equal(decideIncident({ safety: 5, rights: 5, procedure: 5 }, alarm, 0, 0).meters.rights, 0);

  assert.equal(evaluate(7, 7, 0).title, '金牌执法者');
  assert.equal(evaluate(6, 7, 1).title, '合格执法者');
  assert.equal(evaluate(4, 7, 1).title, '见习执法者');
  assert.equal(evaluate(4, 7, 3).title, '停岗培训');
  const list = [{ id: 'a', theme: 'law' }, { id: 'b', theme: 'law' }, { id: 'c', theme: 'ai' }];
  assert.deepEqual(themeScores(list, { a: { correct: true } }).map(t => [t.id, t.correct, t.total]), [['law', 1, 2], ['ai', 0, 1]]);
});

test('边检站查验程序：询问、拦截依据和巡岗', async () => {
  const { PACKAGES } = await import('../src/portal/data/checkpoint.js');
  const { BASIS, basisOptions, clampMeter, PATROL, QUESTIONS, reviewProcedure } = await import('../src/portal/data/duty.js');
  for (const p of PACKAGES) {
    assert.equal(QUESTIONS[p.id]?.length, 3, p.id + ' 询问不足三条');
    assert.ok(QUESTIONS[p.id].every(([q, a]) => q && a), p.id);
    assert.equal(new Set(BASIS[p.id]).size, 3, p.id + ' 依据选项重复');
    assert.deepEqual([...basisOptions(p.id)].sort(), [...BASIS[p.id]].sort());
    for (const id of BASIS[p.id]) assert.ok(LAW_INDEX[id], p.id + ' 缺少法条 ' + id);
    if (p.verdict !== 'block') continue;
    // 正确依据必须是本案引用的法条，干扰项不能也是本案法条
    const cited = [...p.laws, ...(p.bagNote?.laws || [])];
    assert.ok(cited.includes(BASIS[p.id][0]), p.id + ' 正确依据与案件不符');
    assert.ok(BASIS[p.id].slice(1).every(id => !cited.includes(id)), p.id + ' 干扰项其实适用');
  }
  for (const card of Object.values(PATROL)) assert.ok(card.title && card.text && LAW_INDEX[card.law], card.title);

  const bad = PACKAGES.find(p => p.id === 'tea-gift');
  const good = PACKAGES.find(p => p.verdict === 'pass');
  const full = { asked: 1, opened: 3, total: 3 };
  assert.equal(reviewProcedure(bad, { choice: 'block', basis: 'hg82', ...full }).delta, 10);
  assert.equal(reviewProcedure(bad, { choice: 'block', basis: 'gb38', ...full }).delta, -5);
  assert.equal(reviewProcedure(good, { choice: 'pass', ...full }).delta, 10);
  assert.equal(reviewProcedure(good, { choice: 'block', basis: BASIS[good.id][0], ...full }).delta, -5);
  assert.equal(reviewProcedure(bad, { choice: 'pass', asked: 0, opened: 1, total: 3 }).delta, -10);
  assert.equal(clampMeter(105), 100);
  assert.equal(clampMeter(-5), 0);
});

test('朗读断句与普通话音色排序', () => {
  const voice = (name, lang, extra) => ({ name, lang, ...extra });
  const sorted = mandarinVoices([
    voice('Microsoft Huihui', 'zh-CN', { default: true }), voice('Google 粤語', 'zh-HK'), voice('Microsoft HsiaoChen Online (Natural)', 'zh-TW'),
    voice('Samantha', 'en-US'), voice('Microsoft Xiaoxiao Online (Natural)', 'zh-CN'), voice('系统中文', 'zh_CN'),
  ]).map(v => v.name);
  assert.deepEqual(sorted, ['Microsoft Xiaoxiao Online (Natural)', 'Microsoft Huihui', '系统中文']);

  const text = '第一句。' + '很长的句子没有句号，'.repeat(20) + '结束！' + '无标点'.repeat(60) + '\n\n“引号在外。”最后';
  const parts = splitText(text);
  assert.ok(parts.every(p => p.length <= 90 && p));
  assert.equal(parts.join(''), text.replace(/\s/g, ''));
  assert.deepEqual(splitText(' 。……\n'), []);
});

test('地球点阵的海陆分布与必标岛屿', () => {
  const land = { 北京: [116.4, 39.9], 南宁: [108.4, 22.8], 曼谷: [100.6, 14.2], 莫斯科: [37.6, 55.8], 内罗毕: [36.8, -1.3], 巴西利亚: [-47.9, -15.8], 丹佛: [-105, 39.7], 爱丽丝泉: [133.9, -23.7] };
  const sea = { 太平洋: [-160, 10], 印度洋: [75, -15], 大西洋: [-35, 25], 孟加拉湾: [88, 14], 黑海: [34, 43], 里海: [51, 40], 地中海: [18, 35] };
  for (const [name, [lon, lat]] of Object.entries(land)) assert.ok(isLand(lon, lat), name);
  for (const [name, [lon, lat]] of Object.entries(sea)) assert.ok(!isLand(lon, lat), name);
  const dots = landDots();
  for (const island of ISLANDS) assert.ok(dots.includes(island));
  // 台湾岛、海南岛和南海诸岛不能缺
  for (const [lon, lat] of [[121, 23.7], [109.8, 19.2], [116.7, 20.7], [112.3, 16.8], [117.8, 15.1], [114.3, 10.4]]) {
    assert.ok(ISLANDS.some(([x, y]) => x === lon && y === lat));
  }
});
