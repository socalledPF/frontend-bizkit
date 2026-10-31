<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElAside,
  ElContainer,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElHeader,
  ElMain
} from 'element-plus'
import { kit } from '@/hotshoe'
import { pages } from '@/router'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

// Re-evaluated when the user's permissions change, e.g. after signing in as someone else.
const groups = computed(() => {
  const visible = pages.filter((page) => !page.meta?.permission || kit.can(page.meta.permission))
  return [...new Set(visible.map((page) => page.meta?.group))].map((group) => ({
    group,
    items: visible.filter((page) => page.meta?.group === group)
  }))
})
const canScreen = computed(() => kit.can('report:screen:view'))
const roleName = computed(() =>
  store.roles.includes('admin') ? '管理员' : store.roles.includes('manager') ? '店长' : '店员'
)

async function onCommand(command: string) {
  if (command === 'logout') {
    await store.logout()
    await router.push({ name: 'login' })
  }
}
</script>

<template>
  <ElContainer class="layout">
    <ElAside width="220px" class="layout__aside">
      <div class="layout__brand">
        <span class="layout__logo" aria-hidden="true">店</span>连锁门店运营平台
      </div>
      <!-- Plain links: Element Plus's grouped ElMenu breaks the menubar's ARIA structure. -->
      <nav aria-label="主菜单" class="layout__nav">
        <template v-for="item in groups" :key="item.group">
          <p class="layout__group">{{ item.group }}</p>
          <RouterLink
            v-for="page in item.items"
            :key="String(page.name)"
            :to="{ name: page.name! }"
            class="layout__link"
            :aria-current="(route.meta.menu ?? route.name) === page.name ? 'page' : undefined"
          >
            {{ page.meta?.title }}
          </RouterLink>
        </template>
      </nav>
      <a v-if="canScreen" class="layout__screen" href="/screen" target="_blank">打开运营大屏 ↗</a>
    </ElAside>
    <ElContainer>
      <ElHeader class="layout__header">
        <h1 class="layout__title">{{ route.meta.title }}</h1>
        <span v-if="store.user?.shopName" class="layout__scope">
          数据范围：{{ store.user.shopName }}
        </span>
        <ElDropdown trigger="click" @command="onCommand">
          <button type="button" class="layout__user">
            {{ store.user?.nickName }}<span class="layout__role">{{ roleName }}</span>
          </button>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="logout">退出登录</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </ElHeader>
      <ElMain class="layout__main">
        <RouterView />
      </ElMain>
    </ElContainer>
  </ElContainer>
</template>

<style scoped>
.layout {
  min-height: 100vh;
}

.layout__aside {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-right: 1px solid #e5e7eb;
}

.layout__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 56px;
  padding: 0 20px;
  font-weight: 600;
  border-bottom: 1px solid #f0f1f4;
}

.layout__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #ffffff;
  font-size: 14px;
  background: var(--el-color-primary);
  border-radius: 7px;
}

.layout__nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
}

.layout__group {
  margin: 12px 0 4px;
  padding: 0 10px;
  color: #6b7280;
  font-size: 12px;
}

.layout__link {
  padding: 9px 10px;
  color: #374151;
  font-size: 14px;
  text-decoration: none;
  border-radius: 6px;
}

.layout__link:hover {
  background: #f3f4f6;
}

.layout__link[aria-current='page'] {
  color: var(--el-color-primary);
  font-weight: 500;
  background: var(--el-color-primary-light-9);
}

.layout__screen {
  margin: 12px;
  padding: 10px 12px;
  color: var(--el-color-primary);
  font-size: 14px;
  text-decoration: none;
  background: var(--el-color-primary-light-9);
  border-radius: 6px;
}

.layout__header {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
}

.layout__title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.layout__scope {
  margin-left: auto;
  padding: 2px 10px;
  color: #92400e;
  font-size: 13px;
  background: #fef3c7;
  border-radius: 12px;
}

.layout__header > .el-dropdown {
  margin-left: auto;
}

.layout__scope + .el-dropdown {
  margin-left: 0;
}

.layout__user {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.layout__role {
  padding: 0 6px;
  color: #4b5563;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}

.layout__main {
  padding: 20px;
}
</style>
