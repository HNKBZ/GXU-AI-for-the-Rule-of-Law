<script setup>
import { computed, inject, onMounted, ref, watch } from 'vue';
import { admin } from './api.js';
import { reloadContent } from '../content.js';

const props = defineProps({ enabled: Boolean });
const emit = defineEmits(['saved']);
const notify = inject('notify');
const config = ref(null);
const provider = ref('');
const model = ref('');
const key = ref('');
const restore = ref(false);
const busy = ref('');
const error = ref('');
const result = ref('');
const names = { qwen: '通义千问', 'deepseek-bailian': 'DeepSeek', deepseek: 'DeepSeek' };
const selected = computed(() => config.value?.providers.find(p => p.id === provider.value));
const platform = computed(() => selected.value?.platform === 'bailian' ? '阿里云百炼' : 'DeepSeek 官方');
const keyHint = computed(() => {
  if (config.value.demo) return '演示模式 · 无需填写密钥';
  if (restore.value) return '将恢复服务端环境变量中的密钥';
  if (!selected.value.masked) return '请输入' + platform.value + ' API Key';
  const from = selected.value.source === 'database' ? '后台保存' : '服务端配置';
  return from + ' ' + selected.value.masked + '，留空沿用';
});
const changed = computed(() => config.value && (provider.value !== config.value.provider ||
  model.value !== config.value.model || !!key.value.trim() || restore.value));

function select(id) {
  provider.value = id;
  model.value = id === config.value.provider ? config.value.model : selected.value.models[0];
  key.value = '';
  restore.value = false;
  result.value = '';
  error.value = '';
}
function apply(data) {
  config.value = data;
  select(data.provider);
}
async function load() {
  busy.value = 'load';
  try { apply(await admin.aiConfig()); }
  catch (e) { error.value = e.message; }
  finally { busy.value = ''; }
}
onMounted(load);
watch([model, key, restore], () => { result.value = ''; error.value = ''; }, { flush: 'sync' });
async function submit(save) {
  if (busy.value) return;
  const input = { provider: provider.value, model: model.value, version: config.value.version };
  if (restore.value) input.restore = true;
  else if (key.value.trim()) input.apiKey = key.value.trim();
  error.value = '';
  result.value = '';
  busy.value = save ? 'save' : 'test';
  try {
    if (save) {
      const data = await admin.saveAI(input);
      apply(data);
      emit('saved', { ready: !data.demo, search: selected.value.search });
      void reloadContent();
      result.value = data.demo ? '已保存演示选择，重启后清空' :
        data.verified ? '已验证并启用，新请求使用此模型' : '配置已保存，总开关关闭期间未验证';
      notify(result.value);
    } else {
      const data = await admin.testAI(input);
      result.value = data.demo ? '模拟测试完成，未调用真实模型' : '对话连接正常' + (changed.value ? '，待保存' : '');
    }
  } catch (e) {
    if (e.code === 'STALE_VERSION') await load();
    error.value = e.message;
  } finally { busy.value = ''; }
}
</script>

<template>
  <section class="panel ai-config" aria-labelledby="ai-config-title">
    <div class="panel-head">
      <h2 id="ai-config-title">AI 服务配置</h2>
      <span v-if="config" class="aside">{{ config.demo ? '本机演示' : '当前配置' }} · {{ config.model }}</span>
    </div>
    <p v-if="!config && busy" class="muted small">正在读取配置…</p>
    <button v-if="!config && !busy" type="button" class="btn small" @click="load">重新加载</button>
    <form v-if="config" class="admin-form" autocomplete="off" @submit.prevent="submit(true)">
      <p v-if="config.demo" class="admin-warn">演示环境仅模拟切换，不能录入真实密钥。请在连接 MySQL 的后台配置正式服务。</p>
      <div class="ai-choices" role="group" aria-label="选择模型与接入平台">
        <button v-for="p in config.providers" :key="p.id" type="button" class="ai-choice"
          :aria-pressed="provider === p.id" :disabled="!!busy" @click="provider !== p.id && select(p.id)">
          <span><b>{{ names[p.id] }}</b><span class="small">{{ p.platform === 'bailian' ? '阿里云百炼' : '官方接口' }}</span></span>
          <span class="ai-radio" aria-hidden="true"></span>
        </button>
      </div>
      <div class="ai-fields">
        <label class="admin-field">
          <span>模型</span>
          <select v-model="model" :disabled="!!busy">
            <option v-for="name in selected.models" :key="name" :value="name">{{ name }}</option>
          </select>
        </label>
        <label class="admin-field">
          <span>{{ platform }} API Key</span>
          <input v-model="key" type="password" autocomplete="new-password" spellcheck="false" maxlength="503"
            :disabled="config.demo || !!busy || restore" :placeholder="keyHint">
        </label>
      </div>
      <label v-if="selected.canRestore" class="admin-switch">
        <input v-model="restore" type="checkbox" :disabled="!!busy" @change="key = ''">
        <span>删除该平台在后台保存的密钥，恢复服务端环境变量</span>
      </label>
      <p v-if="selected.source === 'unreadable'" class="admin-warn">无法解密当前密钥，请核对后端加密配置，或重新输入该平台的密钥。</p>
      <p v-if="selected.platform === 'deepseek'" class="muted small">DeepSeek 官方接口支持资讯和法规联网采集。每个模块每次采集发起一次独立搜索，搜索有结果时另计费用。出题和单条解读不调用搜索。</p>
      <p v-else class="muted small">两个百炼选项共用百炼密钥，支持联网采集。DeepSeek 官方密钥单独保存。</p>
      <div class="admin-actions">
        <button type="button" class="btn" :disabled="!!busy || !props.enabled" @click="submit(false)">{{ busy === 'test' ? '测试中…' : '测试连接' }}</button>
        <button type="submit" class="btn primary" :disabled="!!busy || !changed">
          {{ busy === 'save' ? '保存中…' : (config.demo || !props.enabled ? '保存配置' : '验证并保存') }}
        </button>
        <button v-if="changed" type="button" class="btn small" :disabled="!!busy" @click="select(config.provider)">取消修改</button>
        <span v-if="result" role="status" class="ai-result small">{{ result }}</span>
      </div>
      <p v-if="changed && !config.demo" class="muted small">保存后生效，当前请求仍使用已配置的模型。</p>
      <p v-if="!config.demo" class="muted small">{{ props.enabled ?
        '测试或保存会发送一次简短的对话请求，可能产生少量费用。两分钟内可复用成功的测试。' :
        'AI 总开关已关闭。可以保存配置，开启后再测试连接。' }}</p>
    </form>
    <p v-if="error" role="alert" class="admin-warn ai-error">{{ error }}</p>
  </section>
</template>

<style scoped>
.ai-config { margin-bottom: 18px; }
.ai-config p { margin: 0; }
.ai-choices, .ai-fields { display: grid; gap: 12px; }
.ai-choices { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ai-choice { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border: 1px solid var(--line-strong); border-radius: 10px; color: var(--ink); background: var(--panel); font: inherit; text-align: left; cursor: pointer; }
.ai-choice > span:first-child { display: grid; gap: 3px; }
.ai-choice .small { color: var(--muted); }
.ai-choice[aria-pressed="true"] { border-color: var(--red); background: var(--red-soft); }
.ai-choice[aria-pressed="true"] b { color: var(--red); }
.ai-choice:hover { border-color: var(--red); }
.ai-radio { width: 16px; height: 16px; border-radius: 50%; border: 1px solid var(--line-strong); }
.ai-choice[aria-pressed="true"] .ai-radio { border: 5px solid var(--red); }
.ai-fields { grid-template-columns: minmax(210px, 1fr) minmax(0, 2fr); }
.ai-fields input, .ai-fields select { min-width: 0; height: 40px; }
.ai-fields input { padding: 6px 10px; font: inherit; color: var(--ink); border: 1px solid var(--line-strong); border-radius: 6px; background: var(--panel); }
.ai-result { color: var(--green); }
.ai-config .ai-error { margin-top: 12px; }
@media (max-width: 640px) {
  .ai-choices, .ai-fields { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .ai-choice { padding: 10px 12px; }
  .ai-choice > span:first-child { display: flex; align-items: baseline; gap: 8px; }
}
</style>
