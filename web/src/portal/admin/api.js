// 管理接口 /api/admin/*：统一带登录 token，错误码转成中文提示。字段说明见 backend/ADMIN_API.md。
import { reactive } from 'vue';
import { request, storage } from '../../auth/platform.js';

export const MODULES = [
  { id: 'domestic', name: '国内资讯', kind: 'news' },
  { id: 'international', name: '国际资讯', kind: 'news' },
  { id: 'ai', name: '人工智能治理', kind: 'news' },
  { id: 'guangxi', name: '广西资讯', kind: 'news' },
  { id: 'laws', name: '法条', kind: 'laws' },
  { id: 'quiz', name: '每日题目', kind: 'quiz' },
];
export const moduleName = id => MODULES.find(m => m.id === id)?.name || id;
export const STATUS = { pending: '待审核', published: '已发布', rejected: '已驳回', archived: '已下架' };
export const JOB_STATE = { queued: '排队中', running: '运行中', succeeded: '成功', failed: '失败' };
export const JOB_KIND = { auto: '自动', manual: '手动', explain: '解读' };

const MESSAGES = {
  UNAUTHORIZED: '登录已失效，请重新登录。',
  FORBIDDEN: '当前账号没有管理权限。',
  AI_DISABLED: 'AI 功能已关闭。',
  STALE_VERSION: '数据已被其他人修改，已重新读取最新版本，请核对后再提交。',
  REFRESH_BUSY: '该模块已有任务在排队或运行，或距上次刷新不足 60 秒，请稍后再试。',
  AI_DAILY_LIMIT: '今天的任务配额已用完。',
  AI_NOT_CONFIGURED: '请先配置 AI 服务密钥。',
  AI_KEY_REQUIRED: '请输入该平台的 API Key。',
  INVALID_API_KEY: '密钥格式有误，请粘贴完整的 API Key。',
  WRONG_KEY_PLATFORM: '该密钥属于其他平台，请检查接入平台。',
  INVALID_AI_MODEL: '模型与平台不匹配，请重新选择。',
  AI_KEY_UNREADABLE: '密钥无法解密，请检查服务端加密配置。',
  PROVIDER_AUTH_FAILED: '平台拒绝了密钥，请检查是否正确或已失效。',
  PROVIDER_ACCESS_DENIED: '平台拒绝访问，请检查业务空间及模型权限。',
  PROVIDER_REQUEST_REJECTED: '平台未接受请求，请核对模型、地域及开通状态。',
  PROVIDER_MODEL_UNKNOWN: '平台找不到指定模型，请更换模型。',
  PROVIDER_BALANCE: '平台余额不足，请核对账户。',
  PROVIDER_RATE_LIMITED: '平台请求过于频繁，请稍后再试。',
  RATE_LIMITED: '操作过于频繁，请稍后再试。',
  AI_INVALID_ANSWER: '模型未按测试格式返回结果，请重试。',
  AI_UNAVAILABLE: '暂时无法连接模型服务，请稍后重试。',
  AI_TIMEOUT: '模型响应超时，请稍后重试。',
  SEARCH_UNSUPPORTED: '当前后端暂不支持该平台的联网采集，请检查后端版本。',
  DEMO_NO_KEYS: '演示环境不接收真实密钥。',
  DATABASE_NOT_INITIALIZED: '数据库表结构未升级，请在 backend 执行 npm run db:init。',
  PROTECTED_ACCOUNT: '管理员账号受保护，不能在后台修改。',
  NOT_FOUND: '记录不存在或已被删除。',
  UNKNOWN_MODULE: '未知模块。',
  INVALID_DATE: '日期格式应为 YYYY-MM-DD，且不能晚于今天。',
  INVALID_SOURCE: '来源链接须为该模块预设站点的具体文章页（https）。',
  INVALID_QUIZ: '题目选项须为 2 至 4 个不重复的选项，正确答案下标和法条 ID 须有效。',
  UNKNOWN_LAW: '引用了不存在的法条 ID。',
  INVALID_INPUT: '内容不完整或格式不对，请检查必填项、长度，且不要包含 < > 等字符。',
  NETWORK: '连接不上后端服务。',
};
export const JOB_ERRORS = {
  ...MESSAGES,
  NO_VERIFIED_SOURCES: '没有可匹配的来源',
  AI_INVALID_ANSWER: '生成结果未通过字段校验',
  AI_TIMEOUT: '上游超时',
  PROVIDER_RATE_LIMITED: '上游限流',
  AI_UNAVAILABLE: '服务调用失败',
  INTERRUPTED: '任务中断超过 3 分钟',
};

export class AdminError extends Error {
  constructor(code, status) {
    super(MESSAGES[code] || '请求失败（' + (code || status) + '）');
    this.code = code;
    this.status = status;
  }
}

function token() {
  try {
    const saved = JSON.parse(storage.get());
    return saved && saved.expiresAt > Date.now() ? saved.token : null;
  } catch {
    return null;
  }
}

export async function call(method, path, data) {
  const value = token();
  if (!value) throw new AdminError('UNAUTHORIZED', 401);
  let res;
  try {
    res = await request({
      method, path: '/api/admin' + path, data: data === undefined ? undefined : data,
      headers: { Authorization: 'Bearer ' + value }, timeout: /^\/(ai-config|court)/.test(path) ? 35000 : 15000,
    });
  } catch {
    throw new AdminError('NETWORK', 0);
  }
  if (res.status >= 200 && res.status < 300 && res.body) return res.body;
  throw new AdminError(res.body?.error || (res.status === 404 ? 'NOT_FOUND' : ''), res.status);
}

const qs = params => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  return search.size ? '?' + search : '';
};

export const admin = {
  me: () => call('GET', '/me'),
  overview: () => call('GET', '/overview'),
  settings: () => call('GET', '/settings'),
  aiConfig: () => call('GET', '/ai-config'),
  testAI: data => call('POST', '/ai-config/test', data),
  saveAI: data => call('PATCH', '/ai-config', data),
  saveSettings: patch => call('PATCH', '/settings', patch),
  saveModule: (module, patch) => call('PATCH', '/modules/' + module, patch),
  refresh: module => call('POST', '/modules/' + module + '/refresh', {}),
  jobs: params => call('GET', '/jobs' + qs(params)),
  job: id => call('GET', '/jobs/' + encodeURIComponent(id)),
  items: params => call('GET', '/content' + qs(params)),
  item: id => call('GET', '/content/' + encodeURIComponent(id)),
  create: (module, data) => call('POST', '/content', { module, data }),
  edit: (id, version, data) => call('PATCH', '/content/' + encodeURIComponent(id), { version, data }),
  review: (id, version, action, note) => call('POST', '/content/' + encodeURIComponent(id) + '/review', note ? { version, action, note } : { version, action }),
  explain: (id, version) => call('POST', '/content/' + encodeURIComponent(id) + '/explain', { version }),
  courtCases: () => call('GET', '/court/cases'),
  courtCase: id => call('GET', '/court/cases/' + id),
  createCase: data => call('POST', '/court/cases', { data, published: false }),
  updateCase: (id, body) => call('PATCH', '/court/cases/' + id, body),
  courtRooms: params => call('GET', '/court/rooms' + qs(params)),
  courtRoom: id => call('GET', '/court/rooms/' + id),
  opinions: params => call('GET', '/court/opinions' + qs(params)),
  reviewOpinion: (id, action) => call('POST', '/court/opinions/' + id + '/review', { action }),
  users: params => call('GET', '/users' + qs(params)),
  setDisabled: (id, disabled) => call('PATCH', '/users/' + id, { disabled }),
  revoke: id => call('POST', '/users/' + id + '/revoke-sessions', {}),
};

// 登录状态变化时检查一次管理权限，顶栏据此显示“管理后台”入口
export const adminState = reactive({ isAdmin: false, email: '' });
export async function checkAdmin(signedIn) {
  if (!signedIn) { Object.assign(adminState, { isAdmin: false, email: '' }); return false; }
  try {
    const { user } = await admin.me();
    Object.assign(adminState, { isAdmin: true, email: user.email });
  } catch {
    Object.assign(adminState, { isAdmin: false, email: '' });
  }
  return adminState.isAdmin;
}

// 手动刷新或解读后轮询任务状态，每 3 秒一次，完成或失败后停止
export async function waitJob(id, onUpdate, signal) {
  for (;;) {
    const { job } = await admin.job(id);
    onUpdate?.(job);
    if (job.state === 'succeeded' || job.state === 'failed') return job;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 3000);
      signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('aborted', 'AbortError')); }, { once: true });
    });
  }
}

export const fmtTime = ms => (ms ? new Date(ms).toLocaleString('zh-CN', { hour12: false }) : '—');

// 列表摘要：资讯取标题，法条取法名条号，题目取题干
export function itemTitle(item) {
  const d = item?.data || {};
  if (item?.module === 'laws') return `《${d.law || '未命名法规'}》${d.article || ''}`;
  if (item?.module === 'quiz') return d.q || '未填写题干';
  return d.title || '未填写标题';
}
