import { createApp } from 'vue'
import { createBizKit } from '@bizkit/vue'
import { naiveAdapter } from '@bizkit/naive'
import { PlaygroundShell, playgroundKit } from '@bizkit-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createBizKit({
      adapter: naiveAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
