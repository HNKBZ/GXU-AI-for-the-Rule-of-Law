<script setup>
import { inject, onMounted, ref, watch } from 'vue';
import { admin, fmtTime } from './api.js';
import Pager from './Pager.vue';

const notify = inject('notify');
const email = ref('');
const query = ref('');
const page = ref(1);
const result = ref({ total: 0, items: [] });
const loading = ref(false);
const busy = ref(null);

async function load() {
  loading.value = true;
  try { result.value = await admin.users({ email: query.value, page: page.value, pageSize: 20 }); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
onMounted(load);
watch(page, load);
function search() {
  query.value = email.value.trim();
  page.value = 1;
  load();
}

async function act(user, kind) {
  const text = kind === 'revoke' ? `清除 ${user.email} 的全部登录会话？对方需要重新登录。`
    : user.disabled ? `解禁 ${user.email}？旧会话不会恢复，需要重新登录。` : `禁用 ${user.email}？将同时注销其全部会话。`;
  if (!confirm(text)) return;
  busy.value = user.id;
  try {
    if (kind === 'revoke') { await admin.revoke(user.id); notify('已清除该用户的全部会话'); } else {
      await admin.setDisabled(user.id, !user.disabled);
      notify(user.disabled ? '已解禁' : '已禁用并注销会话');
    }
    await load();
  } catch (e) { notify(e.message, 'error'); } finally { busy.value = null; }
}
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <h2>账号管理</h2>
      <form class="aside admin-filters" @submit.prevent="search">
        <input v-model="email" type="email" placeholder="按完整邮箱查找" aria-label="按完整邮箱查找">
        <button class="btn small" type="submit">查找</button>
        <button v-if="query" class="btn small" type="button" @click="email = ''; search()">清除</button>
      </form>
    </div>
    <table class="admin-table">
      <thead><tr><th>ID</th><th>邮箱</th><th>注册时间</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-if="!result.items.length"><td colspan="5" class="muted">{{ loading ? '读取中…' : '没有找到用户' }}</td></tr>
        <tr v-for="u in result.items" :key="u.id">
          <td class="mono small">{{ u.id }}</td>
          <td>{{ u.email }} <span v-if="u.isAdmin" class="chip gold">管理员</span></td>
          <td class="small">{{ fmtTime(u.createdAt) }}</td>
          <td><span class="chip" :class="u.disabled ? 'st-rejected' : 'st-published'">{{ u.disabled ? '已禁用' : '正常' }}</span></td>
          <td>
            <template v-if="u.isAdmin"><span class="muted small">管理员账号受保护</span></template>
            <template v-else>
              <button class="btn small" type="button" :disabled="busy === u.id" @click="act(u, 'toggle')">{{ u.disabled ? '解禁' : '禁用' }}</button>
              <button class="btn small" type="button" :disabled="busy === u.id || u.disabled" @click="act(u, 'revoke')">注销会话</button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <Pager v-model="page" :total="result.total" :size="20" />
  </section>
</template>
