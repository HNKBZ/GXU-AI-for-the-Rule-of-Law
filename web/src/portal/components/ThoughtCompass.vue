<!-- 习近平法治思想“十一个坚持”星盘：点选节点后金线指向该项，右侧给出要义和对应频道。 -->
<script setup>
import { computed, ref } from 'vue';
import { CHANNELS, COMPASS } from '../data/content.js';
import { href } from '../router.js';
import SpeakButton from './SpeakButton.vue';

const index = ref(0);
const item = computed(() => COMPASS[index.value]);
const channel = computed(() => CHANNELS.find(c => c.id === item.value.channel));
const turn = step => { index.value = (index.value + step + COMPASS.length) % COMPASS.length; };

const nodes = COMPASS.map((c, i) => {
  const angle = -Math.PI / 2 + i / COMPASS.length * Math.PI * 2;
  return { ...c, x: 210 + Math.cos(angle) * 158, y: 210 + Math.sin(angle) * 158, width: c.short.length * 15 + 20 };
});
const beam = computed(() => nodes[index.value]);
</script>

<template>
  <div class="thought">
    <div class="thought-dial">
      <!-- 刻度环单独成层，只做旋转变换，不引起重绘。 -->
      <svg class="thought-ring outer" viewBox="0 0 420 420" aria-hidden="true">
        <circle cx="210" cy="210" r="203" stroke-dasharray="2 7" /><circle cx="210" cy="210" r="195" stroke-dasharray="18 10" stroke-opacity=".45" />
      </svg>
      <svg class="thought-ring inner" viewBox="0 0 420 420" aria-hidden="true">
        <circle cx="210" cy="210" r="100" stroke-dasharray="22 14 6 14" /><circle cx="210" cy="210" r="86" stroke-dasharray="4 6" stroke-opacity=".5" />
      </svg>
      <svg viewBox="0 0 420 420" role="group" aria-label="习近平法治思想十一个坚持">
        <defs>
          <linearGradient id="thought-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8741a" /><stop offset=".45" stop-color="#f3d27a" /><stop offset="1" stop-color="#a8741a" /></linearGradient>
        </defs>
        <circle class="orbit-line" cx="210" cy="210" r="158" />
        <line v-for="n in nodes" :key="n.short" class="ray" x1="210" y1="210" :x2="n.x" :y2="n.y" />
        <line :key="index" class="beam" x1="210" y1="210" :x2="beam.x" :y2="beam.y" pathLength="1" />
        <circle class="core-edge" cx="210" cy="210" r="68" />
        <circle class="core" cx="210" cy="210" r="63" />
        <text class="core-text" x="210" y="206" text-anchor="middle">习近平</text>
        <text class="core-text" x="210" y="230" text-anchor="middle">法治思想</text>
        <g
          v-for="(n, i) in nodes" :key="n.title" class="thought-node" :class="{ on: i === index }" tabindex="0" role="button"
          :aria-label="n.title" :aria-pressed="i === index" @click="index = i" @keydown.enter="index = i" @keydown.space.prevent="index = i"
        >
          <rect :x="n.x - n.width / 2" :y="n.y - 15" :width="n.width" height="30" rx="15" />
          <text :x="n.x" :y="n.y + 5" text-anchor="middle">{{ n.short }}</text>
        </g>
      </svg>
    </div>
    <div class="thought-card" aria-live="polite">
      <div class="thought-top">
        <span class="chip gold num">第 {{ index + 1 }} 项 / 共 {{ COMPASS.length }} 项</span>
        <span class="thought-turn">
          <button class="btn small" type="button" @click="turn(-1)">上一项</button><button class="btn small" type="button" @click="turn(1)">下一项</button>
        </span>
      </div>
      <h3>{{ item.title }}</h3>
      <p>{{ item.essence }}</p>
      <p class="thought-here"><b>在本站</b>{{ item.here }}</p>
      <div class="thought-go">
        <a class="btn primary" :href="href(channel.path)">前往「{{ channel.name }}」</a>
        <SpeakButton :id="'compass-' + index" :text="item.title + '。' + item.essence" />
      </div>
    </div>
  </div>
</template>
