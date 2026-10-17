<script setup lang="ts">
import { ref } from 'vue'
import { BizProvider, useBizKit } from '@bizkit/vue'
import DemoPage from './DemoPage.vue'
import QuickCrudPage from './QuickCrudPage.vue'
import StatsPage from './StatsPage.vue'
import UserCrudPage from './UserCrudPage.vue'
import UserListPage from './UserListPage.vue'

type Tab = 'fields' | 'crud' | 'page' | 'stats'

const kit = useBizKit()
// PC adapters render users in a table, mobile adapters in an infinite list.
const mobile = kit.adapter.platform === 'mobile'
const crudAvailable = Boolean(kit.resolveComponent(mobile ? 'ProList' : 'ProTable'))
const hasProvider = Boolean(kit.resolveComponent('Provider'))
const requested = location.hash.slice(1) as Tab
const tab = ref<Tab>(
  requested === 'stats' || ((requested === 'crud' || requested === 'page') && crudAvailable)
    ? requested
    : 'fields'
)

function select(next: Tab) {
  tab.value = next
  history.replaceState(null, '', `#${next}`)
}
</script>

<template>
  <component :is="hasProvider ? BizProvider : 'div'">
    <main class="pg" :data-adapter="kit.adapter.name">
      <header class="pg__header">
        <h1>bizkit playground</h1>
        <p class="pg__meta">
          适配器 <strong>{{ kit.adapter.name }}</strong> · {{ kit.adapter.platform }}
        </p>
        <nav class="pg__tabs" aria-label="演示页面">
          <button
            type="button"
            class="pg-button"
            :aria-pressed="tab === 'fields'"
            @click="select('fields')"
          >
            字段
          </button>
          <button
            v-if="crudAvailable"
            type="button"
            class="pg-button"
            :aria-pressed="tab === 'crud'"
            @click="select('crud')"
          >
            用户管理
          </button>
          <button
            v-if="crudAvailable"
            type="button"
            class="pg-button"
            :aria-pressed="tab === 'page'"
            @click="select('page')"
          >
            一键页面
          </button>
          <button
            type="button"
            class="pg-button"
            :aria-pressed="tab === 'stats'"
            @click="select('stats')"
          >
            统计
          </button>
        </nav>
      </header>
      <DemoPage v-if="tab === 'fields'" />
      <QuickCrudPage v-else-if="tab === 'page'" />
      <StatsPage v-else-if="tab === 'stats'" />
      <UserListPage v-else-if="mobile" />
      <UserCrudPage v-else />
    </main>
  </component>
</template>

<style>
.pg {
  box-sizing: border-box;
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  color: #1f2937;
  font-family:
    system-ui,
    -apple-system,
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
}

.pg h1 {
  margin: 0 0 4px;
  font-size: 22px;
}

.pg h2 {
  margin: 0 0 4px;
  font-size: 18px;
}

.pg__meta,
.pg-hint {
  margin: 0 0 16px;
  color: #4b5563;
  font-size: 14px;
}

.pg__tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}

.pg-button {
  padding: 6px 16px;
  color: #1f2937;
  font-size: 14px;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  cursor: pointer;
}

.pg-button[aria-pressed='true'],
.pg-button--primary {
  color: #fff;
  background: #1d4ed8;
  border-color: #1d4ed8;
}

.pg-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.pg-link {
  padding: 0;
  color: #1d4ed8;
  font-size: 14px;
  background: none;
  border: 0;
  cursor: pointer;
}

.pg-link--danger {
  color: #b91c1c;
}
</style>
