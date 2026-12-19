<script setup>
import { computed, nextTick, ref } from 'vue'
import { createAuthClient } from '../../auth/core.js'
import { request, storage } from '../../auth/platform.js'
import { useAuth } from '../../auth/useAuth.js'
import HomeView from '../../components/HomeView.vue'

const auth = useAuth(createAuthClient({ request, storage }))
auth.restore()

const codeFocus = ref(false)
const passwordFocus = ref(false)
const confirmFocus = ref(false)

const MODES = {
  login: { label: '登录', lead: '使用邮箱和密码登录。' },
  register: { label: '注册', lead: '验证邮箱并设置密码。旧账号也可在这里首次设置密码。' },
}

const sendLabel = computed(() => {
  if (auth.sending) return '正在发送…'
  if (auth.sendWait) return auth.sendWait + ' 秒后重发'
  return auth.sentTo ? '重新获取' : '获取验证码'
})
const submitLabel = computed(() => {
  if (auth.submitting) return '正在验证…'
  if (auth.submitWait) return auth.submitWait + ' 秒后重试'
  return MODES[auth.mode].label
})
const sendDisabled = computed(() => auth.sending || auth.submitting || auth.sendWait > 0)
const submitDisabled = computed(() => auth.sending || auth.submitting || auth.submitWait > 0)

async function send() {
  codeFocus.value = false
  if (await auth.sendCode()) {
    await nextTick()
    codeFocus.value = true
  }
}

async function submit() {
  if (!await auth.submit()) return
  uni.hideKeyboard()
}
</script>

<template>
  <view class="page" :class="{ registering: auth.status === 'guest' && auth.registering }">
    <view class="brand">
      <image class="scene" src="/static/scene.svg" mode="aspectFill" aria-hidden="true" />
      <view class="brand-text">
        <view class="status-bar" />
        <text class="brand-name">桂法智鉴</text>
        <text class="brand-lab">AI 赋能法治建设与智能治理综合平台</text>
      </view>
    </view>

    <view class="content">
      <text v-if="auth.status === 'checking'" class="lead">正在检查登录状态…</text>

      <view v-else-if="auth.status === 'offline'">
        <text class="title">暂时连接不上服务器</text>
        <text class="lead">你的登录状态仍保留在本机，恢复连接后可以继续使用。</text>
        <button class="btn primary" @click="auth.restore">重新连接</button>
        <button class="btn plain" @click="auth.signOut">改用其他邮箱登录</button>
      </view>

      <HomeView v-else-if="auth.status === 'signedIn'" :auth="auth" />

      <view v-else>
        <view class="modes">
          <view
            v-for="(item, key) in MODES" :key="key" class="mode" :class="{ active: auth.mode === key }"
            role="button" :aria-disabled="auth.sending || auth.submitting" :aria-pressed="auth.mode === key" @click="auth.switchMode(key)"
          >{{ item.label }}</view>
        </view>
        <text class="lead">{{ MODES[auth.mode].lead }}</text>

        <view class="field">
          <text class="label">邮箱</text>
          <!-- #ifdef H5 -->
          <input
            v-model="auth.email" class="input" :class="{ invalid: auth.errors.email }" type="text"
            inputmode="email" maxlength="254" placeholder="name@example.com" placeholder-class="placeholder"
            aria-label="邮箱" confirm-type="next" :disabled="auth.sending || auth.submitting" @confirm="passwordFocus = true"
          />
          <!-- #endif -->
          <!-- #ifndef H5 -->
          <input
            v-model="auth.email" class="input" :class="{ invalid: auth.errors.email }" type="text"
            :maxlength="254" placeholder="name@example.com" placeholder-class="placeholder"
            confirm-type="next" :disabled="auth.sending || auth.submitting" @confirm="passwordFocus = true"
          />
          <!-- #endif -->
          <text v-if="auth.errors.email" class="error" role="alert">{{ auth.errors.email }}</text>
        </view>

        <view class="field">
          <text class="label">{{ auth.registering ? '设置密码' : '密码' }}</text>
          <input
            :key="auth.mode" v-model="auth.password" class="input" :class="{ invalid: auth.errors.password }"
            type="text" :password="true" :maxlength="-1" :disabled="auth.submitting" aria-label="密码"
            :autocomplete="auth.registering ? 'new-password' : 'current-password'"
            :placeholder="auth.registering ? '8 至 128 个字符' : '请输入密码'" placeholder-class="placeholder"
            :confirm-type="auth.registering ? 'next' : 'done'" :focus="passwordFocus"
            @blur="passwordFocus = false" @confirm="auth.registering ? confirmFocus = true : submit()"
          />
          <text v-if="auth.errors.password" class="error" role="alert">{{ auth.errors.password }}</text>
        </view>

        <view v-if="auth.registering" class="field">
          <text class="label">确认密码</text>
          <input
            v-model="auth.confirmPassword" class="input" :class="{ invalid: auth.errors.confirmPassword }"
            type="text" :password="true" :maxlength="-1" :disabled="auth.submitting" aria-label="确认密码"
            autocomplete="new-password" placeholder="请再次输入密码" placeholder-class="placeholder"
            confirm-type="next" :focus="confirmFocus" @blur="confirmFocus = false" @confirm="codeFocus = true"
          />
          <text v-if="auth.errors.confirmPassword" class="error" role="alert">{{ auth.errors.confirmPassword }}</text>
        </view>

        <view v-if="auth.registering" class="field">
          <text class="label">验证码</text>
          <view class="code-row">
            <!-- #ifdef H5 -->
            <input
              v-model="auth.code" class="input code" :class="{ invalid: auth.errors.code }" type="text"
              inputmode="numeric" maxlength="8" placeholder="6 位数字" placeholder-class="placeholder"
              aria-label="验证码" confirm-type="done" :focus="codeFocus" :disabled="auth.submitting"
              @blur="codeFocus = false" @confirm="submit"
            />
            <!-- #endif -->
            <!-- #ifndef H5 -->
            <input
              v-model="auth.code" class="input code" :class="{ invalid: auth.errors.code }" type="number"
              :maxlength="8" placeholder="6 位数字" placeholder-class="placeholder"
              confirm-type="done" :focus="codeFocus" :disabled="auth.submitting"
              @blur="codeFocus = false" @confirm="submit"
            />
            <!-- #endif -->
            <button class="btn secondary send" :disabled="sendDisabled" @click="send">{{ sendLabel }}</button>
          </view>
          <text v-if="auth.errors.code" class="error" role="alert">{{ auth.errors.code }}</text>
          <text v-else-if="auth.sentTo" class="hint" role="status">
            未设置密码的邮箱会收到验证码，5 分钟内有效。已有密码请直接登录。
          </text>
        </view>

        <view v-if="auth.errors.form" class="alert" role="alert">{{ auth.errors.form }}</view>
        <button class="btn primary" :disabled="submitDisabled" @click="submit">{{ submitLabel }}</button>
      </view>
    </view>
  </view>
</template>

<style>
.page { min-height: 100vh; }

.brand { position: relative; height: calc(300px + var(--status-bar-height)); overflow: hidden; background: #fbd3b2; }
.scene { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.brand-text { position: relative; max-width: 480px; margin: 0 auto; padding: 28px 24px 0; box-sizing: border-box; color: #7a0c1e; }
.status-bar { height: var(--status-bar-height); }
.brand-name {
  display: block; font-family: Georgia, "Songti SC", "Noto Serif SC", "Source Han Serif SC", STZhongsong, SimSun, serif;
  font-size: 40px; line-height: 1.15; font-weight: 600;
}
.brand-lab { display: block; margin-top: 6px; font-size: 16px; }

.content {
  position: relative; max-width: 480px; margin: -24px auto 0; box-sizing: border-box;
  padding: 28px 24px calc(32px + env(safe-area-inset-bottom)); border-radius: 16px 16px 0 0; background: #ffffff;
}
.title { display: block; font-size: 26px; line-height: 1.3; font-weight: 600; }
.lead { display: block; margin-top: 8px; color: #6b5558; }

.modes { display: flex; margin: -8px 0 16px; border-bottom: 1px solid #ecd9cc; }
.mode { margin: 0 28px -1px 0; padding: 8px 2px; border-bottom: 3px solid transparent; color: #6b5558; font-size: 20px; cursor: pointer; }
.mode.active { border-bottom-color: #a80e26; color: #3a1218; font-weight: 600; }

.field { margin-top: 24px; }
.registering .brand { height: calc(164px + var(--status-bar-height)); }
.registering .field { margin-top: 16px; }
.label { display: block; margin-bottom: 8px; font-weight: 600; }
.input {
  height: 48px; padding: 0 14px; box-sizing: border-box;
  border: 1px solid #b39a90; border-radius: 6px; background: #ffffff; font-size: 16px;
}
.input:focus-within { border-color: #a80e26; box-shadow: 0 0 0 2px #f0b9a4; }
.input.invalid { border-color: #b3261e; }
.placeholder { color: #7d696a; }
.code-row { display: flex; }
.code { flex: 1; min-width: 0; }

.btn {
  height: 48px; padding: 0 16px; box-sizing: border-box; border: 1px solid transparent; border-radius: 6px;
  font-size: 16px; line-height: 46px;
}
.btn::after { border: none; }
.btn:focus-visible { outline: 3px solid #f0b9a4; outline-offset: 1px; }
.btn.primary { margin-top: 28px; background: #a80e26; color: #ffffff; font-weight: 600; }
.btn.primary[disabled] { background: #8a6d70; color: #ffffff; }
.btn.secondary { border-color: #a80e26; background: #ffffff; color: #a80e26; }
.btn.secondary[disabled] { border-color: transparent; background: #fbe9dd; color: #6b5558; }
.btn.plain { margin-top: 8px; background: transparent; color: #a80e26; }
.btn.send { flex: none; width: 128px; margin: 0 0 0 12px; padding: 0 8px; }

.error, .hint { display: block; margin-top: 8px; font-size: 14px; }
.error { color: #b3261e; }
.hint { color: #6b5558; overflow-wrap: anywhere; }
.alert { margin-top: 20px; padding: 12px 14px; border-radius: 6px; background: #fcefee; color: #b3261e; }
</style>
