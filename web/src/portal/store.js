// 全站状态：皮肤、角色、徽章与使用次数，保存在本机 localStorage。
import { reactive, watch } from 'vue';

const KEY = 'gfzj.state';

// 每个徽章需要完成的不同互动数量。
export const BADGES = [
  { id: 'home', name: '每日明法章', place: '首页', need: 1, tip: '完成一次“今日法治情景盲盒”' },
  { id: 'history', name: '法脉溯源章', place: '频道一 · 法脉长河', need: 2, tip: '浏览编年史节点、星图或判例卷宗' },
  { id: 'global', name: '全球法眼章', place: '频道二 · 全球法眼', need: 2, tip: '阅读资讯、查看东盟地图或治理矩阵' },
  { id: 'popular', name: '桂智普法章', place: '频道三 · 桂智普法', need: 2, tip: '使用普法台、照妖镜、文书生成器等工具' },
  { id: 'compliance', name: '合规匠心章', place: '频道四 · 合规工坊', need: 2, tip: '完成鉴真、水印签发、代码审计或体检' },
  { id: 'ethics', name: '智理向善章', place: '频道五 · 智理伦理', need: 2, tip: '调节算法滑块、参与思辨或签署公约' },
];

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

const saved = load();

export const state = reactive({
  theme: saved.theme === 'ocean' ? 'ocean' : 'ivory',
  role: saved.role || '',
  actions: saved.actions || {}, // { history: ['timeline', 'case'] }
  counters: { checks: 0, lessons: 0, ...saved.counters },
  pledges: saved.pledges || [],
  quizDay: saved.quizDay || '',
});

watch(state, value => {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* 隐私模式下只保留到页面关闭 */ }
}, { deep: true });

watch(() => state.theme, theme => {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'ocean' ? '#071426' : '#f6f3ea');
}, { immediate: true });

export function toggleTheme() {
  state.theme = state.theme === 'ocean' ? 'ivory' : 'ocean';
}

// 记录一次频道内的互动。kind 为 checks 时计入“合规体检”，lessons 计入“普法”。
export function record(channel, action, kind) {
  const list = state.actions[channel] || (state.actions[channel] = []);
  if (!list.includes(action)) list.push(action);
  if (kind) state.counters[kind] = (state.counters[kind] || 0) + 1;
}

export function badgeLit(badge) {
  return (state.actions[badge.id]?.length || 0) >= badge.need;
}

export function litCount() {
  return BADGES.filter(badgeLit).length;
}
