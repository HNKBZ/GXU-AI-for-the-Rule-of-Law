import assert from 'node:assert/strict';
import { contentStore } from '../src/content-store.mjs';
import { contentJobs } from '../src/content-jobs.mjs';

export const article = { title: '测试公告', brief: '测试摘要', date: '2026-12-16',
  source: 'https://www.gov.cn/test/1.html?utm_source=test#top', laws: ['mf712'] };

// 同一套流程在内存库和独立 MySQL 中各跑一次。
export async function publishingFlow(pool) {
  let time = Date.parse('2026-12-16T17:00Z'); // 北京时间 17 日 01:00
  const now = () => time;
  const db = contentStore(pool, now);
  const calls = [];
  const generate = async ({ module, day }) => {
    calls.push([module, day]);
    if (calls.length === 2) throw new Error('provider private error');
    return [article, { ...article, source: 'https://www.gov.cn/test/1.html' }];
  };
  const worker = () => contentJobs({ pool, now, generate });
  const run = () => Promise.all([worker().wake(), worker().wake()]);
  await run();
  assert.equal(calls.length, 0);
  const original = await db.settings();
  await db.updateSettings({ version: original.version, autoEnabled: true }, 'domestic', '1');
  await run();
  await run();
  assert.deepEqual(calls, [['domestic', '2026-12-17']]);
  const page = { limit: 20, offset: 0 };
  const { items: [draft], total } = await db.items({ ...page, status: 'pending' });
  assert.equal(total, 1);
  assert.equal(draft.data.source, 'https://www.gov.cn/test/1.html');
  assert.equal(draft.aiGenerated, true);
  assert.equal((await db.view()).sources.domestic.source, 'builtin');
  const approval = await Promise.allSettled(['1','2'].map(actor =>
    db.review(draft.id, { action: 'approve', version: draft.version }, actor)));
  assert.equal(approval.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(approval.find(r => r.status === 'rejected').reason.code, 'STALE_VERSION');
  assert.equal((await db.findNews(draft.id)).title, article.title);
  await Promise.all([db.countView(draft.id), db.countView(draft.id)]);
  assert.equal((await db.view()).hot[0].views, 2);

  time = Date.parse('2026-12-17T23:59Z');
  await run();
  assert.equal(calls.length, 1);
  time += 60000;
  await run();
  await run();
  assert.deepEqual(calls.at(-1), ['domestic', '2026-12-18']);
  const log = await worker().list(page);
  assert.equal(log.total, 2);
  assert.equal(log.items[0].error, 'AI_UNAVAILABLE');
  assert.equal(log.items[1].added, 1);
  assert.doesNotMatch(JSON.stringify(log), /private error/);
  assert.equal((await db.findNews(draft.id)).views, 2);

  let settings = await db.settings();
  settings = await db.updateSettings({ version: settings.version, autoEnabled: false }, 'domestic', '1');
  assert.equal((await db.view()).sources.domestic.source, 'builtin');
  settings = await db.updateSettings({ version: settings.version, source: 'published' }, 'domestic', '1');
  assert.equal((await db.view()).sources.domestic.source, 'published');
  await db.updateSettings({ version: settings.version, autoEnabled: true }, 'domestic', '1');
  await run();
  assert.equal(calls.length, 2);
  time += 86400000;
  await run();
  assert.equal(calls.length, 3);
  assert.equal((await worker().list(page)).items[0].added, 0);
  assert.equal((await db.items(page)).total, 1);
  assert.equal((await db.overview()).views, 2);
  settings = await db.settings();
  await db.updateSettings({ version: settings.version, assistantDailyLimit: 1 }, null, '1');
  const reservations = await Promise.allSettled([db.reserveAssistant('consult'), db.reserveAssistant('consult')]);
  assert.equal(reservations.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(reservations.find(r => r.status === 'rejected').reason.code, 'AI_DAILY_LIMIT');
  assert.equal((await db.overview()).assistantCount, 1);
}
