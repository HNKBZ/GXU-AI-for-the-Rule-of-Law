<script setup>
defineProps({ channel: { type: Object, required: true }, intro: { type: String, required: true } });
</script>

<template>
  <header class="channel-hero">
    <div class="wrap">
      <div>
        <span class="tag">{{ channel.no }}</span>
        <h1>{{ channel.name }}<small>{{ channel.subtitle }}</small></h1>
        <p>{{ intro }}</p>
      </div>
      <p class="motto">{{ channel.motto }}</p>
    </div>
  </header>
</template>
