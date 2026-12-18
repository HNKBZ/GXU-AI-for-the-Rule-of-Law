import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { VOICE_CASE as original } from '../knowledge/court-cases.mjs';
import { contentStore } from '../src/content-store.mjs';
import { memoryContent } from './memory-content.mjs';
import { memoryPortalStore } from './memory-portal-store.mjs';
import { memoryStore } from './memory-store.mjs';
import { startApi } from './http.mjs';

const publicPath = '../portal/court/';
const adminPath = '../admin/court/';
const play = {
  findings: Object.fromEntries(original.evidence.map(e => [e.id,e.answer])),
  inspected: original.evidence.map(e => e.id), asked: ['p-loss','d-ai'],
  stance: 'reject', flaws: original.advice.flaws.filter(f => f.right).map(f => f.id),
  liability: 'infringe', remedies: original.verdict.remedies.filter(r => r.right).map(r => r.id),
  laws: original.verdict.core, reason: '', majority: null,
};
async function setup(t) {
  const pool = memoryContent();
  const codes = new Map();
  const prompts = [];
  const runtime = { current: async () => ({ courtChat: async messages => {
    const data = JSON.parse(messages[1].content);
    prompts.push(data);
    return JSON.stringify(data.question ? { id: 'p-loss' } : { advice: '核对损失记录。' });
  } }) };
  const content = contentStore(pool);
  const api = await startApi(t, memoryStore(), async (email, code) => codes.set(email, code), {
    portal: memoryPortalStore(), content, runtime, jobs: { configured: false }, adminEmails: 'admin@example.test',
  });
  t.after(() => pool.end());
  const call = (method, path, data, token) => api.request(path, {
    method, body: data && JSON.stringify(data),
    headers: { ...(data && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
  });
  async function login(email) {
    await api.send(email);
    return (await api.register(email, codes.get(email), 'law-test-123')).body.token;
  }
  return { prompts, call, content, login };
}

test('案件草稿仅管理员可见，校验版本、证据和法条，在审房间保留最初案卷', async t => {
  const { call, login } = await setup(t);
  const admin = await login('admin@example.test');
  const student = await login('student@example.test');
  const data = { ...original, title: '第二份教学案卷' };
  const path = adminPath + 'cases';
  assert.equal((await call('POST',path,{data},student)).status,403);
  assert.equal((await call('POST',path,{data:{...data,basis:['unknown']}},admin)).status,400);
  const draft = await call('POST',path,{data},admin);
  assert.equal(draft.status,201);
  const id = draft.body.data.id;
  const edit = path + '/' + id;
  const show = publicPath + 'cases/' + id;
  assert.equal((await call('GET', show)).status,404);
  assert.equal((await call('POST',publicPath+'rooms',{caseId:id})).status,404);
  assert.equal((await call('GET',publicPath+'cases')).body.items.length,1);
  assert.equal((await call('PATCH',edit,{published:true,version:1},admin)).status,200);
  assert.equal((await call('GET',show)).body.data.title,data.title);
  assert.equal((await call('POST',publicPath+id+'/opinions',{side:'unsure',evidence:'chat'})).status,201);
  assert.equal((await call('PATCH',edit,{published:false,version:1},admin)).status,409);
  const room = await call('POST',publicPath+'rooms',{caseId:id,version:2});
  assert.equal(room.status,201);
  assert.equal((await call('PATCH',edit,{data:{...data,title:'新版'},published:false,version:2},admin)).status,200);
  const joined = await call('POST',publicPath+'rooms/'+room.body.code+'/join',{});
  assert.equal(joined.body.file.data.title,data.title);
  assert.equal(joined.body.state.view.file,undefined);
  assert.equal((await call('GET',show)).status,404);
});

test('按规则评分，重试不重复入库，记录按账号隔离，游客可练习', async t => {
  const { call, login } = await setup(t);
  const student = await login('student@example.test');
  const other = await login('other@example.test');
  const path = publicPath + 'judgment/evaluate';
  const history = publicPath+'history';
  const data = { caseId:original.id,version:0,attempt:randomUUID(),play };
  assert.equal((await call('GET',history)).status,401);
  assert.equal((await call('POST',path,data)).body.saved,false);
  assert.equal((await call('POST',path,{...data,play:{...play,score:100}},student)).status,400);
  assert.equal((await call('POST',path,{...data,version:1},student)).status,409);
  for (let i=0;i<2;i++) {
    const r = await call('POST',path,data,student);
    assert.equal(r.status,200);
    assert.equal(r.body.score.total,100);
    assert.equal(r.body.saved,true);
  }
  assert.equal((await call('GET',history,null,student)).body.items.length,1);
  assert.equal((await call('GET',history,null,other)).body.items.length,0);
});

test('法庭 AI 默认关闭，限制证词范围，复盘使用规则分，共用额度', async t => {
  const { call, content, prompts } = await setup(t);
  const path = publicPath+'ai/question';
  const base = {caseId:original.id,version:0};
  const input = {...base,who:'plaintiff',inspected:[],question:'损失如何确定？'};
  assert.equal((await call('POST',path,input)).status,403);
  assert.equal(prompts.length,0);
  await content.updateSettings({version:1,courtEnabled:true,assistantDailyLimit:3},null,'1');
  assert.equal((await call('GET',publicPath+'cases')).body.ai,true);
  assert.equal((await call('POST',path,input)).body.id,'p-loss');
  assert.ok(prompts[0].statements.every(s => s.id.startsWith('p-')));
  assert.equal((await call('POST',path,{...input,who:'witness'})).status,502);
  assert.equal((await call('POST',publicPath+'ai/advice',{...base,review:true,play})).body.advice,'核对损失记录。');
  assert.equal(prompts[2].scores.length,4);
  assert.equal((await call('POST',path,input)).status,429);
  assert.equal(prompts.length,3);
});
