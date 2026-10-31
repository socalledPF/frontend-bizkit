import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { kit } from '@/hotshoe'
import { useUserStore } from '@/stores/user'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    /** Menu group in the sidebar. */
    group?: string
    /** Permission needed to open the page, checked with `kit.can`. */
    permission?: string
    /** The menu entry a page outside the menu belongs to, e.g. a store's edit page. */
    menu?: string
    public?: boolean
  }
}

/** The admin pages, in menu order. */
export const pages: RouteRecordRaw[] = [
  {
    path: 'dashboard',
    name: 'dashboard',
    component: () => import('@/views/dashboard/DashboardView.vue'),
    meta: { title: '经营看板', group: '数据', permission: 'report:dashboard:view' }
  },
  {
    path: 'store/order',
    name: 'order',
    component: () => import('@/views/store/order/Page.vue'),
    meta: { title: '订单管理', group: '门店运营', permission: 'store:order:list' }
  },
  {
    path: 'store/shop',
    name: 'shop',
    component: () => import('@/views/store/shop/Page.vue'),
    meta: { title: '门店管理', group: '门店运营', permission: 'store:shop:list' }
  },
  {
    path: 'system/user',
    name: 'user',
    component: () => import('@/views/system/user/Page.vue'),
    meta: { title: '用户管理', group: '系统管理', permission: 'system:user:list' }
  }
]

/** The first page the current user may open. */
export function home() {
  const page = pages.find((item) => !item.meta?.permission || kit.can(item.meta.permission))
  return page ? { name: page.name! } : { name: 'forbidden' }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/login/LoginView.vue'),
      meta: { public: true, title: '登录' }
    },
    {
      path: '/',
      component: () => import('@/layout/AdminLayout.vue'),
      children: [
        // Resolved in the guard: a redirect would run before permissions have loaded.
        { path: '', name: 'home', component: { render: () => null } },
        ...pages,
        // The store pages of HsCrudPage's page mode; not in the menu.
        ...(
          [
            ['store/shop/new', 'shop-create', '新增门店', 'store:shop:add', false],
            ['store/shop/:shopId/edit', 'shop-edit', '编辑门店', 'store:shop:edit', false],
            ['store/shop/:shopId', 'shop-view', '门店详情', 'store:shop:query', true]
          ] as const
        ).map(([path, name, title, permission, readonly]) => ({
          path,
          name,
          component: () => import('@/views/store/shop/FormView.vue'),
          props: (route: { params: Record<string, unknown> }) => ({
            shopId: route.params.shopId,
            readonly
          }),
          meta: { title, permission, menu: 'shop' }
        })),
        {
          path: '403',
          name: 'forbidden',
          component: () => import('@/views/error/ForbiddenView.vue'),
          meta: { title: '无权访问' }
        }
      ]
    },
    {
      path: '/screen',
      name: 'screen',
      component: () => import('@/views/screen/OpsScreen.vue'),
      meta: { title: '运营大屏', permission: 'report:screen:view' }
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('@/views/error/NotFoundView.vue'),
      meta: { public: true, title: '页面不存在' }
    }
  ]
})

router.beforeEach(async (to) => {
  const store = useUserStore()
  if (to.name === 'login' && store.token) return { path: '/' }
  if (to.meta.public) return true
  if (!store.token) return { name: 'login', query: { redirect: to.fullPath } }
  if (!store.user) {
    try {
      await store.fetchInfo()
    } catch {
      store.reset()
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }
  if (to.name === 'home') return home()
  if (to.meta.permission && !kit.can(to.meta.permission)) return { name: 'forbidden' }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 连锁门店运营平台` : '连锁门店运营平台'
})
