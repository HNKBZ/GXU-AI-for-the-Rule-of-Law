<!-- 模拟法庭评议理由审核：通过后才在门户公开；票数在投票时已计入，不受审核影响。 -->
<script setup>
import { inject, onMounted, ref, watch } from 'vue';
import { CASES, SIDES } from '../data/court.js';
import { admin, fmtTime } from './api.js';
import AdminCourtCases from './AdminCourtCases.vue';
import AdminCourtRooms from './AdminCourtRooms.vue';
import Pager from './Pager.vue';
import '../components/court.css';

const notify = inject('notify');
const TABS = [{ id: 'pending', name: '待审核' }, { id: 'approved', name: '已公开' }, { id: 'rejected', name: '不公开' }];
const status = ref('pending');
const page = ref(1);
const result = ref({ total: 0, items: [] });
const loading = ref(false);
const busy = ref(null);
const cases = ref(CASES);
const caseOf = id => cases.value.find(c => c.id === id);
const evidenceName = o => caseOf(o.caseId)?.evidence.find(e => e.id === o.evidence)?.name || o.evidence;

async function load() {
  loading.value = true;
  try { result.value = await admin.opinions({ status: status.value, page: page.value, pageSize: 20 }); } catch (e) { notify(e.message, 'error'); } finally { loading.value = false; }
}
onMounted(load);
watch(page, load);
function choose(id) {
  status.value = id;
  if (page.value === 1) load(); else page.value = 1;
}
async function review(item, action) {
  busy.value = item.id;
  try {
    await admin.reviewOpinion(item.id, action);
    notify(action === 'approve' ? '已公开这条理由' : '已设为不公开');
    await load();
  } catch (e) { notify(e.message, 'error'); } finally { busy.value = null; }
}
</script>

<template>
  <AdminCourtCases @loaded="cases = $event" />
  <section class="panel">
    <div class="panel-head">
      <h2>模拟法庭 · 评议理由审核</h2>
      <div class="aside admin-filters">
        <button v-for="t in TABS" :key="t.id" class="btn small" :class="{ primary: status === t.id }" type="button" @click="choose(t.id)">{{ t.name }}</button>
      </div>
    </div>
    <table class="admin-table">
      <thead><tr><th>时间</th><th>案件</th><th>立场与关键证据</th><th>理由</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-if="!result.items.length"><td colspan="5" class="muted">{{ loading ? '读取中…' : '没有记录' }}</td></tr>
        <tr v-for="o in result.items" :key="o.id">
          <td class="small">{{ fmtTime(o.time) }}</td>
          <td>{{ caseOf(o.caseId)?.title || o.caseId }}</td>
          <td><span class="chip">{{ SIDES[o.side]?.name || o.side }}</span><br><span class="small muted">{{ evidenceName(o) }}</span></td>
          <td style="white-space:normal;min-width:180px">{{ o.reason }}</td>
          <td>
            <button v-if="o.status !== 'approved'" class="btn small" type="button" :disabled="busy === o.id" @click="review(o, 'approve')">公开</button>
            <button v-if="o.status !== 'rejected'" class="btn small" type="button" :disabled="busy === o.id" @click="review(o, 'reject')">不公开</button>
          </td>
        </tr>
      </tbody>
    </table>
    <Pager v-model="page" :total="result.total" :size="20" />
  </section>
  <AdminCourtRooms :cases="cases" />
</template>
