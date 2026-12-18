<script setup>
import { computed } from 'vue';
import ParticleField from './ParticleField.vue';

const props = defineProps({ channel: { type: Object, required: true }, intro: { type: String, required: true } });
const NUMERALS = { 一: '壹', 二: '贰', 三: '叁', 四: '肆', 五: '伍' };
const numeral = computed(() => NUMERALS[props.channel.no.slice(-1)] || '');
</script>

<template>
  <header class="channel-hero">
    <ParticleField :density="0.6" />
    <span class="hero-numeral" aria-hidden="true">{{ numeral }}</span>
    <div class="wrap">
      <div class="hero-enter">
        <span class="tag">{{ channel.no }}</span>
        <h1>{{ channel.name }}<small>{{ channel.subtitle }}</small></h1>
        <span class="gold-rule" aria-hidden="true" />
        <p>{{ intro }}</p>
      </div>
      <p class="motto hero-enter" style="--d: .25s">{{ channel.motto }}</p>
    </div>
  </header>
</template>
