// 门户公开内容：GET /api/portal/content 一次取齐资讯、热榜、法条、每日题目和功能开关。
// 后端未部署、未初始化或请求失败时，各模块继续使用内置数据，页面不报错。
// 内容一律按纯文本渲染（Vue 插值），不使用 v-html。
import { reactive } from 'vue';
import { NEWS as BUILTIN_NEWS, QUIZ as BUILTIN_QUIZ } from './data/content.js';
import { LAW_INDEX, LAWS } from './data/laws.js';

const BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '');
const VIEWED_KEY = 'gfzj.viewed';

export const portalContent = reactive({
  loaded: false,
  aiSource: '',
  day: '',
  sources: {},
  // 未取到后端设置前不拦截，由后端校验开关和配额
  features: { consult: true, privacy: true, letter: true },
  news: BUILTIN_NEWS,
  hot: [...BUILTIN_NEWS].sort((a, b) => b.heat - a.heat).slice(0, 5),
  quiz: null,
});

// 后台发布的法条并入本地法条库：同名同条沿用内置 ID 并更新内容，新条目追加。
function mergeLaws(laws) {
  for (const law of laws) {
    if (!law?.id || !law.law || !law.article || !law.text) continue;
    const item = { tags: [], plain: '', song: '', ...law };
    if (LAW_INDEX[law.id]) Object.assign(LAW_INDEX[law.id], item);
    else { LAW_INDEX[law.id] = item; LAWS.push(item); }
  }
}

let loading;
// 管理员发布后访客手动刷新：丢弃缓存重新获取
export function reloadContent() {
  loading = undefined;
  return loadContent();
}
export function loadContent() {
  loading ??= (async () => {
    try {
      const res = await fetch(BASE + '/api/portal/content', { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const body = await res.json();
      if (!Array.isArray(body?.news) || !Array.isArray(body.laws)) throw new Error('BAD_BODY');
      mergeLaws(body.laws);
      Object.assign(portalContent, {
        loaded: true,
        aiSource: body.aiSource || '',
        day: body.day || '',
        sources: body.sources || {},
        features: { ...portalContent.features, ...body.features },
        news: body.news.map(n => ({ words: [], laws: [], comment: '', ...n })),
        hot: Array.isArray(body.hot) ? body.hot : portalContent.hot,
        quiz: body.quiz?.q && Array.isArray(body.quiz.options) ? body.quiz : null,
      });
    } catch {
      loading = undefined; // 下次进入页面可重试
    }
  })();
  return loading;
}

// 题库：后台当日题目排在最前，其余为内置题目
export function quizList() {
  const today = portalContent.quiz;
  return today ? [today, ...BUILTIN_QUIZ.filter(q => q.q !== today.q)] : BUILTIN_QUIZ;
}

// 模块来源说明：published 显示上次发布日期，否则标注内置内容
export function sourceLabel(module) {
  const info = portalContent.sources[module];
  if (!portalContent.loaded) return '内置内容（后端未连接）';
  if (info?.source === 'published' && info.publishedAt) {
    return '上次发布 ' + new Date(info.publishedAt).toLocaleDateString('zh-CN');
  }
  return '内置内容';
}

// 打开资讯详情时计一次阅读，同一会话同一条只计一次
export async function viewNews(item) {
  if (!portalContent.loaded || !item?.id) return;
  let seen = [];
  try { seen = JSON.parse(sessionStorage.getItem(VIEWED_KEY)) || []; } catch { /* 无法读取时照常计数 */ }
  if (seen.includes(item.id)) return;
  try {
    const res = await fetch(BASE + '/api/news/' + encodeURIComponent(item.id) + '/view', { method: 'POST', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return;
    const { views } = await res.json();
    if (Number.isFinite(views)) {
      for (const n of [...portalContent.news, ...portalContent.hot]) if (n.id === item.id) n.views = n.heat = views;
    }
    try { sessionStorage.setItem(VIEWED_KEY, JSON.stringify([...seen, item.id].slice(-200))); } catch { /* 忽略 */ }
  } catch { /* 计数失败不影响阅读 */ }
}
