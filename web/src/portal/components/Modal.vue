<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

defineProps({ title: { type: String, required: true } });
const emit = defineEmits(['close']);
const box = ref(null);
const onKey = event => { if (event.key === 'Escape') emit('close'); };
let previous;
onMounted(async () => {
  previous = document.activeElement;
  document.addEventListener('keydown', onKey);
  await nextTick();
  box.value?.focus();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  previous?.focus?.();
});
</script>

<template>
  <Teleport to=".portal">
    <div class="modal-backdrop" @click.self="emit('close')">
      <div ref="box" class="modal" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
        <div class="modal-head">
          <h2>{{ title }}</h2>
          <button class="icon-btn" type="button" aria-label="关闭" @click="emit('close')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>
