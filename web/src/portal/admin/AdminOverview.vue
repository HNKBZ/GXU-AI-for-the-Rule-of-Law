<script setup>
import { inject, onMounted, ref } from 'vue';
import { href } from '../router.js';
import { admin, fmtTime, JOB_STATE, MODULES, STATUS } from './api.js';

const notify = inject('notify');
const data = ref(null);
const loading = ref(false);
async function load() {
  loading.value = true;
  try { data.value = await admin.overview(); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
onMounted(load);
const sum = obj => Object.values(obj || {}).reduce((s, n) => s + n, 0);
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <h2>运营概览 <span v-if="data" class="muted small">北京日期 {{ data.day }}</span></h2>
      <button class="btn small" type="button" :disabled="loading" @click="load">{{ loading ? '读取中…' : '刷新' }}</button>
    </div>
    <p v-if="data && !data.aiConfigured" class="admin-warn">AI 服务暂不可用。请在「模块与设置」中检查配置，仍可手工编辑、审核和发布内容。</p>
    <p v-else-if="data && !data.searchSupported" class="admin-warn">当前接口不支持联网采集，资讯和法规保持上次发布的内容。</p>
    <div v-if="data" class="admin-stats">
      <div><span>注册用户</span><b class="num">{{ data.users }}</b></div>
      <div><span>累计学习次数</span><b class="num">{{ data.counters?.lessons ?? '—' }}</b></div>
      <div><span>合规体检次数</span><b class="num">{{ data.counters?.checks ?? '—' }}</b></div>
      <div><span>展示中的资讯</span><b class="num">{{ data.news }}</b></div>
      <div><span>展示中的法条</span><b class="num">{{ data.laws }}</b></div>
      <div><span>资讯累计阅读</span><b class="num">{{ data.views || 0 }}</b></div>
      <div><span>今日访客 AI 请求</span><b class="num">{{ data.assistantCount }}</b></div>
      <div><span>今日任务</span><b class="num">{{ sum(data.jobs) }}</b></div>
    </div>
  </section>

  <div v-if="data" class="admin-grid section">
    <section class="panel">
      <div class="panel-head"><h2>内容状态</h2><a class="btn small" :href="href('/admin', { tab: 'content', status: 'pending' })">去审核待审内容</a></div>
      <ul class="admin-kv">
        <li v-for="(name, key) in STATUS" :key="key"><span>{{ name }}</span><b class="num">{{ data.content?.[key] || 0 }}</b></li>
      </ul>
      <h3 class="admin-sub">今日任务</h3>
      <ul class="admin-kv">
        <li v-for="(name, key) in JOB_STATE" :key="key"><span>{{ name }}</span><b class="num">{{ data.jobs?.[key] || 0 }}</b></li>
      </ul>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>首页实际展示来源</h2><a class="btn small" :href="href('/admin', { tab: 'settings' })">模块设置</a></div>
      <table class="admin-table">
        <thead><tr><th>模块</th><th>来源</th><th>上次发布</th></tr></thead>
        <tbody>
          <tr v-for="m in MODULES" :key="m.id">
            <td>{{ m.name }}</td>
            <td><span class="chip" :class="data.sources?.[m.id]?.source === 'published' ? 'gold' : ''">{{ data.sources?.[m.id]?.source === 'published' ? '审核发布版' : '内置内容' }}</span></td>
            <td class="small">{{ fmtTime(data.sources?.[m.id]?.publishedAt) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>
