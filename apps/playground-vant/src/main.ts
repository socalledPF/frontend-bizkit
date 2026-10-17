import { createApp } from 'vue'
import 'vant/lib/index.css'
import { createBizKit } from '@bizkit/vue'
import { vantAdapter } from '@bizkit/vant'
import { PlaygroundShell, playgroundKit } from '@bizkit-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createBizKit({
      adapter: vantAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
