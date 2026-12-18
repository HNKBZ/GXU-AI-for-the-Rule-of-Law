<!-- 宣判后的讲解：裁判要点、AI 错误、逐份证据、理论锚点和依据。法官、评议团和多人房间共用。 -->
<script setup>
import { computed } from 'vue';
import { FINDINGS } from '../data/court.js';
import { lawsOf } from '../data/laws.js';
import LawCard from './LawCard.vue';

const props = defineProps({
  c: { type: Object, required: true },
  findings: { type: Object, default: null }, // 法官的证据认定；评议团没有
  picked: { type: Array, default: () => [] }, // 法官勾选的 AI 错误
});
const realFlaws = computed(() => props.c.advice.flaws.filter(f => f.right));
const wrongPicks = computed(() => props.c.advice.flaws.filter(f => !f.right && props.picked.includes(f.id)));
const laws = computed(() => lawsOf([...new Set([...props.c.verdict.core, ...props.c.basis])]));
</script>

<template>
  <h4>裁判要点</h4>
  <ol class="ct-holding"><li v-for="t in c.holding" :key="t">{{ t }}</li></ol>
  <h4>AI 助理错在哪</h4>
  <ul class="ct-flaws"><li v-for="f in realFlaws" :key="f.id">✗ {{ f.text }}</li></ul>
  <p v-for="f in wrongPicks" :key="f.id" class="note small">你勾选的“{{ f.text }}”不成立：{{ f.why }}</p>
  <details>
    <summary>逐份证据应当怎样认定</summary>
    <ul class="ct-review">
      <li v-for="e in c.evidence" :key="e.id">
        <b>{{ e.icon }} {{ e.name }}</b>
        <span class="chip" :class="findings ? (findings[e.id] === e.answer ? 'green' : 'red') : 'gold'">{{ FINDINGS[e.answer] }}</span>
        <p v-if="findings && findings[e.id] !== e.answer" class="small">审判中的认定：{{ FINDINGS[findings[e.id]] || '没有认定' }}</p>
        <p class="small muted">{{ e.why }}</p>
      </li>
    </ul>
  </details>
  <div class="ct-anchor"><b>{{ c.anchor.title }}</b><p>{{ c.anchor.body }}</p></div>
  <details>
    <summary>主要依据</summary>
    <LawCard v-for="law in laws" :key="law.id" :law="law" :plain="false" />
  </details>
  <p class="small muted">{{ c.simplify }}</p>
</template>
