import test from 'node:test';
import assert from 'node:assert/strict';
import { ballotRows, toCsv } from '../src/portal/admin/courtExport.js';
import { CASES, COURT_CASES, COURT_QUESTIONS, FINDINGS, talkLine, majority, matchQuestion, scoreCase } from '../src/portal/data/court.js';
import { LAW_INDEX } from '../src/portal/data/laws.js';

const perfect = c => ({
  findings: Object.fromEntries(c.evidence.map(e => [e.id, e.answer])), inspected: c.evidence.map(e => e.id),
  asked: ['p-loss', 'd-ai'], stance: 'reject', flaws: c.advice.flaws.filter(f => f.right).map(f => f.id),
  liability: c.verdict.liability.answer, remedies: c.verdict.remedies.filter(r => r.right).map(r => r.id), laws: c.verdict.core,
});

test('模拟法庭：案件数据完整，证据编号与后端一致，法条都存在', () => {
  for (const c of CASES) {
    assert.deepEqual(c.evidence.map(e => e.id), COURT_CASES[c.id]);
    assert.deepEqual(c.questions.map(q => q.id), COURT_QUESTIONS[c.id], '前后端问题编号不一致');
    assert.ok(c.evidence.every(e => FINDINGS[e.answer] && e.why && e.inspect.length));
    assert.ok(c.questions.every(q => c.people[q.to] && q.reply && (!q.need || COURT_CASES[c.id].includes(q.need))));
    for (const id of [...c.verdict.laws, ...c.basis]) assert.ok(LAW_INDEX[id], '缺少法条 ' + id);
    for (const id of [...c.verdict.core, ...c.verdict.related]) assert.ok(c.verdict.laws.includes(id), id);
  }
});

test('模拟法庭：盲信 AI 或全选都得不到高分，与多数意见不同须说明理由', () => {
  for (const c of CASES) {
    const best = perfect(c);
    assert.equal(scoreCase(c, best).total, 100);
    assert.ok(scoreCase(c, { ...best, stance: 'adopt', liability: 'none', remedies: [] }).total <= 50);
    const against = { ...best, majority: 'defendant' };
    assert.equal(scoreCase(c, against).total, 95);
    assert.equal(scoreCase(c, { ...against, reason: '聊天截图是事后伪造的，不能证明同意' }).total, 100);
    assert.ok(scoreCase(c, { ...best, remedies: c.verdict.remedies.map(r => r.id), laws: c.verdict.laws, flaws: c.advice.flaws.map(f => f.id) }).total < 85);
  }
});

test('模拟法庭：没检验过的证据不能用来追问，平票没有多数意见', () => {
  const [c] = CASES;
  assert.equal(matchQuestion(c, 'defendant', '截图是伪造的吧'), null);
  assert.equal(matchQuestion(c, 'defendant', '截图是伪造的吧', ['chat']).id, 'd-chat');
  assert.equal(majority({ plaintiff: 2, defendant: 2 }), null);
  assert.equal(majority({ defendant: 3, plaintiff: 1 }), 'defendant');
});

test('多人庭审：问答按编号还原，导出的表格不会被当成公式执行', () => {
  const [c] = CASES;
  assert.equal(talkLine(c, { who: 'defendant', text: '怎么回事', id: 'd-ai' }).a, c.questions.find(q => q.id === 'd-ai').reply);
  assert.match(talkLine(c, { who: 'witness', text: '天气好吗' }).a, /答不上来/);
  const room = { code: '012345', ballots: [
    { no: 1, kind: 'verdict', target: '', value: 'plaintiff', evidence: 'chat', reason: '=1+1,"引号"', time: 0 },
    { no: 2, kind: 'finding', target: 'chat', value: 'reject', evidence: '', reason: '', time: 0 },
    { no: 2, kind: 'question', target: 'd-ai', value: 'off', evidence: '', reason: '', time: 0 },
  ] };
  const lines = toCsv(ballotRows(room, c)).split('\r\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[0].startsWith('\uFEFF"房间码"'));
  assert.ok(lines[1].includes('"支持原告"') && lines[1].includes(`"'=1+1,""引号"""`));
  assert.ok(lines[2].includes('"排除"') && lines[3].includes('"已取消"'));
});
