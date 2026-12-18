import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { aiConfig } from '../src/ai-config.mjs';
import { contentStore } from '../src/content-store.mjs';
import { contentJobs } from '../src/content-jobs.mjs';
import { memoryContent } from './memory-content.mjs';
import { memoryStore } from './memory-store.mjs';
import { startApi } from './http.mjs';
import { createContentAI } from '../src/content-ai.mjs';
import { SITES } from '../src/content.mjs';

const bailian = 'sk-test-bailian-only-8642';
const deepseek = 'sk-test-deepseek-only-9753';
const prompt = { name: '租赁', fact: '设备损坏', relation: '查看租赁合同', advice: '通知出租人', laws: ['mf712'] };
const direct = { version: 0, provider: 'deepseek', model: 'deepseek-flash', apiKey: deepseek };
const viaBailian = { version: 0, provider: 'deepseek-bailian', model: 'deepseek-v4.1-flash' };

function fixture(t, extra = {}) {
  const pool = memoryContent();
  const calls = [];
  const options = { pool, secret: randomBytes(32), env: { DASHSCOPE_API_KEY: bailian },
    async fetchImpl(url, init) {
      const body = JSON.parse(init.body);
      calls.push({ url, body, auth: init.headers.Authorization });
      assert.equal(init.redirect, 'error');
      if (init.headers.Authorization.includes('broken')) return new Response('private', { status: 401 });
      if (url === 'https://api.deepseek.com/v1/tools/search') {
        const host = body.query.match(/site:([\w.]+)/)[1];
        return Response.json({ results: [{ url: 'https://' + host + '/article.html',
          date: '2026-12-17T16:01:00Z', site_name: null, title: '官网公告', summary: '测试摘要' }] });
      }
      if (body.parameters?.enable_search) {
        const choice = { finish_reason: 'stop', message: { content: JSON.stringify({ items: [
          { sourceIndex: 1, date: '2026-12-17', brief: '公告摘要' },
        ] }) } };
        return Response.json({ output: { choices: [choice], search_info: {
          search_results: [{ index: 1, title: '公告', url: 'https://www.gov.cn/demo.html' }],
        } } });
      }
      const output = body.messages.length === 1 ? { ok: true } :
        body.messages[1].content.includes('sourceIndex') ? { items: [{
          sourceIndex: 1, date: '2026-12-18', brief: '简讯', law: '测试条例', article: '第一条', text: '测试要点',
        }] } : prompt;
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(output) } }] });
    }, ...extra };
  const runtime = aiConfig(options);
  const now = () => Date.parse('2026-12-18T04:00:00Z');
  const content = contentStore(pool, now);
  const jobs = contentJobs({ pool, runtime, now });
  t.after(async () => { await jobs.stop(); pool.end(); });
  return { runtime, options, jobs, content, calls, pool };
}

test('仅管理员可读写，测试不落库，密钥加密后重启可用，切换即时生效且不跨平台发送密钥', async t => {
  const { runtime, options, jobs, content, calls, pool } = fixture(t);
  const admin = 'admin@example.test';
  let code;
  const api = await startApi(t, memoryStore(), async (_, n) => { code = n; },
    { adminEmails: admin, runtime, content, jobs });
  async function register(email) {
    await api.send(email);
    return (await api.register(email, code, 'Test-password')).body.token;
  }
  const token = await register(admin);
  const user = await register('user@example.test');
  const request = (path, method = 'GET', data, who = token) => api.request('../' + path, {
    method, headers: { authorization: 'Bearer ' + who, 'content-type': 'application/json' }, body: JSON.stringify(data),
  });
  const path = 'admin/ai-config';
  for (const [method, url] of [['GET', path], ['PATCH', path], ['POST', path + '/test']]) {
    assert.equal((await request(url, method, method === 'GET' ? undefined : direct, '')).status, 401);
    assert.equal((await request(url, method, method === 'GET' ? undefined : direct, user)).status, 403);
  }
  assert.equal(calls.length, 0);
  const first = (await request(path)).body;
  assert.equal(first.providers[0].masked, '•••• 8642');
  assert.equal(first.providers[2].source, 'none');
  assert.equal((await request(path + '/test', 'POST', direct)).status, 200);
  assert.equal((await runtime.get()).version, 0);
  const saved = await request(path, 'PATCH', direct);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.version, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.deepseek.com/chat/completions');
  assert.equal(calls[0].auth, 'Bearer ' + deepseek);
  assert.equal((await request('portal/content')).body.aiSource, 'deepseek');
  const answer = await request('ai/consult', 'POST', { text: '租房维修怎么办' });
  assert.equal(answer.body.source, 'deepseek');
  assert.equal(answer.body.retrieval, 'catalog');
  assert.equal(calls.length, 2);
  assert.equal((await request('admin/settings')).body.searchSupported, true);
  assert.equal(saved.body.providers.find(p => p.id === 'deepseek').search, true);
  const refresh = await request('admin/modules/laws/refresh', 'POST', {});
  assert.equal(refresh.status, 202);
  await jobs.wake();
  assert.equal((await jobs.get(refresh.body.job.id)).added, 1);
  const law = (await content.items({ module: 'laws', limit: 1, offset: 0 })).items[0];
  assert.equal(law.status, 'pending');
  assert.equal(law.data.verbatim, false);
  assert.equal(law.data.date, '2026-12-18');
  const restart = aiConfig(options);
  assert.equal((await restart.get()).providers[2].masked, '•••• 9753');
  const [rows] = await pool.query('SELECT * FROM ai_config');
  const snapshot = JSON.stringify([first, saved, rows, (await request('admin/settings')).body, (await request('portal/content')).body]);
  for (const secret of [deepseek, bailian]) assert.ok(!snapshot.includes(secret));
  assert.ok(!JSON.stringify(saved).includes(rows[0].encrypted_keys));
  const other = aiConfig({ ...options, secret: randomBytes(32) });
  assert.equal((await other.get()).providers[2].source, 'unreadable');
  assert.equal((await other.current()).ai, null);
  const next = await request(path, 'PATCH', { ...viaBailian, version: 1 });
  assert.equal(next.status, 200);
  assert.equal(calls.at(-1).auth, 'Bearer ' + bailian);
  assert.equal((await restart.current()).search, true);
  await runtime.save({ ...direct, version: 2, apiKey: '' }, '1');
  assert.equal(calls.at(-1).auth, 'Bearer ' + deepseek);
});

test('无效平台、过期版本、伪造地址和密钥串用被拒绝，验证失败保留原配置', async t => {
  const { runtime, calls, content } = fixture(t);
  for (const data of [{ provider: '__proto__' }, { provider: ['qwen'] }, { model: 'qwen3.7-plus' },
    { baseURL: 'https://example.test' }, { version: 9 }, { apiKey: bailian }, { apiKey: '' }, { apiKey: 'bad' }]) {
    await assert.rejects(runtime.save({ ...direct, ...data }, '1'));
  }
  assert.equal(calls.length, 0);
  await assert.rejects(runtime.save({ ...direct, apiKey: 'sk-broken-for-testing' }, '1'), { code: 'PROVIDER_AUTH_FAILED' });
  assert.equal((await runtime.get()).version, 0);
  assert.equal((await runtime.current()).source, 'qwen');
  await content.updateSettings({ version: 1, aiEnabled: false }, null, '1');
  await assert.rejects(runtime.test(direct), { code: 'AI_DISABLED' });
  assert.equal((await runtime.save(direct, '1')).verified, false);
  assert.equal(calls.length, 1);
});

test('百炼 DeepSeek 两类模型使用对应的原生搜索接口并核对来源，支持更换和恢复密钥', async t => {
  const { runtime, calls } = fixture(t);
  const newKey = 'sk-test-rotated-key-1234';
  for (const [version, model, endpoint] of [[0, viaBailian.model, 'multimodal-generation'], [1, 'deepseek-v4-pro', 'text-generation']]) {
    const config = await runtime.save({ ...viaBailian, version, model, apiKey: version ? '' : newKey }, '1');
    assert.equal(config.providers[0].masked, '•••• 1234');
    assert.equal(config.providers[2].source, 'none');
    const client = await runtime.current();
    const items = await client.generate({ module: 'domestic', day: '2026-12-18' });
    assert.equal(items[0].title, '公告');
    assert.ok(calls.at(-1).url.endsWith('/' + endpoint + '/generation'));
    assert.equal(calls.at(-1).auth, 'Bearer ' + newKey);
    assert.equal(calls.at(-1).body.parameters.search_options.enable_source, true);
  }
  const result = await runtime.save({ provider: 'qwen', model: 'qwen3.7-plus', restore: true, version: 2 }, '1');
  assert.equal(result.providers[0].source, 'environment');
  assert.equal(calls.at(-1).auth, 'Bearer ' + bailian);
});

test('DeepSeek 官方的四类资讯与法规每日各搜索一次，换平台不重复采集', async t => {
  const { content, runtime, jobs, calls } = fixture(t);
  let version = 1;
  for (const module of Object.keys(SITES)) {
    await content.updateSettings({ version: version++, autoEnabled: true }, module, '1');
  }
  await runtime.save(direct, '1');
  await jobs.wake();
  await jobs.wake();
  const log = await jobs.list({ offset: 0, limit: 20 });
  assert.equal(log.total, 5);
  assert.ok(log.items.every(j => j.state === 'succeeded' && j.added === 1));
  assert.equal((await content.items({ status: 'pending', limit: 10, offset: 0 })).total, 5);
  const searches = calls.filter(c => c.url.endsWith('/v1/tools/search'));
  assert.equal(searches.length, 5);
  assert.ok(calls.every(c => c.auth === 'Bearer ' + deepseek));
  for (const [module, domains] of Object.entries(SITES)) {
    const query = searches.find(c => c.body.query.match(/site:([\w.]+)/)?.[1] === domains[0]).body.query;
    assert.ok(query.includes(domains.map(d => 'site:' + d).join(' OR ')));
    assert.ok(query.includes(module === 'laws' ? 'after:2026-11-17' : 'after:2026-12-10'));
  }
  await runtime.save({ ...viaBailian, version: 1 }, '1');
  await jobs.schedule();
  assert.equal((await jobs.list({ offset: 0, limit: 20 })).total, 5);
});

test('官方 Pro 只收到已核验且去重的摘要，拒绝模型编造的来源和日期，空搜索不再调用模型', async () => {
  const hit = { date: '2026-12-17T16:01:00+00:00', url: 'https://www.gov.cn/news/1', title: '原始标题', snippet: '有效材料' };
  const bad = [{ date: null }, { date: '2025-01-01T08:00:00Z' }, { date: '2026-12-19T00:00:00Z' },
    { url: 'https://www.gov.cn.fake.example/x' }].map(change => ({ ...hit, snippet: '不应发送', ...change }));
  let results = [...bad, hit, { ...hit, url: hit.url + '#fragment', snippet: '不应发送' }];
  let chats = 0;
  const generate = createContentAI({ ...direct, model: 'deepseek-v4-pro', async fetchImpl(url, init) {
    assert.equal(init.headers.Authorization, 'Bearer ' + deepseek);
    if (url.endsWith('/v1/tools/search')) return Response.json({ results });
    chats++;
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(JSON.parse(init.body).model, 'deepseek-v4-pro');
    assert.match(init.body, /有效材料/);
    assert.doesNotMatch(init.body, /不应发送/);
    const valid = { date: '2026-12-18', sourceIndex: 1, brief: '简讯', title: '假标题', source: 'https://fake.example' };
    const content = JSON.stringify({ items: [valid, { ...valid, sourceIndex: 2 }, { ...valid, date: '2026-12-17' }] });
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] });
  } });
  const context = { module: 'domestic', day: '2026-12-18' };
  const articles = await generate(context);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].source, hit.url);
  assert.equal(articles[0].title, hit.title);
  results = bad;
  await assert.rejects(generate(context), { code: 'NO_VERIFIED_SOURCES' });
  results = [];
  await assert.rejects(generate(context), { code: 'NO_VERIFIED_SOURCES' });
  assert.equal(chats, 1);
});

test('演示模式不能提交密钥或调用付费模型', async t => {
  const { runtime, calls } = fixture(t, { demo: true, env: {} });
  await assert.rejects(runtime.save(direct, '1'), { code: 'DEMO_NO_KEYS' });
  assert.equal((await runtime.test(viaBailian)).demo, true);
  assert.equal((await runtime.save(viaBailian, '1')).provider, viaBailian.provider);
  assert.equal((await runtime.current()).ai, null);
  assert.equal(calls.length, 0);
});
