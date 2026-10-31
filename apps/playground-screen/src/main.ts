import { createApp } from 'vue'
import { setGeoJsonLoader } from '@hotshoe/screen'
import ScreenApp from './ScreenApp.vue'
import { loadDemoGeoJson } from './geo'

// A screen needs no UI library and no createHotshoe; charts fall back to zh-CN.
setGeoJsonLoader(loadDemoGeoJson)
createApp(ScreenApp).mount('#app')
