import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectScope } from 'vue';
import { aiName, consultResult, useLegalAI } from '../src/portal/engine/useLegalAI.js';
import { scanPolicy, SAMPLE_POLICY } from '../src/portal/engine/privacy.js';

function createClient(t) {
  const scope = effectScope();
  t.after(() => scope.stop());
  return scope.run(() => useLegalAI('consult'));
}

const response = {
  source: 'qwen', retrieval: 'semantic', name: '维修责任',
  fact: '房屋漏水', relation: '先看合同', advice: '通知房东',
  laws: ['mf712', 'fake'], tools: [{ url: 'https://example.org' }],
};

test('前端只使用本站法条与工具，不渲染来自模型的跳转链接', () => {
  const result = consultResult('租房漏水', response);
  assert.deepEqual(result.laws, ['mf712']);
  assert.equal(result.steps[3].body, response.advice);
  assert.equal(result.tools[0].path, '/popular');
  const local = consultResult('未知场景', null);
  assert.equal(local.source, 'local');
  assert.deepEqual(local.laws, []);
});

test('本地扫描的共享条款和用户画像分别指向对应条文', () => {
  const hits = scanPolicy(SAMPLE_POLICY).sentences.flatMap(item => item.hits);
  assert.equal(hits.find(h => h.tag === '向第三方提供').law, 'gb23');
  assert.equal(hits.find(h => h.tag === '用户画像').law, 'gb24b');
});

test('只访问项目 API，取消后晚到的响应不能覆盖新答案', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', (url, opts) => new Promise(resolve => requests.push({ url, opts, resolve })));
  const client = createClient(t);
  const old = client.run({ text: '第一个问题' });
  const latest = client.run({ text: '第二个问题' });
  assert.equal(requests[0].opts.signal.aborted, true);
  assert.equal(requests[1].url, '/api/ai/consult');
  assert.deepEqual(JSON.parse(requests[1].opts.body), { text: '第二个问题' });
  assert.equal(requests[1].opts.headers.Authorization, undefined);
  requests[1].resolve(Response.json(response));
  await latest;
  requests[0].resolve(Response.json({ source: 'qwen', name: '旧答案' }));
  await old;
  assert.equal(client.data.name, response.name);
  assert.equal(client.pending, false);
  client.reset();
  assert.equal(client.data, null);
});

test('切换到 DeepSeek 后识别实际来源并保留法条过滤', async t => {
  const client = createClient(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...response, source: 'deepseek' }));
  await client.run({ text: '测试' });
  assert.equal(client.data.source, 'deepseek');
  assert.equal(aiName(client.data.source), 'DeepSeek');
  assert.equal(consultResult('测试', client.data).source, 'deepseek');
  assert.deepEqual(consultResult('测试', client.data).laws, ['mf712']);
});

test('限流、服务未配置、内容核对失败和断网都有明确的提示', async t => {
  const client = createClient(t);
  const requests = [
    [429, 'RATE_LIMITED', /请求较多/],
    [503, 'AI_NOT_CONFIGURED', /未配置 AI/],
    [502, 'AI_INVALID_ANSWER', /引用核对/],
    [0, '', /连不上/],
  ];
  let reply;
  t.mock.method(globalThis, 'fetch', async () => {
    if (!reply) throw new Error('offline');
    return reply;
  });
  for (const [status, error, message] of requests) {
    reply = status && Response.json({ error }, { status });
    await client.run({ text: '测试' });
    assert.match(client.error, message);
    assert.equal(client.data, null);
    assert.equal(client.pending, false);
  }
});
