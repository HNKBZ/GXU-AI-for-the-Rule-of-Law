<script setup>
import { computed } from 'vue';
import { CHANNELS, ROLES } from '../data/content.js';
import { href, route } from '../router.js';
import { BADGES, litCount, nextTheme, state, THEMES, toggleTheme } from '../store.js';
import { adminState } from '../admin/api.js';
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
        <button class="theme-btn" type="button" :title="'切换到' + nextTheme().name" :aria-label="'当前皮肤' + THEMES.find(t => t.id === state.theme).name + '，切换到' + nextTheme().name" @click="toggleTheme">
          <span class="swatch" aria-hidden="true" />
          <span class="theme-name">{{ THEMES.find(t => t.id === state.theme).name }}</span>
        </button>
        <template v-if="signedIn">
          <a v-if="adminState.isAdmin" class="btn small" :href="href('/admin')">管理后台</a>
          <span class="user-chip" :title="auth.user.email">{{ auth.user.email }}</span>
          <button class="btn small" type="button" @click="auth.signOut">退出</button>
        </template>
        <a v-else class="btn small primary" :href="href('/login')">登录 / 注册</a>
      </div>
    </div>
  </header>
</template>
