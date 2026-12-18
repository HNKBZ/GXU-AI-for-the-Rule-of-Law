<script setup>
import SpeakButton from './SpeakButton.vue';

defineProps({ law: { type: Object, required: true }, plain: { type: Boolean, default: true } });
</script>

<template>
  <article class="law-card">
    <header>
      <p><span class="law-name">《{{ law.law }}》</span> <span class="muted small">{{ law.article }}</span></p>
      <span style="display:flex;gap:6px;align-items:center">
        <span class="chip" :class="law.verbatim ? 'gold' : 'amber'">{{ law.verbatim ? '原文' : '要点' }}</span>
        <SpeakButton :id="'law-' + law.id" :text="law.law + law.article + '。' + law.text" />
      </span>
    </header>
    <blockquote>{{ law.text }}</blockquote>
    <a v-if="law.source" class="law-link" :href="law.source" target="_blank" rel="noopener noreferrer">核对官方原文 ↗</a>
    <p v-if="plain" class="plain">白话：{{ law.plain }}</p>
  </article>
</template>
