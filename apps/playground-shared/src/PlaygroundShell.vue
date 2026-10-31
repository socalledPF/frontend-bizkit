<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { HsProvider, CONTRACT_VERSION, useHotshoe } from '@hotshoe/vue'
import DemoPage from './DemoPage.vue'
import DeptPage from './DeptPage.vue'
import PgIcon from './PgIcon.vue'
import QuickCrudPage from './QuickCrudPage.vue'
import StatsPage from './StatsPage.vue'
import UserCrudPage from './UserCrudPage.vue'
import UserListPage from './UserListPage.vue'
import type { IconName } from './icons'

type Tab = 'fields' | 'crud' | 'page' | 'dept' | 'stats'
interface NavItem {
  tab: Tab
  label: string
  /** Label under the icon in the mobile tab bar. */
  short: string
  icon: IconName
}

const kit = useHotshoe()
// PC adapters render users in a table, mobile adapters in an infinite list.
const mobile = kit.adapter.platform === 'mobile'
const crudAvailable = Boolean(kit.resolveComponent(mobile ? 'ProList' : 'ProTable'))
const hasProvider = Boolean(kit.resolveComponent('Provider'))

const groups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '组件',
    items: [
      { tab: 'fields', label: '字段', short: '字段', icon: 'form' },
      ...(crudAvailable
        ? ([
            { tab: 'crud', label: '用户管理', short: '用户', icon: 'users' },
            { tab: 'page', label: '一键页面', short: '一键页面', icon: 'zap' }
          ] as const)
        : []),
      // Tree tables are a PC table feature; mobile lists have no child rows.
      ...(crudAvailable && !mobile
        ? ([{ tab: 'dept', label: '部门', short: '部门', icon: 'network' }] as const)
        : [])
    ]
  },
  { label: '数据', items: [{ tab: 'stats', label: '统计', short: '统计', icon: 'chart' }] }
]
const items = groups.flatMap((group) => group.items)

// Pages are plain hash links, so the back button and shared links land on the same page.
function readTab(): Tab {
  const requested = location.hash.slice(1)
  return items.find((item) => item.tab === requested)?.tab ?? 'fields'
}
const tab = shallowRef(readTab())
const sync = () => (tab.value = readTab())
onMounted(() => window.addEventListener('hashchange', sync))
onBeforeUnmount(() => window.removeEventListener('hashchange', sync))

// Every playground is its own app on its own port; switching adapters keeps the page.
const adapters = [
  { name: 'element-plus', label: 'Element Plus', port: 4181 },
  { name: 'naive', label: 'Naive UI', port: 4182 },
  { name: 'vant', label: 'Vant', port: 4183 }
]
const screenPort = 4184
const hrefOf = (port: number, hash = '') =>
  `${location.protocol}//${location.hostname}:${port}/${hash}`
const pageHash = computed(() => `#${tab.value}`)
const docs = 'https://github.com/socalledPF/frontend-bizkit/tree/main/apps/docs/guide'
const primary = kit.theme?.colorPrimary
</script>

<template>
  <component :is="hasProvider ? HsProvider : 'div'">
    <div class="pg" :class="mobile ? 'pg--mobile' : 'pg--pc'">
      <header class="pg-topbar">
        <a class="pg-brand" :href="pageHash">
          <svg class="pg-brand__mark" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="7" />
            <path d="M9.75 6.5v15m0-6.5a4.25 4.25 0 0 1 8.5 0v6.5" />
          </svg>
          <span class="pg-brand__name">hotshoe</span>
          <span class="pg-brand__product">Playground</span>
        </a>

        <template v-if="mobile">
          <span class="pg-chip">{{
            adapters.find((item) => item.name === kit.adapter.name)?.label
          }}</span>
          <details class="pg-switcher">
            <summary aria-label="切换适配器" title="切换适配器">
              <PgIcon name="layers" :size="20" />
            </summary>
            <nav class="pg-switcher__menu" aria-label="切换适配器">
              <a
                v-for="item in adapters"
                :key="item.name"
                :href="hrefOf(item.port, pageHash)"
                :aria-current="item.name === kit.adapter.name ? 'page' : undefined"
                >{{ item.label }}</a
              >
              <a :href="hrefOf(screenPort)">可视化大屏</a>
            </nav>
          </details>
        </template>
        <template v-else>
          <nav class="pg-adapters" aria-label="切换适配器">
            <a
              v-for="item in adapters"
              :key="item.name"
              :href="hrefOf(item.port, pageHash)"
              :aria-current="item.name === kit.adapter.name ? 'page' : undefined"
              >{{ item.label }}</a
            >
            <a :href="hrefOf(screenPort)">可视化大屏<PgIcon name="external" :size="12" /></a>
          </nav>
          <div class="pg-topbar__meta">
            <span class="pg-chip pg-chip--mono">contract v{{ CONTRACT_VERSION }}</span>
            <span class="pg-chip">{{ kit.t.locale }}</span>
            <a class="pg-topbar__link" :href="docs" target="_blank" rel="noopener">
              <PgIcon name="book" />文档
            </a>
          </div>
        </template>
      </header>

      <div class="pg-body">
        <aside v-if="!mobile" class="pg-sidebar">
          <nav class="pg-nav" aria-label="演示页面">
            <template v-for="group in groups" :key="group.label">
              <p class="pg-nav__group">{{ group.label }}</p>
              <a
                v-for="item in group.items"
                :key="item.tab"
                class="pg-nav__item"
                :href="`#${item.tab}`"
                :aria-current="tab === item.tab ? 'page' : undefined"
              >
                <PgIcon :name="item.icon" />{{ item.label }}
              </a>
            </template>
            <a class="pg-nav__item" :href="hrefOf(screenPort)">
              <PgIcon name="monitor" />可视化大屏<PgIcon
                class="pg-nav__external"
                name="external"
                :size="12"
              />
            </a>
          </nav>
          <section class="pg-runtime" aria-label="运行时">
            <p class="pg-runtime__title">运行时</p>
            <dl>
              <dt>适配器</dt>
              <dd class="pg-mono">{{ kit.adapter.name }}</dd>
              <dt>平台</dt>
              <dd>PC</dd>
              <dt>主色</dt>
              <dd>
                <span class="pg-swatch" :style="{ background: primary ?? '#2563eb' }" />
                <span class="pg-mono">{{ primary ?? '默认' }}</span>
              </dd>
            </dl>
          </section>
        </aside>

        <main class="pg-main" :data-adapter="kit.adapter.name">
          <DemoPage v-if="tab === 'fields'" />
          <QuickCrudPage v-else-if="tab === 'page'" />
          <DeptPage v-else-if="tab === 'dept'" />
          <StatsPage v-else-if="tab === 'stats'" />
          <UserListPage v-else-if="mobile" />
          <UserCrudPage v-else />
        </main>
      </div>

      <nav v-if="mobile" class="pg-tabbar" aria-label="演示页面">
        <a
          v-for="item in items"
          :key="item.tab"
          :href="`#${item.tab}`"
          :aria-current="tab === item.tab ? 'page' : undefined"
        >
          <PgIcon :name="item.icon" :size="22" />{{ item.short }}
        </a>
      </nav>
    </div>
  </component>
</template>

<style>
/* Playground chrome only; the components on the pages take their look from the adapter. */
body {
  margin: 0;
  background: #f5f7fa;
}

.pg {
  --pg-primary: var(--hs-color-primary, #2563eb);
  --pg-primary-weak: color-mix(in srgb, var(--pg-primary) 8%, #ffffff);
  --pg-text: #1f2937;
  --pg-text-2: #4b5563;
  --pg-muted: #6b7280;
  --pg-line: #e5e7eb;
  --pg-line-strong: #d1d5db;
  --pg-surface: #ffffff;
  --pg-danger: #b91c1c;
  --pg-mono: ui-monospace, sfmono-regular, menlo, consolas, monospace;

  min-height: 100vh;
  color: var(--pg-text);
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    'PingFang SC',
    'Hiragino Sans GB',
    'Microsoft YaHei',
    sans-serif;
  font-size: 14px;
  line-height: 1.5;
  background: #f5f7fa;
}

.pg-icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pg-mono,
.pg code {
  font-family: var(--pg-mono);
}

.pg a:focus-visible,
.pg button:focus-visible,
.pg summary:focus-visible {
  outline: 2px solid var(--pg-primary);
  outline-offset: 2px;
}

.pg-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  box-sizing: border-box;
  min-height: 56px;
  padding: 8px 20px;
  background: var(--pg-surface);
  border-bottom: 1px solid var(--pg-line);
}

.pg-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #111827;
  text-decoration: none;
}

.pg-brand__mark {
  width: 28px;
  height: 28px;
}

.pg-brand__mark rect {
  fill: var(--pg-primary);
}

.pg-brand__mark path {
  fill: none;
  stroke: #ffffff;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pg-brand__name {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.pg-brand__product {
  color: var(--pg-muted);
}

.pg-adapters {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  background: #f1f3f6;
  border-radius: 8px;
}

.pg-adapters a {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 14px;
  color: var(--pg-text-2);
  text-decoration: none;
  border-radius: 6px;
}

.pg-adapters a:hover {
  color: #111827;
}

.pg-adapters a[aria-current='page'] {
  color: #111827;
  font-weight: 500;
  background: var(--pg-surface);
  box-shadow: 0 1px 2px rgb(15 23 42 / 8%);
}

.pg-topbar__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.pg-topbar__link {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  color: var(--pg-primary);
  text-decoration: none;
}

.pg-chip {
  padding: 1px 8px;
  color: var(--pg-text-2);
  font-size: 12px;
  border: 1px solid var(--pg-line);
  border-radius: 4px;
}

.pg-body {
  display: flex;
  align-items: stretch;
  min-height: calc(100vh - 57px);
}

.pg-sidebar {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
  width: 232px;
  padding: 16px 12px;
  background: var(--pg-surface);
  border-right: 1px solid var(--pg-line);
}

.pg-nav {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pg-nav__group {
  margin: 12px 0 0;
  padding: 4px 10px;
  color: var(--pg-muted);
  font-size: 12px;
  font-weight: 500;
}

.pg-nav__group:first-child {
  margin-top: 0;
}

.pg-nav__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  color: #374151;
  text-decoration: none;
  border-radius: 6px;
}

.pg-nav__item:hover {
  background: #f3f4f6;
}

.pg-nav__item[aria-current='page'] {
  color: var(--pg-primary);
  font-weight: 500;
  background: var(--pg-primary-weak);
}

.pg-nav__external {
  margin-left: auto;
  color: var(--pg-muted);
}

.pg-runtime {
  margin-top: auto;
  padding: 12px;
  font-size: 12px;
  background: #f9fafb;
  border: 1px solid var(--pg-line);
  border-radius: 8px;
}

.pg-runtime__title {
  margin: 0 0 8px;
  color: #374151;
  font-weight: 500;
}

.pg-runtime dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  margin: 0;
  color: var(--pg-muted);
}

.pg-runtime dd {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  color: var(--pg-text);
}

.pg-swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.pg-main {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  padding: 24px 32px 48px;
}

.pg-main > * {
  max-width: 1160px;
}

/* Narrow windows on the PC adapters: the sidebar turns into a strip of tabs. */
@media (width < 900px) {
  .pg--pc .pg-body {
    flex-direction: column;
  }

  .pg--pc .pg-sidebar {
    width: auto;
    padding: 8px 12px;
    border-right: 0;
    border-bottom: 1px solid var(--pg-line);
  }

  .pg--pc .pg-nav {
    position: static;
    flex-direction: row;
    overflow-x: auto;
  }

  .pg--pc .pg-nav__item {
    flex: none;
  }

  .pg--pc .pg-nav__group,
  .pg--pc .pg-runtime,
  .pg-topbar__meta .pg-chip {
    display: none;
  }

  .pg-main {
    padding: 16px 16px 40px;
  }
}

.pg-page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.pg-page-header__crumb {
  margin: 0 0 6px;
  color: var(--pg-muted);
  font-size: 13px;
}

.pg-page-header__title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
}

.pg-page-header__description {
  margin: 6px 0 0;
  color: var(--pg-text-2);
}

.pg-apis {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.pg-apis code {
  padding: 2px 8px;
  color: #334155;
  font-size: 12px;
  background: #eef2f7;
  border-radius: 4px;
}

.pg-page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.pg-card {
  min-width: 0;
  background: var(--pg-surface);
  border: 1px solid var(--pg-line);
  border-radius: 8px;
}

.pg-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 12px 16px 12px 20px;
  border-bottom: 1px solid #eef0f3;
}

.pg-card__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.pg-card__meta {
  color: var(--pg-muted);
  font-size: 12px;
}

.pg-hint {
  margin: 0;
  color: var(--pg-muted);
  font-size: 13px;
}

.pg-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  height: 32px;
  padding: 0 14px;
  color: var(--pg-text);
  font: inherit;
  white-space: nowrap;
  background: var(--pg-surface);
  border: 1px solid var(--pg-line-strong);
  border-radius: 6px;
  cursor: pointer;
}

.pg-button:hover:not(:disabled) {
  border-color: #9ca3af;
}

.pg-button--primary {
  color: #ffffff;
  font-weight: 500;
  background: var(--pg-primary);
  border-color: var(--pg-primary);
}

.pg-button--primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--pg-primary) 88%, #000000);
  border-color: transparent;
}

.pg-button--danger {
  color: var(--pg-danger);
  border-color: #fca5a5;
}

.pg-button:disabled {
  color: #9ca3af;
  background: #f9fafb;
  border-color: var(--pg-line);
  cursor: not-allowed;
}

.pg-button--icon {
  width: 32px;
  padding: 0;
}

.pg-link {
  padding: 0;
  color: var(--pg-primary);
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.pg-link + .pg-link {
  margin-left: 12px;
}

.pg-link--danger {
  color: var(--pg-danger);
}

/* Two or three mutually exclusive options; the pressed one sits on a raised chip. */
.pg-segmented {
  display: inline-flex;
  padding: 3px;
  background: #e9ecf1;
  border-radius: 8px;
}

.pg-segmented button {
  padding: 4px 14px;
  color: var(--pg-text-2);
  font: inherit;
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}

.pg-segmented button[aria-pressed='true'] {
  color: #111827;
  font-weight: 500;
  background: var(--pg-surface);
  box-shadow: 0 1px 2px rgb(15 23 42 / 8%);
}

.pg-segmented--small {
  padding: 2px;
  font-size: 12px;
  border-radius: 6px;
}

.pg-segmented--small button {
  padding: 2px 10px;
  border-radius: 4px;
}

.pg-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #374151;
  cursor: pointer;
}

.pg-switch input {
  position: relative;
  width: 32px;
  height: 18px;
  margin: 0;
  background: var(--pg-line-strong);
  border-radius: 9px;
  cursor: pointer;
  transition: background 0.2s;
  appearance: none;
}

.pg-switch input::after {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  background: #ffffff;
  border-radius: 50%;
  box-shadow: 0 1px 2px rgb(15 23 42 / 20%);
  transition: transform 0.2s;
  content: '';
}

.pg-switch input:checked {
  background: var(--pg-primary);
}

.pg-switch input:checked::after {
  transform: translateX(14px);
}

@media (prefers-reduced-motion: reduce) {
  .pg-switch input,
  .pg-switch input::after {
    transition: none;
  }
}

/* Mobile: an app bar on top, the pages in a bottom tab bar. */
.pg--mobile .pg-topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  flex-wrap: nowrap;
  gap: 8px;
  min-height: 52px;
  padding: 0 4px 0 16px;
}

.pg--mobile .pg-brand__mark {
  width: 24px;
  height: 24px;
}

.pg--mobile .pg-brand__product {
  display: none;
}

.pg-switcher {
  position: relative;
  margin-left: auto;
}

.pg-switcher summary {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--pg-text-2);
  border-radius: 8px;
  cursor: pointer;
  list-style: none;
}

.pg-switcher summary::-webkit-details-marker {
  display: none;
}

.pg-switcher__menu {
  position: absolute;
  top: 46px;
  right: 4px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  min-width: 160px;
  padding: 6px;
  background: var(--pg-surface);
  border: 1px solid var(--pg-line);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgb(15 23 42 / 12%);
}

.pg-switcher__menu a {
  padding: 10px 12px;
  color: var(--pg-text);
  text-decoration: none;
  border-radius: 6px;
}

.pg-switcher__menu a[aria-current='page'] {
  color: var(--pg-primary);
  font-weight: 500;
  background: var(--pg-primary-weak);
}

.pg--mobile .pg-main {
  padding: 14px 12px calc(90px + env(safe-area-inset-bottom));
}

.pg--mobile .pg-page-header {
  flex-wrap: nowrap;
  align-items: center;
  margin-bottom: 12px;
  padding: 0 4px;
}

.pg--mobile .pg-page-header__crumb,
.pg--mobile .pg-page-header__description,
.pg--mobile .pg-apis {
  display: none;
}

.pg--mobile .pg-page-header__title {
  font-size: 18px;
}

.pg-tabbar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--pg-surface);
  border-top: 1px solid #eef0f3;
}

.pg-tabbar a {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 56px;
  color: var(--pg-muted);
  font-size: 11px;
  text-decoration: none;
}

.pg-tabbar a[aria-current='page'] {
  color: var(--pg-primary);
  font-weight: 500;
}
</style>
