// 后台表单转换与门户内容加载（含后端不可用时的内置回退）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { toRaw } from 'vue';
import { changedFields, checkForm, createPayload, fieldsOf, fromForm, toForm } from '../src/portal/admin/forms.js';
import { loadContent, portalContent, quizList, reloadContent, sourceLabel, viewNews } from '../src/portal/content.js';
import { NEWS, QUIZ } from '../src/portal/data/content.js';
import { LAW_INDEX } from '../src/portal/data/laws.js';

const news = {
  title: '示例', brief: '速览', date: '2026-01-02', source: 'https://www.gov.cn/a.html',
  sourceName: '中国政府网', comment: '', words: ['数据', '安全'], laws: ['gb24'],
};

test('表单与接口数据互转，列表字段支持中英文分隔', () => {
  const form = toForm('domestic', news);
  assert.equal(form.words, '数据，安全');
  assert.deepEqual(fromForm('domestic', { ...form, words: '数据, 安全、 合规 数据' }).words, ['数据', '安全', '合规']);
  const quiz = toForm('quiz', { q: '题', options: ['甲', '乙'], answer: 1, law: 'gb24' });
  assert.equal(quiz.options, '甲\n乙');
  assert.deepEqual(fromForm('quiz', { ...quiz, options: ' 甲 \n\n乙\n丙 ' }).options, ['甲', '乙', '丙']);
  assert.equal(fieldsOf('laws').find(f => f.key === 'verbatim').type, 'bool');
});

test('编辑只提交改动字段，新建省略空的可选字段', () => {
  const form = toForm('domestic', news);
  assert.deepEqual(changedFields('domestic', news, form), {});
  form.title = '新标题';
  form.laws = 'gb24，gb38';
  assert.deepEqual(changedFields('domestic', news, form), { title: '新标题', laws: ['gb24', 'gb38'] });
  const created = createPayload('domestic', toForm('domestic', { ...news, comment: '', words: [] }));
  assert.ok(!('comment' in created) && !('words' in created));
  assert.equal(created.title, '示例');
  assert.ok(!('verbatim' in createPayload('laws', toForm('laws', { law: '法', article: '第一条', text: '文', date: '2026-01-01', source: 'https://www.npc.gov.cn/x' }))));
});

test('前端基本检查：必填、日期、链接、尖括号、题目选项', () => {
  const ok = toForm('domestic', news);
  assert.equal(checkForm('domestic', ok, '2026-12-17'), '');
  assert.match(checkForm('domestic', { ...ok, title: '' }, '2026-12-17'), /标题/);
  assert.match(checkForm('domestic', { ...ok, date: '2027-01-01' }, '2026-12-17'), /日期/);
  assert.match(checkForm('domestic', { ...ok, source: 'ftp://x' }, '2026-12-17'), /链接/);
  assert.match(checkForm('domestic', { ...ok, brief: '<b>x</b>' }, '2026-12-17'), /< 或 >/);
  const quiz = { q: '题', options: '甲\n甲', answer: 0, law: 'gb24', explanation: '' };
  assert.match(checkForm('quiz', quiz), /重复/);
  assert.match(checkForm('quiz', { ...quiz, options: '甲' }), /2 至 4/);
  assert.match(checkForm('quiz', { ...quiz, options: '甲\n乙', answer: 3 }), /正确答案/);
});

test('后端不可用时门户继续使用内置内容', async () => {
  globalThis.fetch = async () => { throw new Error('offline'); };
  await loadContent();
  assert.equal(portalContent.loaded, false);
  assert.equal(toRaw(portalContent.news), NEWS);
  assert.equal(quizList(), QUIZ);
  assert.match(sourceLabel('domestic'), /内置/);
});

test('取到后端内容后替换资讯、合并新法条、当日题目置顶', async () => {
  const remoteLaw = { id: 'test-law-1', law: '测试法', article: '第一条', text: '条文', date: '2026-01-01', source: 'https://www.npc.gov.cn/x' };
  const quiz = { id: 'q1', q: '后台题目', options: ['对', '错'], answer: 0, law: 'gb24' };
  const item = { id: 'n1', category: 'domestic', title: '后台资讯', brief: 'b', date: '2026-12-01', views: 3, heat: 3 };
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    calls.push([url, opts.method || 'GET']);
    if (url.endsWith('/view')) return { ok: true, json: async () => ({ id: 'n1', views: 4 }) };
    return {
      ok: true,
      json: async () => ({
        day: '2026-12-17', features: { consult: true, privacy: false, letter: false },
        sources: { domestic: { source: 'published', publishedAt: Date.UTC(2026, 11, 16) } },
        news: [item], hot: [item], laws: [remoteLaw], quiz,
      }),
    };
  };
  const store = new Map();
  globalThis.sessionStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  await reloadContent();
  assert.equal(portalContent.loaded, true);
  assert.equal(portalContent.news[0].title, '后台资讯');
  assert.deepEqual(portalContent.news[0].words, []);
  assert.equal(portalContent.features.privacy, false);
  assert.equal(LAW_INDEX['test-law-1'].law, '测试法');
  assert.equal(quizList()[0].q, '后台题目');
  assert.equal(quizList().length, QUIZ.length + 1);
  assert.match(sourceLabel('domestic'), /上次发布/);
  assert.equal(sourceLabel('guangxi'), '内置内容');

  await viewNews(portalContent.news[0]);
  await viewNews(portalContent.news[0]);
  assert.equal(calls.filter(([u]) => u.endsWith('/view')).length, 1, '同一会话只计一次阅读');
  assert.equal(portalContent.news[0].views, 4);
});
