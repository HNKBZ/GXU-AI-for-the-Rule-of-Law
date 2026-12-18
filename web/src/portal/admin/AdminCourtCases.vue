<script setup>
import { inject, onMounted, ref } from 'vue';
import { VOICE_CASE, FINDINGS } from '../data/court.js';
import { LAWS } from '../data/laws.js';
import { admin } from './api.js';

const emit = defineEmits(['loaded']);
const notify = inject('notify');
const items = ref([]);
const file = ref(null);
const draft = ref(null);
const busy = ref(false);
const problem = ref('');
async function load() {
  try {
    items.value = (await admin.courtCases()).items;
    emit('loaded', items.value);
  } catch (error) { notify(error.message, 'error'); }
}
onMounted(load);
async function edit(item) {
  busy.value = true;
  problem.value = '';
  try {
    file.value = item ? await admin.courtCase(item.id) : null;
    draft.value = JSON.parse(JSON.stringify(file.value?.data || VOICE_CASE));
    if (!item) { draft.value.title = ''; draft.value.no = ''; }
  } catch (error) { notify(error.message, 'error'); }
  finally { busy.value = false; }
}
async function save(item) {
  busy.value = true;
  problem.value = '';
  try {
    if (item) await admin.updateCase(item.id, { version: item.version, published: !item.published });
    else if (file.value) await admin.updateCase(file.value.data.id, { version: file.value.version, data: draft.value });
    else await admin.createCase(draft.value);
    draft.value = null;
    notify(item ? (item.published ? '已下架' : '已上架') : file.value ? '案卷已保存' : '已保存为草稿，请核对后上架');
    await load();
  } catch (e) {
    problem.value = e.status === 400 ? '请检查必填项、问题长度、处理措施和辨错题的正确选项。' : e.message;
  } finally { busy.value = false; }
}
function chooseLaw(id, kind) {
  const v = draft.value.verdict;
  for (const key of ['laws','core','related']) v[key] = v[key].filter(l => l !== id);
  if (kind) v.laws.push(id);
  if (kind === 'core' || kind === 'related') v[kind].push(id);
}
</script>

<template>
  <section class="panel ct-files">
    <div class="panel-head">
      <h2>教学案件库</h2>
      <button v-if="!draft" type="button" class="btn primary small" :disabled="busy" @click="edit(null)">新增案件</button>
    </div>
    <template v-if="!draft">
      <p class="muted small">上架后可用于单人和多人庭审。编辑不会影响已经开庭的房间。</p>
      <div v-for="item in items" :key="item.id" class="cf-row">
        <b>{{ item.title }}</b>
        <span class="chip">{{ item.published ? '已上架' : '未上架' }}</span>
        <button class="btn small" type="button" :disabled="busy" @click="edit(item)">编辑</button>
        <button class="btn small" type="button" :disabled="busy" @click="save(item)">{{ item.published ? '下架' : '上架' }}</button>
      </div>
    </template>
    <form v-else @submit.prevent="save()">
      <p class="small">{{ file ? (file.published ? '保存后立即更新公开案卷。' : '编辑未上架案卷。') : '已套用内置教学模板，保存后默认不上架。请逐项替换示例内容。' }}沿用三方角色、六份证据和十组证词。请勿使用真实个人信息。</p>
      <label>案件名称<input v-model.trim="draft.title" maxlength="80" required class="input" /></label>
      <label>教学案号<input v-model.trim="draft.no" maxlength="80" required class="input" /></label>
      <label>案由<input v-model.trim="draft.cause" maxlength="80" required class="input" /></label>
      <label>案情摘要<textarea v-model.trim="draft.summary" class="input" maxlength="600" required /></label>
      <details><summary>案情与角色</summary>
        <label>线索提示<textarea v-model.trim="draft.link" class="input" /></label>
        <label>教学说明<textarea v-model.trim="draft.simplify" class="input" /></label>
        <label v-for="(_,i) in draft.claims" :key="i">诉请 {{ i+1 }}<input v-model.trim="draft.claims[i]" class="input" /></label>
        <fieldset v-for="(p,key) in draft.people" :key="key"><legend>{{ {plaintiff:'原告',defendant:'被告',witness:'证人'}[key] }}</legend>
          <label>姓名<input v-model.trim="p.name" class="input" /></label><label>身份<input v-model.trim="p.role" class="input" /></label>
          <label>陈述<textarea v-model.trim="p.opening" class="input" /></label>
        </fieldset>
      </details>
      <details><summary>证据与认定</summary>
        <fieldset v-for="(e,i) in draft.evidence" :key="e.id"><legend>证据 {{ i+1 }} · {{ e.name }}</legend>
          <label>名称<input v-model.trim="e.name" class="input" /></label><label>来源<input v-model.trim="e.by" class="input" /></label>
          <label>材料<textarea v-model.trim="e.face" class="input" /></label>
          <div v-for="(act,j) in e.inspect" :key="j">
            <label>检验方式<input v-model.trim="act.act" class="input" /></label><label>结果<textarea v-model.trim="act.result" class="input" /></label>
          </div>
          <label>参考认定<select v-model="e.answer" class="input"><option v-for="(t,k) in FINDINGS" :key="k" :value="k">{{ t }}</option></select></label>
          <label>理由<textarea v-model.trim="e.why" class="input" /></label>
        </fieldset>
      </details>
      <details><summary>角色问答</summary>
        <fieldset v-for="q in draft.questions" :key="q.id"><legend>{{ draft.people[q.to].name }} {{ q.need ? '· 检验「' + draft.evidence.find(e => e.id === q.need).name + '」后解锁' : '' }}</legend>
          <label>提问<input v-model.trim="q.text" class="input" maxlength="80" /></label>
          <label>关键词（逗号分隔）<input :value="q.keys.join('，')" class="input" @change="q.keys=$event.target.value.split(/[，,]/).map(s=>s.trim()).filter(Boolean)" /></label>
          <label>证词<textarea v-model.trim="q.reply" class="input" /></label>
        </fieldset>
      </details>
      <details><summary>教学辨错与示例评议</summary>
        <label>故意含错的建议<input v-model.trim="draft.advice.result" class="input" /></label>
        <label v-for="(_,i) in draft.advice.reasons" :key="i">依据 {{ i+1 }}<textarea v-model.trim="draft.advice.reasons[i]" class="input" /></label>
        <fieldset v-for="f in draft.advice.flaws" :key="f.id">
          <label>辨错选项<input v-model.trim="f.text" class="input" /></label>
          <label><input type="checkbox" v-model="f.right" /> 应当勾选</label>
          <label v-if="'why' in f">解释<input v-model.trim="f.why" class="input" /></label>
        </fieldset>
        <label v-for="s in draft.samples" :key="s.side">示例意见<textarea v-model.trim="s.text" class="input" /></label>
      </details>
      <details><summary>裁判标准与讲解</summary>
        <p class="small">选择正确结论并勾选适用的处理措施。</p>
        <label v-for="o in draft.verdict.liability.options" :key="o.id"><input v-model="draft.verdict.liability.answer" type="radio" :value="o.id" /><input v-model.trim="o.text" class="input" /></label>
        <label v-for="r in draft.verdict.remedies" :key="r.id"><input v-model="r.right" type="checkbox" /><input v-model.trim="r.text" class="input" /></label>
        <label v-for="(_,i) in draft.holding" :key="i">裁判要点 {{ i+1 }}<textarea v-model.trim="draft.holding[i]" class="input" /></label>
        <label>学习主题<input v-model.trim="draft.anchor.title" class="input" /></label>
        <label>学习小结<textarea v-model.trim="draft.anchor.body" class="input" /></label>
      </details>
      <details><summary>法律依据</summary>
        <p class="small">至少选择一条核心依据和一条相关依据。勾选的法条也会出现在课后讲解中。</p>
        <label v-for="law in LAWS" :key="law.id">
          <input type="checkbox" v-model="draft.basis" :value="law.id" />
          {{ law.law }} {{ law.article }}
          <select class="input" :value="draft.verdict.core.includes(law.id) ? 'core' : draft.verdict.related.includes(law.id) ? 'related' : draft.verdict.laws.includes(law.id) ? 'other' : ''" @change="chooseLaw(law.id,$event.target.value)">
            <option value="">不列入选项</option><option value="core">核心依据</option><option value="related">相关依据</option><option value="other">干扰选项</option>
          </select>
        </label>
      </details>
      <div class="cf-row">
        <button class="btn primary" :disabled="busy">{{ busy ? '保存中…' : file ? '保存修改' : '保存为草稿' }}</button>
        <button type="button" class="btn" :disabled="busy" @click="draft=null;problem=''">取消</button>
      </div>
    </form>
    <p v-if="problem" role="alert">{{ problem }}</p>
  </section>
</template>
<style scoped>
.ct-files { margin-bottom: 16px; }
.cf-row, .ct-files label { display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:9px 0; }
.cf-row { border-top:1px solid var(--line); }
.cf-row b { flex:1 1 200px; }
.ct-files label .input { flex:1 1 220px; min-width:0; }
.ct-files label select.input { max-width:190px; }
.ct-files details { border-top:1px solid var(--line); padding:10px 0; }
.ct-files summary { font-weight:700; cursor:pointer; }
.ct-files fieldset { padding:12px; border:1px solid var(--line); margin:12px 0; border-radius:10px; min-width:0; }
.ct-files textarea { min-height:72px; }
.ct-files [role=alert] { color:#b62932; }
</style>
