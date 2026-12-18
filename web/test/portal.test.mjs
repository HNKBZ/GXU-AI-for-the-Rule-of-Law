// 门户的本地规则引擎与数据完整性测试。
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { LAWS, LAW_INDEX } from '../src/portal/data/laws.js';
import { CASES, NEWS, QUIZ, HANDBOOK, CT_CASES, STAR_NODES, STAR_LINKS, COMPASS } from '../src/portal/data/content.js';
import { reason, SCENARIOS } from '../src/portal/engine/reason.js';
import { scanPolicy, SAMPLE_POLICY } from '../src/portal/engine/privacy.js';
import { auditCode, SAMPLE_CODE, SAMPLE_PROMPT } from '../src/portal/engine/audit.js';
import { addPngText, inspectImage, isPng, makeLabel, readPngText } from '../src/portal/engine/aigc.js';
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

test('南宁 AI 边检站：法条齐全、正反例都有、计分体现统筹发展和安全', async () => {
  const { PACKAGES, TRAVELERS, applyDecision, grade } = await import('../src/portal/data/checkpoint.js');
  const { DAYS, BAGS } = await import('../src/portal/data/checkpoint.js');
  for (const p of PACKAGES) {
    assert.ok(BAGS[p.id]?.length, p.id + ' 缺少行李');
    assert.equal(BAGS[p.id].some(item => item[3]), p.verdict === 'block', p.id + ' 行李线索与结论不一致');
  }
  for (const d of DAYS) {
    assert.ok(d.packages.some(p => p.verdict === 'pass') && d.packages.some(p => p.verdict === 'block'), d.title);
    for (const p of d.packages.filter(x => x.kind === 'data')) assert.ok(p.evidence.fields.length && p.evidence.docs.length, p.id);
    // 每天有一位“内容合规、行李违规”的旅客：扫描全过但应拦截，申报单写了行李申报
    assert.ok(d.packages.some(p => p.verdict === 'block' && p.scan.every(s => s.ok) && p.carry), d.title + ' 缺少行李反转');
    // 合规旅客行李里要有显影但合法的干扰物，防止“见阴影就拦”
    assert.ok(d.packages.filter(p => p.verdict === 'pass').every(p => BAGS[p.id].some(item => item[4] && !item[3])), d.title + ' 缺少合法干扰物');
  }
  const { LAW_INDEX } = await import('../src/portal/data/laws.js');
  for (const p of PACKAGES) for (const id of [...p.laws, ...(p.bagNote?.laws || [])]) assert.ok(LAW_INDEX[id], p.id + ' 引用了不存在的法条 ' + id);
  for (const p of PACKAGES) assert.ok(TRAVELERS[p.id]?.who && TRAVELERS[p.id].line && TRAVELERS[p.id].look.skin, p.id + ' 缺少旅客');
  assert.equal(new Set(PACKAGES.map(p => p.id)).size, PACKAGES.length);
  for (const p of PACKAGES) {
    assert.ok(['pass', 'block'].includes(p.verdict), p.id);
    assert.ok(p.fact && p.norm && p.anchor.title && p.anchor.body, p.id + ' 缺少锚点');
    assert.ok(p.scan.length > 0, p.id);
    for (const id of p.laws) assert.ok(LAW_INDEX[id], p.id + ' 缺少法条 ' + id);
  }
  assert.ok(PACKAGES.some(p => p.verdict === 'pass'), '需要合规对照包裹');
  assert.ok(PACKAGES.some(p => p.verdict === 'block'));
  const start = { safety: 60, development: 60 };
  const bad = PACKAGES.find(p => p.verdict === 'block');
  const good = PACKAGES.find(p => p.verdict === 'pass');
  assert.deepEqual(applyDecision(start, bad, 'pass'), { correct: false, meters: { safety: 40, development: 60 } });
  assert.deepEqual(applyDecision(start, good, 'block'), { correct: false, meters: { safety: 60, development: 40 } });
  assert.deepEqual(applyDecision(start, good, 'pass').meters, { safety: 60, development: 70 });
  assert.equal(applyDecision({ safety: 95, development: 5 }, bad, 'block').meters.safety, 100);
  assert.equal(applyDecision({ safety: 10, development: 5 }, bad, 'pass').meters.safety, 0);
  assert.equal(grade(6, 6).title, '金牌审查官');
  assert.equal(grade(4, 6).title, '合格审查官');
  assert.equal(grade(0).title, '见习审查官');
});
