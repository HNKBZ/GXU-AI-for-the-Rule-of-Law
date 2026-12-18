<!-- 管理后台 #/admin?tab=…。沿用门户的邮箱登录；名单内邮箱（服务端 ADMIN_EMAILS）才能进入。 -->
<script setup>
import { computed, provide, ref, watch } from 'vue';
import { href, route } from '../router.js';
import { adminState, checkAdmin } from './api.js';
import AdminContent from './AdminContent.vue';
import AdminCourt from './AdminCourt.vue';
import AdminJobs from './AdminJobs.vue';
import AdminOverview from './AdminOverview.vue';
import AdminSettings from './AdminSettings.vue';
import AdminUsers from './AdminUsers.vue';
import './admin.css';

const props = defineProps({ auth: { type: Object, required: true } });
const TABS = [
  { id: 'overview', name: '概览', comp: AdminOverview },
  { id: 'content', name: '内容审核', comp: AdminContent },
  { id: 'court', name: '模拟法庭', comp: AdminCourt },
  { id: 'jobs', name: '采集任务', comp: AdminJobs },
  { id: 'settings', name: '模块与设置', comp: AdminSettings },
  { id: 'users', name: '账号', comp: AdminUsers },
];
const tab = computed(() => TABS.find(t => t.id === route.query.tab) || TABS[0]);
const access = ref('checking'); // checking | guest | forbidden | ok

watch(() => props.auth.status, async status => {
  if (status === 'checking') { access.value = 'checking'; return; }
  if (status !== 'signedIn') { access.value = 'guest'; return; }
  access.value = (await checkAdmin(true)) ? 'ok' : 'forbidden';
}, { immediate: true });

// 子页面通过 notify 弹出提示；error 类提示停留更久
const toasts = ref([]);
let seq = 0;
function notify(text, type = 'ok') {
  const id = ++seq;
  toasts.value.push({ id, text, type });
  setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id); }, type === 'error' ? 6000 : 3000);
}
provide('notify', notify);
</script>

<template>
  <div class="wrap page-body admin">
    <header class="admin-head">
      <div>
        <p class="admin-kicker">桂法智鉴 · 内容与运营</p>
        <h1>管理后台</h1>
      </div>
      <p v-if="access === 'ok'" class="muted small">当前管理员：{{ adminState.email }}</p>
    </header>

    <section v-if="access === 'checking'" class="panel"><p class="muted">正在确认管理权限…</p></section>
    <section v-else-if="access === 'guest'" class="panel admin-gate">
      <h2>请先登录管理员账号</h2>
      <p class="muted">后台沿用平台的邮箱验证注册和密码登录，邮箱需在服务端 ADMIN_EMAILS 名单中。</p>
      <a class="btn primary" :href="href('/login')">去登录</a>
    </section>
    <section v-else-if="access === 'forbidden'" class="panel admin-gate">
      <h2>当前账号没有管理权限</h2>
      <p class="muted">{{ auth.user?.email }} 不在管理员名单中，或连接不上后端。如需开通，请联系部署人员把邮箱加入服务端 ADMIN_EMAILS 并重启后端。</p>
      <a class="btn" :href="href('/')">返回首页</a>
    </section>

    <template v-else>
      <nav class="admin-tabs" aria-label="后台栏目">
        <a v-for="t in TABS" :key="t.id" :href="href('/admin', { tab: t.id })" :class="{ on: tab.id === t.id }" :aria-current="tab.id === t.id ? 'page' : undefined">{{ t.name }}</a>
      </nav>
      <component :is="tab.comp" :key="tab.id" />
    </template>

    <div class="admin-toasts" aria-live="polite">
      <p v-for="t in toasts" :key="t.id" class="admin-toast" :class="t.type">{{ t.text }}</p>
    </div>
  </div>
</template>
