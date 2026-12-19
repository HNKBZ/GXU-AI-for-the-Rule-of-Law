<script setup>
import { computed } from 'vue'
import { FEATURES, formatTime, greeting, welcome } from '../home.js'

const props = defineProps({ auth: { type: Object, required: true } })
const name = computed(() => props.auth.user.email.split('@')[0])
const hello = greeting()
</script>

<template>
  <view class="home">
    <text class="home-title">{{ hello }}，{{ name }}</text>
    <text class="home-lead" role="status">{{ welcome(auth.isNewUser) }}</text>

    <text class="home-heading">功能</text>
    <view v-for="feature in FEATURES" :key="feature.name" class="feature">
      <view class="feature-text">
        <text class="feature-name">{{ feature.name }}</text>
        <text class="feature-summary">{{ feature.summary }}</text>
      </view>
      <text class="feature-tag">即将开放</text>
    </view>

    <text class="home-heading">我的账号</text>
    <view class="detail">
      <text class="detail-label">邮箱</text>
      <text class="detail-value">{{ auth.user.email }}</text>
    </view>
    <view class="detail">
      <text class="detail-label">用户编号</text>
      <text class="detail-value">{{ auth.user.id }}</text>
    </view>
    <view v-if="auth.expiresAt" class="detail">
      <text class="detail-label">登录有效期至</text>
      <text class="detail-value">{{ formatTime(auth.expiresAt) }}</text>
    </view>

    <button class="home-signout" @click="auth.signOut">退出登录</button>
  </view>
</template>

<style>
.home-title { display: block; font-size: 24px; line-height: 1.35; font-weight: 600; overflow-wrap: anywhere; }
.home-lead { display: block; margin-top: 6px; color: #6b5558; }
.home-heading { display: block; margin: 28px 0 4px; font-size: 18px; font-weight: 600; }
.feature { display: flex; align-items: center; padding: 14px 0; border-bottom: 1px solid #ecd9cc; }
.feature-text { flex: 1; min-width: 0; }
.feature-name { display: block; font-weight: 600; }
.feature-summary { display: block; color: #6b5558; font-size: 14px; }
.feature-tag {
  flex: none; margin-left: 12px; padding: 2px 8px; border-radius: 4px; background: #fbe9dd; color: #6b5558; font-size: 13px;
}
.detail { padding: 12px 0; border-bottom: 1px solid #ecd9cc; }
.detail-label { display: block; color: #6b5558; font-size: 14px; }
.detail-value { display: block; overflow-wrap: anywhere; }
.home-signout {
  height: 48px; margin-top: 28px; box-sizing: border-box; border: 1px solid #a80e26; border-radius: 6px;
  background: #ffffff; color: #a80e26; font-size: 16px; line-height: 46px;
}
.home-signout::after { border: none; }
</style>
