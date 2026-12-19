<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import LawCard from '../components/LawCard.vue';
import ProbationGame from '../components/ProbationGame.vue';
import SpeakButton from '../components/SpeakButton.vue';
import { CHANNELS, HANDBOOK } from '../data/content.js';
import { LAW_GROUPS, LAW_INDEX, LAWS, lawsOf } from '../data/laws.js';
import { SAMPLE_POLICY, scanPolicy } from '../engine/privacy.js';
import { portalContent } from '../content.js';
import { buildDocx, DOCX_TYPE } from '../engine/docx.js';
import { aiName, useLegalAI } from '../engine/useLegalAI.js';
import { ACADEMIC_USES, academicLight, buildLetter, declarationTemplate, LETTER_TYPES } from '../engine/tools.js';
import { route } from '../router.js';
import { canSpeak, speak, speakingId } from '../speech.js';
import { record } from '../store.js';

const channel = CHANNELS.find(c => c.id === 'popular');
const TOOLS = [
  { id: 'law', name: '权威法条 AI 普法台' },
  { id: 'privacy', name: '隐私协议照妖镜' },
  { id: 'letter', name: '一键维权文书' },
  { id: 'academic', name: '西大 AI 学术红绿灯' },
  { id: 'handbook', name: '广西生活避坑手册' },
  { id: 'probation', name: '互动影游《试用期》' },
];
const jump = id => document.getElementById('tool-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// ---- 普法台 ----
const lawFilter = ref('');
const groups = computed(() => LAW_GROUPS.map(g => ({
  name: g.name,
  laws: LAWS.filter(l => (typeof g.match === 'string' ? l.law.includes(g.match) : g.match.test(l.law)))
    .filter(l => !lawFilter.value || (l.law + l.text + l.tags.join('')).includes(lawFilter.value)),
})).filter(g => g.laws.length));
const lawId = ref('mf1019');
const law = computed(() => LAW_INDEX[lawId.value]);
const lawQuestion = ref('');
const consult = useLegalAI('consult');
watch(lawId, () => { consult.reset(); lawQuestion.value = ''; });
watch(lawQuestion, consult.reset);
async function askLaw() {
  if (!lawQuestion.value.trim() || consult.pending) return;
  await consult.run({ text: lawQuestion.value, lawId: lawId.value });
  if (consult.data) record('popular', 'law', 'lessons');
}
const songMode = ref(false);
function chooseLaw(id) { lawId.value = id; record('popular', 'law', 'lessons'); }
function setSong(value) { songMode.value = value; record('popular', 'law', 'lessons'); }
const songLines = computed(() => law.value.song.replace(/[，；]/g, '$&\n'));

// ---- 照妖镜 ----
const policy = ref('');
const scan = ref(null);
const review = useLegalAI('privacy');
watch(policy, () => { review.reset(); scan.value = null; });
function reviewPolicy() {
  if (!scan.value) runScan();
  review.run({ text: policy.value });
}
function runScan() {
  scan.value = scanPolicy(policy.value);
  record('popular', 'privacy', 'checks');
}
const gaugeColor = computed(() => (!scan.value ? '#999' : scan.value.score >= 80 ? 'var(--green)' : scan.value.score >= 60 ? 'var(--amber)' : 'var(--red)'));
const gaugeArc = computed(() => {
  const t = (scan.value?.score ?? 0) / 100;
  const a = Math.PI * (1 - t);
  return `M20 100 A80 80 0 0 1 ${100 + 80 * Math.cos(a)} ${100 - 80 * Math.sin(a)}`;
});

// ---- 维权文书 ----
const step = ref(1);
const form = reactive({ type: 'pricing', platform: '', date: '', amount: '', facts: '', name: '', contact: '', demands: [] });
const letterType = computed(() => LETTER_TYPES.find(t => t.id === form.type));
const letter = ref(null);
const polish = useLegalAI('letter');
const aiEvidence = ref([]);
const appliedDraft = ref(null);
watch([() => form.type, () => form.facts], () => {
  polish.reset();
  if (form.type !== appliedDraft.value?.type || form.facts !== appliedDraft.value?.draft) {
    aiEvidence.value = [];
    appliedDraft.value = null;
  }
});
function acceptDraft() {
  appliedDraft.value = { type: form.type, original: form.facts, draft: polish.data.draft };
  aiEvidence.value = polish.data.evidence;
  form.facts = appliedDraft.value.draft;
  polish.reset();
}
function undoDraft() {
  form.facts = appliedDraft.value.original;
  appliedDraft.value = null;
  aiEvidence.value = [];
}
function chooseType(id) { form.type = id; form.demands = [...LETTER_TYPES.find(t => t.id === id).demands]; }
chooseType('pricing');
function generate() {
  letter.value = buildLetter({ ...form, evidence: aiEvidence.value }, LAW_INDEX);
  step.value = 4;
  record('popular', 'letter', 'checks');
}
const copied = ref('');
async function copy(text, key) {
  try { await navigator.clipboard.writeText(text); copied.value = key; setTimeout(() => { copied.value = ''; }, 1500); } catch { copied.value = ''; }
}
function save(data, type, extension) {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('');
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: letter.value.title + '_' + day + extension });
  a.click();
  // 部分手机浏览器会在点击之后才读取文件。
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const letterPages = () => [...letter.value.blocks, ...letter.value.checklist];
function downloadWord() { save(buildDocx(letter.value.title, letterPages()), DOCX_TYPE, '.docx'); }
function downloadText() {
  save('\uFEFF' + letter.value.text + '\n\n' + letter.value.checklist.map(b => b.text).join('\n'), 'text/plain;charset=utf-8', '.txt');
}
const printBlocked = ref(false);
function printLetter() {
  const win = window.open('', '_blank');
  printBlocked.value = !win;
  if (!win) return;
  const escape = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  win.document.write(`<!doctype html><meta charset="utf-8"><title>${escape(letter.value.title)}</title>
<style>@page{size:A4;margin:25mm 28mm}body{font:14pt/26pt FangSong,"仿宋",STFangsong,SimSun,serif;max-width:154mm;margin:24px auto;padding:0 16px;overflow-wrap:anywhere}p{margin:0}
.title{font:22pt/1.5 SimHei,"Heiti SC",sans-serif;text-align:center;margin-bottom:18pt}.heading{font-family:SimHei,"Heiti SC",sans-serif;margin-top:10pt;break-after:avoid}
.para{text-indent:2em;text-align:justify}.sign{text-align:right}.check{padding-left:1.5em;text-indent:-1.5em}.note{font-size:10.5pt;line-height:18pt;margin-top:12pt}.page{break-before:page;margin-top:48pt}
@media print{body{margin:0;padding:0;max-width:none}.page{margin-top:0}}</style>
${letterPages().map(b => `<p class="${b.kind}${b.page ? ' page' : ''}">${escape(b.text)}</p>`).join('')}`);
  win.document.close();
  win.focus();
  win.print();
}

// ---- 学术红绿灯 ----
const uses = ref([]);
const declared = ref(false);
const light = computed(() => academicLight(uses.value, declared.value));
const template = computed(() => declarationTemplate(uses.value));
const LIGHT_TEXT = { red: '红灯：不合规', yellow: '黄灯：需规范', green: '绿灯：合理使用', none: '请选择使用方式' };
function toggleUse() { record('popular', 'academic', 'checks'); }

// ---- 避坑手册 ----
const scene = ref(HANDBOOK[0]);
function chooseScene(s) { scene.value = s; record('popular', 'handbook', 'lessons'); }

onMounted(async () => {
  const { tool, type, scene: sceneId } = route.query;
  if (type && LETTER_TYPES.some(t => t.id === type)) chooseType(type);
  if (sceneId) scene.value = HANDBOOK.find(h => h.id === sceneId) || scene.value;
  await nextTick();
  if (tool) jump(tool);
});
</script>

<template>
  <ChannelHero :channel="channel" intro="聚焦“以人民为中心”与数字民权保护，打造面向高校师生与广西群众的一站式智慧普法与实用维权工具箱。" />
  <div class="wrap page-body">
    <nav class="tool-nav" aria-label="工具导航">
      <button v-for="t in TOOLS" :key="t.id" class="btn small" type="button" @click="jump(t.id)">{{ t.name }}</button>
    </nav>

    <section id="tool-law" v-reveal class="panel section">
      <div class="panel-head">
        <h2>权威法条 AI 普法台</h2>
        <div class="tabs" role="tablist" aria-label="普法版本">
          <button role="tab" type="button" :aria-selected="!songMode" @click="setSong(false)">严谨法典版</button>
          <button role="tab" type="button" :aria-selected="songMode" @click="setSong(true)">广西山歌趣味版</button>
        </div>
      </div>
      <div class="split">
        <div>
          <input v-model="lawFilter" class="input" placeholder="搜索法条或关键词" aria-label="搜索法条" />
          <div class="law-menu" style="margin-top:8px">
            <template v-for="g in groups" :key="g.name">
              <p class="group">{{ g.name }}</p>
              <button v-for="l in g.laws" :key="l.id" type="button" :aria-pressed="lawId === l.id" @click="chooseLaw(l.id)">
                {{ l.law.replace('中华人民共和国', '') }} {{ l.article.replace(/（.*）/, '') }}
              </button>
            </template>
          </div>
        </div>
        <div>
          <LawCard v-if="!songMode" :law="law" />
          <div v-else>
            <div class="song-box">{{ songLines }}</div>
            <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
              <button v-if="canSpeak" class="btn" type="button" @click="speak(law.song, 'song', { rate: 0.85, pitch: 1.15 })">{{ speakingId === 'song' ? '停止' : '山歌语音普法' }}</button>
            </div>
            <p class="muted small" style="text-align:center;margin-top:8px">趣味版便于记忆，正式引用请以严谨法典版原文为准。</p>
          </div>
          <ol class="derive">
            <li><b>① 条文出处</b><span>《{{ law.law }}》{{ law.article }}<span v-if="!law.verbatim" class="chip amber" style="margin-left:6px">要点概述</span></span></li>
            <li><b>② 关键要件</b><span><span v-for="t in law.tags" :key="t" class="chip" style="margin:0 6px 4px 0">{{ t }}</span></span></li>
            <li><b>③ 法理推导</b><span>{{ law.plain }}</span></li>
            <li><b>④ 溯源核验</b><span>可在 <a href="https://flk.npc.gov.cn" target="_blank" rel="noopener noreferrer" style="color:var(--gold-ink);text-decoration:underline">国家法律法规数据库</a> 检索核对原文。</span></li>
          </ol>
          <div class="ai-tool">
            <form class="law-question" @submit.prevent="askLaw">
              <input v-model="lawQuestion" maxlength="800" class="input" aria-label="针对这条规定提问" placeholder="这条规定适用于我的情况吗？" />
              <button class="btn primary" type="submit" :disabled="!lawQuestion.trim() || consult.pending">问{{ aiName() }}</button>
            </form>
            <p class="small muted">仅围绕所选条文回答，提问前请隐去个人信息。</p>
            <div v-if="consult.pending" class="ai-wait"><span class="ai-working" role="status">正在对照所选规定</span><button type="button" class="btn small" @click="consult.reset">取消</button></div>
            <p v-if="consult.error" class="note" role="alert">{{ consult.error }}可继续查阅上方法条。</p>
            <div v-if="consult.data" class="ai-response" aria-live="polite">
              <strong>{{ aiName(consult.data.source) }} · {{ consult.data.name }}</strong>
              <p>{{ consult.data.relation }}</p>
              <p>{{ consult.data.advice }}</p>
              <p v-if="!consult.data.laws.length" class="small muted">当前条文未提供直接依据。</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="tool-privacy" v-reveal class="panel section">
      <div class="panel-head"><h2>隐私协议“照妖镜”</h2><span class="aside">粘贴任意 App 隐私政策，逐句标出风险</span></div>
      <div class="grid-2">
        <div>
          <textarea v-model="policy" class="textarea" style="min-height:260px" placeholder="在这里粘贴隐私政策或用户协议全文……" aria-label="隐私政策文本" />
          <div class="ai-actions">
            <button class="btn" type="button" :disabled="!policy.trim()" @click="runScan">本地扫描</button>
            <button v-if="review.pending" class="btn" type="button" @click="review.reset">取消复核</button>
            <button v-else-if="portalContent.features.privacy !== false" class="btn primary" type="button" :disabled="!policy.trim() || policy.length > 8000" @click="reviewPolicy">AI 复核</button>
            <button class="btn ghost" type="button" @click="policy = SAMPLE_POLICY">填入示例协议</button>
          </div>
          <p class="muted small" style="margin-top:8px">本地扫描不上传。<template v-if="portalContent.features.privacy !== false">点击「AI 复核」会将协议文字发送给{{ aiName() }}，请先删除个人信息。</template></p>
          <p v-if="policy.length > 8000" class="note">单次可复核 8000 字，请选取部分条款。全文仍可本地扫描。</p>
        </div>
        <div v-if="scan">
          <div class="gauge">
            <svg viewBox="0 0 200 120" role="img" :aria-label="'风险评分 ' + scan.score + ' 分，' + scan.grade">
              <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round" />
              <path :d="gaugeArc" fill="none" :stroke="gaugeColor" stroke-width="14" stroke-linecap="round" />
              <text x="100" y="88" text-anchor="middle" font-size="34" font-weight="700" :fill="gaugeColor">{{ scan.score }}</text>
              <text x="100" y="110" text-anchor="middle" font-size="13" fill="var(--muted)">{{ scan.grade }}</text>
            </svg>
            <p class="small" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">本地评分
              <span class="chip red">红 {{ scan.counts.red }}</span><span class="chip amber">黄 {{ scan.counts.yellow }}</span><span class="chip green">绿 {{ scan.counts.green }}</span>
            </p>
          </div>
          <div class="scan-result" style="margin-top:12px">
            <div v-for="(s, i) in scan.sentences.filter(x => x.level !== 'none')" :key="i" class="scan-line" :class="s.level">
              {{ s.sentence }}
              <div class="hits">
                <span v-for="h in s.hits" :key="h.tag" class="chip" :class="{ red: h.level === 'red', amber: h.level === 'yellow', green: h.level === 'green' }">
                  {{ h.tag }} · {{ LAW_INDEX[h.law].law.replace('中华人民共和国', '') }}{{ LAW_INDEX[h.law].article.replace(/（.*）/, '') }}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="note" style="align-self:start">照妖镜会识别：强制授权、默认勾选、永久保存、敏感信息未单独同意、向第三方提供、用户画像、过度收集、单方变更、免责条款等风险，并标出用户权利保障条款。</div>
      </div>
      <p v-if="review.pending" class="ai-working ai-tool" role="status">正在核对协议原句和相关法条</p>
      <p v-if="review.error" class="note ai-tool" role="alert">{{ review.error }}已保留本地扫描结果。</p>
      <div v-if="review.data" class="ai-tool" aria-live="polite">
        <h3>{{ aiName(review.data.source) }}复核意见</h3>
        <p>{{ review.data.summary }}</p>
        <div class="grid-2">
          <article v-for="(issue, index) in review.data.issues" :key="index" class="ai-response">
            <strong>“{{ issue.quote }}”</strong>
            <p>{{ issue.reason }}</p>
            <p>{{ issue.action }}</p>
            <button v-if="issue.law" type="button" class="law-link" @click="chooseLaw(issue.law); setSong(false); jump('law')">
              查看《{{ LAW_INDEX[issue.law].law }}》{{ LAW_INDEX[issue.law].article }} →
            </button>
          </article>
        </div>
      </div>
    </section>

    <section id="tool-letter" v-reveal class="panel section">
      <div class="panel-head"><h2>一键维权文书生成器</h2><span class="aside">3 步填报 · 导出 Word，附《电子取证清单》</span></div>
      <div class="stepper">
        <span :class="{ on: step === 1 }">① 选择问题类型</span><span :class="{ on: step === 2 }">② 填写案情</span><span :class="{ on: step === 3 }">③ 投诉人与诉求</span><span :class="{ on: step === 4 }">生成文书</span>
      </div>
      <div v-if="step === 1" class="grid-3">
        <button
          v-for="t in LETTER_TYPES" :key="t.id" type="button" class="case-card"
          :style="form.type === t.id ? { borderColor: 'var(--gold)', background: 'var(--gold-soft)' } : null" @click="chooseType(t.id)"
        >
          <h3>{{ t.name }}</h3><p>受理：{{ t.target }}</p>
        </button>
        <div style="grid-column:1/-1"><button class="btn primary" type="button" @click="step = 2">下一步</button></div>
      </div>
      <div v-else-if="step === 2" class="form-grid">
        <label><span class="field-label">被投诉平台或商家</span><input v-model="form.platform" class="input" placeholder="如：某旅行 App" /></label>
        <label><span class="field-label">发生日期</span><input v-model="form.date" class="input" type="date" /></label>
        <label><span class="field-label">涉及金额（元，可不填）</span><input v-model="form.amount" class="input" inputmode="decimal" /></label>
        <label class="full"><span class="field-label">事情经过</span><textarea v-model="form.facts" class="textarea" style="min-height:110px" :placeholder="'简要说明' + letterType.name + '的经过，如时间、地点、对方行为和你的损失'" /></label>
        <div v-if="portalContent.features.letter !== false" class="full">
          <div class="ai-actions">
            <button v-if="!polish.pending" class="btn" type="button" :disabled="!form.facts.trim() || form.facts.length > 1500" @click="polish.run({ type: form.type, text: form.facts })">AI 整理案情</button>
            <template v-else>
              <span class="ai-working" role="status">正在整理事实和取证建议</span>
              <button class="btn small" type="button" @click="polish.reset">取消</button>
            </template>
            <span class="small muted">可选。仅发送问题类型与事情经过（最多 1500 字），请先隐去个人信息。</span>
          </div>
          <p v-if="polish.error" class="note" role="alert">{{ polish.error }}可用原文继续填写。</p>
          <div v-if="polish.data" class="ai-response" style="margin-top:10px">
            <strong>{{ aiName(polish.data.source) }}建议稿 · 请核对事实、日期和金额</strong>
            <p>{{ polish.data.draft }}</p>
            <ul class="bullet"><li v-for="e in polish.data.evidence" :key="e">{{ e }}</li></ul>
            <div class="ai-actions">
              <button class="btn small primary" type="button" @click="acceptDraft">采用建议稿和取证清单</button>
              <button class="btn small" type="button" @click="polish.reset">保留原文</button>
            </div>
          </div>
          <p v-else-if="appliedDraft" class="small muted" role="status">已采用建议稿。<span v-if="aiEvidence.length">补充取证建议将附在文书后。</span><button type="button" class="law-link" @click="undoDraft">撤销采用</button></p>
        </div>
        <div class="full" style="display:flex;gap:8px"><button class="btn" type="button" @click="step = 1">上一步</button><button class="btn primary" type="button" @click="step = 3">下一步</button></div>
      </div>
      <div v-else-if="step === 3" class="form-grid">
        <label><span class="field-label">投诉人姓名</span><input v-model="form.name" class="input" autocomplete="name" /></label>
        <label><span class="field-label">联系方式</span><input v-model="form.contact" class="input" autocomplete="tel" /></label>
        <fieldset class="full check-list" style="border:0;padding:0;margin:0">
          <legend class="field-label">投诉请求</legend>
          <label v-for="d in letterType.demands" :key="d"><input v-model="form.demands" type="checkbox" :value="d" />{{ d }}</label>
        </fieldset>
        <p class="full muted small">AI 整理时仅发送案情和争议类型给{{ aiName() }}，请先隐去个人信息。单独填写的姓名和联系方式留在本机。</p>
        <div class="full" style="display:flex;gap:8px"><button class="btn" type="button" @click="step = 2">上一步</button><button class="btn gold" type="button" @click="generate">生成文书</button></div>
      </div>
      <div v-else-if="letter" class="grid-2 letter-preview">
        <div class="doc-paper letter-paper"><p v-for="(b, i) in letter.blocks" :key="i" :class="b.kind">{{ b.text }}</p></div>
        <div>
          <p v-if="letter.missing.length" class="note" style="margin-bottom:14px">还没填：{{ letter.missing.join('、') }}。可以<button type="button" class="law-link" @click="step = 2">返回补充</button>，也可以下载后在 Word 里填写。</p>
          <h3>电子取证清单</h3>
          <ul class="bullet" style="margin-top:6px"><li v-for="e in letter.evidence" :key="e">{{ e }}</li></ul>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px">
            <button class="btn primary" type="button" @click="downloadWord">下载 Word</button>
            <button class="btn" type="button" @click="printLetter">打印 / 另存为 PDF</button>
            <button class="btn" type="button" @click="downloadText">下载文本</button>
            <button class="btn" type="button" @click="copy(letter.text, 'letter')">{{ copied === 'letter' ? '已复制' : '复制全文' }}</button>
            <SpeakButton id="letter" :text="letter.text" label="朗读核对" />
            <button class="btn ghost" type="button" @click="step = 2">返回修改</button>
          </div>
          <p v-if="printBlocked" class="small muted" role="alert">浏览器拦截了打印窗口，请允许弹出窗口，或下载 Word 后打印。</p>
          <p class="small muted" style="margin-top:10px">Word 和打印版都附取证清单，单独一页。文件在本机生成，姓名和联系方式不会上传。</p>
          <p class="note" style="margin-top:14px">提交前请核对事实与证据。也可直接通过 12315 平台或 12377 举报中心在线提交。</p>
        </div>
      </div>
    </section>

    <section id="tool-academic" v-reveal class="panel section">
      <div class="panel-head"><h2>西大校园 AI 学术红绿灯</h2><span class="aside">论文 / 作业使用 AI 的诚信自查</span></div>
      <div class="grid-2">
        <div>
          <p class="field-label">你在作业或论文中如何使用了 AI？（可多选）</p>
          <div class="check-list">
            <label v-for="u in ACADEMIC_USES" :key="u.id"><input v-model="uses" type="checkbox" :value="u.id" @change="toggleUse" />{{ u.name }}</label>
          </div>
          <div class="check-list" style="margin-top:14px"><label><input v-model="declared" type="checkbox" @change="toggleUse" /><b>我会在文中如实声明 AI 的使用情况</b></label></div>
        </div>
        <div>
          <div style="display:flex;align-items:center;gap:16px">
            <div class="traffic" aria-hidden="true">
              <span class="red" :class="{ on: light.light === 'red' }" /><span class="yellow" :class="{ on: light.light === 'yellow' }" /><span class="green" :class="{ on: light.light === 'green' }" />
            </div>
            <strong style="font-size:18px" aria-live="polite">{{ LIGHT_TEXT[light.light] }}</strong>
          </div>
          <ul style="margin-top:12px;display:grid;gap:8px">
            <li v-for="item in light.items" :key="item.id" class="small" style="display:grid;grid-template-columns:14px 1fr;gap:8px">
              <span class="light-dot" :class="item.light" style="margin-top:6px" /><span><b>{{ item.name }}</b>：{{ item.note }}</span>
            </li>
          </ul>
          <div v-if="uses.length && light.light !== 'red'" style="margin-top:14px">
            <p class="field-label">学术 AI 使用声明模板</p>
            <pre class="doc-paper" style="padding:16px 18px;font-size:13.5px;line-height:1.8;margin:0">{{ template }}</pre>
            <button class="btn small" type="button" style="margin-top:8px" @click="copy(template, 'tpl')">{{ copied === 'tpl' ? '已复制' : '复制模板' }}</button>
          </div>
          <p class="muted small" style="margin-top:10px">具体要求以学校、学院和任课教师的规定为准。</p>
        </div>
      </div>
    </section>

    <section id="tool-handbook" v-reveal class="panel section">
      <div class="panel-head"><h2>广西生活高频法治避坑手册</h2><SpeakButton :id="'handbook-' + scene.id" :text="scene.name + '。常见陷阱：' + scene.risks.join('；') + '。应对策略：' + scene.tips.join('；') + '。求助：' + scene.hotline + '。'" label="听读" /></div>
      <div class="handbook-tabs" role="tablist">
        <button v-for="h in HANDBOOK" :key="h.id" role="tab" type="button" :aria-selected="scene.id === h.id" @click="chooseScene(h)"><span>{{ h.icon }}</span>{{ h.name }}</button>
      </div>
      <div class="grid-3" style="margin-top:16px">
        <div><h3>常见陷阱</h3><ul class="bullet"><li v-for="r in scene.risks" :key="r">{{ r }}</li></ul></div>
        <div><h3>应对策略</h3><ul class="bullet"><li v-for="t in scene.tips" :key="t">{{ t }}</li></ul><p class="chip gold" style="margin-top:12px">求助：{{ scene.hotline }}</p></div>
        <div class="law-list"><LawCard v-for="l in lawsOf(scene.laws)" :key="l.id" :law="l" :plain="false" /></div>
      </div>
    </section>

    <section id="tool-probation" v-reveal class="panel section">
      <div class="panel-head"><h2>普法互动影游《试用期》</h2><span class="aside">第一份工作，第一堂法律课</span></div>
      <ProbationGame />
    </section>
  </div>
</template>
