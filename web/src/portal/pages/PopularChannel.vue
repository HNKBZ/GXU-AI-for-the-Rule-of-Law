<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import GameSlot from '../components/GameSlot.vue';
import LawCard from '../components/LawCard.vue';
import { CHANNELS, HANDBOOK } from '../data/content.js';
import { LAW_GROUPS, LAW_INDEX, LAWS, lawsOf } from '../data/laws.js';
import { SAMPLE_POLICY, scanPolicy } from '../engine/privacy.js';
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
const songMode = ref(false);
function chooseLaw(id) { lawId.value = id; record('popular', 'law', 'lessons'); }
function setSong(value) { songMode.value = value; record('popular', 'law', 'lessons'); }
const songLines = computed(() => law.value.song.replace(/[，；]/g, '$&\n'));

// ---- 照妖镜 ----
const policy = ref('');
const scan = ref(null);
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
function chooseType(id) { form.type = id; form.demands = [...LETTER_TYPES.find(t => t.id === id).demands]; }
chooseType('pricing');
function generate() {
  letter.value = buildLetter(form, LAW_INDEX);
  step.value = 4;
  record('popular', 'letter', 'checks');
}
const copied = ref('');
async function copy(text, key) {
  try { await navigator.clipboard.writeText(text); copied.value = key; setTimeout(() => { copied.value = ''; }, 1500); } catch { copied.value = ''; }
}
function download() {
  const text = letter.value.text + '\n\n附：电子取证清单\n' + letter.value.evidence.map((e, i) => (i + 1) + '. ' + e).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: letter.value.title + '.txt' });
  a.click();
  URL.revokeObjectURL(url);
}
function printLetter() {
  const win = window.open('', '_blank');
  if (!win) return;
  const escape = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const [title, ...rest] = letter.value.text.split('\n');
  win.document.write(`<!doctype html><meta charset="utf-8"><title>${escape(letter.value.title)}</title>
<style>body{font:16px/2 SimSun,"Songti SC",serif;max-width:680px;margin:40px auto;padding:0 20px;white-space:pre-wrap}h1{text-align:center;font-size:24px;letter-spacing:.3em}h2{font-size:18px}</style>
<h1>${escape(title)}</h1>${escape(rest.join('\n'))}<h2>附：电子取证清单</h2>${letter.value.evidence.map((e, i) => (i + 1) + '. ' + escape(e)).join('\n')}`);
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

    <section id="tool-law" class="panel section">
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
            <li><b>④ 溯源核验</b><span>原文可在 <a href="https://flk.npc.gov.cn" target="_blank" rel="noopener noreferrer" style="color:var(--gold-ink);text-decoration:underline">国家法律法规数据库</a> 检索核对，杜绝“幻觉法条”。</span></li>
          </ol>
        </div>
      </div>
    </section>

    <section id="tool-privacy" class="panel section">
      <div class="panel-head"><h2>隐私协议“照妖镜”</h2><span class="aside">粘贴任意 App 隐私政策，逐句标出风险</span></div>
      <div class="grid-2">
        <div>
          <textarea v-model="policy" class="textarea" style="min-height:260px" placeholder="在这里粘贴隐私政策或用户协议全文……" aria-label="隐私政策文本" />
          <div style="display:flex;gap:8px;margin-top:10px">
            <button class="btn primary" type="button" :disabled="!policy.trim()" @click="runScan">开始照妖</button>
            <button class="btn" type="button" @click="policy = SAMPLE_POLICY">填入示例协议</button>
          </div>
          <p class="muted small" style="margin-top:8px">文本只在本机浏览器中分析，不会上传。</p>
        </div>
        <div v-if="scan">
          <div class="gauge">
            <svg viewBox="0 0 200 120" role="img" :aria-label="'风险评分 ' + scan.score + ' 分，' + scan.grade">
              <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round" />
              <path :d="gaugeArc" fill="none" :stroke="gaugeColor" stroke-width="14" stroke-linecap="round" />
              <text x="100" y="88" text-anchor="middle" font-size="34" font-weight="700" :fill="gaugeColor">{{ scan.score }}</text>
              <text x="100" y="110" text-anchor="middle" font-size="13" fill="var(--muted)">{{ scan.grade }}</text>
            </svg>
            <p class="small" style="display:flex;gap:8px">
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
    </section>

    <section id="tool-letter" class="panel section">
      <div class="panel-head"><h2>一键维权文书生成器</h2><span class="aside">3 步填报 · 生成《投诉举报书》与《电子取证清单》</span></div>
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
        <div class="full" style="display:flex;gap:8px"><button class="btn" type="button" @click="step = 1">上一步</button><button class="btn primary" type="button" @click="step = 3">下一步</button></div>
      </div>
      <div v-else-if="step === 3" class="form-grid">
        <label><span class="field-label">投诉人姓名</span><input v-model="form.name" class="input" autocomplete="name" /></label>
        <label><span class="field-label">联系方式</span><input v-model="form.contact" class="input" autocomplete="tel" /></label>
        <fieldset class="full check-list" style="border:0;padding:0;margin:0">
          <legend class="field-label">投诉请求</legend>
          <label v-for="d in letterType.demands" :key="d"><input v-model="form.demands" type="checkbox" :value="d" />{{ d }}</label>
        </fieldset>
        <p class="full muted small">个人信息只用于在本机生成文书，不会上传。</p>
        <div class="full" style="display:flex;gap:8px"><button class="btn" type="button" @click="step = 2">上一步</button><button class="btn gold" type="button" @click="generate">生成文书</button></div>
      </div>
      <div v-else-if="letter" class="grid-2" style="grid-template-columns:1.4fr 1fr">
        <div class="doc-paper">{{ letter.text }}</div>
        <div>
          <h3>电子取证清单</h3>
          <ul class="bullet" style="margin-top:6px"><li v-for="e in letter.evidence" :key="e">{{ e }}</li></ul>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px">
            <button class="btn primary" type="button" @click="printLetter">打印 / 另存为 PDF</button>
            <button class="btn" type="button" @click="download">下载文本</button>
            <button class="btn" type="button" @click="copy(letter.text, 'letter')">{{ copied === 'letter' ? '已复制' : '复制全文' }}</button>
            <button class="btn ghost" type="button" @click="step = 1">重新填写</button>
          </div>
          <p class="note" style="margin-top:14px">提交前请核对事实与证据。也可直接通过 12315 平台或 12377 举报中心在线提交。</p>
        </div>
      </div>
    </section>

    <section id="tool-academic" class="panel section">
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

    <section id="tool-handbook" class="panel section">
      <div class="panel-head"><h2>广西生活高频法治避坑手册</h2></div>
      <div class="handbook-tabs" role="tablist">
        <button v-for="h in HANDBOOK" :key="h.id" role="tab" type="button" :aria-selected="scene.id === h.id" @click="chooseScene(h)"><span>{{ h.icon }}</span>{{ h.name }}</button>
      </div>
      <div class="grid-3" style="margin-top:16px">
        <div><h3>常见陷阱</h3><ul class="bullet"><li v-for="r in scene.risks" :key="r">{{ r }}</li></ul></div>
        <div><h3>应对策略</h3><ul class="bullet"><li v-for="t in scene.tips" :key="t">{{ t }}</li></ul><p class="chip gold" style="margin-top:12px">求助：{{ scene.hotline }}</p></div>
        <div class="law-list"><LawCard v-for="l in lawsOf(scene.laws)" :key="l.id" :law="l" :plain="false" /></div>
      </div>
    </section>

    <div class="section">
      <GameSlot title="数字民权反诈鉴真演练（邕城反诈局）" desc="呈现桂林文旅造谣图、桂柳话 AI 拟声诈骗录音、霸王隐私条款等高仿真生活陷阱，先肉眼甄别再开启 AI 透视揪出破绽，选对法条生成反击维权函。" />
    </div>
  </div>
</template>
