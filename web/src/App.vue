<script setup>
import { computed, watch, watchEffect } from 'vue';
import { createAuthClient } from './auth/core.js';
import { request, storage } from './auth/platform.js';
import { useAuth } from './auth/useAuth.js';
import AuthForm from './components/AuthForm.vue';
import Assistant from './portal/components/Assistant.vue';
import SiteFooter from './portal/components/SiteFooter.vue';
import SiteHeader from './portal/components/SiteHeader.vue';
import { CHANNELS } from './portal/data/content.js';
import ComplianceChannel from './portal/pages/ComplianceChannel.vue';
import EthicsChannel from './portal/pages/EthicsChannel.vue';
import GlobalChannel from './portal/pages/GlobalChannel.vue';
import HistoryChannel from './portal/pages/HistoryChannel.vue';
import HomePage from './portal/pages/HomePage.vue';
import HonorPage from './portal/pages/HonorPage.vue';
import PopularChannel from './portal/pages/PopularChannel.vue';
import { go, href, route } from './portal/router.js';
import { stopSpeaking } from './portal/speech.js';

// 门户无需登录即可浏览；登录后可在多端同步账号（徽章目前保存在本机）。
const auth = useAuth(createAuthClient({ request, storage }));
auth.restore();

const PAGES = {
  '/': HomePage,
  '/history': HistoryChannel,
  '/global': GlobalChannel,
  '/popular': PopularChannel,
  '/compliance': ComplianceChannel,
  '/ethics': EthicsChannel,
  '/honor': HonorPage,
};
const page = computed(() => PAGES[route.path] || HomePage);
const onLogin = computed(() => route.path === '/login' && auth.status !== 'signedIn');

watch(() => auth.status, status => { if (status === 'signedIn' && route.path === '/login') go('/'); });
watch(() => route.path, stopSpeaking);

watchEffect(() => {
  const channel = CHANNELS.find(c => c.path === route.path);
  const title = onLogin.value ? (auth.registering ? '注册' : '登录') : route.path === '/honor' ? '法治徽章' : channel ? channel.name : '全景智慧中枢';
  document.title = title + ' - 桂法智鉴';
});
</script>

<template>
  <div v-if="onLogin" class="layout" :class="{ registering: auth.registering }">
    <header class="brand">
      <p class="brand-name">桂法智鉴</p>
      <p class="brand-lab">AI 赋能法治建设与智能治理综合平台</p>
    </header>

    <main class="card">
      <p v-if="auth.status === 'checking'" class="muted" role="status">正在检查登录状态…</p>
      <section v-else-if="auth.status === 'offline'">
        <h1>暂时连接不上服务器</h1>
        <p class="lead">你的登录状态仍保留在本机，恢复连接后可以继续使用。</p>
        <button class="primary" type="button" @click="auth.restore">重新连接</button>
        <button class="link" type="button" @click="auth.signOut">改用其他邮箱登录</button>
      </section>
      <AuthForm v-else :auth="auth" />
    </main>
    <a class="back-home" :href="href('/')">← 不登录，直接浏览平台</a>
  </div>

  <div v-else class="portal">
    <SiteHeader :auth="auth" />
    <main>
      <component :is="page" :key="route.path" />
    </main>
    <SiteFooter />
    <Assistant />
  </div>
</template>
