// 《法治边境线——南宁智慧边检站》排班：把执法情境（incidents.js）和查验案件（checkpoint.js）编成班次。
// 主线三个班共 20 关，按主题分配：依法执法 30%、公民权利 25%、权力约束 25%、AI 治理 20%。
import { PACKAGES, TRAVELERS } from './checkpoint.js';
import { INCIDENTS } from './incidents.js';

export const THEMES = {
  law: { name: '依法执法', meter: 'safety' },
  rights: { name: '公民权利', meter: 'rights' },
  power: { name: '权力约束', meter: 'procedure' },
  ai: { name: 'AI 治理', meter: 'rights' },
};

// 查验案件的主题和课件页码，未列出的都属于 AI 治理
const LAW_CASES = ['heart-medicine', 'replica-gun', 'tea-gift', 'gene-samples'];
const SLIDES = {
  'heart-medicine': [27, '可预期：规则明确、程序稳定'],
  'replica-gun': [7, '从“法制”到“法治”'],
  'tea-gift': [12, '人人平等'],
  'gene-samples': [8, '法治与改革：一体两面'],
  'guilin-labeled': [18, '内容标识'],
  'guilin-raw': [18, '内容标识'],
  'cloned-voice': [21, '误读与正解：AI 生成内容无需担责'],
  'festival-price': [22, '免受算法歧视'],
  'biased-ad': [22, '免受算法歧视'],
  'hospital-ct': [15, '四层规范：从法律到标准'],
};

export const EVENTS = [
  ...INCIDENTS,
  ...PACKAGES.map(p => ({ ...p, ...TRAVELERS[p.id], theme: LAW_CASES.includes(p.id) ? 'law' : 'ai', slide: SLIDES[p.id] || [15, '四层规范：从法律到标准'] })),
];
const pick = ids => ids.map(id => EVENTS.find(e => e.id === id));

export const SHIFTS = [
  {
    id: 1, action: 'checkpoint', title: '第一天 · 法律面前人人平等', mood: 'morning',
    brief: '第一天上岗。有人想通融，有人打招呼，有人只因长相就被怀疑。同一把尺子，能不能量所有人？',
    events: pick(['passport-expired', 'leader-call', 'heart-medicine', 'appearance', 'red-envelope', 'replica-gun', 'guilin-labeled']),
  },
  {
    id: 2, action: 'checkpoint-2', title: '第二天 · 尊重和保障权利', mood: 'dusk',
    brief: '今天的难题多半不在行李里，而在你手中的权力：能不能翻手机、怎样搜身、凭什么再查一遍。',
    events: pick(['phone-search', 'hospital-ct', 'body-check', 'no-basis', 'elder', 'court-ban', 'info-leak']),
  },
  {
    id: 3, action: 'checkpoint-3', title: '第三天 · 把权力关进笼子', mood: 'morning',
    brief: 'AI 报警、亲戚说情、旅客申诉。谁来约束机器，谁来约束使用机器的人？',
    events: pick(['face-alarm', 'tea-gift', 'recusal', 'ai-score', 'gene-samples', 'appeal']),
  },
];

// 雨夜随机抽查：从全部关卡里抽 6 位，四个主题都有，AI 只占一位
export const NIGHT = {
  id: 4, action: 'checkpoint-4', title: '雨夜 · 随机抽查', mood: 'night',
  brief: '没有固定主题，前三天没见过的旅客也会出现。每次值班抽到的人不同。',
};
export function nightEvents(random = Math.random) {
  const shuffle = list => list.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const quota = { law: 2, rights: 1, power: 1, ai: 1 };
  quota[random() < 0.5 ? 'rights' : 'power'] += 1;
  return shuffle(Object.entries(quota).flatMap(([theme, n]) => shuffle(EVENTS.filter(e => e.theme === theme)).slice(0, n)));
}

const clamp = value => Math.max(0, Math.min(100, value));
export const METERS = { safety: '安全', rights: '权利', procedure: '规范' };

// 情境判分：选对，本主题的数值加 10；选错，受损的数值各减 15；只要越权，规范一定受损。
// 决定之前至少核实两项，规范再加 5；没有核实就决定，规范减 5。
export function decideIncident(meters, event, index, checked) {
  const option = event.options[index];
  const delta = { safety: 0, rights: 0, procedure: checked >= 2 ? 5 : -5 };
  if (option.ok) delta[THEMES[event.theme].meter] += 10;
  else for (const key of new Set([...option.hurt, ...(option.breach ? ['procedure'] : [])])) delta[key] -= 15;
  const next = Object.fromEntries(Object.entries(meters).map(([key, value]) => [key, clamp(value + (delta[key] || 0))]));
  return { correct: Boolean(option.ok), breach: option.breach || null, meters: next, checks: [{ text: '决定前核实两项以上', ok: checked >= 2 }, { text: '依法行使权力', ok: !option.breach }] };
}

// 评价：判断正确是一方面，有没有越权是另一方面。有越权记录，就不能评为金牌。
export function evaluate(correct, total, breaches) {
  if (correct === total && !breaches) return { title: '金牌执法者', note: '判断全部正确，也没有一次越权。' };
  if (breaches >= 3) return { title: '停岗培训', note: '越权次数过多。检查别人之前，先要管住自己手里的权力。' };
  if (correct >= total - 2) return { title: '合格执法者', note: breaches ? '大部分判断正确，但有越权记录，请对照条文改正。' : '大部分判断正确，回看报告里的失误项即可。' };
  return { title: '见习执法者', note: '建议对照案头法规再值一班。先核实，再决定。' };
}

// 各主题的答对情况，用于结算
export function themeScores(events, history) {
  return Object.entries(THEMES).map(([id, theme]) => {
    const list = events.filter(e => e.theme === id);
    return { id, name: theme.name, total: list.length, correct: list.filter(e => history[e.id]?.correct).length };
  }).filter(t => t.total);
}
