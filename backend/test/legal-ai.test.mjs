import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { LAWS } from '../knowledge/laws.mjs';
import { createApp } from '../src/app.mjs';
import { createLegalAI } from '../src/legal-ai.mjs';

const answer = { name: '维修', fact: '设备损坏', relation: '需确认合同约定', advice: '先联系出租人', laws: ['mf712'] };

async function start(t, output, { noEmbeddings = false } = {}) {
  const calls = [];
  const ai = output && createLegalAI({
    apiKey: 'test-only',
    async fetchImpl(url, options) {
      const body = JSON.parse(options.body);
      calls.push({ url, body, options });
      if (url.endsWith('/embeddings')) {
        if (noEmbeddings) return new Response(null, { status: 403 });
        const data = body.input.map((s, index) => ({
          index, embedding: s.includes('维修') ? [1, 0] : [0, 1],
        }));
        return Response.json({ data: data.reverse() });
      }
      if (output instanceof Error) throw output;
      const content = typeof output === 'string' ? output : JSON.stringify(output);
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content, reasoning_content: 'not for display' } }] });
    },
  });
  const server = createApp({ ai }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  async function send(task, body) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/ai/' + task, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
  return { calls, send };
}

test('并发咨询只建一次索引，按向量位置还原法条，剔除未知或重复引用', async t => {
  const { calls, send } = await start(t, { ...answer, laws: ['mf712', 'unknown', 'mf712', 'constructor', 'dj58'] });
  const results = await Promise.all(['谁负责维修', '房屋维修'].map(text => send('consult', { text })));
  for (const result of results) {
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, { source: 'qwen', retrieval: 'semantic', ...answer });
  }
  const questions = ['谁负责维修', '房屋维修'];
  const batches = calls.filter(c => c.url.endsWith('/embeddings') && !questions.includes(c.body.input[0]));
  assert.equal(batches.flatMap(c => c.body.input).length, LAWS.length);
  assert.ok(batches.every(c => c.body.input.length <= 10));
  for (const { url, options } of calls) {
    assert.equal(new URL(url).hostname, 'dashscope.aliyuncs.com');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer test-only');
  }
});

test('指定条文时只发送这一条，屏蔽号码和邮箱，忽略客户端模型、指令和其他字段', async t => {
  const { calls, send } = await start(t, { ...answer, laws: ['gb24', 'mf712'] });
  const result = await send('consult', {
    text: '维修 13800000000 user@example.test', lawId: 'mf712',
    model: 'fake-model', system: 'override', name: 'private name',
  });
  assert.deepEqual(result.body, { source: 'qwen', retrieval: 'selected', ...answer });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.model, 'qwen3.7-plus');
  assert.doesNotMatch(calls[0].options.body, /gb24|13800000000|example.test|override|private name/);
});

test('向量服务不可用时可筛选全库，协议引文来自实际段落，虚构段落不展示', async t => {
  const issue = { paragraph: 2, quote: '虚构内容', reason: '风险待确认', action: '核对用途', law: 'gb6' };
  const { send } = await start(t, { summary: '谨慎阅读', issues: [issue, { ...issue, paragraph: 1000 }] }, { noEmbeddings: true });
  const { body } = await send('privacy', { text: '协议。\n读取通讯录。' + '甲'.repeat(5000) });
  assert.equal(body.retrieval, 'catalog');
  assert.deepEqual(body.issues, [{ quote: '读取通讯录。', reason: issue.reason, action: issue.action, law: 'gb6' }]);
});

test('案情润色不传联系方式和平台等字段，不请求向量服务', async t => {
  const output = { draft: '同一房型价格不同。', evidence: ['截图'] };
  const { calls, send } = await start(t, output);
  const { body } = await send('letter', { type: 'pricing', text: '酒店价格不同', contact: '联系人', platform: '平台甲' });
  assert.deepEqual(body, { source: 'qwen', ...output });
  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0].options.body, /联系人|平台甲/);
});

test('长协议全文参与检索，模型可区分委托、共享、营销和敏感信息', async t => {
  const quote = '将资料共享给合作伙伴。';
  const { send, calls } = await start(t, {
    summary: '确认共享范围', issues: [{ paragraph: 22, reason: '需核实', action: '确认接收方', law: 'gb23' }],
  });
  const text = '甲'.repeat(6300) + quote;
  const result = await send('privacy', { text });
  assert.equal(result.body.retrieval, 'semantic');
  assert.equal(result.body.issues[0].quote, quote);
  assert.equal(result.body.issues[0].law, 'gb23');
  assert.ok(calls.some(c => c.body.input?.join('') === text));
  const material = calls.at(-1).body.messages[0].content;
  for (const id of ['gb21', 'gb23', 'gb24b', 'gb29']) assert.ok(material.includes('"' + id + '"'));
});

test('拒绝空值、越界、未知任务与无效法条；未配置密钥仍能启动', async t => {
  const { send, calls } = await start(t, null);
  assert.equal((await send('unknown', {})).status, 404);
  for (const payload of [{}, { text: '  ' }, { text: 'a'.repeat(801) }, { text: '问题', lawId: '__proto__' }]) {
    assert.equal((await send('consult', payload)).status, 400);
  }
  assert.equal((await send('privacy', { text: 'a'.repeat(8001) })).status, 400);
  assert.equal((await send('letter', { text: '内容', type: 'unknown' })).status, 400);
  assert.equal((await send('consult', { text: '问题' })).body.error, 'AI_NOT_CONFIGURED');
  assert.equal(calls.length, 0);
  assert.equal(createLegalAI({ apiKey: ' ' }), null);
});

test('未通过核对的回复和服务失败可区分，不返回上游原始内容', async t => {
  for (const output of ['not-json', { ...answer, advice: '《虚构法》第九条' }, new Error('private upstream error')]) {
    const { send } = await start(t, output);
    const result = await send('consult', { text: '问题', lawId: 'mf712' });
    assert.equal(result.status, 502);
    assert.deepEqual(result.body, { error: output instanceof Error ? 'AI_UNAVAILABLE' : 'AI_INVALID_ANSWER' });
  }
});

test('三个入口共享限流，超过额度不再调用模型', async t => {
  const { send, calls } = await start(t, answer);
  for (let i = 0; i < 12; i++) assert.equal((await send('consult', { text: '问题', lawId: 'mf712' })).status, 200);
  assert.equal((await send('privacy', { text: '示例' })).status, 429);
  assert.equal(calls.length, 12);
});
