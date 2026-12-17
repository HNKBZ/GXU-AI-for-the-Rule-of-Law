<!-- 四维雷达图：对比两组得分。 -->
<script setup>
import { computed } from 'vue';

const props = defineProps({ labels: { type: Array, required: true }, series: { type: Array, required: true } });
const C = 160;
const R = 110;
const angle = i => -Math.PI / 2 + (i / props.labels.length) * Math.PI * 2;
const pt = (i, v) => [C + Math.cos(angle(i)) * R * v / 100, C + Math.sin(angle(i)) * R * v / 100];
const polys = computed(() => props.series.map(s => ({ ...s, points: s.values.map((v, i) => pt(i, v).join(',')).join(' ') })));
</script>

<template>
  <figure class="radar">
    <svg viewBox="0 0 320 320" role="img" :aria-label="series.map(s => s.name + '：' + labels.map((l, i) => l + s.values[i]).join('，')).join('；')">
      <polygon v-for="k in [25, 50, 75, 100]" :key="k" class="ring" :points="labels.map((_, i) => pt(i, k).join(',')).join(' ')" />
      <line v-for="(_, i) in labels" :key="'a' + i" class="axis" :x1="C" :y1="C" :x2="pt(i, 100)[0]" :y2="pt(i, 100)[1]" />
      <polygon v-for="s in polys" :key="s.name" :points="s.points" :fill="s.color" fill-opacity=".22" :stroke="s.color" stroke-width="2" />
      <text v-for="(l, i) in labels" :key="'t' + i" :x="pt(i, 122)[0]" :y="pt(i, 122)[1] + 4" text-anchor="middle">{{ l }}</text>
    </svg>
    <figcaption style="display:flex;justify-content:center;gap:16px;font-size:13px">
      <span v-for="s in series" :key="s.name"><i :style="{ display: 'inline-block', width: '10px', height: '10px', background: s.color, marginRight: '5px', borderRadius: '2px' }" />{{ s.name }}</span>
    </figcaption>
  </figure>
</template>
