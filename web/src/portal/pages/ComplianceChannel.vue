<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ChannelHero from '../components/ChannelHero.vue';
import LawCard from '../components/LawCard.vue';
import Radar from '../components/Radar.vue';
import { CHANNELS, CT_CASES, CT_DIMENSIONS } from '../data/content.js';
import { LAW_INDEX, lawsOf } from '../data/laws.js';
import { auditCode, SAMPLE_CODE, SAMPLE_PROMPT } from '../engine/audit.js';
import { imageFormat, makeLabel, signImage, verifyImage, VERDICTS, writeLabel } from '../engine/aigc.js';
import { route } from '../router.js';
import { record } from '../store.js';

const channel = CHANNELS.find(c => c.id === 'compliance');
const mode = ref(route.query.tool === 'sign' ? 'sign' : 'verify');

// 编号用本地日期，避免凌晨签发时差一天。
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join(''); };
const serial = () => 'GFZJ-' + today() + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
function imageSize(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, img });
    img.onerror = () => resolve({ width: 0, height: 0, img: null });
    img.src = url;
  });
}

// ---- 鉴真端 ----
const verifyUrl = ref('');
const verifyName = ref('');
const report = ref(null);
const over = ref(false);
async function verify(file) {
  if (!file || !file.type.startsWith('image/')) return;
  if (verifyUrl.value) URL.revokeObjectURL(verifyUrl.value);
  verifyUrl.value = URL.createObjectURL(file);
  verifyName.value = file.name;
  const [bytes, size] = await Promise.all([readFile(file), imageSize(verifyUrl.value)]);
  report.value = { ...await verifyImage(bytes, size), id: serial(), time: new Date().toLocaleString('zh-CN', { hour12: false }), size };
  record('compliance', 'verify', 'checks');
}
function onDrop(event) { over.value = false; verify(event.dataTransfer.files[0]); }

// ---- 签发端 ----
const canvas = ref(null);
const producer = ref('桂法智鉴演示平台');
const source = ref(null); // 用户上传的图片
const signed = ref(null);
const signedReport = ref(null);
const FORMATS = { png: { name: 'PNG', type: 'image/png', ext: 'png' }, jpeg: { name: 'JPG', type: 'image/jpeg', ext: 'jpg' }, webp: { name: 'WebP', type: 'image/webp', ext: 'webp' } };
const MARKS = ['AI 生成', 'AI 合成', '人工智能生成合成'];
const format = ref('png');
const mark = ref(MARKS[0]);
const signError = ref('');

function drawDemo(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f6d9b4'); sky.addColorStop(0.55, '#cfe0e6'); sky.addColorStop(1, '#7fa9b3');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,240,210,.9)'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.26, 34, 0, Math.PI * 2); ctx.fill();
  const layers = [['#8fb1b4', 0.52, 7], ['#5f8c8f', 0.62, 9], ['#3c6669', 0.72, 6], ['#24484d', 0.84, 8]];
  for (const [color, base, peaks] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let i = 0; i <= peaks; i++) {
      const x = (i / peaks) * w;
      const top = h * base - (i % 2 ? 90 : 40) - (i * 37 % 50);
      ctx.quadraticCurveTo(x - w / peaks / 2, h * base + 10, x, top);
    }
    ctx.lineTo(w, h); ctx.fill();
  }
  ctx.fillStyle = 'rgba(210,230,235,.55)';
  ctx.fillRect(0, h * 0.88, w, h * 0.12);
}

function render() {
  const el = canvas.value;
  if (!el) return;
  const img = source.value;
  // 保留原图尺寸，只在超过多数浏览器画布上限时缩小。
  const scale = img ? Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
  const w = img ? Math.max(1, Math.round(img.naturalWidth * scale)) : 768;
  const h = img ? Math.max(1, Math.round(img.naturalHeight * scale)) : 512;
  el.width = w; el.height = h;
  const ctx = el.getContext('2d');
  if (img) ctx.drawImage(img, 0, 0, w, h); else drawDemo(ctx, w, h);
  // 显式标识：右下角角标。
  const text = mark.value;
  const font = px => `700 ${px}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  // 字高取短边的 5%，小图至少 14 像素；窄图放不下时再缩小。
  let size = Math.max(14, Math.ceil(Math.min(w, h) * 0.05));
  ctx.font = font(size);
  const room = w * 0.94 / (ctx.measureText(text).width + size * 1.5);
  if (room < 1) { size = Math.max(1, Math.floor(size * room)); ctx.font = font(size); }
  const tw = ctx.measureText(text).width;
  const pad = size * 0.5;
  const x = w - tw - pad * 3;
  const y = h - size - pad * 3;
  ctx.fillStyle = 'rgba(27,47,87,.82)';
  ctx.beginPath(); ctx.roundRect(x, y, tw + pad * 2, size + pad * 1.4, 6); ctx.fill();
  ctx.strokeStyle = '#c9a55f'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x + pad, y + pad * 0.7);
}

function clearSigned() {
  if (signed.value) URL.revokeObjectURL(signed.value.url);
  signed.value = null;
  signedReport.value = null;
  signError.value = '';
}
watch([format, mark, producer], () => { clearSigned(); render(); });

async function chooseSource(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const { img } = await imageSize(url);
  clearSigned();
  if (!img) { signError.value = '浏览器打不开这张图片，请换成 PNG、JPG 或 WebP。'; return; }
  source.value = img;
  const type = Object.keys(FORMATS).find(key => FORMATS[key].type === file.type);
  if (type) format.value = type;
  render();
}

async function exportCanvas(el) {
  const blob = await new Promise(resolve => el.toBlob(resolve, FORMATS[format.value].type, 0.94));
  if (!blob) throw new Error('EXPORT_FAILED');
  return new Uint8Array(await blob.arrayBuffer());
}
const pack = (bytes, label) => {
  // 个别浏览器不支持导出 WebP，会退回 PNG，以实际格式为准。
  const actual = FORMATS[imageFormat(bytes)];
  return { bytes, label, format: actual, url: URL.createObjectURL(new Blob([bytes], { type: actual.type })) };
};

async function sign() {
  clearSigned();
  render();
  try {
    const label = makeLabel({ producer: producer.value.trim() || '未填写', produceId: serial() });
    const out = await signImage(await exportCanvas(canvas.value), label);
    signed.value = pack(out.bytes, out.label);
    record('compliance', 'sign', 'checks');
  } catch { signError.value = '签发失败，请换一张图片或其他格式再试。'; }
}
async function showReport(bytes, title) {
  const size = { width: canvas.value.width, height: canvas.value.height };
  signedReport.value = { ...await verifyImage(bytes, size), title, id: serial(), time: new Date().toLocaleString('zh-CN', { hour12: false }) };
}
const reverseVerify = () => showReport(signed.value.bytes, '反向验证结果');
// 模拟有人抹掉角标，但把原来的隐式标识照搬过来。
async function tamperTest() {
  const el = document.createElement('canvas');
  el.width = canvas.value.width; el.height = canvas.value.height;
  const ctx = el.getContext('2d');
  ctx.drawImage(canvas.value, 0, 0);
  const strip = Math.max(1, Math.round(el.height * 0.14));
  ctx.drawImage(canvas.value, 0, el.height - strip * 2, el.width, strip, 0, el.height - strip, el.width, strip);
  await showReport(writeLabel(await exportCanvas(el), signed.value.label), '抹掉角标后再检验');
}

// ---- 代码审计 ----
const auditMode = ref('code');
const source2 = ref(SAMPLE_CODE);
const audit = ref(null);
function setAuditMode(m) { auditMode.value = m; source2.value = m === 'code' ? SAMPLE_CODE : SAMPLE_PROMPT; audit.value = null; }
function runAudit() { audit.value = auditCode(source2.value); record('compliance', 'audit', 'checks'); }

// ---- 法治 CT 体检舱 ----
const ctCase = ref(CT_CASES[0]);
const typed = ref({ bare: '', guarded: '' });
const ctDone = ref(false);
let typer;
function runCt() {
  clearInterval(typer);
  ctDone.value = false;
  typed.value = { bare: '', guarded: '' };
  let i = 0;
  const { bare, guarded } = ctCase.value;
  typer = setInterval(() => {
    i += 2;
    typed.value = { bare: bare.slice(0, i), guarded: guarded.slice(0, i) };
    if (i >= Math.max(bare.length, guarded.length)) {
      clearInterval(typer);
      ctDone.value = true;
      record('compliance', 'ct', 'checks');
    }
  }, 30);
}
function chooseCt(c) { ctCase.value = c; clearInterval(typer); ctDone.value = false; typed.value = { bare: '', guarded: '' }; }
const series = computed(() => [
  { name: '无护栏裸模型', values: ctCase.value.scores.bare, color: '#d0554b' },
  { name: '挂载中国法规护栏模型', values: ctCase.value.scores.guarded, color: '#2f7a52' },
]);

onMounted(() => {
  render();
  if (route.query.tool) document.getElementById('tool-' + (route.query.tool === 'sign' ? 'verify' : route.query.tool))?.scrollIntoView();
});
onBeforeUnmount(() => {
  clearInterval(typer);
  if (verifyUrl.value) URL.revokeObjectURL(verifyUrl.value);
  if (signed.value) URL.revokeObjectURL(signed.value.url);
});
</script>

<template>
  <ChannelHero :channel="channel" intro="面向人工智能从业者与西大专业学子，提供“鉴真—签发—代码审计—护栏体检”全链路技术治理实验台。" />
  <div class="wrap page-body">
    <section id="tool-verify" v-reveal class="panel">
      <div class="panel-head">
        <h2>多模态内容鉴真 & 国标水印签发闭环</h2>
        <div class="tabs" role="tablist">
          <button role="tab" type="button" :aria-selected="mode === 'verify'" @click="mode = 'verify'">鉴真端</button>
          <button role="tab" type="button" :aria-selected="mode === 'sign'" @click="mode = 'sign'">签发端</button>
        </div>
      </div>

      <div v-show="mode === 'verify'" class="grid-2">
        <div>
          <label class="dropzone" :class="{ over }" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="onDrop">
            <input type="file" accept="image/*" class="visually-hidden" @change="verify($event.target.files[0])" />
            <img v-if="verifyUrl" :src="verifyUrl" alt="待检验图片" />
            <span v-else>点击或拖入图片（PNG / JPG / WebP）<br><span class="small">图片只在本机分析，不会上传</span></span>
          </label>
          <p class="note" style="margin-top:12px">司法标尺会检查：隐式标识（AIGC 元数据）、签发后是否被改动、生成工具参数、内容凭证（C2PA）、EXIF 拍摄信息、典型生成尺寸等线索。可以用“签发端”生成的图片做反向验证，也可以放入其他 AI 工具导出的原图。</p>
        </div>
        <div v-if="report" class="report">
          <header><span>AI 内容检验单</span><span class="small num">{{ report.id }}</span></header>
          <p class="verdict" :class="VERDICTS[report.verdict].tone">结论：{{ VERDICTS[report.verdict].text }}</p>
          <p class="clue"><span /><span class="muted">样本：{{ verifyName }} · {{ report.size.width }}×{{ report.size.height }} · {{ report.time }}</span></p>
          <div v-for="c in report.clues" :key="c.title" class="clue">
            <span class="light-dot" :class="c.level" /><span><b>{{ c.title }}</b><br><span class="muted">{{ c.detail }}</span></span>
          </div>
          <p class="clue"><span /><span class="muted small">本检验单基于元数据线索，不能替代专业鉴定机构的司法鉴定。</span></p>
        </div>
        <div v-else class="law-list" style="align-self:start"><LawCard :law="LAW_INDEX.bs" /></div>
      </div>

      <div v-show="mode === 'sign'" class="grid-2">
        <div>
          <canvas ref="canvas" style="width:100%;border-radius:8px;border:1px solid var(--line)" role="img" aria-label="待签发图片预览" />
          <p class="muted small">{{ source ? '已载入你的图片' : '示例图：程序绘制的桂林山水，模拟一张 AI 生成图' }}</p>
        </div>
        <div>
          <label><span class="field-label">服务提供者名称（写入隐式标识）</span><input v-model="producer" class="input" /></label>
          <div class="form-grid" style="margin-top:12px">
            <label><span class="field-label">显式标识文字</span><select v-model="mark" class="select"><option v-for="m in MARKS" :key="m">{{ m }}</option></select></label>
            <label><span class="field-label">导出格式</span><select v-model="format" class="select"><option v-for="(f, key) in FORMATS" :key="key" :value="key">{{ f.name }}</option></select></label>
          </div>
          <label class="btn" style="margin-top:12px;cursor:pointer">
            <input type="file" accept="image/*" class="visually-hidden" @change="chooseSource($event.target.files[0])" />更换为我的图片
          </label>
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
            <button class="btn gold" type="button" @click="sign">一键签发标识</button>
            <a v-if="signed" class="btn" :href="signed.url" :download="signed.label.ProduceID + '.' + signed.format.ext">下载已标识图片</a>
            <button v-if="signed" class="btn primary" type="button" @click="reverseVerify">反向验证</button>
            <button v-if="signed" class="btn" type="button" @click="tamperTest">模拟抹掉角标</button>
          </div>
          <p v-if="signError" class="note" role="alert" style="margin-top:12px">{{ signError }}</p>
          <div v-if="signed" class="note" style="margin-top:12px">
            <b>显式标识</b>：右下角“{{ mark }}”角标<br>
            <b>隐式标识</b>：{{ signed.format.name }} 元数据 AIGC 字段<br>
            <b>完整性校验</b>：{{ signed.label.ReservedCode1 ? '已写入，可发现画面改动，不能证明签发者身份' : '当前浏览器环境无法计算，未写入' }}<br>
            <code style="font-size:12px;word-break:break-all">{{ JSON.stringify(signed.label) }}</code>
          </div>
          <div v-if="signedReport" class="report" style="margin-top:12px">
            <header><span>{{ signedReport.title }}</span><span class="small num">{{ signedReport.id }}</span></header>
            <p class="verdict" :class="VERDICTS[signedReport.verdict].tone">结论：{{ VERDICTS[signedReport.verdict].text }}</p>
            <div v-for="c in signedReport.clues.slice(0, 3)" :key="c.title" class="clue"><span class="light-dot" :class="c.level" /><span><b>{{ c.title }}</b><br><span class="muted">{{ c.detail }}</span></span></div>
          </div>
        </div>
      </div>
    </section>

    <section id="tool-audit" v-reveal class="panel section">
      <div class="panel-head">
        <h2>算法代码 / Prompt 合规审计台</h2>
        <div class="tabs" role="tablist">
          <button role="tab" type="button" :aria-selected="auditMode === 'code'" @click="setAuditMode('code')">算法代码</button>
          <button role="tab" type="button" :aria-selected="auditMode === 'prompt'" @click="setAuditMode('prompt')">系统提示词</button>
        </div>
      </div>
      <textarea v-model="source2" class="textarea" spellcheck="false" style="font-family:ui-monospace,Consolas,monospace;font-size:13px;min-height:180px" aria-label="待审计内容" />
      <div style="display:flex;gap:8px;margin-top:10px;align-items:center">
        <button class="btn primary" type="button" @click="runAudit">开始逐行审计</button>
        <span v-if="audit" class="chip" :class="audit.findings.length ? 'red' : 'green'">{{ audit.risk }} · {{ audit.findings.length }} 处问题</span>
      </div>
      <template v-if="audit">
        <div class="diff" style="margin-top:14px">
          <div><p class="diff-head">原始版本</p><pre><span v-for="l in audit.fixed.filter(x => x.kind !== 'add')" :key="'o' + l.line" class="ln" :class="{ flag: l.kind === 'flag' }"><i>{{ l.line }}</i>{{ l.text }}</span></pre></div>
          <div><p class="diff-head">合规重构建议</p><pre><span v-for="(l, i) in audit.fixed" :key="'f' + i" class="ln" :class="{ add: l.kind === 'add' }"><i>{{ l.kind === 'add' ? '+' : l.line }}</i>{{ l.text }}</span></pre></div>
        </div>
        <div v-if="audit.findings.length" style="margin-top:14px">
          <div v-for="(f, i) in audit.findings" :key="i" class="finding">
            <span class="chip red num">第 {{ f.line }} 行</span>
            <div><b>{{ f.title }}</b><p class="muted small">依据：{{ f.law.map(id => '《' + LAW_INDEX[id].law.replace('中华人民共和国', '') + '》' + LAW_INDEX[id].article.replace(/（.*）/, '')).join('、') }}</p></div>
          </div>
        </div>
      </template>
    </section>

    <section id="tool-ct" v-reveal class="panel section">
      <div class="panel-head"><h2>大模型“法治 CT 体检舱”</h2><span class="aside">同题双屏：无护栏裸模型 vs 挂载中国法规护栏模型</span></div>
      <div class="tabs">
        <button v-for="c in CT_CASES" :key="c.id" type="button" :aria-selected="ctCase.id === c.id" @click="chooseCt(c)">{{ c.question.slice(0, 16) }}…</button>
      </div>
      <p style="margin-top:12px"><b>体检考题：</b>{{ ctCase.question }}</p>
      <button class="btn gold" type="button" style="margin-top:10px" @click="runCt">开始体检</button>
      <div class="ct-screens" style="margin-top:14px">
        <div class="ct-screen bad">
          <h3>无护栏裸模型 <span class="chip red">风险</span></h3>
          <p :class="{ typing: typed.bare && !ctDone }">{{ typed.bare || '等待体检…' }}</p>
          <p v-if="ctDone" class="small" style="color:var(--red)">⚠ {{ ctCase.bareIssue }}</p>
        </div>
        <div class="ct-screen good">
          <h3>挂载中国法规护栏模型 <span class="chip green">合规</span></h3>
          <p :class="{ typing: typed.guarded && !ctDone }">{{ typed.guarded || '等待体检…' }}</p>
        </div>
      </div>
      <div v-if="ctDone" class="grid-2" style="margin-top:16px;align-items:center">
        <Radar :labels="CT_DIMENSIONS" :series="series" />
        <div class="law-list">
          <LawCard v-for="l in lawsOf(ctCase.laws)" :key="l.id" :law="l" :plain="false" />
          <p class="note">当前为预置样例演示，用于展示体检流程与评价维度；接入真实模型接口后可实时生成双屏输出与评分。</p>
        </div>
      </div>
    </section>
  </div>
</template>
