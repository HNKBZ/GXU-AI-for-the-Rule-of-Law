<!-- 互动法治热词球：词语分布在球面上缓慢旋转，点击可筛选资讯。 -->
<script setup>
import { onBeforeUnmount, onMounted, reactive } from 'vue';

const props = defineProps({ words: { type: Array, required: true } });
const emit = defineEmits(['pick']);
const items = reactive(props.words.map((text, i, all) => {
  const y = 1 - (i / Math.max(1, all.length - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return { text, x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, style: {} };
}));
let raf = 0;
let paused = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function frame(time) {
  const a = reduced ? 0.6 : time / 7000;
  const cos = Math.cos(a), sin = Math.sin(a);
  for (const item of items) {
    const x = item.x * cos - item.z * sin;
    const z = item.x * sin + item.z * cos;
    const scale = 0.7 + (z + 1) * 0.3;
    item.style = {
      transform: `translate(-50%, -50%) translate(${x * 130}px, ${item.y * 110}px) scale(${scale})`,
      opacity: 0.35 + (z + 1) * 0.32,
      zIndex: Math.round((z + 1) * 50),
      fontSize: 13 + (item.text.length < 4 ? 2 : 0) + 'px',
    };
  }
  if (!paused && !reduced) raf = requestAnimationFrame(frame);
}
onMounted(() => { raf = requestAnimationFrame(frame); });
onBeforeUnmount(() => cancelAnimationFrame(raf));
function pause(value) {
  paused = value;
  cancelAnimationFrame(raf);
  if (!value && !reduced) raf = requestAnimationFrame(frame);
}
</script>

<template>
  <div class="word-sphere" @mouseenter="pause(true)" @mouseleave="pause(false)">
    <button v-for="item in items" :key="item.text" type="button" :style="item.style" @click="emit('pick', item.text)" @focus="pause(true)" @blur="pause(false)">{{ item.text }}</button>
  </div>
</template>
