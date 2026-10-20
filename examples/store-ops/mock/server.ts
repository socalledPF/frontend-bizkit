// A mock of the project's RuoYi backend, mounted on the dev server under /dev-api. It speaks real
// HTTP with RuoYi's conventions: AjaxResult `{ code, msg, data }`, TableDataInfo `{ rows, total }`,
// Bearer tokens, business errors as HTTP 200 with `code` 401/403/500, form-encoded exports and
// multipart uploads. Permissions and data scopes are enforced here, not trusted to the UI.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {
  createOrder,
  dicts,
  formatDay,
  formatTime,
  label,
  orders,
  seed,
  shops,
  users,
  type StoreOrder,
  type StoreShop,
  type SysUser
} from './data'
import { CITY, geoJson } from './geo'
import { openapi } from './openapi'

type Body = Record<string, unknown>
interface Context {
  req: IncomingMessage
  res: ServerResponse
  query: URLSearchParams
  params: Record<string, string>
  body: Body
  files: Array<{ field: string; name: string; type: string; data: Buffer }>
  user?: SysUser
}
type Handler = (context: Context) => unknown | Promise<unknown>

const permissionsByRole: Record<SysUser['roleKey'], string[]> = {
  admin: ['*:*:*'],
  manager: [
    'store:shop:list',
    'store:shop:query',
    'store:order:list',
    'store:order:query',
    'store:order:ship',
    'store:order:export',
    'report:dashboard:view'
  ],
  staff: ['store:order:list', 'store:order:query']
}

const ok = (extra: Body = {}) => ({ code: 200, msg: '操作成功', ...extra })
const fail = (code: number, msg: string) => ({ code, msg })
/** RuoYi's PageDomain: `orderByColumn` names a property, `isAsc` is `asc` / `desc`. */
function sorted<T>(rows: T[], query: URLSearchParams) {
  const column = query.get('orderByColumn') as keyof T | null
  if (!column) return rows
  const direction = /^desc/.test(query.get('isAsc') ?? '') ? -1 : 1
  return [...rows].sort((a, b) => {
    const [left, right] = [a[column] ?? '', b[column] ?? '']
    return (left < right ? -1 : left > right ? 1 : 0) * direction
  })
}
const table = <T>(rows: T[], query: URLSearchParams) => {
  const pageNum = Number(query.get('pageNum') ?? 1)
  const pageSize = Number(query.get('pageSize') ?? 10)
  return {
    code: 200,
    msg: '查询成功',
    rows: sorted(rows, query).slice((pageNum - 1) * pageSize, pageNum * pageSize),
    total: rows.length
  }
}
class BusinessError extends Error {
  constructor(
    readonly code: number,
    message: string
  ) {
    super(message)
  }
}
const deny = () => new BusinessError(403, '没有权限，请联系管理员授权')

function can(user: SysUser | undefined, permission: string) {
  const granted = user ? permissionsByRole[user.roleKey] : []
  return granted.includes('*:*:*') || granted.includes(permission)
}
function need(context: Context, permission: string) {
  if (!can(context.user, permission)) throw deny()
}
/** Managers see only their own store; everyone else sees all of them. */
const scope = (context: Context) =>
  context.user?.roleKey === 'manager' ? context.user.shopId : undefined

const tokens = new Map<string, number>()
const files = new Map<string, { type: string; data: Buffer }>()

// --- request parsing -------------------------------------------------------------------------

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}

function parseMultipart(data: Buffer, boundary: string) {
  const fields: Body = {}
  const parts: Context['files'] = []
  const text = data.toString('latin1')
  for (const part of text.split(`--${boundary}`)) {
    const [head, ...rest] = part.split('\r\n\r\n')
    const name = /name="([^"]*)"/.exec(head)?.[1]
    if (!name) continue
    const content = rest.join('\r\n\r\n').replace(/\r\n$/, '')
    const fileName = /filename="([^"]*)"/.exec(head)?.[1]
    if (fileName === undefined) fields[name] = Buffer.from(content, 'latin1').toString('utf8')
    else
      parts.push({
        field: name,
        name: Buffer.from(fileName, 'latin1').toString('utf8'),
        type: /Content-Type: (.*)/i.exec(head)?.[1]?.trim() ?? 'application/octet-stream',
        data: Buffer.from(content, 'latin1')
      })
  }
  return { fields, parts }
}

async function parseRequest(req: IncomingMessage) {
  const type = req.headers['content-type'] ?? ''
  const raw = req.method === 'GET' || req.method === 'HEAD' ? Buffer.alloc(0) : await readBody(req)
  if (type.includes('application/json') && raw.length)
    return { body: JSON.parse(raw.toString()), files: [] }
  if (type.includes('application/x-www-form-urlencoded'))
    return { body: Object.fromEntries(new URLSearchParams(raw.toString())), files: [] }
  const boundary = /boundary=(.+)$/.exec(type)?.[1]
  if (boundary) {
    const { fields, parts } = parseMultipart(raw, boundary)
    return { body: fields, files: parts }
  }
  return { body: {}, files: [] }
}

// --- filtering helpers -----------------------------------------------------------------------

/** Reads a filter from the query string or a form-encoded export body. */
const value = (context: Context, key: string) =>
  (context.query.get(key) ?? (context.body[key] as string | undefined) ?? '').trim()
const like = (source: string, keyword: string) => !keyword || source.includes(keyword)
const same = (source: unknown, expected: string) => !expected || String(source) === expected
function inRange(time: string, context: Context) {
  const begin = value(context, 'params[beginTime]')
  const end = value(context, 'params[endTime]')
  return (!begin || time.slice(0, 10) >= begin) && (!end || time.slice(0, 10) <= end.slice(0, 10))
}

function csv(header: string[], rows: unknown[][]) {
  const cell = (item: unknown) => {
    const text = String(item ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\n')}\n`
}
function sendFile(context: Context, name: string, content: string) {
  context.res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`
  })
  context.res.end(content)
  return undefined
}

const publicUser = ({ password: _password, ...user }: SysUser) => ({
  ...user,
  admin: user.roleKey === 'admin',
  shopName: shops.find((shop) => shop.shopId === user.shopId)?.shopName
})

// --- domain ----------------------------------------------------------------------------------

function filterUsers(context: Context) {
  return users.filter(
    (user) =>
      like(user.userName, value(context, 'userName')) &&
      like(user.nickName, value(context, 'nickName')) &&
      like(user.phonenumber, value(context, 'phonenumber')) &&
      same(user.status, value(context, 'status')) &&
      inRange(user.createTime, context)
  )
}

function filterShops(context: Context) {
  const own = scope(context)
  return shops.filter(
    (shop) =>
      (own === undefined || shop.shopId === own) &&
      like(shop.shopName, value(context, 'shopName')) &&
      like(shop.shopCode, value(context, 'shopCode')) &&
      same(shop.region, value(context, 'region')) &&
      same(shop.status, value(context, 'status'))
  )
}

function filterOrders(context: Context, period?: number) {
  const own = scope(context)
  const since = period ? formatDay(new Date(Date.now() - (period - 1) * 86_400_000)) : ''
  return orders.filter(
    (order) =>
      (own === undefined || order.shopId === own) &&
      (!since || order.createTime >= since) &&
      like(order.orderNo, value(context, 'orderNo')) &&
      like(order.customerPhone, value(context, 'customerPhone')) &&
      same(order.shopId, value(context, 'shopId')) &&
      same(order.channel, value(context, 'channel')) &&
      same(order.status, value(context, 'status')) &&
      inRange(order.createTime, context)
  )
}

const listOrder = ({ items: _items, ...order }: StoreOrder) => order
const paid = (order: StoreOrder) => order.status !== '0' && order.status !== '4'

function withManager(shop: Partial<StoreShop>) {
  const manager = users.find((user) => user.userId === Number(shop.managerId))
  return { ...shop, managerName: manager?.nickName }
}

function periodOf(context: Context) {
  return value(context, 'period') === '30d' ? 30 : 7
}

function report(context: Context) {
  need(context, 'report:dashboard:view')
  const days = periodOf(context)
  const current = filterOrders(context, days)
  const before = filterOrders(context, days * 2).filter((order) => !current.includes(order))
  return { days, current, before }
}

const sum = (items: StoreOrder[]) =>
  items.filter(paid).reduce((total, order) => total + order.amount, 0)

// --- routes ----------------------------------------------------------------------------------

const routes: Array<[method: string, path: string, handler: Handler, isPublic?: boolean]> = [
  ['GET', '/captchaImage', () => ok({ captchaEnabled: false }), true],
  ['GET', '/v3/api-docs', () => openapi, true],
  [
    'POST',
    '/login',
    ({ body }) => {
      const user = users.find((item) => item.userName === body.username)
      if (!user || user.password !== body.password) return fail(500, '用户不存在/密码错误')
      if (user.status === '1') return fail(500, '对不起，您的账号已停用')
      const token = `${user.userName}.${Math.random().toString(36).slice(2)}`
      tokens.set(token, user.userId)
      return ok({ token })
    },
    true
  ],
  [
    'POST',
    '/logout',
    ({ req }) => {
      tokens.delete(String(req.headers.authorization ?? '').replace(/^Bearer /, ''))
      return ok({ msg: '退出成功' })
    },
    true
  ],
  [
    'GET',
    '/getInfo',
    ({ user }) =>
      ok({
        user: publicUser(user!),
        roles: [user!.roleKey],
        permissions: permissionsByRole[user!.roleKey]
      })
  ],
  ['GET', '/system/dict/data/type/:type', ({ params }) => ok({ data: dicts[params.type] ?? [] })],
  [
    'POST',
    '/common/upload',
    ({ files: [file] }) => {
      if (!file) return fail(500, '上传文件不能为空')
      if (file.data.length > 2 * 1024 * 1024) return fail(500, '上传文件大小不能超过 2MB')
      const id = Math.random().toString(36).slice(2, 10)
      const fileName = `/profile/upload/${formatDay(new Date()).replace(/-/g, '/')}/${id}_${file.name}`
      files.set(fileName, { type: file.type, data: file.data })
      return ok({
        url: `/dev-api${fileName}`,
        fileName,
        newFileName: `${id}_${file.name}`,
        originalFilename: file.name
      })
    }
  ],

  // System › users
  [
    'GET',
    '/system/user/list',
    (context) => {
      need(context, 'system:user:list')
      return table(filterUsers(context).map(publicUser), context.query)
    }
  ],
  [
    'GET',
    '/system/user/:id',
    (context) => {
      need(context, 'system:user:query')
      const user = users.find((item) => item.userId === Number(context.params.id))
      return user ? ok({ data: publicUser(user) }) : fail(500, '用户不存在')
    }
  ],
  [
    'POST',
    '/system/user',
    (context) => {
      need(context, 'system:user:add')
      const body = context.body as Partial<SysUser>
      if (users.some((user) => user.userName === body.userName))
        return fail(500, `新增用户'${body.userName}'失败，登录账号已存在`)
      if (!body.password || body.password.length < 5 || body.password.length > 20)
        return fail(500, '用户密码长度必须介于 5 和 20 之间')
      users.push({
        ...(body as SysUser),
        userId: Math.max(...users.map((user) => user.userId)) + 1,
        roleKey: 'staff',
        status: body.status ?? '0',
        createTime: formatTime(new Date())
      })
      return ok()
    }
  ],
  [
    'PUT',
    '/system/user',
    (context) => {
      need(context, 'system:user:edit')
      const body = context.body as Partial<SysUser>
      const user = users.find((item) => item.userId === Number(body.userId))
      if (!user) return fail(500, '用户不存在')
      if (user.roleKey === 'admin') return fail(500, '不允许操作超级管理员用户')
      Object.assign(user, { ...body, password: user.password, roleKey: user.roleKey })
      return ok()
    }
  ],
  [
    'DELETE',
    '/system/user/:ids',
    (context) => {
      need(context, 'system:user:remove')
      const ids = context.params.ids.split(',').map(Number)
      if (ids.includes(1)) return fail(500, '不允许操作超级管理员用户')
      if (ids.includes(context.user!.userId)) return fail(500, '当前用户不能删除')
      for (const id of ids)
        users.splice(
          users.findIndex((user) => user.userId === id),
          1
        )
      return ok()
    }
  ],
  [
    'PUT',
    '/system/user/resetPwd',
    (context) => {
      need(context, 'system:user:resetPwd')
      const user = users.find((item) => item.userId === Number(context.body.userId))
      if (!user) return fail(500, '用户不存在')
      user.password = String(context.body.password)
      return ok()
    }
  ],
  [
    'PUT',
    '/system/user/changeStatus',
    (context) => {
      need(context, 'system:user:edit')
      const user = users.find((item) => item.userId === Number(context.body.userId))
      if (!user) return fail(500, '用户不存在')
      if (user.roleKey === 'admin') return fail(500, '不允许操作超级管理员用户')
      user.status = String(context.body.status)
      return ok()
    }
  ],
  [
    'POST',
    '/system/user/export',
    (context) => {
      need(context, 'system:user:export')
      return sendFile(
        context,
        '用户数据.csv',
        csv(
          ['用户编号', '用户账号', '用户昵称', '手机号码', '状态', '创建时间'],
          filterUsers(context).map((user) => [
            user.userId,
            user.userName,
            user.nickName,
            user.phonenumber,
            label('sys_normal_disable', user.status),
            user.createTime
          ])
        )
      )
    }
  ],
  [
    'POST',
    '/system/user/importTemplate',
    (context) => sendFile(context, '用户模板.csv', csv(['用户账号', '用户昵称', '手机号码'], []))
  ],
  [
    'POST',
    '/system/user/importData',
    (context) => {
      need(context, 'system:user:import')
      const [file] = context.files
      if (!file) return fail(500, '导入用户数据不能为空！')
      const update = context.body.updateSupport === 'true'
      const lines = file.data
        .toString('utf8')
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .slice(1)
      const report: string[] = []
      let failed = 0
      for (const line of lines.filter(Boolean)) {
        const [userName, nickName, phonenumber] = line.split(',').map((cell) => cell.trim())
        const existing = users.find((user) => user.userName === userName)
        if (!userName || !nickName) {
          failed += 1
          report.push(
            `<br/>${report.length + 1}、账号 ${userName || '(空)'} 导入失败：账号与昵称不能为空`
          )
        } else if (existing && !update) {
          failed += 1
          report.push(`<br/>${report.length + 1}、账号 ${userName} 已存在`)
        } else {
          if (existing) Object.assign(existing, { nickName, phonenumber })
          else
            users.push({
              userId: Math.max(...users.map((user) => user.userId)) + 1,
              userName,
              nickName,
              phonenumber: phonenumber ?? '',
              email: '',
              sex: '2',
              status: '0',
              roleKey: 'staff',
              createTime: formatTime(new Date()),
              password: '123456'
            })
          report.push(`<br/>${report.length + 1}、账号 ${userName} 导入成功`)
        }
      }
      return failed
        ? fail(500, `很抱歉，导入失败！共 ${failed} 条数据格式不正确，错误如下：${report.join('')}`)
        : ok({
            msg: `恭喜您，数据已全部导入成功！共 ${report.length} 条，数据如下：${report.join('')}`
          })
    }
  ],

  // Stores
  [
    'GET',
    '/store/shop/list',
    (context) => {
      need(context, 'store:shop:list')
      return table(filterShops(context), context.query)
    }
  ],
  [
    'GET',
    '/store/shop/listAll',
    (context) => {
      if (!can(context.user, 'store:shop:list') && !can(context.user, 'store:order:list'))
        throw deny()
      const own = scope(context)
      return ok({
        data: shops
          .filter((shop) => own === undefined || shop.shopId === own)
          .map(({ shopId, shopName, region, status }) => ({ shopId, shopName, region, status }))
      })
    }
  ],
  [
    'GET',
    '/store/shop/:id',
    (context) => {
      need(context, 'store:shop:query')
      const shop = filterShops(context).find((item) => item.shopId === Number(context.params.id))
      return shop ? ok({ data: shop }) : fail(500, '门店不存在或无权访问')
    }
  ],
  [
    'POST',
    '/store/shop',
    (context) => {
      need(context, 'store:shop:add')
      const body = context.body as Partial<StoreShop>
      if (shops.some((shop) => shop.shopCode === body.shopCode))
        return fail(500, `新增门店'${body.shopName}'失败，门店编码已存在`)
      shops.push({
        ...(withManager(body) as StoreShop),
        shopId: Math.max(...shops.map((shop) => shop.shopId)) + 1,
        createTime: formatTime(new Date())
      })
      return ok()
    }
  ],
  [
    'PUT',
    '/store/shop',
    (context) => {
      need(context, 'store:shop:edit')
      const body = context.body as Partial<StoreShop>
      const shop = shops.find((item) => item.shopId === Number(body.shopId))
      if (!shop) return fail(500, '门店不存在')
      Object.assign(shop, withManager(body))
      return ok()
    }
  ],
  [
    'DELETE',
    '/store/shop/:ids',
    (context) => {
      need(context, 'store:shop:remove')
      const ids = context.params.ids.split(',').map(Number)
      const busy = shops.find(
        (shop) => ids.includes(shop.shopId) && orders.some((order) => order.shopId === shop.shopId)
      )
      if (busy) return fail(500, `门店'${busy.shopName}'存在订单，不允许删除`)
      for (const id of ids)
        shops.splice(
          shops.findIndex((shop) => shop.shopId === id),
          1
        )
      return ok()
    }
  ],
  [
    'POST',
    '/store/shop/export',
    (context) => {
      need(context, 'store:shop:export')
      return sendFile(
        context,
        '门店数据.csv',
        csv(
          [
            '门店编码',
            '门店名称',
            '所属区域',
            '营业状态',
            '店长',
            '联系电话',
            '门店地址',
            '开业日期'
          ],
          filterShops(context).map((shop) => [
            shop.shopCode,
            shop.shopName,
            label('store_region', shop.region),
            label('store_status', shop.status),
            shop.managerName,
            shop.phone,
            shop.address,
            shop.openDate
          ])
        )
      )
    }
  ],

  // Orders
  [
    'GET',
    '/store/order/list',
    (context) => {
      need(context, 'store:order:list')
      return table(filterOrders(context).map(listOrder), context.query)
    }
  ],
  [
    'GET',
    '/store/order/:id',
    (context) => {
      need(context, 'store:order:query')
      const order = filterOrders(context).find((item) => item.orderId === Number(context.params.id))
      return order ? ok({ data: order }) : fail(500, '订单不存在或无权访问')
    }
  ],
  [
    'PUT',
    '/store/order/ship/:ids',
    (context) => {
      need(context, 'store:order:ship')
      const ids = context.params.ids.split(',').map(Number)
      const targets = filterOrders(context).filter((order) => ids.includes(order.orderId))
      const wrong = targets.find((order) => order.status !== '1')
      if (wrong) return fail(500, `订单 ${wrong.orderNo} 不是待发货状态`)
      for (const order of targets)
        Object.assign(order, { status: '2', shipTime: formatTime(new Date()) })
      return ok({ msg: `已发货 ${targets.length} 单` })
    }
  ],
  [
    'POST',
    '/store/order/export',
    (context) => {
      need(context, 'store:order:export')
      return sendFile(
        context,
        '订单数据.csv',
        csv(
          ['订单号', '门店', '渠道', '状态', '金额', '客户', '下单时间'],
          filterOrders(context).map((order) => [
            order.orderNo,
            order.shopName,
            label('order_channel', order.channel),
            label('order_status', order.status),
            order.amount.toFixed(2),
            order.customerName,
            order.createTime
          ])
        )
      )
    }
  ],

  // Reports
  [
    'GET',
    '/report/overview',
    (context) => {
      const { days, current, before } = report(context)
      const daily = (pickValue: (items: StoreOrder[]) => number) =>
        Array.from({ length: days }, (_, index) => {
          const day = formatDay(new Date(Date.now() - (days - 1 - index) * 86_400_000))
          return pickValue(current.filter((order) => order.createTime.startsWith(day)))
        })
      const refunds = (items: StoreOrder[]) =>
        items.length ? items.filter((order) => order.status === '4').length / items.length : 0
      const customers = (items: StoreOrder[]) =>
        new Set(items.map((order) => order.customerPhone)).size
      return ok({
        data: {
          revenue: {
            value: sum(current),
            previous: sum(before),
            target: 10_000 * days,
            trend: daily(sum)
          },
          orders: {
            value: current.length,
            previous: before.length,
            trend: daily((items) => items.length)
          },
          customers: {
            value: customers(current),
            previous: customers(before),
            trend: daily(customers)
          },
          refundRate: { value: refunds(current), previous: refunds(before), trend: daily(refunds) }
        }
      })
    }
  ],
  [
    'GET',
    '/report/trend',
    (context) => {
      const { days, current } = report(context)
      return ok({
        data: Array.from({ length: days }, (_, index) => {
          const day = formatDay(new Date(Date.now() - (days - 1 - index) * 86_400_000))
          const items = current.filter((order) => order.createTime.startsWith(day))
          return { day: day.slice(5), placed: items.length, paid: items.filter(paid).length }
        })
      })
    }
  ],
  [
    'GET',
    '/report/shop-rank',
    (context) => {
      const { current } = report(context)
      const own = scope(context)
      return ok({
        data: shops
          .filter((shop) => own === undefined || shop.shopId === own)
          .map((shop) => ({
            name: shop.shopName,
            value: sum(current.filter((order) => order.shopId === shop.shopId))
          }))
      })
    }
  ],
  [
    'GET',
    '/report/channel',
    (context) => {
      const { current } = report(context)
      return ok({
        data: dicts.order_channel.map((item) => ({
          name: item.dictLabel,
          value: current.filter((order) => order.channel === item.dictValue).length
        }))
      })
    }
  ]
]

// --- the operations screen's live feed ---------------------------------------------------------

function screenSnapshot() {
  const today = formatDay(new Date())
  const todays = orders.filter((order) => order.createTime.startsWith(today))
  const yesterday = formatDay(new Date(Date.now() - 86_400_000))
  const clock = formatTime(new Date()).slice(11)
  const sameTimeYesterday = orders.filter(
    (order) => order.createTime.startsWith(yesterday) && order.createTime.slice(11) <= clock
  )
  const hours = Array.from({ length: 24 }, (_, index) => {
    const at = new Date(Date.now() - (23 - index) * 3_600_000)
    const prefix = formatTime(at).slice(0, 13)
    const items = orders.filter((order) => order.createTime.startsWith(prefix))
    return { hour: `${prefix.slice(11)}:00`, placed: items.length, paid: items.filter(paid).length }
  })
  return {
    kpi: {
      orders: todays.length,
      revenue: sum(todays),
      revenueYesterday: sum(sameTimeYesterday),
      openShops: shops.filter((shop) => shop.status === '0').length,
      shops: shops.length,
      pending: orders.filter((order) => order.status === '1').length
    },
    regions: dicts.store_region.map((region) => ({
      name: region.dictLabel,
      value: sum(todays.filter((order) => order.region === region.dictValue))
    })),
    shops: shops.map((shop) => ({
      name: shop.shopName,
      region: label('store_region', shop.region),
      coord: [shop.longitude, shop.latitude],
      value: sum(todays.filter((order) => order.shopId === shop.shopId))
    })),
    orders: orders.slice(0, 12).map((order) => ({
      id: order.orderId,
      time: order.createTime.slice(11),
      shop: order.shopName,
      region: label('store_region', order.region),
      channel: label('order_channel', order.channel),
      amount: order.amount
    })),
    trend: hours
  }
}

function stream(context: Context) {
  if (!can(context.user, 'report:screen:view')) throw deny()
  const { req, res } = context
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  })
  const push = () => {
    for (const [topic, data] of Object.entries(screenSnapshot()))
      res.write(`data: ${JSON.stringify({ topic, data })}\n\n`)
  }
  push()
  const interval = Number(context.query.get('interval')) || 3000
  const timer = setInterval(() => {
    // New orders keep arriving while the screen is open; the admin pages see them too.
    if (Math.random() < 0.7) orders.unshift(createOrder(new Date()))
    push()
  }, interval)
  req.on('close', () => clearInterval(timer))
  return undefined
}

// --- wiring ----------------------------------------------------------------------------------

function match(pattern: string, path: string) {
  const names: string[] = []
  const regex = new RegExp(
    `^${pattern.replace(/:(\w+)/g, (_, name: string) => {
      names.push(name)
      return '([^/]+)'
    })}$`
  )
  const found = regex.exec(path)
  return (
    found &&
    Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(found[index + 1])]))
  )
}

const delay = () => new Promise((resolve) => setTimeout(resolve, 80 + Math.random() * 160))

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://mock')
  const path = url.pathname
  const send = (payload: unknown) => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(payload))
  }

  const stored = files.get(path)
  if (stored) {
    res.writeHead(200, { 'Content-Type': stored.type })
    res.end(stored.data)
    return
  }

  const { body, files: parts } = await parseRequest(req)
  const token =
    String(req.headers.authorization ?? '').replace(/^Bearer /, '') ||
    url.searchParams.get('token') ||
    ''
  const userId = tokens.get(token)
  const context: Context = {
    req,
    res,
    query: url.searchParams,
    params: {},
    body,
    files: parts,
    user: users.find((user) => user.userId === userId)
  }

  // Test hooks: expire every session, or restore the seeded records.
  if (path === '/__mock/expire') {
    tokens.clear()
    return send(ok())
  }
  if (path === '/__mock/reset') {
    seed()
    tokens.clear()
    return send(ok())
  }
  if (path === '/screen/stream') {
    if (!context.user) return send(fail(401, '认证失败，无法访问系统资源'))
    try {
      return stream(context)
    } catch (error) {
      return send(fail((error as BusinessError).code, (error as Error).message))
    }
  }

  for (const [method, pattern, handler, isPublic] of routes) {
    if (method !== req.method) continue
    const params = match(pattern, path)
    if (!params) continue
    await delay()
    if (!isPublic && !context.user)
      return send(fail(401, `请求访问：${path}，认证失败，无法访问系统资源`))
    try {
      const result = await handler({ ...context, params })
      if (result !== undefined) send(result)
    } catch (error) {
      if (error instanceof BusinessError) send(fail(error.code, error.message))
      else send(fail(500, (error as Error).message))
    }
    return
  }
  send(fail(404, `请求地址'${path}'不存在`))
}

/** Mounts the mock backend at /dev-api and the city's map files at /maps. */
export function mockBackend(): Plugin {
  return {
    name: 'store-ops-mock-backend',
    configureServer(server) {
      server.middlewares.use('/dev-api', (req, res) => void handle(req, res))
      server.middlewares.use('/maps', (req, res) => {
        const name = decodeURIComponent((req.url ?? '').replace(/^\//, '').replace(/\.json$/, ''))
        const map = geoJson(name || CITY)
        // A real 404 for maps that do not exist, rather than the SPA's index.html.
        res.writeHead(map ? 200 : 404, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify(map ?? { msg: 'not found' }))
      })
    }
  }
}
