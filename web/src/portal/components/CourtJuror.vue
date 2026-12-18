<!-- 多人庭审的评议员界面：画面和材料跟随审判长同步，可对证据表态、支持想问的问题、限时投票。 -->
<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { REASON_MAX } from '../../../../backend/knowledge/court.mjs';
import { useRoom } from '../courtRoom.js';
import { FINDINGS, majority, OPINION_SIDES, SIDES, talkLine, verdictSide } from '../data/court.js';
import { lawsOf } from '../data/laws.js';
import { record } from '../store.js';
import { useCourtStage } from '../useCourtStage.js';
import CourtBars from './CourtBars.vue';
import CourtLessons from './CourtLessons.vue';

const props = defineProps({ c: { type: Object, required: true }, code: { type: String, required: true } });
const emit = defineEmits(['leave']);
const c = reactive({ ...props.c });
const ORDER = ['plaintiff', 'defendant', 'witness'];
const STEPS = [['open', '开庭'], ['evidence', '质证'], ['ask', '发问'], ['vote', '评议'], ['rule', '宣判']];
const SIDE_NAMES = Object.fromEntries(OPINION_SIDES.map(id => [id, SIDES[id].name]));

const room = useRoom('juror');
const { state, no, live, gone, left } = room;
const stage = ref(null);
const canvas = ref(null);
const panel = ref(null);
const body = ref(null);
const { loading, flat, quality, sound, court, mount, follow, toggleSound, toggleQuality } = useCourtStage({ stage, canvas, panel, people: () => c.people });
const error = ref('');
const busy = ref(false);

const view = computed(() => state.value?.view);
const result = computed(() => state.value?.result);
const verdict = computed(() => state.value?.verdict);
const step = computed(() => (view.value?.step === 'advice' ? 'rule' : view.value?.step)); // 参考意见和宣判对评议员是同一阶段
const stepIndex = computed(() => STEPS.findIndex(s => s[0] === step.value));
const ev = computed(() => c.evidence.find(e => e.id === view.value?.evidence));
const heard = computed(() => ORDER.slice(0, view.value?.heard || 0));
const talk = computed(() => (view.value?.talk || []).map(line => talkLine(c, line)));
const done = computed(() => c.evidence.filter(e => e.inspect.every((_, i) => view.value?.acts.includes(e.id + ':' + i))).map(e => e.id));
const choices = computed(() => c.questions.filter(q => q.to === view.value.who && !view.value.asked.includes(q.id) && (!q.need || done.value.includes(q.need))));
const crowd = computed(() => (verdict.value?.sides && verdict.value.total ? majority(verdict.value.sides) : null));
const poll = computed(() => state.value?.findings[view.value?.evidence]);

// 自己投过的票
const myFinding = reactive({});
const mySupport = reactive({});
const myVote = ref(null);
const draft = reactive({ side: '', evidence: '', reason: '' });

async function enter() {
  error.value = '';
  busy.value = true;
  try {
    await room.join(props.code);
    if (room.file.value) Object.assign(c, room.file.value.data);
    for (const b of room.mine.value) {
      if (b.kind === 'finding') myFinding[b.target] = b.value;
      else if (b.kind === 'question') mySupport[b.target] = b.value === 'up';
      else { myVote.value = { side: b.value, evidence: b.evidence }; Object.assign(draft, { side: b.value, evidence: b.evidence, reason: b.reason }); }
    }
    await nextTick();
    stage.value?.scrollIntoView({ block: stage.value.offsetHeight > innerHeight * 0.8 ? 'start' : 'center', behavior: 'smooth' });
    await mount();
  } catch (e) { error.value = e.message; } finally { busy.value = false; }
}
onMounted(enter);

watch([step, () => view.value?.evidence, () => view.value?.heard, () => view.value?.who, result, court], () => {
  if (view.value) follow({ step: view.value.step, heard: view.value.heard, evidence: ev.value, who: view.value.who, finished: Boolean(result.value) });
});
// 新内容出现时滚到位：陈述和问答看最新一条，换证据或换步骤回到顶部
watch([step, () => view.value?.evidence, result], () => nextTick(() => { if (body.value) body.value.scrollTop = 0; }));
watch([() => view.value?.heard, () => talk.value.length], () => nextTick(() => {
  body.value?.querySelector('[data-latest]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}));
watch(result, (next, old) => {
  if (!next || old) return;
  court.value?.gavel();
  record('ethics', 'court', 'lessons');
});

async function cast(ballot) {
  error.value = '';
  busy.value = true;
  try { await room.send('ballot', ballot); return true; } catch (e) { error.value = e.message; return false; } finally { busy.value = false; }
}
async function judge(value) {
  const target = ev.value.id;
  if (await cast({ kind: 'finding', target, value })) myFinding[target] = value;
}
async function support(q) {
  const on = !mySupport[q.id];
  if (await cast({ kind: 'question', target: q.id, value: on ? 'up' : 'off' })) mySupport[q.id] = on;
}
async function submit() {
  const reason = draft.reason.trim();
  if (await cast({ kind: 'verdict', value: draft.side, evidence: draft.evidence, ...(reason && { reason }) })) myVote.value = { side: draft.side, evidence: draft.evidence };
}
function leave() {
  room.leave();
  emit('leave');
}
const liabilityText = id => c.verdict.liability.options.find(o => o.id === id)?.text || '';
const right = computed(() => result.value?.liability === c.verdict.liability.answer);
const remedies = computed(() => c.verdict.remedies.filter(r => result.value?.remedies.includes(r.id)));
</script>

<template>
  <div ref="stage" class="ct-stage" :class="{ playing: state, flat }">
    <div v-if="!state" class="ct-intro">
      <h3>房间 {{ code }}</h3>
      <p v-if="busy">正在加入……</p>
      <p v-else role="alert">{{ error }}</p>
      <div v-if="!busy" class="ct-join">
        <button class="btn primary" type="button" @click="enter">重试</button>
        <button class="btn" type="button" @click="leave">返回</button>
      </div>
    </div>

    <template v-else>
      <div v-if="!flat" class="ct-view">
        <canvas ref="canvas" aria-label="模拟法庭 3D 场景" />
        <p v-if="loading" class="cp3d-loading">正在布置法庭……</p>
        <div class="ct-tools">
          <button type="button" :aria-pressed="quality === 'high'" @click="toggleQuality">{{ quality === 'high' ? '高画质' : '流畅' }}</button>
          <button type="button" :title="sound ? '关闭音效' : '开启音效'" :aria-pressed="sound" @click="toggleSound">{{ sound ? '🔊' : '🔇' }}</button>
        </div>
      </div>

      <aside ref="panel" class="ct-panel">
        <header class="ct-head">
          <div class="ct-title">
            <b>评议员 {{ no }} 号</b>
            <span class="ct-live" :class="{ off: !live }">{{ gone ? '庭审已结束' : live ? `房间 ${code} · ${state.online} 人在线` : '正在重连……' }}</span>
            <button class="btn small ghost" type="button" @click="leave">离开</button>
          </div>
          <ol class="ct-steps">
            <li v-for="(s, i) in STEPS" :key="s[0]" :class="{ on: !result && s[0] === step, done: result || i < stepIndex }" :aria-current="!result && s[0] === step ? 'step' : undefined">{{ s[1] }}</li>
          </ol>
        </header>

        <div ref="body" class="ct-body">
          <!-- 宣判 -->
          <template v-if="result">
            <div class="cp-verdict" :class="right ? 'right' : 'wrong'">
              <p class="head">审判长宣判：{{ liabilityText(result.liability) }}</p>
              <ul v-if="remedies.length" class="small"><li v-for="r in remedies" :key="r.id">· {{ r.text }}</li></ul>
              <p v-if="result.laws.length" class="small">依据：{{ lawsOf(result.laws).map(l => l.law.replace('中华人民共和国', '').replace('最高人民法院关于', '') + l.article).join('；') }}</p>
              <p v-if="result.reason" class="small">理由：{{ result.reason }}</p>
            </div>
            <h4>对照一下</h4>
            <dl class="ct-compare">
              <div><dt>正确结论</dt><dd>{{ liabilityText(c.verdict.liability.answer) }}</dd></div>
              <div><dt>审判长</dt><dd>本场得分 {{ result.score }}<span class="chip" :class="right ? 'green' : 'red'">{{ right ? '责任认定正确' : '责任认定有误' }}</span></dd></div>
              <div><dt>评议团多数</dt><dd>{{ crowd ? SIDES[crowd].name : '没有多数意见' }}<span v-if="crowd" class="chip" :class="crowd === verdictSide(result.liability) ? 'gold' : 'amber'">{{ crowd === verdictSide(result.liability) ? '与判决一致' : '与判决不同' }}</span></dd></div>
              <div><dt>你</dt><dd>{{ myVote ? SIDES[myVote.side].name : '没有投票' }}</dd></div>
            </dl>
            <CourtLessons :c="c" :findings="view.findings" />
          </template>

          <p v-else-if="gone" class="note">审判长结束了这个房间。</p>

          <!-- 候场 -->
          <template v-else-if="step === 'lobby'">
            <p class="ct-joined"><b class="num">{{ no }}</b> 号，你已入席</p>
            <p>{{ c.summary }}</p>
            <p class="note small">等审判长开庭，画面会自动跟着走，不用刷新。</p>
            <p class="small muted">你的投票会匿名保存到数据库，只记录编号，不记录姓名。</p>
          </template>

          <!-- 开庭 -->
          <template v-else-if="step === 'open'">
            <p class="small"><b>原告请求：</b>{{ c.claims.join('；') }}。</p>
            <p v-if="!heard.length" class="note small">等审判长请原告陈述。</p>
            <div v-for="(id, i) in heard" :key="id" class="ct-say" :class="id" :data-latest="i === heard.length - 1 || undefined">
              <b>{{ c.people[id].name }}<small>{{ c.people[id].role }}</small></b>
              <p>{{ c.people[id].opening }}</p>
            </div>
          </template>

          <!-- 质证 -->
          <template v-else-if="step === 'evidence'">
            <article class="ct-ev">
              <p class="small muted">{{ ev.by }}</p>
              <h4>{{ ev.icon }} {{ ev.name }}</h4>
              <p>{{ ev.face }}</p>
              <template v-for="(a, i) in ev.inspect" :key="ev.id + i">
                <div v-if="view.acts.includes(ev.id + ':' + i)" class="ct-inspect"><p :class="{ key: a.key }"><b>{{ a.act }}：</b>{{ a.result }}</p></div>
              </template>
              <p v-if="!view.acts.some(a => a.startsWith(ev.id + ':'))" class="small muted">审判长还没有检验这份证据。</p>
            </article>
            <template v-if="!view.findings[ev.id]">
              <h4>你觉得该怎么认定？</h4>
              <div class="ct-find" role="radiogroup" aria-label="证据认定">
                <button v-for="(name, id) in FINDINGS" :key="id" type="button" role="radio" :aria-checked="myFinding[ev.id] === id" :class="id" :disabled="busy" @click="judge(id)">{{ name }}</button>
              </div>
              <p class="small muted">{{ poll?.total || 0 }} / {{ state.joined }} 人已表态。审判长认定后揭晓大家的选择。</p>
            </template>
            <div v-else class="ct-crowd">
              <p><b>审判长认定：{{ FINDINGS[view.findings[ev.id]] }}</b><span class="small muted">{{ myFinding[ev.id] ? '你选了“' + FINDINGS[myFinding[ev.id]] + '”' : '你没有表态' }}</span></p>
              <CourtBars v-if="poll?.values" :counts="poll.values" :names="FINDINGS" />
            </div>
          </template>

          <!-- 发问 -->
          <template v-else-if="step === 'ask'">
            <p class="small muted">审判长正在向{{ c.people[view.who].name }}发问。</p>
            <div v-for="(t, i) in talk" :key="i" class="ct-qa" :data-latest="i === talk.length - 1 || undefined">
              <p class="q">{{ t.q }}</p>
              <p class="a" :class="{ key: t.key }"><b>{{ c.people[t.who].name }}：</b>{{ t.a }}</p>
            </div>
            <template v-if="choices.length">
              <h4>你想让审判长问什么？</h4>
              <div class="ct-questions">
                <button v-for="q in choices" :key="q.id" type="button" :aria-pressed="Boolean(mySupport[q.id])" :class="{ hot: mySupport[q.id] }" :disabled="busy" @click="support(q)">
                  {{ mySupport[q.id] ? '✓ ' : '' }}{{ q.text }}<em v-if="state.questions[q.id]" class="chip gold">{{ state.questions[q.id] }} 人想问</em>
                </button>
              </div>
            </template>
          </template>

          <!-- 评议 -->
          <template v-else-if="step === 'vote'">
            <p v-if="verdict.status === 'idle'" class="note">评议马上开始，等审判长发起投票。</p>
            <template v-else-if="verdict.status === 'open'">
              <div class="ct-timer"><b class="num">{{ left }}</b><span>秒后结束 · 已投 {{ verdict.total }} / {{ state.joined }}</span></div>
              <p v-if="myVote" class="note small">已投“{{ SIDES[myVote.side].name }}”。结束前可以修改后重新提交。</p>
              <h4>你支持哪一方？</h4>
              <div class="ct-find" role="radiogroup" aria-label="评议立场">
                <button v-for="side in OPINION_SIDES" :key="side" type="button" role="radio" :aria-checked="draft.side === side" @click="draft.side = side">{{ SIDES[side].name }}</button>
              </div>
              <h4>最关键的是哪份证据？</h4>
              <label v-for="e in c.evidence" :key="e.id" class="ct-check"><input v-model="draft.evidence" type="radio" name="room-ev" :value="e.id" /><span>{{ e.icon }} {{ e.name }}</span></label>
              <h4>一句话理由（选填）</h4>
              <input v-model="draft.reason" class="input" :maxlength="REASON_MAX" placeholder="审判长会看到，请不要填写个人信息" aria-label="评议理由" />
            </template>
          </template>

          <!-- 等待宣判 -->
          <template v-else>
            <p class="note">评议结束，审判长正在核对 AI 助理的建议、撰写判决。</p>
            <section v-if="view.step === 'advice'" class="ct-ai">
              <p><b>🤖 AI 助理的裁判建议</b><span class="chip">教学预设</span></p>
              <p class="ct-result">{{ c.advice.result }}</p>
              <ol><li v-for="r in c.advice.reasons" :key="r">{{ r }}</li></ol>
              <p class="small muted">它说得对吗？想想刚才看过的证据。</p>
            </section>
          </template>

          <!-- 投票分布：评议结束后一直可见 -->
          <template v-if="!gone || result">
            <section v-if="verdict.status === 'closed' && (result || ['vote', 'rule'].includes(step))" class="ct-crowd">
              <p><b>🙋 全场投票</b><span class="small muted">共 {{ verdict.total }} 票</span></p>
              <CourtBars :counts="verdict.sides" :names="SIDE_NAMES" />
              <p v-for="r in verdict.reasons" :key="r.no" class="ct-op">“{{ r.text }}”<small>{{ r.no }} 号 · {{ SIDES[r.side].short }}</small></p>
            </section>
          </template>
        </div>

        <footer v-if="error || (step === 'vote' && verdict.status === 'open')" class="ct-foot">
          <span v-if="error" class="ct-error" role="alert">{{ error }}</span>
          <button v-if="step === 'vote' && verdict.status === 'open'" class="btn primary" type="button" :disabled="busy || !draft.side || !draft.evidence" @click="submit">{{ myVote ? '修改投票' : '提交投票' }}</button>
        </footer>
      </aside>
    </template>
  </div>
</template>
