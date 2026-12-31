import { describe, expect, it } from 'vitest'
import { toMenu, toRoutes, type MenuNode } from '../templates/admin/src/router/menu'

// The shapes RuoYi 3.9's SysMenuServiceImpl.buildMenus returns.
const nodes: MenuNode[] = [
  {
    name: 'System',
    path: '/system',
    hidden: false,
    component: 'Layout',
    meta: { title: '系统管理' },
    children: [
      { name: 'User', path: 'user', component: 'system/user/index', meta: { title: '用户管理' } },
      {
        name: 'Log',
        path: 'log',
        component: 'ParentView',
        meta: { title: '日志管理' },
        children: [
          {
            name: 'Operlog',
            path: 'operlog',
            component: 'monitor/operlog/index',
            query: '{"type":"1"}',
            meta: { title: '操作日志' }
          }
        ]
      },
      {
        name: 'Secret',
        path: 'secret/:id',
        hidden: true,
        component: 'system/secret/index',
        meta: { title: '详情' }
      }
    ]
  },
  // A page at the top level comes wrapped in a node without `meta`.
  {
    path: '/',
    component: 'Layout',
    meta: null,
    children: [{ name: 'User', path: 'notice', component: 'notice/index', meta: { title: '公告' } }]
  },
  // A web page shown inside the layout, and one that opens in a new tab.
  {
    path: '/',
    component: 'Layout',
    meta: { title: '文档' },
    children: [
      {
        path: 'docs/example/com',
        component: 'InnerLink',
        meta: { title: '文档', link: 'https://docs.example.com' }
      }
    ]
  },
  { path: 'https://example.com', component: 'Layout', meta: { title: '官网' } },
  { path: '/empty', component: 'Layout', meta: { title: '空目录' } }
]

const page = () => Promise.resolve({})
const missing = { name: 'Missing' }
const frame = { name: 'Frame' }
const views = {
  page: (component: string) => (component === 'system/user/index' ? page : undefined),
  missing,
  frame
}

describe('toRoutes', () => {
  it('flattens the menus into full paths with a page for each', () => {
    const routes = toRoutes(nodes, views)

    expect(routes.map(({ path }) => path)).toEqual([
      '/system/user',
      '/system/log/operlog',
      '/system/secret/:id',
      '/notice',
      '/docs/example/com'
    ])
    expect(routes[0]).toMatchObject({ component: page, meta: { title: '用户管理' } })
    expect(routes[1]).toMatchObject({
      component: missing,
      props: { view: 'monitor/operlog/index' }
    })
    expect(routes[4]).toMatchObject({
      component: frame,
      props: { url: 'https://docs.example.com' }
    })
  })

  it('gives every route its own name even though RuoYi repeats them', () => {
    const names = toRoutes(nodes, views).map(({ name }) => name)

    expect(new Set(names).size).toBe(names.length)
  })
})

describe('toMenu', () => {
  it('keeps the visible entries and drops wrappers, hidden pages and empty directories', () => {
    const outline = (items = toMenu(nodes)): unknown[] =>
      items.map(({ title, path, children }) =>
        children.length ? [title, outline(children)] : `${title} ${path}`
      )

    expect(outline()).toEqual([
      ['系统管理', ['用户管理 /system/user', ['日志管理', ['操作日志 /system/log/operlog']]]],
      '公告 /notice',
      ['文档', ['文档 /docs/example/com']],
      '官网 https://example.com'
    ])
  })

  it('reads the query, ignoring one that is not JSON', () => {
    const node = (query: string): MenuNode[] => [
      { path: '/a', component: 'a/index', query, meta: { title: 'A' } }
    ]

    expect(toMenu(node('{"type":"1"}'))[0].query).toEqual({ type: '1' })
    expect(toMenu(node('{type:1'))[0].query).toBeUndefined()
    expect(toMenu(nodes).at(-1)).toMatchObject({ external: true })
  })
})
