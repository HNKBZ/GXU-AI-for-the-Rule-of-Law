<script setup>
import { inject, onMounted, ref, watch } from 'vue';
import { href } from '../router.js';
import { admin, fmtTime, JOB_ERRORS, JOB_KIND, JOB_STATE, MODULES, moduleName } from './api.js';
import Pager from './Pager.vue';

const notify = inject('notify');
const module = ref('');
const page = ref(1);
const result = ref({ total: 0, items: [] });
const loading = ref(false);
async function load() {
  loading.value = true;
  try { result.value = await admin.jobs({ module: module.value, page: page.value, pageSize: 20 }); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
onMounted(load);
watch(module, () => { page.value = 1; load(); });
watch(page, load);
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <h2>采集与解读任务</h2>
      <span class="aside admin-filters">
        <select v-model="module" aria-label="按模块筛选">
          <option value="">全部模块</option>
          <option v-for="m in MODULES" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
        <button class="btn small" type="button" :disabled="loading" @click="load">{{ loading ? '读取中…' : '刷新' }}</button>
      </span>
    </div>
    <table class="admin-table">
      <thead><tr><th>任务</th><th>模块</th><th>类型</th><th>状态</th><th>新增草稿</th><th>创建 / 完成</th><th /></tr></thead>
      <tbody>
        <tr v-if="!result.items.length"><td colspan="7" class="muted">{{ loading ? '读取中…' : '暂无任务记录' }}</td></tr>
        <tr v-for="job in result.items" :key="job.id">
          <td class="mono small" :title="job.id">{{ String(job.id).slice(0, 8) }}<br><span class="muted">{{ job.day }}</span></td>
          <td>{{ moduleName(job.module) }}</td>
          <td>{{ JOB_KIND[job.kind] || job.kind }}<br><span class="muted small">{{ job.actor ? '操作人 ' + job.actor : '定时' }}</span></td>
          <td>
            <span class="chip" :class="'job-' + job.state">{{ JOB_STATE[job.state] || job.state }}</span>
            <p v-if="job.error" class="small" style="color:var(--red);margin-top:4px">{{ JOB_ERRORS[job.error] || job.error }}</p>
          </td>
          <td class="num">{{ job.added ?? '—' }}</td>
          <td class="small">{{ fmtTime(job.createdAt) }}<br>{{ fmtTime(job.finishedAt) }}</td>
          <td><a v-if="job.added || job.itemId" class="btn small" :href="href('/admin', { tab: 'content', jobId: job.id })">查看草稿</a></td>
        </tr>
      </tbody>
    </table>
    <Pager v-model="page" :total="result.total" :size="20" />
  </section>
</template>
