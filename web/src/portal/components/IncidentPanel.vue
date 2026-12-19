<!-- 边检站的执法情境：先听、先核实，再从四个处置里选一个。内容见 data/incidents.js，状态由 BorderCheckpoint.vue 保管。 -->
<script setup>
defineProps({
  event: { type: Object, required: true },
  checked: { type: Array, required: true },
  heard: { type: Boolean, default: true },
  result: { type: Object, default: null },
});
const emit = defineEmits(['answer', 'check', 'decide']);
const LETTERS = 'ABCD';
</script>

<template>
  <template v-if="!result">
    <button v-if="!heard" class="cp-ring" type="button" @click="emit('answer')"><span aria-hidden="true">📞</span>电话响了，接听</button>
    <div v-else-if="event.voice" class="cp-voice" :class="event.cue" role="status">
      <b>{{ event.voice.who }}</b>
      <p>{{ event.voice.text }}</p>
    </div>
  </template>

  <div v-if="!result || checked.length" class="cp-facts">
    <p class="title">核实情况 <span class="small muted">{{ checked.length }} / {{ event.checks.length }}</span></p>
    <ul v-if="checked.length" aria-live="polite">
      <li v-for="i in checked" :key="i"><b>{{ event.checks[i][0] }}</b>{{ event.checks[i][1] }}</li>
    </ul>
    <div v-if="!result && checked.length < event.checks.length" class="cp-ask">
      <template v-for="(c, i) in event.checks" :key="i"><button v-if="!checked.includes(i)" type="button" @click="emit('check', i)">{{ c[0] }}</button></template>
    </div>
  </div>

  <div v-if="!result && heard" class="cp-options" role="group" aria-label="选择处置方式">
    <p class="title">你会怎么做？<span v-if="checked.length < 2" class="small muted">决定之前，至少核实两项。</span></p>
    <button v-for="(o, i) in event.options" :key="i" type="button" @click="emit('decide', i)"><i>{{ LETTERS[i] }}</i><span>{{ o.text }}</span></button>
  </div>
</template>
