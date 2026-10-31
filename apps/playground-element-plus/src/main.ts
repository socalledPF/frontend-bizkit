import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import { createHotshoe } from '@hotshoe/vue'
import { elementPlusAdapter } from '@hotshoe/element-plus'
import { PlaygroundShell, playgroundKit } from '@hotshoe-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createHotshoe({
      adapter: elementPlusAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
