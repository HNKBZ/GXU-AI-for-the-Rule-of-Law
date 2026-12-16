<script setup>
import { computed, onMounted, ref } from 'vue';
import { FEATURES, formatTime, greeting, welcome } from '../home.js';

const props = defineProps({ auth: { type: Object, required: true } });
const heading = ref(null);
const name = computed(() => props.auth.user.email.split('@')[0]);

// 表单被首页替换后，把焦点交给标题，方便读屏和键盘用户。
onMounted(() => { if (props.auth.isNewUser !== null) heading.value?.focus(); });
</script>

<template>
  <div class="home">
    <header class="topbar">
      <p class="topbar-brand">法镜 AI<span>未来法治实验室</span></p>
      <p class="topbar-user">{{ auth.user.email }}</p>
      <button class="secondary compact" type="button" @click="auth.signOut">退出登录</button>
    </header>
    <div class="scenery" aria-hidden="true" />

    <main class="sheet">
      <h1 ref="heading" tabindex="-1">{{ greeting() }}，{{ name }}</h1>
      <p class="lead">{{ welcome(auth.isNewUser) }}</p>

      <div class="columns">
        <section>
          <h2>功能</h2>
          <ul class="features">
            <li v-for="feature in FEATURES" :key="feature.name">
              <div>
                <h3>{{ feature.name }}</h3>
                <p>{{ feature.summary }}</p>
              </div>
              <span class="tag">即将开放</span>
            </li>
          </ul>
        </section>

        <section>
          <h2>我的账号</h2>
          <dl class="profile">
            <div><dt>邮箱</dt><dd>{{ auth.user.email }}</dd></div>
            <div><dt>用户编号</dt><dd>{{ auth.user.id }}</dd></div>
            <div v-if="auth.expiresAt"><dt>登录有效期至</dt><dd>{{ formatTime(auth.expiresAt) }}</dd></div>
          </dl>
        </section>
      </div>
    </main>
  </div>
</template>
