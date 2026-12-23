import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { createPinia } from 'pinia';
import { initTheme } from '@/shared/composables/useTheme';
import '@/shared/styles/main.css';

initTheme();

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.mount('#app');
