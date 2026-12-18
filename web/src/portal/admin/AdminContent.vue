<!-- 内容审核：草稿列表（模块 / 状态 / 任务筛选）+ 右侧编辑审核面板。
     编辑、审核、解读都带条目自己的 version；修改已发布条目时原发布版继续展示，只有下架才撤下。 -->
<script setup>
import { computed, inject, reactive, ref, watch } from 'vue';
import { LAWS } from '../data/laws.js';
import { go, route } from '../router.js';
import { admin, fmtTime, itemTitle, MODULES, moduleName, STATUS } from './api.js';
import { changedFields, checkForm, createPayload, fieldsOf, toForm } from './forms.js';
import Pager from './Pager.vue';

const notify = inject('notify');
const filters = reactive({ module: route.query.module || '', status: route.query.status || '', jobId: route.query.jobId || '' });
const page = ref(1);
const result = ref({ total: 0, items: [] });
const loading = ref(false);

async function load() {
  loading.value = true;
  try { result.value = await admin.items({ ...filters, page: page.value, pageSize: 20 }); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
watch(() => ({ ...filters }), () => { page.value = 1; load(); }, { immediate: true });
watch(page, load);
function clearJob() {
  filters.jobId = '';
  go('/admin', { tab: 'content' });
}

// ---- 编辑面板 ----
const item = ref(null); // 已有条目；新建时为 { module, isNew: true }
const form = ref({});
const note = ref('');
const busy = ref('');
const fields = computed(() => (item.value ? fieldsOf(item.value.module) : []));
const lawIds = LAWS.map(l => l.id);
const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const dirty = computed(() => item.value && !item.value.isNew && Object.keys(changedFields(item.value.module, item.value.data, form.value)).length > 0);
const optionList = computed(() => String(form.value.options || '').split('\n').map(s => s.trim()).filter(Boolean));

function setItem(next) {
  item.value = next;
  form.value = toForm(next.module, next.data);
  note.value = '';
}
async function open(id) {
  busy.value = 'open';
  try { setItem((await admin.item(id)).item); } catch (e) { notify(e.message, 'error'); } finally { busy.value = ''; }
}
const newModule = ref('domestic');
function startNew() {
  setItem({ module: newModule.value, data: {}, isNew: true });
}
function close() {
  if (dirty.value && !confirm('有未保存的修改，确定放弃吗？')) return;
  item.value = null;
}

async function run(kind, fn, done) {
  busy.value = kind;
  try {
    const body = await fn();
    if (body?.item) setItem(body.item);
    notify(done);
    await load();
  } catch (e) {
    notify(e.message, 'error');
    if (e.code === 'STALE_VERSION' && item.value?.id) await open(item.value.id);
  } finally {
    busy.value = '';
  }
}

function save() {
  const problem = checkForm(item.value.module, form.value, today);
  if (problem) { notify(problem, 'error'); return; }
  if (item.value.isNew) {
    return run('save', () => admin.create(item.value.module, createPayload(item.value.module, form.value)), '草稿已创建，等待审核');
  }
  const patch = changedFields(item.value.module, item.value.data, form.value);
  if (!Object.keys(patch).length) { notify('没有需要保存的修改'); return; }
  return run('save', () => admin.edit(item.value.id, item.value.version, patch), '已保存，条目回到待审核');
}
const ACTION_TEXT = { approve: '已批准发布', reject: '已驳回', unpublish: '已下架' };
function review(action) {
  if (dirty.value) { notify('请先保存修改，再进行审核', 'error'); return; }
  if (action === 'unpublish' && !confirm('下架后首页将不再展示该条目的发布版，确定下架吗？')) return;
  return run(action, () => admin.review(item.value.id, item.value.version, action, note.value.trim()), ACTION_TEXT[action]);
}
function explain() {
  return run('explain', () => admin.explain(item.value.id, item.value.version), '已提交解读任务，完成后会生成新的待审草稿，可在采集任务中查看');
}

const publishedDiffers = computed(() => item.value?.published && JSON.stringify(item.value.published) !== JSON.stringify(item.value.data));
const previewOf = data => (item.value?.module === 'laws' ? data.text : item.value?.module === 'quiz' ? (data.options || []).join(' / ') : data.brief);
</script>

<template>
  <div class="admin-content" :class="{ editing: item }">
    <section class="panel">
      <div class="panel-head">
        <h2>内容审核</h2>
        <span class="aside admin-filters">
          <select v-model="newModule" aria-label="新建草稿的模块">
            <option v-for="m in MODULES" :key="m.id" :value="m.id">{{ m.name }}</option>
          </select>
          <button class="btn small primary" type="button" @click="startNew">新建草稿</button>
        </span>
      </div>
      <div class="admin-filters" style="margin-bottom:10px">
        <select v-model="filters.module" aria-label="按模块筛选">
          <option value="">全部模块</option>
          <option v-for="m in MODULES" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
        <select v-model="filters.status" aria-label="按状态筛选">
          <option value="">全部状态</option>
          <option v-for="(name, key) in STATUS" :key="key" :value="key">{{ name }}</option>
        </select>
        <span v-if="filters.jobId" class="chip gold">任务 {{ String(filters.jobId).slice(0, 8) }} 的草稿 <button type="button" aria-label="清除任务筛选" @click="clearJob">✕</button></span>
        <button class="btn small" type="button" :disabled="loading" @click="load">{{ loading ? '读取中…' : '刷新' }}</button>
      </div>
      <ul class="admin-list">
        <li v-if="!result.items.length" class="muted">{{ loading ? '读取中…' : '没有符合条件的内容' }}</li>
        <li v-for="row in result.items" :key="row.id">
          <button type="button" :class="{ on: item?.id === row.id }" @click="open(row.id)">
            <span class="title">{{ itemTitle(row) }}</span>
            <span class="meta">
              <span class="chip" :class="'st-' + row.status">{{ STATUS[row.status] || row.status }}</span>
              <span>{{ moduleName(row.module) }}</span>
              <span v-if="row.aiGenerated" class="chip">AI 采集</span>
              <span v-if="row.published && row.status !== 'published'" class="chip gold">有发布版在展示</span>
              <span class="muted">更新 {{ fmtTime(row.updatedAt) }}</span>
            </span>
          </button>
        </li>
      </ul>
      <Pager v-model="page" :total="result.total" :size="20" />
    </section>

    <section v-if="item" class="panel admin-editor" aria-label="编辑与审核">
      <div class="panel-head">
        <h2>{{ item.isNew ? '新建' + moduleName(item.module) + '草稿' : '编辑与审核' }}</h2>
        <button class="btn small" type="button" @click="close">关闭</button>
      </div>

      <dl v-if="!item.isNew" class="admin-meta">
        <dt>状态</dt><dd><span class="chip" :class="'st-' + item.status">{{ STATUS[item.status] }}</span> 版本 {{ item.version }}<span v-if="item.aiGenerated"> · AI 采集</span></dd>
        <dt>模块</dt><dd>{{ moduleName(item.module) }}<span v-if="item.jobId" class="muted"> · 任务 {{ String(item.jobId).slice(0, 8) }}</span></dd>
        <dt>时间</dt><dd class="small">创建 {{ fmtTime(item.createdAt) }} · 更新 {{ fmtTime(item.updatedAt) }}<template v-if="item.publishedAt"> · 发布 {{ fmtTime(item.publishedAt) }}</template></dd>
        <dt v-if="item.note">审核备注</dt><dd v-if="item.note">{{ item.note }}<span v-if="item.reviewer" class="muted">（审核人 ID {{ item.reviewer }}）</span></dd>
      </dl>

      <p class="admin-warn small">发布前请逐项核对：原始网页是否存在、发布日期、条文是否现行有效、摘要是否忠于原文。AI 采集的内容只是草稿。</p>
      <p v-if="form.source" class="small"><a :href="form.source" target="_blank" rel="noopener noreferrer">打开原始网页核对 ↗</a></p>

      <form class="admin-form" @submit.prevent="save">
        <template v-for="f in fields" :key="f.key">
          <label v-if="f.type === 'bool'" class="admin-switch"><input v-model="form[f.key]" type="checkbox"><span>{{ f.label }}</span></label>
          <label v-else class="admin-field">
            <span>{{ f.label }}<b v-if="f.required" class="req">*</b></span>
            <textarea v-if="f.type === 'textarea' || f.type === 'lines'" v-model="form[f.key]" :rows="f.type === 'lines' ? 4 : 3" :maxlength="f.max" />
            <select v-else-if="f.type === 'answer'" v-model.number="form[f.key]">
              <option v-for="(o, i) in optionList" :key="i" :value="i">{{ String.fromCharCode(65 + i) }}. {{ o }}</option>
            </select>
            <template v-else-if="f.type === 'law'">
              <input v-model="form[f.key]" list="admin-law-ids" type="text" placeholder="如 gb24">
              <datalist id="admin-law-ids"><option v-for="id in lawIds" :key="id" :value="id" /></datalist>
            </template>
            <input v-else v-model="form[f.key]" :type="f.type === 'date' ? 'date' : f.type === 'url' ? 'url' : 'text'" :max="f.type === 'date' ? today : undefined" :maxlength="f.max">
          </label>
        </template>
        <div class="admin-actions">
          <button class="btn primary" type="submit" :disabled="!!busy">{{ busy === 'save' ? '保存中…' : item.isNew ? '创建草稿' : '保存修改' }}</button>
          <span v-if="dirty" class="small" style="color:var(--amber, #b45309)">有未保存的修改</span>
        </div>
      </form>

      <div v-if="!item.isNew" class="admin-review">
        <h3 class="admin-sub">审核</h3>
        <label class="admin-field"><span>审核备注（可选）</span><input v-model="note" type="text" maxlength="200" placeholder="如：已核对原文与发布日期"></label>
        <div class="admin-actions">
          <button class="btn primary" type="button" :disabled="!!busy || item.status === 'published'" @click="review('approve')">批准发布</button>
          <button class="btn" type="button" :disabled="!!busy || item.status === 'rejected'" @click="review('reject')">驳回</button>
          <button class="btn" type="button" :disabled="!!busy || !item.published" @click="review('unpublish')">下架</button>
          <button v-if="item.module !== 'quiz'" class="btn" type="button" :disabled="!!busy" @click="explain">生成 AI 解读</button>
        </div>
        <details v-if="publishedDiffers" class="admin-published">
          <summary>当前在首页展示的发布版（与草稿不同）</summary>
          <p><b>{{ item.published.title || item.published.q || ('《' + item.published.law + '》' + item.published.article) }}</b></p>
          <p class="small">{{ previewOf(item.published) }}</p>
          <p class="muted small">{{ item.published.date }} · {{ item.published.sourceName }}</p>
        </details>
      </div>
    </section>
  </div>
</template>
