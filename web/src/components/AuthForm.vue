<script setup>
import { computed, nextTick, ref } from 'vue';

const props = defineProps({ auth: { type: Object, required: true } });
const emailInput = ref(null);
const codeInput = ref(null);
const passwordInput = ref(null);
const confirmInput = ref(null);

const MODES = {
  login: { label: '登录', lead: '使用邮箱和密码登录。' },
  register: { label: '注册', lead: '验证邮箱并设置密码。旧账号也可在这里首次设置密码。' },
};

const sendLabel = computed(() => {
  if (props.auth.sending) return '正在发送…';
  if (props.auth.sendWait) return props.auth.sendWait + ' 秒后重新获取';
  return props.auth.sentTo ? '重新获取' : '获取验证码';
});
const submitLabel = computed(() => {
  if (props.auth.submitting) return '正在验证…';
  if (props.auth.submitWait) return props.auth.submitWait + ' 秒后重试';
  return MODES[props.auth.mode].label;
});

async function focusFirstError() {
  await nextTick();
  if (props.auth.errors.email) emailInput.value?.focus();
  else if (props.auth.errors.password) passwordInput.value?.focus();
  else if (props.auth.errors.confirmPassword) confirmInput.value?.focus();
  else if (props.auth.errors.code) codeInput.value?.focus();
}

async function send() {
  if (await props.auth.sendCode()) {
    await nextTick();
    codeInput.value?.focus();
  } else await focusFirstError();
}

async function submit() {
  if (!await props.auth.submit()) await focusFirstError();
}
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <h1 class="visually-hidden">{{ MODES[auth.mode].label }}法镜 AI</h1>
    <div class="modes" role="group" aria-label="选择登录或注册">
      <button
        v-for="(item, key) in MODES" :key="key" type="button" :aria-pressed="auth.mode === key"
        :disabled="auth.sending || auth.submitting" @click="auth.switchMode(key)"
      >{{ item.label }}</button>
    </div>
    <p class="lead">{{ MODES[auth.mode].lead }}</p>

    <div class="field">
      <label for="email">邮箱</label>
      <input
        id="email" ref="emailInput" v-model="auth.email" type="email" name="email" maxlength="254"
        autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="name@example.com"
        :readonly="auth.sending || auth.submitting" :aria-invalid="!!auth.errors.email"
        aria-describedby="email-error" @keydown.enter.prevent="passwordInput?.focus()"
      />
      <p id="email-error" class="error" aria-live="polite">{{ auth.errors.email }}</p>
    </div>

    <div class="field">
      <label for="password">{{ auth.registering ? '设置密码' : '密码' }}</label>
      <input
        id="password" :key="auth.mode" ref="passwordInput" v-model="auth.password" type="password" name="password"
        :autocomplete="auth.registering ? 'new-password' : 'current-password'"
        :placeholder="auth.registering ? '8 至 128 个字符' : '请输入密码'"
        :readonly="auth.submitting" :aria-invalid="!!auth.errors.password" aria-describedby="password-error"
        @keydown.enter.prevent="auth.registering ? confirmInput?.focus() : submit()"
      />
      <p id="password-error" class="error" aria-live="polite">{{ auth.errors.password }}</p>
    </div>

    <div v-if="auth.registering" class="field">
      <label for="confirm-password">确认密码</label>
      <input
        id="confirm-password" ref="confirmInput" v-model="auth.confirmPassword" type="password"
        name="confirm-password" autocomplete="new-password" placeholder="请再次输入密码"
        :readonly="auth.submitting" :aria-invalid="!!auth.errors.confirmPassword"
        aria-describedby="confirm-error" @keydown.enter.prevent="codeInput?.focus()"
      />
      <p id="confirm-error" class="error" aria-live="polite">{{ auth.errors.confirmPassword }}</p>
    </div>

    <div v-if="auth.registering" class="field">
      <label for="code">验证码</label>
      <div class="code-row">
        <input
          id="code" ref="codeInput" v-model="auth.code" type="text" name="code" maxlength="8"
          inputmode="numeric" autocomplete="one-time-code" placeholder="6 位数字"
          :readonly="auth.submitting" :aria-invalid="!!auth.errors.code" aria-describedby="code-error code-hint"
        />
        <button
          class="secondary" type="button" :disabled="auth.sending || auth.submitting || auth.sendWait > 0"
          @click="send"
        >{{ sendLabel }}</button>
      </div>
      <p id="code-error" class="error" aria-live="polite">{{ auth.errors.code }}</p>
      <p id="code-hint" class="hint" aria-live="polite">
        <template v-if="auth.sentTo && !auth.errors.code">
          未设置密码的邮箱会收到验证码，5 分钟内有效。已有密码请直接登录。
        </template>
      </p>
    </div>

    <p v-if="auth.errors.form" class="alert" role="alert">{{ auth.errors.form }}</p>

    <button class="primary" type="submit" :disabled="auth.sending || auth.submitting || auth.submitWait > 0">
      {{ submitLabel }}
    </button>
  </form>
</template>
