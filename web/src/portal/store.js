// 全站状态：皮肤、角色、徽章与使用次数，保存在本机 localStorage。
import { reactive, watch } from 'vue';
import { fetchProgress, pushProgress, sendEvent, signedIn } from './api.js';

const KEY = 'gfzj.state';

// 每个徽章需要完成的不同互动数量。
export const BADGES = [
  { id: 'home', name: '每日明法章', place: '首页', need: 1, tip: '完成一次“今日法治情景盲盒”' },
  { id: 'history', name: '法脉溯源章', place: '频道一 · 法脉长河', need: 2, tip: '浏览编年史节点、星图或判例卷宗' },
  { id: 'global', name: '全球法眼章', place: '频道二 · 全球法眼', need: 2, tip: '阅读资讯、查看东盟地图、治理矩阵或在法治边境线值班' },
  { id: 'popular', name: '桂智普法章', place: '频道三 · 桂智普法', need: 2, tip: '使用普法台、照妖镜、文书生成器，或玩互动影游《试用期》' },
  { id: 'compliance', name: '合规匠心章', place: '频道四 · 合规工坊', need: 2, tip: '完成鉴真、水印签发、代码审计或体检' },
  { id: 'ethics', name: '智理向善章', place: '频道五 · 智理伦理', need: 2, tip: '调节算法滑块、参与思辨、模拟法庭或签署公约' },
];

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

const saved = load();

// 三套皮肤，按顺序循环切换。themeVersion 升级时把旧用户也带到新的默认皮肤。
export const THEMES = [
  { id: 'vivid', name: '明亮中国红', color: '#fdf9f7' },
  { id: 'ivory', name: '宪章雅白', color: '#f6f3ea' },
  { id: 'ocean', name: '深海法蓝', color: '#071426' },
];
const THEME_VERSION = 3;
const savedTheme = saved.themeVersion === THEME_VERSION && THEMES.some(t => t.id === saved.theme) ? saved.theme : 'vivid';

export const state = reactive({
  theme: savedTheme,
  themeVersion: THEME_VERSION,
  role: saved.role || '',
  actions: saved.actions || {}, // { history: ['timeline', 'case'] }
  counters: { checks: 0, lessons: 0, ...saved.counters },
  pledges: saved.pledges || [],
  quizDay: saved.quizDay || '',
  speech: { voice: '', rate: 1, ...saved.speech },
});

watch(state, value => {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 隐私模式下只保留到页面关闭 */ }
}, { deep: true });

watch(() => state.theme, theme => {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES.find(t => t.id === theme).color);
}, { immediate: true });

export function toggleTheme() {
  const i = THEMES.findIndex(t => t.id === state.theme);
  state.theme = THEMES[(i + 1) % THEMES.length].id;
}
export const nextTheme = () => THEMES[(THEMES.findIndex(t => t.id === state.theme) + 1) % THEMES.length];

// 记录一次频道内的互动。kind 为 checks 时计入“合规体检”，lessons 计入“普法”。
export function record(channel, action, kind) {
  const list = state.actions[channel] || (state.actions[channel] = []);
  if (!list.includes(action)) {
    list.push(action);
    queueProgressPush();
  }
  if (kind) {
    state.counters[kind] = (state.counters[kind] || 0) + 1;
    void sendEvent(kind);
  }
}

// ---- 登录后与服务器同步徽章进度：服务器与本机取并集，换设备也能保留 ----
function mergeInto(target, source) {
  for (const [channel, list] of Object.entries(source || {})) {
    const mine = target[channel] || (target[channel] = []);
    for (const action of list) if (!mine.includes(action)) mine.push(action);
  }
}

let pushTimer;
function queueProgressPush() {
  if (!signedIn()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    try { mergeInto(state.actions, (await pushProgress(state.actions)).actions); } catch { /* 下次互动时再同步 */ }
  }, 800);
}

export async function syncProgress() {
  if (!signedIn()) return false;
  try {
    mergeInto(state.actions, (await fetchProgress()).actions);
    mergeInto(state.actions, (await pushProgress(state.actions)).actions);
    return true;
  } catch {
    return false;
  }
}

export function badgeLit(badge) {
  return (state.actions[badge.id]?.length || 0) >= badge.need;
}

export function litCount() {
  return BADGES.filter(badgeLit).length;
}
