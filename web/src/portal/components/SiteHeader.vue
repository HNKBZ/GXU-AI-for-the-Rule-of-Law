<script setup>
import { computed } from 'vue';
import { CHANNELS, ROLES } from '../data/content.js';
import { href, route } from '../router.js';
import { BADGES, litCount, state, toggleTheme } from '../store.js';
import Emblem from './Emblem.vue';

const props = defineProps({ auth: { type: Object, required: true } });
const highlighted = computed(() => ROLES.find(r => r.id === state.role)?.channels || []);
const signedIn = computed(() => props.auth.status === 'signedIn');
</script>

<template>
  <header class="site-header">
    <div class="wrap">
      <a class="brand-link" :href="href('/')" aria-label="桂法智鉴首页">
        <Emblem />
        <span class="brand-text"><strong>桂法智鉴</strong><span>AI 赋能法治建设与智能治理综合平台</span></span>
      </a>
      <nav class="main-nav" aria-label="频道导航">
        <a :href="href('/')" :aria-current="route.path === '/' ? 'page' : undefined">首页</a>
        <a
          v-for="c in CHANNELS" :key="c.id" :href="href(c.path)" :class="{ hl: highlighted.includes(c.id) && route.path !== c.path }"
          :aria-current="route.path === c.path ? 'page' : undefined"
        >{{ c.name }}</a>
      </nav>
      <div class="header-tools">
        <a class="badge-pill" :href="href('/honor')" title="法治徽章与荣誉证书">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 20.5 7v10L12 22 3.5 17V7z" /></svg>
          <span class="num">{{ litCount() }}/{{ BADGES.length }}</span>
        </a>
        <button class="icon-btn" type="button" :title="state.theme === 'ocean' ? '切换到宪章雅白' : '切换到深海法蓝'" :aria-label="state.theme === 'ocean' ? '切换到宪章雅白皮肤' : '切换到深海法蓝皮肤'" @click="toggleTheme">
          <svg v-if="state.theme === 'ocean'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
        </button>
        <template v-if="signedIn">
          <span class="user-chip" :title="auth.user.email">{{ auth.user.email }}</span>
          <button class="btn small" type="button" @click="auth.signOut">退出</button>
        </template>
        <a v-else class="btn small primary" :href="href('/login')">登录 / 注册</a>
      </div>
    </div>
  </header>
</template>
