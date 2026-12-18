import { check, ContentError } from './content.mjs';

// 服务地址只由后端确定。两个平台使用独立的凭据，拒绝 HTTP 重定向。
export function aiClient({ provider = 'qwen', apiKey, model, workspace, fetchImpl = fetch }) {
  const direct = provider === 'deepseek';
  const qwen = provider === 'qwen';
  check(!workspace || /^[a-z0-9-]{1,63}$/.test(workspace), 'INVALID_WORKSPACE');
  const host = workspace ? workspace + '.cn-beijing.maas.aliyuncs.com' : 'dashscope.aliyuncs.com';
  const origin = 'https://' + host;
  const base = direct ? 'https://api.deepseek.com/' : origin + '/compatible-mode/v1/';
  async function send(url, body, signal) {
    const response = await fetchImpl(url, {
      method: 'POST', signal, redirect: 'error',
      headers: { Authorization: 'Bearer ' + apiKey.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      await response.body?.cancel();
      const code = { 400: 'PROVIDER_REQUEST_REJECTED', 401: 'PROVIDER_AUTH_FAILED', 402: 'PROVIDER_BALANCE',
        403: 'PROVIDER_ACCESS_DENIED', 404: 'PROVIDER_MODEL_UNKNOWN', 429: 'PROVIDER_RATE_LIMITED' }[response.status];
      throw new ContentError(code || 'AI_UNAVAILABLE', 502);
    }
    return response.json();
  }

  async function chat(messages, maxTokens, signal) {
    const options = qwen ? { thinking_budget: 384 } :
      direct ? { thinking: { type: 'disabled' } } : { enable_thinking: false };
    const data = await send(base + 'chat/completions', {
      model, messages, max_tokens: maxTokens, ...options,
      ...(qwen || direct ? { response_format: { type: 'json_object' } } : {}),
    }, signal);
    const choice = data?.choices?.[0];
    check(choice?.finish_reason === 'stop' && typeof choice.message?.content === 'string', 'AI_INVALID_ANSWER', 502);
    return choice.message.content;
  }

  async function generate(messages, options, signal) {
    if (direct || (!options && !qwen)) return { body: await chat(messages, 4000, signal) };
    const textOnly = model === 'deepseek-v4-pro';
    const kind = textOnly ? 'text-generation' : 'multimodal-generation';
    const body = {
      model, input: { messages: textOnly ? messages : messages.map(m => ({ ...m, content: [{ text: m.content }] })) },
      parameters: { max_tokens: 4000, enable_search: !!options, search_options: options,
        ...(qwen ? { thinking_budget: 384 } : { enable_thinking: false }),
        ...(textOnly ? { result_format: 'message' } : {}) },
    };
    const { output } = await send(origin + '/api/v1/services/aigc/' + kind + '/generation', body, signal);
    const choice = output?.choices?.[0];
    check(choice?.finish_reason === 'stop', 'AI_INVALID_ANSWER', 502);
    const content = choice.message?.content;
    return { sources: output.search_info?.search_results,
      body: Array.isArray(content) ? content.map(part => part?.text ?? '').join('') : content };
  }
  // 官方 Search 接口与对话分开，Flash 和 Pro 都只接收已筛选的候选材料。
  const searchWeb = direct ? async (query, signal) => {
    const data = await send(base + 'v1/tools/search', { query, count: 20, need_content: false }, signal);
    check(Array.isArray(data?.results), 'AI_INVALID_ANSWER', 502);
    return data.results;
  } : null;
  const embedding = direct ? null : (endpoint, body, signal) => send(base + endpoint, body, signal);
  return { chat, generate, searchWeb, embedding, source: qwen ? 'qwen' : 'deepseek' };
}
