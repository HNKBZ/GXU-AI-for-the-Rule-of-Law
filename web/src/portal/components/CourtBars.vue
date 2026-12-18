<!-- 投票分布条。counts 为 { 选项: 票数 }，names 为 { 选项: 名称 } -->
<script setup>
import { computed } from 'vue';
const props = defineProps({ counts: { type: Object, required: true }, names: { type: Object, required: true } });
// 同一组的名称列等宽，分布条才能左对齐
const label = computed(() => Math.max(5, ...Object.values(props.names).map(name => name.length)) + 'em');
const total = computed(() => Object.values(props.counts).reduce((s, n) => s + n, 0));
</script>

<template>
  <div v-for="(name, id) in names" :key="id" class="ct-bar" :style="{ '--label': label }">
    <span>{{ name }}</span><i><b :class="id" :style="{ width: Math.round(100 * (counts[id] || 0) / Math.max(1, total)) + '%' }" /></i><em class="num">{{ counts[id] || 0 }} 票</em>
  </div>
</template>
