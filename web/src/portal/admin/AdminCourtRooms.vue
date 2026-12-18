<!-- 多人庭审记录：每场的人数、投票、提问和判决，可导出 CSV。评议员只有编号。 -->
<script setup>
import { inject, onMounted, ref, watch } from 'vue';
import CourtBars from '../components/CourtBars.vue';
import { CASES, FINDINGS, OPINION_SIDES, SIDES } from '../data/court.js';
import { admin, fmtTime } from './api.js';
import { ballotRows, toCsv } from './courtExport.js';
import Pager from './Pager.vue';

const notify = inject('notify');
const SIDE_NAMES = Object.fromEntries(OPINION_SIDES.map(id => [id, SIDES[id].name]));
const page = ref(1);
const result = ref({ total: 0, items: [] });
const loading = ref(false);
const open = ref(null);
const props = defineProps({ cases: Array });
const caseOf = id => open.value?.caseId === id && open.value?.view.file ? open.value.view.file.data :
  props.cases?.find(c => c.id === id) || CASES.find(c => c.id === id);
const liabilityOf = r => (r.result ? caseOf(r.caseId)?.verdict.liability.options.find(o => o.id === r.result.liability)?.text || r.result.liability : '没有宣判');

async function load() {
  loading.value = true;
  try { result.value = await admin.courtRooms({ page: page.value, pageSize: 20 }); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
onMounted(load);
watch(page, load);

async function show(id) {
  if (open.value?.id === id) { open.value = null; return; }
  try { open.value = (await admin.courtRoom(id)).room; } catch (e) { notify(e.message, 'error'); }
}
const count = (list, names) => Object.fromEntries(Object.keys(names).map(id => [id, list.filter(b => b.value === id).length]));
const verdicts = r => r.ballots.filter(b => b.kind === 'verdict');
const findingsOf = (r, id) => r.ballots.filter(b => b.kind === 'finding' && b.target === id);

async function download(id) {
  try {
    const { room } = await admin.courtRoom(id);
    const url = URL.createObjectURL(new Blob([toCsv(ballotRows(room, room.view.file?.data || CASES.find(c => c.id === room.caseId), fmtTime))], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `庭审记录-${room.code}-${room.id}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) { notify(e.message, 'error'); }
}
</script>

<template>
  <section class="panel" style="margin-top:16px">
    <div class="panel-head">
      <h2>多人庭审记录</h2>
      <div class="aside"><button class="btn small" type="button" :disabled="loading" @click="load">刷新</button></div>
    </div>
    <table class="admin-table">
      <thead><tr><th>开始时间</th><th>房间</th><th>人数 / 投票</th><th>判决</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-if="!result.items.length"><td colspan="5" class="muted">{{ loading ? '读取中…' : '还没有多人庭审' }}</td></tr>
        <template v-for="r in result.items" :key="r.id">
          <tr>
            <td class="small">{{ fmtTime(r.createdMs) }}</td>
            <td>{{ r.code }} · {{ caseOf(r.caseId)?.title || r.caseId }}<br><span class="small muted">{{ r.endedMs ? '已结束' : '进行中' }}</span></td>
            <td>{{ r.members }} 人 / {{ r.votes }} 票</td>
            <td style="white-space:normal;min-width:160px">{{ liabilityOf(r) }}<br><span v-if="r.result" class="small muted">审判长得分 {{ r.result.score }}</span></td>
            <td><button class="btn small" type="button" @click="show(r.id)">{{ open?.id === r.id ? '收起' : '详情' }}</button><button class="btn small" type="button" @click="download(r.id)">导出</button></td>
          </tr>
          <tr v-if="open?.id === r.id">
            <td colspan="5" style="white-space:normal">
              <div class="ct-detail">
                <div>
                  <h4>最终投票</h4>
                  <CourtBars :counts="count(verdicts(open), SIDE_NAMES)" :names="SIDE_NAMES" />
                  <p v-for="b in verdicts(open).filter(b => b.reason)" :key="b.no" class="small">{{ b.no }} 号（{{ SIDES[b.value].name }}）：{{ b.reason }}</p>
                  <template v-if="open.result?.reason"><h4>审判长的理由</h4><p class="small">{{ open.result.reason }}</p></template>
                  <template v-if="open.view.talk.length"><h4>发问记录</h4><p v-for="(t, i) in open.view.talk" :key="i" class="small">问{{ (open.view.file?.data || CASES[0]).people[t.who].name }}：{{ t.text }}</p></template>
                </div>
                <div>
                  <h4>证据表态</h4>
                  <div v-for="e in caseOf(open.caseId)?.evidence" :key="e.id" class="ct-detail-ev">
                    <p class="small"><b>{{ e.name }}</b>　审判长：{{ FINDINGS[open.view.findings[e.id]] || '没有认定' }}</p>
                    <CourtBars :counts="count(findingsOf(open, e.id), FINDINGS)" :names="FINDINGS" />
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <Pager v-model="page" :total="result.total" :size="20" />
  </section>
</template>
