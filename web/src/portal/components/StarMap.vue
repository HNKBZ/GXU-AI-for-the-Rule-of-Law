<!-- 全屏动态法治知识星图：简易力导向布局，可拖拽节点；检索时高亮从“习近平法治思想”到目标节点的推理路径。 -->
<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { STAR_LINKS, STAR_NODES } from '../data/content.js';

const emit = defineEmits(['select']);
const W = 900;
const H = 520;
const COLORS = { thought: '#e2c88a', concept: '#f08a7e', law: '#7fb0ff', case: '#8fe0b5' };
const SIZES = { thought: 16, concept: 9, law: 10, case: 8 };

const nodes = reactive(STAR_NODES.map((n, i) => {
  const angle = (i / STAR_NODES.length) * Math.PI * 2;
  const r = n.type === 'thought' ? 0 : 150 + (i % 3) * 40;
  return { ...n, x: W / 2 + Math.cos(angle) * r, y: H / 2 + Math.sin(angle) * r, vx: 0, vy: 0 };
}));
const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
const links = STAR_LINKS.map(([a, b]) => ({ a: byId[a], b: byId[b] }));
const query = ref('');
const svg = ref(null);
let dragging = null;
let raf = 0;
let heat = 1;

const neighbors = {};
for (const [a, b] of STAR_LINKS) {
  (neighbors[a] ||= []).push(b);
  (neighbors[b] ||= []).push(a);
}

// 广度优先搜索：从中心到命中节点的最短路径。
const path = computed(() => {
  const q = query.value.trim();
  if (!q) return null;
  const target = nodes.find(n => n.label.includes(q)) || nodes.find(n => q.split('').filter(ch => n.label.includes(ch)).length >= Math.min(3, q.length));
  if (!target) return [];
  const prev = { xi: null };
  const queue = ['xi'];
  while (queue.length) {
    const id = queue.shift();
    if (id === target.id) break;
    for (const next of neighbors[id] || []) if (!(next in prev)) { prev[next] = id; queue.push(next); }
  }
  const result = [];
  for (let id = target.id; id; id = prev[id]) result.unshift(id);
  return result;
});
const onPath = id => path.value?.includes(id);
const linkOn = link => {
  const p = path.value;
  if (!p) return false;
  const i = p.indexOf(link.a.id);
  const j = p.indexOf(link.b.id);
  return i >= 0 && j >= 0 && Math.abs(i - j) === 1;
};

function tick() {
  if (heat > 0.02) {
    for (const a of nodes) {
      for (const b of nodes) {
        if (a === b) continue;
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = Math.max(dx * dx + dy * dy, 80);
        const f = 5200 / d2;
        a.vx += dx * f / Math.sqrt(d2);
        a.vy += dy * f / Math.sqrt(d2);
      }
    }
    for (const { a, b } of links) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - 125) * 0.02;
      a.vx += dx / d * f; a.vy += dy / d * f;
      b.vx -= dx / d * f; b.vy -= dy / d * f;
    }
    for (const n of nodes) {
      n.vx += (W / 2 - n.x) * 0.0022;
      n.vy += (H / 2 - n.y) * 0.005;
      if (n === dragging || n.id === 'xi') { n.vx = n.vy = 0; continue; }
      n.x = Math.max(30, Math.min(W - 30, n.x + n.vx * heat));
      n.y = Math.max(60, Math.min(H - 24, n.y + n.vy * heat));
      n.vx *= 0.6; n.vy *= 0.6;
    }
    heat *= 0.985;
  }
  raf = requestAnimationFrame(tick);
}

function point(event) {
  const rect = svg.value.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width * W, y: (event.clientY - rect.top) / rect.height * H };
}
function down(node, event) {
  dragging = node;
  heat = Math.max(heat, 0.4);
  event.target.setPointerCapture?.(event.pointerId);
  emit('select', node);
}
function move(event) {
  if (!dragging) return;
  const p = point(event);
  dragging.x = p.x; dragging.y = p.y;
  heat = Math.max(heat, 0.3);
}
function up() { dragging = null; }

onMounted(() => {
  byId.xi.x = W / 2; byId.xi.y = H / 2;
  raf = requestAnimationFrame(tick);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<template>
  <div class="starmap">
    <svg ref="svg" :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="法治知识星图" @pointermove="move" @pointerup="up" @pointerleave="up">
      <defs>
        <filter id="star-glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <line v-for="(l, i) in links" :key="i" class="link" :class="{ on: linkOn(l) }" :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y" />
      <g
        v-for="n in nodes" :key="n.id" class="node-g" :class="{ on: onPath(n.id), dim: path && path.length && !onPath(n.id) }"
        :transform="`translate(${n.x},${n.y})`" tabindex="0" role="button" :aria-label="n.label"
        @pointerdown="down(n, $event)" @keydown.enter="emit('select', n)"
      >
        <circle :r="SIZES[n.type] + (onPath(n.id) ? 3 : 0)" :fill="COLORS[n.type]" filter="url(#star-glow)" />
        <text :y="SIZES[n.type] + 15" text-anchor="middle">{{ n.label }}</text>
      </g>
    </svg>
    <div class="starmap-tools">
      <input v-model="query" class="input" placeholder="检索：如 杀熟、人脸、声音、骑手" aria-label="检索星图" />
      <span v-if="path && !path.length" class="chip red">未找到相关节点</span>
      <span v-else-if="path" class="chip gold">推理路径：{{ path.map(id => byId[id].label).join(' → ') }}</span>
      <span class="legend" style="margin-left:auto">
        <span><i :style="{ background: COLORS.thought }" />思想</span>
        <span><i :style="{ background: COLORS.concept }" />理念</span>
        <span><i :style="{ background: COLORS.law }" />法规</span>
        <span><i :style="{ background: COLORS.case }" />判例</span>
      </span>
    </div>
  </div>
</template>
