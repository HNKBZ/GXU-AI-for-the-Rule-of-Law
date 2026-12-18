import test from 'node:test';
import assert from 'node:assert/strict';
import { contentStore } from '../src/content-store.mjs';
import { contentJobs } from '../src/content-jobs.mjs';
import { createContentAI } from '../src/content-ai.mjs';
import { LAWS } from '../knowledge/laws.mjs';
import { startApi } from './http.mjs';
import { article, publishingFlow } from './content-flow.mjs';
import { memoryStore } from './memory-store.mjs';
import { memoryContent } from './memory-content.mjs';
import { hashPassword } from '../src/password.mjs';

const initial = Date.parse('2026-12-17T01:00Z');
const email = 'admin@example.test';
const password = 'test-only-password';
function setup(t, generate) {
  let time = initial;
  const now = () => time;
  const pool = memoryContent();
  const jobs = contentJobs({ pool, now, generate });
  t.after(async () => { await jobs.stop(); pool.end(); });
  return { pool, content: contentStore(pool, now), jobs, advance(ms) { time += ms; } };
}

async function http(t, generate, ai = null) {
  const ctx = setup(t, generate);
  let code;
  const api = await startApi(t, memoryStore(), async (_, value) => { code = value; },
    { ...ctx, ai, adminEmails: ' ADMIN@EXAMPLE.TEST , editor@example.test' });
  async function register(address) {
    await api.send(address);
    const result = await api.register(address, code, password);
    assert.equal(result.status, 201);
    return result.body;
  }
  const admin = await register(email);
  async function call(path, method = 'GET', body, token = admin.token, status = 200) {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    const result = await api.request('../' + path, { method, headers, body: JSON.stringify(body) });
    assert.equal(result.status, status, path + ' ' + JSON.stringify(result.body.error));
    return result.body;
  }
  return { ...ctx, api, register, admin, call };
}

test('本地预置的管理员重启后可登录，不可覆盖注册，不返回密码哈希', async t => {
  const hash = await hashPassword(password);
  for (let i = 0; i < 2; i++) {
    const store = memoryStore(Date.now, { email, hash });
    const api = await startApi(t, store, () => assert.fail('预置账号无需验证码'), {
      ...setup(t), adminEmails: email,
    });
    assert.equal((await api.send(email)).status, 200);
    const login = await api.login(email, password);
    assert.equal(login.status, 200);
    const headers = { authorization: 'Bearer ' + login.body.token };
    assert.equal((await api.request('../admin/me', { headers })).body.role, 'admin');
    const result = await api.request('../admin/users', { headers });
    assert.equal(result.body.total, 1);
    assert.ok(!JSON.stringify(result.body).includes(hash));
  }
});

test('北京时间调度，重复领取、发布冲突、故障保留上版和限额', async t => {
  await publishingFlow(setup(t).pool);
});

test('后台仅限指定邮箱，管理员受保护，禁用、撤销和解禁均不泄露密码', async t => {
  const { call, api, admin, register } = await http(t);
  const student = await register('student@example.test');
  await call('admin/settings', 'GET', undefined, null, 401);
  await call('admin/news/sync', 'POST', { category: 'ai' }, student.token, 403);
  assert.equal((await call('admin/me')).user.id, admin.user.id);
  assert.equal((await call('admin/overview')).users, 2);
  const users = await call('admin/users?email=ADMIN@example.test');
  assert.equal(users.total, 1);
  assert.equal(users.items[0].isAdmin, true);
  assert.doesNotMatch(JSON.stringify(users), /password|hash|token/i);
  await call('admin/users/' + admin.user.id, 'PATCH', { disabled: true }, undefined, 403);
  const target = 'admin/users/' + student.user.id;
  await call(target + '/revoke-sessions', 'POST', {});
  assert.equal((await api.me(student.token)).status, 401);
  const login = await api.login(student.user.email, password);
  assert.equal(login.status, 200);
  await call(target, 'PATCH', { disabled: true });
  assert.equal((await api.me(login.body.token)).status, 401);
  assert.equal((await api.login(student.user.email, password)).status, 401);
  await call(target, 'PATCH', { disabled: false });
  assert.equal((await api.me(login.body.token)).status, 401);
  assert.equal((await api.login(student.user.email, password)).status, 200);
  await call('admin/users?pageSize=101', 'GET', undefined, undefined, 400);
});

test('公开端只看已发布内容，编辑或驳回保留上版，撤下回到内置内容', async t => {
  const { call } = await http(t);
  const view = () => call('portal/content', 'GET', undefined, null);
  const first = await view();
  assert.equal(first.news.length, 12);
  assert.equal(first.laws.length, LAWS.length);
  assert.ok(first.news.every(n => n.views === 0 && n.heat === 0));
  assert.equal(first.features.consult, false);
  assert.equal(first.quiz.q, (await call('quiz/today')).item.q);
  await call('admin/modules/domestic/refresh', 'POST', {}, undefined, 503);
  const settings = (await call('admin/settings')).settings;
  await call('admin/modules/domestic', 'PATCH', { version: settings.version, source: 'published' });
  await call('admin/settings', 'PATCH', { version: settings.version, aiEnabled: false }, undefined, 409);
  const create = (data, status) => call('admin/content', 'POST', { module: 'domestic', data }, undefined, status);
  for (const bad of [{ source: 'https://www.gov.cn.bad.example/a' }, { source: 'javascript:alert(1)' },
    { source: 'https://www.gov.cn@bad.example/a' }, { date: '2027-01-01' }, { title: '<script>' },
    { laws: ['unknown'] }]) await create({ ...article, ...bad }, 400);
  const { item } = await create(article, 201);
  await create(article, 409);
  assert.equal(item.status, 'pending');
  assert.equal((await view()).sources.domestic.source, 'builtin');
  const path = 'admin/content/' + item.id;
  const news = 'news/' + item.id;
  await call(news, 'GET', undefined, null, 404);
  await call(news + '/view', 'POST', {}, null, 404);
  const approve = await call(path + '/review', 'POST', { version: item.version, action: 'approve' });
  assert.equal((await call('news?category=domestic')).total, 1);
  const edit = await call(path, 'PATCH', { version: approve.item.version, data: { brief: '待复核文字' } });
  assert.equal((await call(news)).item.brief, article.brief);
  await call(path + '/review', 'POST', { version: item.version, action: 'approve' }, undefined, 409);
  const reject = await call(path + '/review', 'POST', { version: edit.item.version, action: 'reject', note: '测试内部备注' });
  assert.doesNotMatch(JSON.stringify(await view()), /内部备注|待复核文字|reviewer|editor/);
  assert.equal((await call(news + '/view', 'POST', {}, null)).views, 1);
  assert.equal((await call('news/hot')).items[0].id, item.id);
  await call(path + '/review', 'POST', { version: reject.item.version, action: 'unpublish' });
  assert.equal((await view()).sources.domestic.source, 'builtin');
  await call(news, 'GET', undefined, null, 404);
});

test('手动任务返回 202，自动刷新默认关闭，解读需单独开启，超过上限不调用模型', async t => {
  let calls = 0;
  const { jobs, call, advance } = await http(t, async ({ item }) => {
    calls++;
    return item ? [{ ...item.data, comment: '解读草稿' }] : [article];
  });
  await call('portal/content');
  assert.equal(calls, 0);
  const { job } = await call('admin/news/sync', 'POST', { category: 'domestic' }, undefined, 202);
  await jobs.wake();
  assert.equal((await call('admin/jobs/' + job.id)).job.state, 'succeeded');
  assert.equal((await call('admin/jobs?module=domestic')).total, 1);
  await call('admin/modules/domestic/refresh', 'POST', {}, undefined, 409);
  const [draft] = (await call('admin/content?module=domestic&status=pending&jobId=' + job.id)).items;
  assert.equal(draft.jobId, job.id);
  assert.equal((await call('admin/content?jobId=' + '0'.repeat(36))).total, 0);
  const path = 'admin/content/' + draft.id;
  advance(61000);
  await call(path + '/explain', 'POST', { version: draft.version }, undefined, 403);
  await call('admin/settings', 'PATCH', { version: 1, explainEnabled: true, dailyLimit: 2 });
  await call(path + '/explain', 'POST', { version: draft.version }, undefined, 202);
  await jobs.wake();
  assert.equal((await call(path)).item.data.comment, '解读草稿');
  await call('admin/modules/ai/refresh', 'POST', {}, undefined, 429);
  assert.equal(calls, 2);
});

test('审核后的法条可用于题目和咨询，助手独立限额，关闭总开关立即停止调用', async t => {
  const inputs = [];
  const { call } = await http(t, async () => [], async (task, input, signal, laws) => {
    inputs.push(task);
    return { reference: laws.find(law => law.id === input.lawId) };
  });
  const law = { law: '测试条文', article: '第一条', text: '仅作测试', date: article.date, source: article.source };
  async function publish(module, data, version) {
    await call('admin/modules/' + module, 'PATCH', { version, source: 'published' });
    const { item } = await call('admin/content', 'POST', { module, data }, undefined, 201);
    await call('admin/content/' + item.id + '/review', 'POST', { action: 'approve', version: item.version });
    return item.id;
  }
  const lawId = await publish('laws', law, 1);
  assert.equal((await call('laws')).total, LAWS.length + 1);
  const quiz = { q: '测试题', options: ['正确', '错误'], answer: 0, law: lawId };
  const quizId = await publish('quiz', quiz, 2);
  assert.equal((await call('quiz/today')).item.id, quizId);
  const text = '测试问题';
  await call('ai/privacy', 'POST', { text }, null, 403);
  await call('admin/settings', 'PATCH', { version: 3, assistantDailyLimit: 1 });
  assert.equal((await call('ai/consult', 'POST', { text, lawId }, null)).reference.text, law.text);
  await call('ai/consult', 'POST', { text }, null, 429);
  await call('admin/settings', 'PATCH', { version: 4, aiEnabled: false });
  await call('ai/consult', 'POST', { text }, null, 403);
  await call('admin/modules/ai/refresh', 'POST', {}, undefined, 403);
  assert.deepEqual(inputs, ['consult']);
  await call('admin/modules/laws', 'PATCH', { version: 5, source: 'builtin' });
  assert.equal((await call('quiz/today')).source, 'builtin');
});

test('任务执行中关闭模块不再写入', async t => {
  let notify, release;
  const started = new Promise(resolve => { notify = resolve; });
  const result = new Promise(resolve => { release = resolve; });
  const { jobs, content } = setup(t, () => { notify(); return result; });
  await content.updateSettings({ version: 1, autoEnabled: true }, 'domestic', '1');
  const worker = jobs.wake();
  await started;
  await content.updateSettings({ version: 2, autoEnabled: false }, 'domestic', '1');
  release([article]);
  await worker;
  const page = { limit: 1, offset: 0 };
  assert.equal((await content.items(page)).total, 0);
  assert.equal((await jobs.list(page)).items[0].error, 'AI_DISABLED');
});

test('接口启用后立即生成草稿，同日重开不重复，次日法规修订复用 ID 并保留原发布版', async t => {
  let attempts = 0;
  const { jobs, call, advance } = await http(t, async ({ day }) => {
    attempts++;
    return [{ law: '测试法规', article: '第一条', date: day, text: '版本' + attempts, source: article.source }];
  });
  const toggle = (version, autoEnabled) => call('admin/modules/laws', 'PATCH', { version, autoEnabled });
  await toggle(1, true);
  await jobs.wake();
  const list = () => call('admin/content?module=laws');
  const [draft] = (await list()).items;
  await call('admin/content/' + draft.id + '/review', 'POST', { version: draft.version, action: 'approve' });
  await toggle(2, false);
  await toggle(3, true);
  await jobs.wake();
  assert.equal(attempts, 1);
  advance(86400000);
  await jobs.wake();
  const { total, items: [revision] } = await list();
  assert.equal(total, 1);
  assert.equal(revision.id, draft.id);
  assert.equal(revision.status, 'pending');
  assert.equal(revision.data.text, '版本2');
  assert.equal((await call('laws')).items.find(l => l.id === draft.id).text, '版本1');
  advance(86400000);
  await jobs.wake();
  assert.equal((await list()).items[0].data.text, '版本2');
});

test('任务进程中断后由新进程标为失败，当天不再次调用模型', async t => {
  let calls = 0;
  const { content, jobs, pool, advance } = setup(t, async () => { calls++; return [article]; });
  await content.updateSettings({ version: 1, autoEnabled: true }, 'domestic', '1');
  await jobs.schedule();
  await pool.query("UPDATE content_jobs SET state='running', started_ms=?", [initial]);
  advance(181000);
  await jobs.wake();
  const result = await jobs.list({ limit: 10, offset: 0 });
  assert.equal(result.total, 1);
  assert.equal(result.items[0].error, 'INTERRUPTED');
  assert.equal(calls, 0);
});

test('千问只认实际搜索来源，过滤过期、伪造或未列入允许范围的域名，解读不联网', async () => {
  const calls = [];
  let sources = [{ index: 1, title: article.title, url: article.source },
    { index: 2, title: '假来源', url: 'https://gov.cn.example/a' }];
  const candidate = { sourceIndex: 1, date: article.date, brief: article.brief, source: 'https://fake.example/1' };
  const generate = createContentAI({ apiKey: 'test-only', workspace: 'ws-test', async fetchImpl(url, options) {
    assert.equal(new URL(url).hostname, 'ws-test.cn-beijing.maas.aliyuncs.com');
    const { parameters } = JSON.parse(options.body);
    calls.push(parameters);
    const data = parameters.enable_search
      ? { items: [candidate, { ...candidate, sourceIndex: 2 }, { ...candidate, sourceIndex: 7 },
        { ...candidate, date: '2026-11-01' }] } : { explanation: '仅供学习' };
    return Response.json({ output: { search_info: { search_results: sources },
      choices: [{ finish_reason: 'stop', message: { content: [{ text: JSON.stringify(data) }] } }] } });
  } });
  const context = { module: 'domestic', day: '2026-12-17' };
  const result = await generate(context);
  assert.equal(result.length, 1);
  assert.equal(result[0].title, article.title);
  assert.equal(result[0].source, 'https://www.gov.cn/test/1.html');
  assert.equal(calls[0].search_options.forced_search, true);
  assert.equal(calls[0].search_options.enable_source, true);
  sources = [];
  await assert.rejects(generate(context), { code: 'NO_VERIFIED_SOURCES' });
  assert.equal((await generate({ ...context, item: { data: article } }))[0].comment, '仅供学习');
  assert.equal(calls.at(-1).enable_search, false);
  assert.equal(createContentAI({ apiKey: '' }), null);
});
