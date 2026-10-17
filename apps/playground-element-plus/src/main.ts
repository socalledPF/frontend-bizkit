import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import { createBizKit } from '@bizkit/vue'
import { elementPlusAdapter } from '@bizkit/element-plus'
import { PlaygroundShell, playgroundKit } from '@bizkit-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createBizKit({
      adapter: elementPlusAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
