import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'element-plus/dist/index.css'
import '@bizkit/element-plus/style.css'
import '@bizkit/charts/style.css'
import '@bizkit/screen/style.css'
import App from './App.vue'
import { kit } from './bizkit'
import { router } from './router'
import './styles.css'

createApp(App).use(createPinia()).use(router).use(kit).mount('#app')
