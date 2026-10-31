import { createApp } from 'vue'
import { createHotshoe } from '@hotshoe/vue'
import { naiveAdapter } from '@hotshoe/naive'
import { PlaygroundShell, playgroundKit } from '@hotshoe-internal/playground-shared'

createApp(PlaygroundShell)
  .use(
    createHotshoe({
      adapter: naiveAdapter(),
      ...playgroundKit,
      theme: { colorPrimary: '#1d4ed8' }
    })
  )
  .mount('#app')
