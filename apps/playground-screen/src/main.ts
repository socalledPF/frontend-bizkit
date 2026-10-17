import { createApp } from 'vue'
import { setGeoJsonLoader } from '@bizkit/screen'
import ScreenApp from './ScreenApp.vue'
import { loadDemoGeoJson } from './geo'

// A screen needs no UI library and no createBizKit; charts fall back to zh-CN.
setGeoJsonLoader(loadDemoGeoJson)
createApp(ScreenApp).mount('#app')
