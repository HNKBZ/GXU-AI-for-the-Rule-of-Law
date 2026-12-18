<script setup>
import { computed, nextTick, ref } from 'vue';
import BadgeIcon from '../components/BadgeIcon.vue';
import { href } from '../router.js';
import { BADGES, badgeLit, litCount, state } from '../store.js';

const PATHS = { home: '/', history: '/history', global: '/global', popular: '/popular', compliance: '/compliance', ethics: '/ethics' };
const complete = computed(() => litCount() === BADGES.length);
const name = ref('');
const canvas = ref(null);
const made = ref(null);

function hash(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
}

// 根据学习轨迹生成致敬评语。
function tribute(who) {
  const explored = BADGES.filter(badgeLit).map(b => b.place.split(' · ').pop());
  const { lessons = 0, checks = 0 } = state.counters;
  const signed = state.pledges.length > 0;
  return `${who}同学在“桂法智鉴”平台系统学习了习近平法治思想，足迹遍及${explored.length ? explored.join('、') : '平台各频道'}，累计完成普法学习 ${lessons} 次、合规体检 ${checks} 次${signed ? '，并郑重签署《智能向善伦理倡议》' : ''}。你以法治之心驾驭智能之力，知法、守法、用法，护数字民权、守科技底线，特发此证，以资鼓励。`;
}

function wrap(ctx, text, x, y, width, lineHeight) {
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > width) { ctx.fillText(line, x, y); line = ch; y += lineHeight; } else line += ch;
  }
  ctx.fillText(line, x, y);
}

function drawSeal(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = '#b8322b'; ctx.fillStyle = '#b8322b'; ctx.lineWidth = 5;
  ctx.globalAlpha = 0.88;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.font = '700 22px STZhongsong, SimSun, serif';
  const text = '桂法智鉴法治素养认证';
  const span = Math.PI * 1.35;
  [...text].forEach((ch, i) => {
    const a = -Math.PI / 2 - span / 2 + (i + 0.5) * span / text.length;
    ctx.save(); ctx.translate(cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24)); ctx.rotate(a + Math.PI / 2);
    ctx.textAlign = 'center'; ctx.fillText(ch, 0, 8); ctx.restore();
  });
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 4 / 5;
    ctx.lineTo(cx + Math.cos(a) * 22, cy + 6 + Math.sin(a) * 22);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function corner(ctx, x, y, sx, sy) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
  ctx.strokeStyle = '#b08a3e'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const s = 16 + i * 14;
    ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(s, 0); ctx.lineTo(s * 2, s); ctx.lineTo(s, s * 2); ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

async function makeCertificate(sample) {
  const who = name.value.trim() || '西大学子';
  const number = 'GFZJ-' + new Date().getFullYear() + '-' + hash(who + Date.now());
  made.value = { who, number, sample };
  await nextTick();
  const el = canvas.value;
  const W = 1600, H = 1130;
  el.width = W; el.height = H;
  const ctx = el.getContext('2d');
  // 纸张与烫金纹理。
  const paper = ctx.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#fbf6ea'); paper.addColorStop(1, '#f1e6cf');
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(160,130,70,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  ctx.globalAlpha = 0.06; ctx.strokeStyle = '#a7813f';
  for (let x = 0; x < W; x += 56) for (let y = 0; y < H; y += 56) {
    ctx.beginPath(); ctx.moveTo(x + 28, y + 4); ctx.lineTo(x + 52, y + 28); ctx.lineTo(x + 28, y + 52); ctx.lineTo(x + 4, y + 28); ctx.closePath(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const gold = ctx.createLinearGradient(0, 0, W, 0);
  gold.addColorStop(0, '#9a7432'); gold.addColorStop(0.5, '#e3c985'); gold.addColorStop(1, '#9a7432');
  ctx.strokeStyle = gold; ctx.lineWidth = 14; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.strokeStyle = '#1b2f57'; ctx.lineWidth = 3; ctx.strokeRect(66, 66, W - 132, H - 132);
  corner(ctx, 80, 80, 1, 1); corner(ctx, W - 80, 80, -1, 1); corner(ctx, 80, H - 80, 1, -1); corner(ctx, W - 80, H - 80, -1, -1);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b2f57';
  ctx.font = '700 30px STZhongsong, SimSun, serif';
  ctx.fillText('桂 法 智 鉴', W / 2, 168);
  ctx.font = '700 74px STZhongsong, SimSun, "Songti SC", serif';
  ctx.fillStyle = gold;
  ctx.fillText('法治素养电子荣誉证书', W / 2, 262);
  ctx.fillStyle = '#7e5f27';
  ctx.font = '22px "Microsoft YaHei", sans-serif';
  ctx.fillText('CERTIFICATE OF RULE-OF-LAW LITERACY', W / 2, 304);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1b2538';
  ctx.font = '700 44px STZhongsong, SimSun, serif';
  ctx.fillText(who, 220, 400);
  ctx.fillRect(220, 414, Math.max(200, ctx.measureText(who).width + 20), 2);
  ctx.font = '30px STZhongsong, SimSun, serif';
  wrap(ctx, '　　' + tribute(who), 220, 476, W - 440, 54);

  // 徽章行。
  const startX = W / 2 - (BADGES.length * 120) / 2 + 60;
  BADGES.forEach((b, i) => {
    const x = startX + i * 120, y = 800;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = badgeLit(b) ? '#c9a24f' : '#b9b2a2';
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * Math.PI / 3; ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = badgeLit(b) ? '#1b2f57' : '#7d8594';
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * Math.PI / 3; ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f3dea4'; ctx.textAlign = 'center'; ctx.font = '700 26px STZhongsong, SimSun, serif'; ctx.fillText(b.name[0], 0, 9);
    ctx.fillStyle = '#5b6474'; ctx.font = '17px "Microsoft YaHei", sans-serif'; ctx.fillText(b.name, 0, 66);
    ctx.restore();
  });

  ctx.textAlign = 'left'; ctx.fillStyle = '#5b6474'; ctx.font = '20px "Microsoft YaHei", sans-serif';
  ctx.fillText('防伪编号：' + number, 220, 960);
  ctx.fillText('颁发日期：' + new Date().toLocaleDateString('zh-CN'), 220, 994);
  ctx.textAlign = 'right'; ctx.fillStyle = '#1b2538'; ctx.font = '26px STZhongsong, SimSun, serif';
  ctx.fillText('《桂法智鉴》项目组 · 广西大学人工智能专业', W - 220, 980);
  drawSeal(ctx, W - 380, 935, 88);

  if (sample) {
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.35);
    ctx.fillStyle = 'rgba(168,50,45,.18)'; ctx.textAlign = 'center'; ctx.font = '700 220px STZhongsong, SimSun, serif';
    ctx.fillText('样 张', 0, 70); ctx.restore();
  }
}

function download() {
  const a = document.createElement('a');
  a.href = canvas.value.toDataURL('image/png');
  a.download = '桂法智鉴法治素养证书-' + made.value.who + '.png';
  a.click();
}
</script>

<template>
  <header class="channel-hero">
    <div class="wrap">
      <div>
        <span class="tag">全站闭环</span>
        <h1>法治徽章<small>集齐徽章 · 铸造烫金电子荣誉证书</small></h1>
        <p>每完成一个频道的探索或互动演练，即可点亮 1 枚专属广西法治文化徽章。集齐全部徽章后，系统将结合你的学习轨迹生成专属致敬评语。</p>
      </div>
      <p class="motto">潜移默化的正向激励 · 庄重仪式感收尾</p>
    </div>
  </header>
  <div class="wrap page-body">
    <section v-reveal class="panel">
      <div class="panel-head"><h2>我的徽章</h2><span class="aside num">已点亮 {{ litCount() }} / {{ BADGES.length }}</span></div>
      <div class="badge-grid">
        <a v-for="b in BADGES" :key="b.id" v-tilt="10" class="badge-item" :class="{ off: !badgeLit(b) }" :href="href(PATHS[b.id])">
          <BadgeIcon :char="b.name[0]" :lit="badgeLit(b)" />
          <strong>{{ b.name }}</strong>
          <span>{{ b.place }}</span>
          <span v-if="!badgeLit(b)" class="chip">{{ b.tip }}（{{ state.actions[b.id]?.length || 0 }}/{{ b.need }}）</span>
          <span v-else class="chip green">已点亮</span>
        </a>
      </div>
      <p class="muted small" style="margin-top:12px">徽章进度保存在当前浏览器中。</p>
    </section>

    <section v-reveal class="panel section">
      <div class="panel-head"><h2>《桂法智鉴 · 法治素养电子荣誉证书》</h2></div>
      <form style="display:flex;gap:8px;flex-wrap:wrap;align-items:center" @submit.prevent="makeCertificate(!complete)">
        <input v-model="name" class="input" style="max-width:260px" maxlength="16" placeholder="证书上的姓名" aria-label="证书姓名" />
        <button class="btn gold" type="submit">{{ complete ? '铸造我的荣誉证书' : '预览证书样张' }}</button>
        <button v-if="made" class="btn" type="button" @click="download">导出 PNG</button>
        <span v-if="!complete" class="muted small">还差 {{ BADGES.length - litCount() }} 枚徽章即可铸造正式证书</span>
      </form>
      <canvas v-show="made" ref="canvas" class="cert-canvas" style="margin-top:18px" role="img" :aria-label="made ? made.who + '的法治素养电子荣誉证书' : ''" />
    </section>
  </div>
</template>
