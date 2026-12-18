import { createApp } from 'vue';
import App from './App.vue';
import { installMotion } from './portal/directives.js';
import './style.css';
import './portal/portal.css';

const app = createApp(App);
installMotion(app);
app.mount('#app');
