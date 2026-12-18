import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.mjs';
import { cleanResult, cleanView, firstView } from '../src/court-rooms.mjs';
import { memoryPortalStore } from './memory-portal-store.mjs';
import { memoryStore } from './memory-store.mjs';

const CASE = 'voice-clone';

// 每次启动都是新的 Node 服务，可共用同一个存储，用来模拟后端重启
async function start(t, portal) {
  const app = createApp({ store: memoryStore(), sendMail: async () => {}, secret: Buffer.alloc(32), portal });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/portal/court/rooms';
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    app.locals.closeStreams();
    await new Promise(resolve => server.close(resolve));
  };
  t.after(stop);
  const call = async (method, path = '', data, token) => {
    const res = await fetch(base + path, {
      method, body: data && JSON.stringify(data),
      headers: { ...(data && { 'Content-Type': 'application/json' }), ...(token && { 'X-Room-Token': token }) },
    });
    return { status: res.status, body: await res.json() };
  };
  // 持续读取推送，wait 返回第一个满足条件的状态
  const listen = async (code, no) => {
    const res = await fetch(base + '/' + code + '/events?no=' + no);
    assert.equal(res.status, 200);
    const states = [];
    const waiters = new Set();
    void (async () => {
      let buffer = '';
      for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk;
        for (let i = buffer.indexOf('\n\n'); i >= 0; i = buffer.indexOf('\n\n')) {
          const line = buffer.slice(0, i).split('\n').find(l => l.startsWith('data: '));
          buffer = buffer.slice(i + 2);
          if (line) { states.push(JSON.parse(line.slice(6))); for (const check of waiters) check(); }
        }
      }
    })().catch(() => {});
    return match => new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiters.delete(check); reject(new Error('没有等到推送 ' + match)); }, 3000);
      function check() {
        const found = states.find(match);
        if (!found) return;
        clearTimeout(timer); waiters.delete(check); resolve(found);
      }
      waiters.add(check); check();
    });
  };
  return { call, listen, stop };
}

const view = extra => ({ ...firstView(CASE), ...extra });

test('多人房间：同步进度、实时投票、揭晓前保密、记录入库', async t => {
  const portal = memoryPortalStore();
  const api = await start(t, portal);
  assert.equal((await api.call('POST', '', { caseId: 'toString' })).status, 404);
  const { code, token: host, state } = (await api.call('POST', '', { caseId: CASE })).body;
  assert.match(code, /^\d{6}$/);
  assert.equal(state.view.step, 'lobby');
  assert.equal((await api.call('POST', '/000000x/join', {})).status, 404);

  const a = (await api.call('POST', `/${code}/join`, {})).body;
  const b = (await api.call('POST', `/${code}/join`, {})).body;
  assert.deepEqual([a.no, b.no], [1, 2]);
  const next = await api.listen(code, 1);
  assert.equal((await next(s => s.online === 1)).joined, 2);

  // 只有审判长能推进
  assert.equal((await api.call('PUT', `/${code}/view`, view({ step: 'evidence' }), a.token)).status, 403);
  assert.equal((await api.call('PUT', `/${code}/view`, view({ step: 'evidence', evidence: 'chat' }), host)).status, 200);
  await next(s => s.view.evidence === 'chat');

  // 证据表态：审判长认定前只看到人数
  const ballot = (data, who) => api.call('POST', `/${code}/ballot`, data, who.token);
  assert.equal((await ballot({ kind: 'finding', target: 'chat', value: 'reject' }, a)).status, 200);
  assert.equal((await ballot({ kind: 'finding', target: 'chat', value: 'accept' }, b)).status, 200);
  assert.equal((await ballot({ kind: 'finding', target: 'drive', value: 'accept' }, b)).status, 409, '只能对当前证据表态');
  assert.equal((await next(s => s.findings.chat?.total === 2)).findings.chat.values, undefined);
  await api.call('PUT', `/${code}/view`, view({ step: 'evidence', evidence: 'chat', findings: { chat: 'reject' } }), host);
  assert.deepEqual((await next(s => s.findings.chat?.values)).findings.chat.values, { accept: 1, doubt: 0, reject: 1 });
  assert.equal((await ballot({ kind: 'finding', target: 'chat', value: 'doubt' }, a)).status, 409, '揭晓后不能改');

  // 提问支持数
  await api.call('PUT', `/${code}/view`, view({ step: 'ask' }), host);
  await ballot({ kind: 'question', target: 'd-ai', value: 'up' }, a);
  await ballot({ kind: 'question', target: 'd-ai', value: 'up' }, b);
  await ballot({ kind: 'question', target: 'd-ai', value: 'off' }, b);
  await next(s => s.questions['d-ai'] === 1 && s.view.step === 'ask');

  // 最终投票
  const vote = { kind: 'verdict', value: 'plaintiff', evidence: 'chat', reason: '截图是伪造的，不能采信' };
  assert.equal((await ballot(vote, a)).status, 409, '没有开始不能投');
  assert.equal((await api.call('POST', `/${code}/vote`, { action: 'open', seconds: 60 }, host)).status, 409, '没到评议步骤不能开始');
  await api.call('PUT', `/${code}/view`, view({ step: 'vote' }), host);
  assert.equal((await api.call('POST', `/${code}/vote`, { action: 'open', seconds: 60 }, host)).status, 200);
  assert.equal((await ballot({ ...vote, reason: '看 https://x.cn' }, a)).status, 400);
  assert.equal((await ballot({ ...vote, value: 'defendant' }, a)).status, 200);
  assert.equal((await ballot(vote, a)).status, 200, '结束前可以改票');
  assert.equal((await ballot({ ...vote, value: 'unsure', reason: undefined }, b)).status, 200);
  const open = await next(s => s.verdict.total === 2);
  assert.deepEqual([open.verdict.status, open.verdict.sides, open.verdict.evidence], ['open', null, null]);
  assert.ok(open.verdict.leftMs > 50_000);
  assert.equal((await api.call('GET', `/${code}/reasons`, null, host)).status, 409, '投票中审判长也看不到');
  await api.call('POST', `/${code}/vote`, { action: 'close' }, host);
  const closed = await next(s => s.verdict.status === 'closed');
  assert.deepEqual(closed.verdict.sides, { plaintiff: 1, defendant: 0, unsure: 1 });
  assert.deepEqual(closed.verdict.reasons, [], '理由要审判长展示才公开');
  assert.equal((await api.call('GET', `/${code}/reasons`, null, a.token)).status, 403);
  assert.equal((await api.call('GET', `/${code}/reasons`, null, host)).body.items[0].text, vote.reason);
  await api.call('POST', `/${code}/reasons/1`, { shown: true }, host);
  await next(s => s.verdict.reasons[0]?.text === vote.reason);

  // 重启后从存储恢复，评议员凭令牌找回编号和选票
  await api.stop();
  const again = await start(t, portal);
  const back = (await again.call('POST', `/${code}/join`, {}, a.token)).body;
  assert.equal(back.no, 1);
  assert.equal(back.mine.find(m => m.kind === 'verdict').value, 'plaintiff');
  assert.equal(back.state.verdict.sides.plaintiff, 1);

  const result = { liability: 'infringe', stance: 'reject', remedies: ['stop'], laws: ['mf1023'], flaws: [], score: 92, reason: '证据充分' };
  const later = await again.listen(code, 1);
  const findings = { drive: 'accept', report: 'accept', chat: 'reject', contract: 'accept', comments: 'doubt', loss: 'doubt' };
  await again.call('PUT', `/${code}/view`, view({ step: 'rule', findings, asked: ['d-ai'] }), host);
  assert.equal((await again.call('POST', `/${code}/result`, result, host)).status, 200);
  const finalScore = (await later(s => s.result)).result.score;
  assert.notEqual(finalScore, 92, '服务端根据庭审记录评分，不接受客户端自报分数');
  assert.ok(finalScore > 0 && finalScore < 100);
  assert.equal((await again.call('POST', `/${code}/end`, {}, host)).status, 200);
  await later(s => s.ended);
  assert.equal((await again.call('POST', `/${code}/join`, {})).status, 404);

  const list = await portal.rooms.listRooms({ limit: 20, offset: 0 });
  assert.deepEqual([list.total, list.items[0].members, list.items[0].votes, list.items[0].result.score], [1, 2, 2, finalScore]);
  const record = await portal.rooms.getRoom(list.items[0].id);
  assert.equal(record.ballots.length, 6);
  assert.ok(!JSON.stringify(record).includes('igest'), '记录不包含令牌摘要');
});

test('庭审进度与判决的校验', () => {
  const prev = firstView(CASE);
  const line = { n: 0, who: 'defendant', text: '截图是真的吗', id: null };
  const first = cleanView(CASE, view({ step: 'ask', talk: [line] }), prev);
  assert.deepEqual(first.talk, [{ who: 'defendant', text: '截图是真的吗', id: null }]);
  assert.equal(cleanView(CASE, view({ step: 'ask', talk: [{ ...line, n: 1 }] }), first).talk.length, 2, '按序号追加');
  for (const bad of [{ step: 'x' }, { evidence: 'nope' }, { heard: 4 }, { acts: ['chat:x'] }, { findings: { chat: 'yes' } }, { asked: ['zz'] },
    { who: 'judge' }, { talk: [{ ...line, n: 5 }] }, { talk: [{ ...line, text: 'a\nb' }] }, { talk: [{ ...line, text: '字'.repeat(81) }] }]) {
    assert.equal(cleanView(CASE, view(bad), prev), null, JSON.stringify(bad));
  }
  const good = { liability: 'none', stance: 'adopt', remedies: [], laws: ['mf995'], flaws: [], score: 27, reason: '' };
  assert.ok(cleanResult(good));
  for (const bad of [{ liability: '<b>' }, { score: 101 }, { laws: 'mf995' }, { reason: '字'.repeat(301) }]) assert.equal(cleanResult({ ...good, ...bad }), null);
});
