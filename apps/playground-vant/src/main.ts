import { createApp } from 'vue'
import 'vant/lib/index.css'
import { createHotshoe } from '@hotshoe/vue'
import { vantAdapter } from '@hotshoe/vant'
import { PlaygroundShell, playgroundKit } from '@hotshoe-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createHotshoe({
      adapter: vantAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
