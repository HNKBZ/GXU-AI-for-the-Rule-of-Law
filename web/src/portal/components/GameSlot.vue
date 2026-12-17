<script setup>
defineProps({ title: { type: String, required: true }, desc: { type: String, required: true } });
</script>

<template>
  <aside class="game-slot">
    <span class="chip">互动游戏 · 待定</span>
    <div>
      <strong>参考方向《{{ title }}》</strong>
      <p>{{ desc }}</p>
      <p class="small" style="margin-top:4px">该玩法待组内商定后开发，目前完成本频道的工具体验即可点亮徽章。</p>
    </div>
  </aside>
</template>
