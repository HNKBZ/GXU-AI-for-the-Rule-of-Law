// 内容草稿表单：三类模块的字段定义，以及表单值与接口 data 之间的转换。
// 字段约束与 backend/src/content.mjs 的 validateItem 一致，最终以后端校验为准。

const NEWS = [
  { key: 'title', label: '标题', type: 'text', required: true, max: 220 },
  { key: 'brief', label: '事件速览', type: 'textarea', required: true, max: 1000 },
  { key: 'date', label: '原文发布日期', type: 'date', required: true },
  { key: 'source', label: '原文链接', type: 'url', required: true, max: 1500 },
  { key: 'sourceName', label: '来源名称', type: 'text', max: 120 },
  { key: 'comment', label: '思政微评', type: 'textarea', max: 800 },
  { key: 'words', label: '热词（逗号分隔，最多 8 个）', type: 'list' },
  { key: 'laws', label: '关联法条 ID（逗号分隔，最多 5 个）', type: 'list' },
];
const LAWS = [
  { key: 'law', label: '法规名', type: 'text', required: true, max: 160 },
  { key: 'article', label: '条号', type: 'text', required: true, max: 80 },
  { key: 'text', label: '正文或要点', type: 'textarea', required: true, max: 3500 },
  { key: 'verbatim', label: '以上为条文原文（不勾选则页面标注“要点”）', type: 'bool' },
  { key: 'date', label: '原文发布日期', type: 'date', required: true },
  { key: 'source', label: '原文链接', type: 'url', required: true, max: 1500 },
  { key: 'sourceName', label: '来源名称', type: 'text', max: 120 },
  { key: 'tags', label: '标签（逗号分隔，最多 8 个）', type: 'list' },
  { key: 'plain', label: '白话解读', type: 'textarea', max: 800 },
  { key: 'song', label: '山歌体趣味版', type: 'textarea', max: 400 },
];
const QUIZ = [
  { key: 'q', label: '题干', type: 'textarea', required: true, max: 400 },
  { key: 'options', label: '选项（每行一个，2 至 4 个，不能重复）', type: 'lines', required: true },
  { key: 'answer', label: '正确答案', type: 'answer', required: true },
  { key: 'law', label: '依据法条 ID', type: 'law', required: true },
  { key: 'explanation', label: '解析', type: 'textarea', max: 600 },
];

export function fieldsOf(module) {
  if (module === 'laws') return LAWS;
  if (module === 'quiz') return QUIZ;
  return NEWS;
}

const splitList = s => [...new Set(String(s || '').split(/[,，、;；\s]+/).map(w => w.trim()).filter(Boolean))];

export function toForm(module, data = {}) {
  const form = {};
  for (const f of fieldsOf(module)) {
    const v = data[f.key];
    if (f.type === 'list') form[f.key] = (v || []).join('，');
    else if (f.type === 'lines') form[f.key] = (v || []).join('\n');
    else if (f.type === 'bool') form[f.key] = v === true;
    else if (f.type === 'answer') form[f.key] = Number.isInteger(v) ? v : 0;
    else form[f.key] = v ?? '';
  }
  return form;
}

export function fromForm(module, form) {
  const data = {};
  for (const f of fieldsOf(module)) {
    const v = form[f.key];
    if (f.type === 'list') data[f.key] = splitList(v);
    else if (f.type === 'lines') data[f.key] = String(v || '').split('\n').map(s => s.trim()).filter(Boolean);
    else if (f.type === 'bool') data[f.key] = v === true;
    else if (f.type === 'answer') data[f.key] = Number(v);
    else data[f.key] = String(v ?? '').trim();
  }
  return data;
}

// 新建：省略空的可选字段
export function createPayload(module, form) {
  const data = fromForm(module, form);
  for (const f of fieldsOf(module)) {
    if (f.required) continue;
    const v = data[f.key];
    if (v === '' || (Array.isArray(v) && !v.length) || (f.type === 'bool' && v === false)) delete data[f.key];
  }
  return data;
}

// 编辑：只提交与当前草稿不同的字段
export function changedFields(module, original, form) {
  const next = fromForm(module, form);
  const base = fromForm(module, toForm(module, original));
  const patch = {};
  for (const key of Object.keys(next)) {
    if (JSON.stringify(next[key]) !== JSON.stringify(base[key])) patch[key] = next[key];
  }
  return patch;
}

// 前端先做的基本检查，返回第一条问题；格式细节仍以后端为准
export function checkForm(module, form, today = new Date().toISOString().slice(0, 10)) {
  const data = fromForm(module, form);
  for (const f of fieldsOf(module)) {
    const v = data[f.key];
    if (f.required && (v === '' || (Array.isArray(v) && !v.length))) return `请填写“${f.label.replace(/（.*$/, '')}”`;
    if (f.max && typeof v === 'string' && v.length > f.max) return `“${f.label}”最多 ${f.max} 字`;
    if (typeof v === 'string' && /[<>]/.test(v)) return `“${f.label}”不能包含 < 或 >`;
  }
  if (data.date && (!/^\d{4}-\d\d-\d\d$/.test(data.date) || data.date > today)) return '日期须为 YYYY-MM-DD，且不能晚于今天';
  if (data.source && !/^https?:\/\//.test(data.source)) return '原文链接须以 https:// 开头';
  if (module === 'quiz') {
    if (data.options.length < 2 || data.options.length > 4) return '选项须为 2 至 4 个';
    if (new Set(data.options).size !== data.options.length) return '选项不能重复';
    if (data.answer >= data.options.length) return '请重新选择正确答案';
  }
  if (data.words?.length > 8 || data.tags?.length > 8) return '热词或标签最多 8 个';
  if (data.laws?.length > 5) return '关联法条最多 5 个';
  return '';
}
