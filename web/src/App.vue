<script setup>
import { computed, defineAsyncComponent, watch, watchEffect } from 'vue';
import { createAuthClient } from './auth/core.js';
import { request, storage } from './auth/platform.js';
import { useAuth } from './auth/useAuth.js';
import AuthForm from './components/AuthForm.vue';
import Assistant from './portal/components/Assistant.vue';
import AuroraBg from './portal/components/AuroraBg.vue';
import CursorFx from './portal/components/CursorFx.vue';
import SiteFooter from './portal/components/SiteFooter.vue';
import SiteHeader from './portal/components/SiteHeader.vue';
import Splash from './portal/components/Splash.vue';
import { CHANNELS } from './portal/data/content.js';
import ComplianceChannel from './portal/pages/ComplianceChannel.vue';
import EthicsChannel from './portal/pages/EthicsChannel.vue';
import GlobalChannel from './portal/pages/GlobalChannel.vue';
import HistoryChannel from './portal/pages/HistoryChannel.vue';
import HomePage from './portal/pages/HomePage.vue';
import HonorPage from './portal/pages/HonorPage.vue';
import PopularChannel from './portal/pages/PopularChannel.vue';
import { refreshSummary } from './portal/api.js';
// 后台页面只在访问 #/admin 时加载，不增加门户首屏体积
const AdminPage = defineAsyncComponent(() => import('./portal/admin/AdminPage.vue'));
import { checkAdmin } from './portal/admin/api.js';
import { loadContent } from './portal/content.js';
import { go, href, route } from './portal/router.js';
import { syncProgress } from './portal/store.js';
import { stopSpeaking } from './portal/speech.js';

// 门户无需登录即可浏览；登录后徽章进度会与服务器同步，换设备也能保留。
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
  '/admin': AdminPage,
};
const page = computed(() => PAGES[route.path] || HomePage);
const onLogin = computed(() => route.path === '/login' && auth.status !== 'signedIn');

watch(() => auth.status, status => {
  void checkAdmin(status === 'signedIn');
  if (status !== 'signedIn') return;
  void syncProgress();
  if (route.path === '/login') go('/');
}, { immediate: true });
void refreshSummary();
void loadContent();
watch(() => route.path, stopSpeaking);

watchEffect(() => {
  const channel = CHANNELS.find(c => c.path === route.path);
  const title = onLogin.value ? (auth.registering ? '注册' : '登录') : route.path === '/honor' ? '法治徽章' : route.path === '/admin' ? '管理后台' : channel ? channel.name : '全景智慧中枢';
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
    <AuroraBg />
    <SiteHeader :auth="auth" />
    <main>
      <Transition name="page" mode="out-in">
        <div :key="route.path" class="page-shell"><component :is="page" v-bind="route.path === '/admin' ? { auth } : {}" /></div>
      </Transition>
    </main>
    <SiteFooter />
    <Assistant />
    <CursorFx />
    <Splash />
  </div>
</template>
