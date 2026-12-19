<!-- 互动法治热词球：词语分布在球面上缓慢旋转，点击可筛选资讯。 -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({ words: { type: Array, required: true }, selected: String });
const emit = defineEmits(['pick']);
// 后端资讯异步到达或重新同步时，按最新热词重建球面坐标。
const points = computed(() => props.words.map((text, i, all) => {
  const y = 1 - (i + 0.5) / all.length * 2;
  const r = Math.sqrt(1 - y * y);
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return { text, x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };
}));
const angle = ref(0.6);
const items = computed(() => {
  const cos = Math.cos(angle.value), sin = Math.sin(angle.value);
  return points.value.map(item => {
    const x = item.x * cos - item.z * sin;
    const z = item.x * sin + item.z * cos;
    const scale = 0.7 + (z + 1) * 0.3;
    const style = {
      transform: `translate(-50%, -50%) translate(calc(${x} * var(--radius-x)), ${item.y * 124}px) scale(${scale})`,
      '--depth': Math.round((z + 1) * 50),
      '--alpha': 0.35 + (z + 1) * 0.32,
      fontSize: 13 + (item.text.length < 4 ? 2 : 0) + 'px',
    };
    return { text: item.text, style };
  });
});

let raf = 0;
let previous = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(time) {
  if (previous) angle.value += Math.min(time - previous, 100) / 7000;
  previous = time;
  raf = requestAnimationFrame(frame);
}
function pause() {
  cancelAnimationFrame(raf);
  previous = raf = 0;
}
function resume(event) {
  if (reduced || raf || event?.currentTarget.matches(':hover, :focus-within')) return;
  raf = requestAnimationFrame(frame);
}
onMounted(resume);
onBeforeUnmount(pause);
</script>

<template>
  <div class="word-sphere" @pointerenter="pause" @pointerleave="resume" @focusin="pause" @focusout="resume">
    <button v-for="item in items" :key="item.text" type="button" :style="item.style"
      :aria-pressed="selected === item.text" @click="emit('pick', item.text)">{{ item.text }}</button>
  </div>
</template>

<style scoped>
.word-sphere { container-type: inline-size; isolation: isolate; }
.word-sphere button {
  --radius-x: clamp(0px, 50cqw - 60px, 200px);
  z-index: var(--depth);
  opacity: var(--alpha);
}
.word-sphere button:is(:hover, :focus-visible, [aria-pressed="true"]) {
  z-index: 101;
  opacity: 1;
  color: var(--gold-ink);
  background: var(--panel);
  box-shadow: 0 0 0 1px var(--gold);
}
</style>
