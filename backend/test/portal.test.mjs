import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.mjs';
import { cleanActions, cleanName, mergeActions } from '../src/portal.mjs';
import { memoryStore } from './memory-store.mjs';
import { memoryPortalStore } from './memory-portal-store.mjs';

async function startPortal(t) {
  let code;
  const app = createApp({
    store: memoryStore(), portal: memoryPortalStore(), secret: randomBytes(32),
    sendMail: async (_email, sent) => { code = sent; },
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  async function call(method, path, data, token) {
    const headers = {};
    if (data) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(base + path, { method, headers, body: data && JSON.stringify(data) });
    return { status: res.status, body: await res.json() };
  }
  async function signUp(email) {
    await call('POST', '/api/auth/send-code', { email });
    const { body } = await call('POST', '/api/auth/register', { email, code, password: 'law-test-123' });
    return body.token;
  }
  return { call, signUp };
}

test('签名只接受短昵称，拒绝网址、标签和控制字符', () => {
  assert.equal(cleanName('  小 谭  '), '小 谭');
  assert.equal(cleanName('ＧＸＵ学子'), 'GXU学子');
  for (const bad of ['', '   ', 'a'.repeat(13), '<b>x</b>', 'http://x.cn', '名字\n换行', '😀', 42, null]) {
    assert.equal(cleanName(bad), null);
  }
});

test('徽章进度只保留已知频道和合法互动名，合并时取并集', () => {
  assert.deepEqual(cleanActions({ history: ['timeline', 'timeline', 'case'], ethics: [] }), { history: ['timeline', 'case'] });
  for (const bad of [null, [], { unknown: ['x'] }, { home: 'quiz' }, { home: ['Bad Name'] }, { home: Array.from({ length: 13 }, (_, i) => 'a' + i) }]) {
    assert.equal(cleanActions(bad), null);
  }
  assert.deepEqual(mergeActions({ home: ['quiz'] }, { home: ['quiz'], global: ['map'] }), { home: ['quiz'], global: ['map'] });
});

test('全站计数与公约签名墙', async t => {
  const api = await startPortal(t);
  const empty = await api.call('GET', '/api/portal/summary');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body, { counters: { lessons: 0, checks: 0, pledges: 0 }, pledges: [] });

  assert.deepEqual((await api.call('POST', '/api/portal/events', { kind: 'lessons' })).body.counters, { lessons: 1, checks: 0 });
  assert.equal((await api.call('POST', '/api/portal/events', { kind: 'admin' })).status, 400);

  const signed = await api.call('POST', '/api/portal/pledges', { name: '广西大学 AI 学子' });
  assert.equal(signed.status, 201);
  assert.equal(signed.body.counters.pledges, 1);
  assert.equal(signed.body.pledges[0].name, '广西大学 AI 学子');
  assert.equal((await api.call('POST', '/api/portal/pledges', { name: '<script>' })).status, 400);
});

test('徽章进度需要登录，并在多台设备之间合并', async t => {
  const api = await startPortal(t);
  assert.equal((await api.call('GET', '/api/portal/progress')).status, 401);
  assert.equal((await api.call('PUT', '/api/portal/progress', { actions: {} }, 'x'.repeat(43))).status, 401);

  const token = await api.signUp('student@example.edu');
  assert.deepEqual((await api.call('GET', '/api/portal/progress', null, token)).body, { actions: {} });
  await api.call('PUT', '/api/portal/progress', { actions: { home: ['quiz'] } }, token);
  const second = await api.call('PUT', '/api/portal/progress', { actions: { history: ['case'] } }, token);
  assert.deepEqual(second.body.actions, { home: ['quiz'], history: ['case'] });
  assert.equal((await api.call('PUT', '/api/portal/progress', { actions: { home: ['DROP TABLE'] } }, token)).status, 400);

  // 另一个账号看不到别人的进度。
  const other = await api.signUp('teacher@example.edu');
  assert.deepEqual((await api.call('GET', '/api/portal/progress', null, other)).body, { actions: {} });
});

test('未配置门户存储时不提供门户接口', async t => {
  const app = createApp({ store: memoryStore(), secret: randomBytes(32), sendMail: async () => {} });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/portal/summary');
  assert.equal(res.status, 404);
});
