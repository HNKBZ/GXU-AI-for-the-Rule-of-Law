import { createHash } from 'node:crypto';
import { LAWS, LAW_INDEX } from '../knowledge/laws.mjs';
import { NEWS, QUIZ } from '../knowledge/portal.mjs';

export const NEWS_MODULES = ['domestic', 'international', 'ai', 'guangxi'];
export const MODULES = [...NEWS_MODULES, 'laws', 'quiz'];
export const DAY = 86400000;
export const beijingDay = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
export const beijingHour = ms => new Date(ms + 8 * 3600000).getUTCHours();

export class ContentError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
export function check(condition, code = 'INVALID_INPUT', status) {
  if (!condition) throw new ContentError(code, status);
}
export function only(body, allowed) {
  check(body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(key => allowed.includes(key)));
}
export function text(value, length, optional = false) {
  if (optional && (value == null || value === '')) return '';
  check(typeof value === 'string' && value.trim() && value.length <= length &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f<>]|sk-[\w.-]{15,}/i.test(value));
  return value.trim();
}

const defaults = {
  aiEnabled: true, courtEnabled: false, consultEnabled: true, privacyEnabled: false, letterEnabled: false, explainEnabled: false,
  updateHour: 8, dailyLimit: 24, assistantDailyLimit: 300,
};
export function settingsOf(row) {
  const config = JSON.parse(row.config_json);
  const modules = {};
  for (const name of MODULES) {
    modules[name] = { autoEnabled: false, source: 'builtin', ...config.modules?.[name] };
  }
  return { ...defaults, ...config, modules, version: row.version, updatedAt: Number(row.updated_ms) };
}

export function changeSettings(current, patch, module, today) {
  const { version, updatedAt, ...next } = current;
  only(patch, ['version', ...(module ? ['autoEnabled', 'source'] : Object.keys(defaults))]);
  check(patch.version === version, 'STALE_VERSION', 409);
  check(Object.keys(patch).length > 1);
  if (module) {
    check(MODULES.includes(module), 'UNKNOWN_MODULE', 404);
    const old = next.modules[module];
    const { autoEnabled = old.autoEnabled } = patch;
    check(typeof autoEnabled === 'boolean');
    const changed = autoEnabled !== old.autoEnabled;
    const { source = changed ? (autoEnabled ? 'published' : 'builtin') : old.source } = patch;
    check(['published', 'builtin'].includes(source) && (!autoEnabled || source === 'published'));
    next.modules = { ...next.modules, [module]: {
      autoEnabled, source, activatedOn: changed && autoEnabled ? today : old.activatedOn ?? null,
    } };
  } else {
    for (const key of Object.keys(defaults)) {
      if (!Object.hasOwn(patch, key)) continue;
      const value = patch[key];
      if (typeof defaults[key] === 'boolean') check(typeof value === 'boolean');
      else check(Number.isInteger(value) && value >= 0 && value <= (key === 'updateHour' ? 23 : 10000));
      next[key] = value;
    }
  }
  return next;
}

// 采集只接受预设来源。链接只用于跳转，服务器不会请求模型生成的地址。
export const SITES = {
  domestic: ['gov.cn', 'npc.gov.cn', 'court.gov.cn', 'spp.gov.cn', 'moj.gov.cn'],
  international: ['un.org', 'asean.org', 'europa.eu', 'mfa.gov.cn', 'wipo.int'],
  ai: ['cac.gov.cn', 'miit.gov.cn', 'most.gov.cn', 'gov.cn', 'court.gov.cn', 'npc.gov.cn'],
  guangxi: ['gxzf.gov.cn', 'gxrd.gov.cn', 'gxcourt.gov.cn', 'gx.jcy.gov.cn'],
  laws: ['npc.gov.cn', 'gov.cn', 'court.gov.cn', 'spp.gov.cn'],
};
export function canonicalURL(value, module) {
  let url;
  try { url = new URL(text(value, 1500)); } catch { throw new ContentError('INVALID_SOURCE'); }
  check(['https:', 'http:'].includes(url.protocol) && !url.port && !url.username && !url.password &&
    SITES[module]?.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain)),
  'INVALID_SOURCE');
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|spm$|from$|eqid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  check(url.href.length <= 1500 && url.pathname !== '/', 'INVALID_SOURCE');
  return url.href;
}

function list(value = [], limit = 8, length = 32) {
  check(Array.isArray(value) && value.length <= limit);
  return [...new Set(value.map(word => text(word, length)))];
}

export function validateItem(module, data, today, lawIds = new Set(Object.keys(LAW_INDEX))) {
  check(MODULES.includes(module), 'UNKNOWN_MODULE', 404);
  if (module === 'quiz') {
    only(data, ['q', 'options', 'answer', 'law', 'explanation']);
    const options = list(data.options, 4, 200);
    check(options.length >= 2 && options.length === data.options.length && Number.isInteger(data.answer) &&
      data.answer >= 0 && data.answer < options.length && lawIds.has(data.law), 'INVALID_QUIZ');
    return { q: text(data.q, 400), options, answer: data.answer, law: data.law,
      explanation: text(data.explanation, 600, true) };
  }
  const common = ['date', 'source', 'sourceName'];
  const date = data?.date;
  check(typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date && date <= today, 'INVALID_DATE');
  const source = canonicalURL(data.source, module);
  const ref = { source, sourceName: text(data.sourceName || new URL(source).hostname, 120), date };
  if (module === 'laws') {
    only(data, [...common, 'law', 'article', 'text', 'plain', 'tags', 'song', 'verbatim']);
    check(data.verbatim === undefined || typeof data.verbatim === 'boolean');
    return { ...ref, law: text(data.law, 160), article: text(data.article, 80), text: text(data.text, 3500),
      verbatim: data.verbatim === true, plain: text(data.plain, 800, true), song: text(data.song, 400, true),
      tags: list(data.tags) };
  }
  only(data, [...common, 'title', 'brief', 'comment', 'words', 'laws']);
  const laws = list(data.laws, 5, 48);
  check(laws.every(id => lawIds.has(id)), 'UNKNOWN_LAW');
  return { ...ref, title: text(data.title, 220), brief: text(data.brief, 1000),
    comment: text(data.comment, 800, true), words: list(data.words), laws };
}

const normalize = s => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const lawKey = item => normalize(item.law + '|' + item.article);
export function identity(module, data) {
  const key = module === 'laws' ? 'law:' + lawKey(data) :
    module === 'quiz' ? 'quiz:' + normalize(data.q) : 'url:' + data.source;
  return createHash('sha256').update(key).digest('hex');
}

export function publicLaws(rows) {
  const merged = new Map(LAWS.map(law => [lawKey(law), law]));
  for (const item of rows) {
    const key = lawKey(item);
    const previous = merged.get(key);
    merged.set(key, { ...item, id: previous?.id ?? item.id });
  }
  return [...merged.values()];
}

// 历史发布版和新草稿分开。草稿、审核备注和管理员身份都不能进入公开响应。
export function snapshot(settings, published, views, now) {
  const day = beijingDay(now);
  const byModule = Object.fromEntries(MODULES.map(key => [key, []]));
  for (const item of published) {
    if (settings.modules[item.module]?.source === 'published') byModule[item.module].push(item);
  }
  const sources = {};
  for (const [name, items] of Object.entries(byModule)) {
    sources[name] = { source: items.length ? 'published' : 'builtin', publishedAt: items[0]?.publishedAt ?? null };
  }
  const laws = publicLaws(byModule.laws);
  const available = new Set(laws.map(l => l.id));
  const news = NEWS_MODULES.flatMap(category => {
    const items = byModule[category];
    return (items.length ? items : NEWS.filter(item => item.category === category)).map(item => {
      const count = views.get(item.id) || 0;
      return { ...item, category, views: count, heat: count, origin: sources[category].source,
        laws: item.laws.filter(id => available.has(id)) };
    });
  }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || a.id.localeCompare(b.id));
  const dayNumber = Math.floor(Date.parse(day) / DAY);
  const approved = byModule.quiz.filter(item => available.has(item.law));
  if (!approved.length) sources.quiz = { source: 'builtin', publishedAt: null };
  const quiz = approved.length ? (approved.find(item => beijingDay(item.publishedAt) === day) ||
    approved[dayNumber % approved.length]) : { ...QUIZ[dayNumber % QUIZ.length], id: 'q' + (dayNumber % QUIZ.length + 1) };
  const features = Object.fromEntries(['consult','privacy','letter'].map(key =>
    [key, settings.aiEnabled && settings[key + 'Enabled']]));
  return { day, sources, features, news, laws, quiz,
    hot: [...news].sort((a, b) => b.views - a.views).slice(0, 5) };
}
