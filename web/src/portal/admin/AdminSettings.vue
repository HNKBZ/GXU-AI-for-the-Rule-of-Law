<!-- 全局设置与六个模块：自动采集开关、展示来源、手动刷新。修改都带当前 settings.version，冲突时重新读取。 -->
<script setup>
import { inject, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { go } from '../router.js';
import { admin, JOB_ERRORS, JOB_STATE, MODULES, waitJob } from './api.js';
import AdminAI from './AdminAI.vue';

const notify = inject('notify');
const settings = ref(null);
const aiConfigured = ref(false);
const searchSupported = ref(true);
function aiSaved({ ready, search }) {
  aiConfigured.value = ready;
  searchSupported.value = search;
}
function available(id) {
  return aiConfigured.value && (id === 'quiz' || searchSupported.value);
}
const form = reactive({});
const saving = ref(false);
const running = reactive({}); // module -> job
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());

const TOGGLES = [
  ['aiEnabled', 'AI 总开关', '关闭后禁止所有新的 AI 调用，已有内容和模块配置保留'],
  ['courtEnabled', '模拟法庭', '按需调用 AI 匹配证词、提示证据疑点和复盘，共用访客 AI 每日额度'],
  ['consultEnabled', '基础问询', '访客法律问询'],
  ['privacyEnabled', '协议复核', '隐私协议 AI 复核'],
  ['letterEnabled', '文书润色', '维权文书 AI 整理'],
  ['explainEnabled', '附带解读', '资讯和法规的 AI 解读及单条重新解读'],
];
const NUMBERS = [
  ['updateHour', '自动采集整点（北京时间）', 0, 23],
  ['dailyLimit', '每日任务上限（所有模块合计）', 0, 10000],
  ['assistantDailyLimit', '访客 AI 每日请求上限', 0, 10000],
];

function apply(body) {
  settings.value = body.settings;
  aiConfigured.value = body.aiConfigured;
  searchSupported.value = body.searchSupported !== false;
  for (const [key] of [...TOGGLES, ...NUMBERS]) form[key] = body.settings[key];
}
async function load() {
  try { apply(await admin.settings()); } catch (e) { notify(e.message, 'error'); }
}
onMounted(load);

async function handle(error) {
  notify(error.message, 'error');
  if (error.code === 'STALE_VERSION') await load();
}

async function saveGlobal() {
  const patch = { version: settings.value.version };
  for (const [key] of [...TOGGLES, ...NUMBERS]) {
    const value = typeof settings.value[key] === 'number' ? Number(form[key]) : form[key];
    if (value !== settings.value[key]) patch[key] = value;
  }
  if (Object.keys(patch).length === 1) { notify('没有需要保存的修改'); return; }
  saving.value = true;
  try { apply(await admin.saveSettings(patch)); notify('全局设置已保存'); } catch (e) { await handle(e); } finally { saving.value = false; }
}

async function saveModule(module, patch) {
  try {
    apply(await admin.saveModule(module, { version: settings.value.version, ...patch }));
    notify('模块设置已保存');
  } catch (e) { await handle(e); }
}

async function refresh(module) {
  try {
    const { job } = await admin.refresh(module);
    running[module] = job;
    const done = await waitJob(job.id, j => { running[module] = j; }, controller.signal);
    if (done.state === 'succeeded') {
      notify(done.added ? `采集完成，新增或修订 ${done.added} 条草稿，请到内容审核核对` : '采集完成，没有新的内容（全部重复）');
    } else {
      notify('采集失败：' + (JOB_ERRORS[done.error] || done.error || '未知原因'), 'error');
    }
  } catch (e) {
    if (e.name !== 'AbortError') notify(e.message, 'error');
  }
}
</script>

<template>
  <AdminAI v-if="settings" :enabled="settings.aiEnabled" @saved="aiSaved" />
  <section v-if="settings" class="panel">
    <div class="panel-head">
      <h2>内容模块</h2>
      <span class="aside">版本 {{ settings.version }}</span>
    </div>
    <p v-if="!aiConfigured" class="admin-warn">AI 服务暂不可用，仍可手工新建草稿、审核和发布。</p>
    <table class="admin-table">
      <thead><tr><th>模块</th><th>自动采集</th><th>首页展示</th><th>开启日期</th><th>手动刷新</th></tr></thead>
      <tbody>
        <tr v-for="m in MODULES" :key="m.id">
          <td><b>{{ m.name }}</b><br><span class="muted small">{{ m.id }}</span></td>
          <td>
            <label class="admin-switch">
              <input type="checkbox" :aria-label="m.name + ' 自动采集'" :checked="settings.modules[m.id].autoEnabled" :disabled="!available(m.id) && !settings.modules[m.id].autoEnabled"
                @change="saveModule(m.id, { autoEnabled: $event.target.checked })">
              <span>{{ settings.modules[m.id].autoEnabled ? (available(m.id) && settings.aiEnabled ? '已开启' : '暂停中') : '关闭' }}</span>
            </label>
          </td>
          <td>
            <select :aria-label="m.name + ' 首页展示来源'" :value="settings.modules[m.id].source" :disabled="settings.modules[m.id].autoEnabled" @change="saveModule(m.id, { source: $event.target.value })">
              <option value="published">审核发布版</option>
              <option value="builtin">内置内容</option>
            </select>
          </td>
          <td class="small">{{ settings.modules[m.id].activatedOn || '—' }}</td>
          <td>
            <button class="btn small" type="button" :disabled="!available(m.id) || !settings.aiEnabled || (running[m.id] && !['succeeded', 'failed'].includes(running[m.id].state))" @click="refresh(m.id)">
              {{ running[m.id] && !['succeeded', 'failed'].includes(running[m.id].state) ? JOB_STATE[running[m.id].state] + '…' : '立即采集' }}
            </button>
            <a v-if="running[m.id]?.state === 'succeeded' && running[m.id].added" class="btn small" href="#" @click.prevent="go('/admin', { tab: 'content', jobId: running[m.id].id })">查看草稿</a>
          </td>
        </tr>
      </tbody>
    </table>
    <p class="muted small" style="margin-top:10px">
      开启自动采集后按设定整点每天运行一次，首页切换为审核发布版；手动刷新不改变展示来源。同一模块已有任务或距上次不足 60 秒时会提示稍后再试。
      采集结果一律先进入待审区，请核对原始网页、发布日期、条文效力和摘要后再批准。
    </p>
  </section>

  <section v-if="settings" class="panel section">
    <div class="panel-head"><h2>全局设置</h2><span class="aside">{{ settings.updatedAt ? '上次修改 ' + new Date(settings.updatedAt).toLocaleString('zh-CN', { hour12: false }) : '使用默认设置' }}</span></div>
    <form class="admin-form" @submit.prevent="saveGlobal">
      <label v-for="[key, name, tip] in TOGGLES" :key="key" class="admin-switch">
        <input v-model="form[key]" type="checkbox">
        <span><b>{{ name }}</b> <span class="muted small">{{ tip }}</span></span>
      </label>
      <label v-for="[key, name, min, max] in NUMBERS" :key="key" class="admin-field">
        <span>{{ name }}</span>
        <input v-model.number="form[key]" type="number" :min="min" :max="max" step="1" required>
      </label>
      <p class="muted small">每日计数和任务数不代表实际账单。</p>
      <button class="btn primary" type="submit" :disabled="saving">{{ saving ? '保存中…' : '保存全局设置' }}</button>
    </form>
  </section>
</template>
