<!-- 徽章图形：六角形烫金章，中心为频道首字。 -->
<script setup>
defineProps({ char: { type: String, required: true }, lit: { type: Boolean, default: false } });
</script>

<template>
  <svg viewBox="0 0 80 80" aria-hidden="true">
    <defs>
      <linearGradient id="badge-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f3dea4" /><stop offset=".5" stop-color="#c9a24f" /><stop offset="1" stop-color="#8e6a2a" />
      </linearGradient>
    </defs>
    <path d="M40 4 71 22v36L40 76 9 58V22Z" fill="url(#badge-gold)" />
    <path d="M40 11 65 25.5v29L40 69 15 54.5v-29Z" :fill="lit ? '#1b2f57' : '#5f6b80'" />
    <path d="M40 17 59 28.5v23L40 63 21 51.5v-23Z" fill="none" stroke="#e7cd8a" stroke-opacity=".6" stroke-dasharray="2 3" />
    <text x="40" y="47" text-anchor="middle" font-size="20" font-weight="700" fill="#f3dea4" font-family="STZhongsong, SimSun, serif">{{ char }}</text>
  </svg>
</template>
