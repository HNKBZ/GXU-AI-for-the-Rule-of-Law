<script setup>
import { computed } from 'vue';

const props = defineProps({ total: { type: Number, default: 0 }, size: { type: Number, default: 20 } });
const page = defineModel({ type: Number, default: 1 });
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.size)));
</script>

<template>
  <nav v-if="total > size" class="admin-pager" aria-label="分页">
    <button class="btn small" type="button" :disabled="page <= 1" @click="page--">上一页</button>
    <span class="small">第 {{ page }} / {{ pages }} 页 · 共 {{ total }} 条</span>
    <button class="btn small" type="button" :disabled="page >= pages" @click="page++">下一页</button>
  </nav>
  <p v-else class="muted small admin-pager">共 {{ total }} 条</p>
</template>
