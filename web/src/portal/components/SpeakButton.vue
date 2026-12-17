<script setup>
import { canSpeak, speak, speakingId } from '../speech.js';

const props = defineProps({ text: { type: String, required: true }, id: { type: String, required: true }, label: { type: String, default: '朗读' } });
</script>

<template>
  <button v-if="canSpeak" class="btn small ghost" type="button" :aria-pressed="speakingId === props.id" @click="speak(props.text, props.id)">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4z" /><path v-if="speakingId !== props.id" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /><path v-else d="M16 9l6 6M22 9l-6 6" />
    </svg>
    {{ speakingId === props.id ? '停止' : props.label }}
  </button>
</template>
