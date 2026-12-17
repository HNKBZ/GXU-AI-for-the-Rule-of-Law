<script setup>
import { OFFICIAL_LINKS } from '../data/content.js';
</script>

<template>
  <footer class="site-footer">
    <div class="wrap">
      <h2>权威法治直通车</h2>
      <div class="footer-links">
        <a v-for="link in OFFICIAL_LINKS" :key="link.url" :href="link.url" target="_blank" rel="noopener noreferrer">
          <strong>{{ link.name }}</strong>{{ link.note }}
        </a>
      </div>
      <p style="margin-top:14px">遇到电信网络诈骗请立即拨打 110 报警，反诈咨询可拨打 96110；免费法律咨询请拨打 12348。</p>
      <div class="footer-bottom">
        <span>《桂法智鉴》项目组 · 广西大学人工智能专业 · 《习近平新时代中国特色社会主义思想概论》课程实践</span>
        <span>本站内容用于普法学习，不构成正式法律意见；法条以国家法律法规数据库为准。</span>
      </div>
    </div>
  </footer>
</template>
