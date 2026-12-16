<script setup>
import { watchEffect } from 'vue';
import { createAuthClient } from './auth/core.js';
import { request, storage } from './auth/platform.js';
import { useAuth } from './auth/useAuth.js';
import AuthForm from './components/AuthForm.vue';
import HomePage from './components/HomePage.vue';

const auth = useAuth(createAuthClient({ request, storage }));
auth.restore();

watchEffect(() => {
  const title = auth.status === 'signedIn' ? '首页' : auth.registering ? '注册' : '登录';
  document.title = title + ' - 法镜 AI';
});
</script>

<template>
  <HomePage v-if="auth.status === 'signedIn'" :auth="auth" />
  <div v-else class="layout" :class="{ registering: auth.registering }">
    <header class="brand">
      <p class="brand-name">法镜 AI</p>
      <p class="brand-lab">未来法治实验室</p>
    </header>

    <main class="card">
      <p v-if="auth.status === 'checking'" class="muted" role="status">正在检查登录状态…</p>
      <section v-else-if="auth.status === 'offline'">
        <h1>暂时连接不上服务器</h1>
        <p class="lead">你的登录状态仍保留在本机，恢复连接后可以继续使用。</p>
        <button class="primary" type="button" @click="auth.restore">重新连接</button>
        <button class="link" type="button" @click="auth.signOut">改用其他邮箱登录</button>
      </section>
      <AuthForm v-else :auth="auth" />
    </main>
  </div>
</template>
