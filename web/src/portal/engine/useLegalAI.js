import { onScopeDispose, reactive } from 'vue';
import { portalContent } from '../content.js';
import { LAW_INDEX } from '../data/laws.js';
import { reason } from './reason.js';

const BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '');
const UNAVAILABLE = '暂时连不上 AI 服务，请稍后重试。';

export function aiName(source = portalContent.aiSource) {
  return source === 'deepseek' ? 'DeepSeek' : source === 'qwen' ? '通义千问' : 'AI';
}

export function consultResult(question, answer) {
  const local = reason(question);
  if (!answer) return { ...local, source: 'local' };
  const laws = answer.laws.filter(id => Object.hasOwn(LAW_INDEX, id));
  return {
    source: answer.source, retrieval: answer.retrieval, name: answer.name, laws, tools: local.tools,
    steps: [
      { title: '事实梳理', body: answer.fact },
      { title: '适用条件', body: answer.relation },
      { title: '相关规定', body: laws.length ? '可展开下方 ' + laws.length + ' 条资料核对出处和适用范围。' : '当前法条库没有足够的直接依据，建议补充情况或查阅官方资料。' },
      { title: '行动建议', body: answer.advice },
    ],
  };
}

// 每个入口独立管理一次请求，切换页面或编辑原文时丢弃已过期的响应。
export function useLegalAI(task) {
  const state = reactive({ pending: false, data: null, error: '', run, reset });
  let current;
  function reset() {
    current?.abort();
    current = undefined;
    state.pending = false;
    state.data = null;
    state.error = '';
  }
  onScopeDispose(reset);

  async function run(payload) {
    reset();
    // 管理员在后台关闭了该功能时不发请求，页面继续展示本地规则结果
    if (portalContent.loaded && portalContent.features[task] === false) {
      state.error = '该 AI 功能暂未启用。';
      return;
    }
    const controller = new AbortController();
    current = controller;
    state.pending = true;
    const timer = setTimeout(() => controller.abort(), 50000);
    try {
      const response = await fetch(BASE + '/api/ai/' + task, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: controller.signal,
      });
      const data = await response.json();
      if (current !== controller) return;
      if (response.ok && ['qwen', 'deepseek'].includes(data?.source)) {
        state.data = data;
        portalContent.aiSource = data.source;
      }
      else if (data?.error === 'AI_DAILY_LIMIT') state.error = '今天的 AI 服务次数已用完，请明天再试。';
      else if (data?.error === 'AI_DISABLED') state.error = '管理员已暂停该 AI 功能。';
      else if (response.status === 429) state.error = '请求较多，请稍后再试。';
      else if (data?.error === 'AI_NOT_CONFIGURED') state.error = '当前服务尚未配置 AI 模型。';
      else if (data?.error === 'AI_INVALID_ANSWER') state.error = '本次回答未通过格式或引用核对，请重试。';
      else if (data?.error === 'AI_TIMEOUT') state.error = 'AI 响应超时，请稍后重试。';
      else if (response.status === 404) state.error = '当前后端未启用 AI 接口。';
      else if ([400, 413].includes(response.status)) state.error = '请检查输入内容和字数。';
      else state.error = UNAVAILABLE;
    } catch {
      if (current === controller) state.error = UNAVAILABLE;
    } finally {
      clearTimeout(timer);
      if (current === controller) {
        current = undefined;
        state.pending = false;
      }
    }
  }
  return state;
}
