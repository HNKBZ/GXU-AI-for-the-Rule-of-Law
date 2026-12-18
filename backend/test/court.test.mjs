import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanReason, parseOpinion } from '../src/court.mjs';
import { memoryPortalStore } from './memory-portal-store.mjs';
import { memoryContent } from './memory-content.mjs';
import { memoryStore } from './memory-store.mjs';
import { contentStore } from '../src/content-store.mjs';
import { startApi } from './http.mjs';

const PATH = '/api/portal/court/voice-clone/opinions';

test('评议理由限制长度，拒绝网址、标签和联系方式', () => {
  assert.equal(cleanReason(undefined), '');
  assert.equal(cleanReason('  合同只写了\u3000唱两场 '), '合同只写了 唱两场');
  assert.equal(cleanReason('截图是伪造的，不能采信'), '截图是伪造的，不能采信', '保留中文标点');
  for (const bad of ['打 １３８００００１１１１', 'a'.repeat(81), '<b>x</b>', '看 https://x.cn', 'a@b.cn', '打 13800001111', '换\n行', 42]) {
    assert.equal(cleanReason(bad), null, String(bad));
  }
  assert.equal(parseOpinion('toString', { side: 'plaintiff', evidence: 'drive' }).status, 404);
  assert.equal(parseOpinion('voice-clone', { side: 'plaintiff', evidence: 'nope' }).status, 400);
  assert.equal(parseOpinion('voice-clone', { side: 'plaintiff', evidence: 'drive' }).opinion.status, 'none');
});

test('投票立即计入，理由经管理员审核后才公开', async t => {
  const codes = new Map();
  const portal = memoryPortalStore();
  const api = await startApi(t, memoryStore(), async (email, code) => codes.set(email, code), {
    portal, content: contentStore(memoryContent()), jobs: { configured: false }, adminEmails: 'admin@example.test',
  });
  const call = async (method, path, data, token) => {
    const res = await api.request(new URL(path, 'http://x').pathname.replace(/^\/api\//, '../') + (path.includes('?') ? '?' + path.split('?')[1] : ''), {
      method, body: data && JSON.stringify(data),
      headers: { ...(data && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
    });
    return res;
  };
  const signUp = async email => {
    await api.send(email);
    return (await api.register(email, codes.get(email), 'law-test-123')).body.token;
  };

  const first = await call('POST', PATH, { side: 'plaintiff', evidence: 'drive', reason: '没有授权就不能训练' });
  assert.equal(first.status, 201);
  assert.deepEqual(first.body, { total: 1, sides: { plaintiff: 1, defendant: 0, unsure: 0 }, evidence: { drive: 1 }, reasons: [] });
  assert.equal((await call('POST', PATH, { side: 'unsure', evidence: 'loss' })).body.total, 2);
  assert.equal((await call('POST', PATH, { side: 'judge', evidence: 'drive' })).status, 400);
  assert.equal((await call('POST', PATH, { side: 'plaintiff', evidence: 'drive', reason: 'http://x.cn' })).body.error, 'INVALID_REASON');
  assert.equal((await call('GET', '/api/portal/court/none/opinions')).status, 404);

  const list = '/api/admin/court/opinions?status=pending';
  assert.equal((await call('GET', list)).status, 401);
  assert.equal((await call('GET', list, null, await signUp('student@example.test'))).status, 403);
  const admin = await signUp('admin@example.test');
  const pending = (await call('GET', list, null, admin)).body;
  assert.equal(pending.total, 1);
  assert.equal(pending.items[0].reason, '没有授权就不能训练');
  const review = id => '/api/admin/court/opinions/' + id + '/review';
  assert.equal((await call('POST', review(pending.items[0].id), { action: 'publish' }, admin)).status, 400);
  assert.equal((await call('POST', review(99), { action: 'approve' }, admin)).status, 404);
  assert.equal((await call('POST', review(2), { action: 'approve' }, admin)).status, 404, '没有理由的投票不需要审核');
  assert.equal((await call('POST', review(pending.items[0].id), { action: 'approve' }, admin)).status, 200);
  const open = (await call('GET', PATH)).body;
  assert.deepEqual(open.reasons.map(r => r.text), ['没有授权就不能训练']);
  await call('POST', review(pending.items[0].id), { action: 'reject' }, admin);
  const closed = (await call('GET', PATH)).body;
  assert.deepEqual([closed.total, closed.reasons.length], [2, 0]);
});
