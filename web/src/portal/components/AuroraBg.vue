<!-- 全站背景：静态的柔和彩色光斑（不做动画、不用模糊滤镜，几乎不占渲染），加顶部滚动进度条。 -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const progress = ref(0);
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.value = max > 0 ? scrollY / max : 0;
    ticking = false;
  });
}
onMounted(() => { addEventListener('scroll', onScroll, { passive: true }); onScroll(); });
onBeforeUnmount(() => removeEventListener('scroll', onScroll));
</script>

<template>
  <div class="aurora-bg" aria-hidden="true" />
  <div class="scroll-progress" aria-hidden="true" :style="{ transform: `scaleX(${progress})` }" />
</template>
