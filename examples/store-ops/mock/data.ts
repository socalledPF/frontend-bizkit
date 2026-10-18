// In-memory data for the mock RuoYi backend. Seeded, so every run starts from the same records;
// times are relative to when the dev server started, so dashboards always show "recent" data.

export interface DictRecord {
  dictLabel: string
  dictValue: string
  listClass: string
  status: string
}

export interface SysUser {
  userId: number
  userName: string
  nickName: string
  phonenumber: string
  email: string
  sex: string
  status: string
  /** Store a manager runs; scopes their data. */
  shopId?: number
  roleKey: 'admin' | 'manager' | 'staff'
  remark?: string
  createTime: string
  password: string
}

export interface StoreShop {
  shopId: number
  shopCode: string
  shopName: string
  region: string
  status: string
  managerId?: number
  managerName?: string
  phone: string
  address: string
  openDate: string
  /** Map coordinates in the demo city's GeoJSON. */
  longitude: number
  latitude: number
  photo?: string
  remark?: string
  createTime: string
}

export interface OrderItem {
  itemId: number
  productName: string
  sku: string
  price: number
  quantity: number
}

export interface StoreOrder {
  orderId: number
  orderNo: string
  shopId: number
  shopName: string
  region: string
  channel: string
  status: string
  amount: number
  customerName: string
  customerPhone: string
  createTime: string
  payTime?: string
  shipTime?: string
  remark?: string
  items: OrderItem[]
}

export const dicts: Record<string, DictRecord[]> = {}
const dict = (type: string, entries: Array<[string, string, string?]>) =>
  (dicts[type] = entries.map(([dictValue, dictLabel, listClass = 'default']) => ({
    dictLabel,
    dictValue,
    listClass,
    status: '0'
  })))

dict('sys_normal_disable', [
  ['0', '正常', 'primary'],
  ['1', '停用', 'danger']
])
dict('sys_user_sex', [
  ['0', '男'],
  ['1', '女'],
  ['2', '未知']
])
dict('store_region', [
  ['north', '北区'],
  ['east', '东区'],
  ['south', '南区'],
  ['west', '西区'],
  ['center', '中心区'],
  ['harbor', '港区']
])
dict('store_status', [
  ['0', '营业中', 'success'],
  ['1', '装修中', 'warning'],
  ['2', '已闭店', 'info']
])
dict('order_status', [
  ['0', '待支付', 'warning'],
  ['1', '待发货', 'primary'],
  ['2', '已发货', 'info'],
  ['3', '已完成', 'success'],
  ['4', '已取消', 'danger']
])
dict('order_channel', [
  ['mall', '自营商城'],
  ['mini', '小程序'],
  ['live', '直播'],
  ['dist', '分销'],
  ['store', '门店']
])

export const label = (type: string, value: string) =>
  dicts[type]?.find((item) => item.dictValue === value)?.dictLabel ?? value

let state = 20261018
const random = () => (state = (state * 16807) % 2147483647) / 2147483647
const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]

const pad = (value: number) => String(value).padStart(2, '0')
export function formatTime(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
export const formatDay = (date: Date) => formatTime(date).slice(0, 10)

let started = Date.now()
const daysAgo = (days: number) => new Date(started - days * 86_400_000)

const surnames = ['张', '王', '李', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙']
const given = ['伟', '芳', '娜', '敏', '静', '磊', '洋', '勇', '婷', '强', '军', '杰', '涛', '霞']
const personName = () => pick(surnames) + pick(given) + (random() > 0.5 ? pick(given) : '')
const phone = () =>
  `1${pick(['3', '5', '7', '8', '9'])}${String(Math.floor(random() * 1e9)).padStart(9, '0')}`

export const users: SysUser[] = []

function seedUsers() {
  users.splice(
    0,
    users.length,
    {
      userId: 1,
      userName: 'admin',
      nickName: '系统管理员',
      phonenumber: '15888888888',
      email: 'admin@store-ops.test',
      sex: '0',
      status: '0',
      roleKey: 'admin',
      remark: '管理员',
      createTime: formatTime(daysAgo(400)),
      password: 'admin123'
    },
    {
      userId: 2,
      userName: 'zhangsan',
      nickName: '张三',
      phonenumber: '15666666666',
      email: 'zhangsan@store-ops.test',
      sex: '0',
      status: '0',
      shopId: 1,
      roleKey: 'manager',
      remark: '旗舰店店长',
      createTime: formatTime(daysAgo(300)),
      password: '123456'
    }
  )
  for (let index = 3; index <= 26; index++) {
    const name = personName()
    users.push({
      userId: index,
      userName: `user${String(index).padStart(3, '0')}`,
      nickName: name,
      phonenumber: phone(),
      email: `user${index}@store-ops.test`,
      sex: pick(['0', '1']),
      status: index % 9 === 0 ? '1' : '0',
      roleKey: index <= 12 ? 'manager' : 'staff',
      createTime: formatTime(daysAgo(Math.floor(random() * 300))),
      password: '123456'
    })
  }
}

const regionPoints: Record<string, Array<[number, number]>> = {
  north: [
    [200, 120],
    [330, 150],
    [420, 110]
  ],
  east: [
    [660, 130],
    [560, 200],
    [650, 250]
  ],
  south: [
    [330, 470],
    [380, 420]
  ],
  west: [
    [170, 380],
    [150, 300]
  ],
  center: [
    [350, 335],
    [520, 300]
  ],
  harbor: [
    [560, 450],
    [660, 400]
  ]
}
const shopNames: Record<string, string[]> = {
  north: ['旗舰店', '北站店', '科学城店'],
  east: ['机场店', '高铁店', '东湖店'],
  south: ['大学城店', '南山店'],
  west: ['科技园店', '西城店'],
  center: ['万象城店', '老城店'],
  harbor: ['滨江店', '港口店']
}
/** Converts the 800×560 sketch the demo city was drawn on into its map coordinates. */
export const toCoord = ([x, y]: [number, number]): [number, number] => [
  Math.round((x / 7.5) * 100) / 100,
  (560 - y) / 10
]

export const shops: StoreShop[] = []

function seedShops() {
  shops.splice(0)
  for (const [region, names] of Object.entries(shopNames)) {
    names.forEach((name, index) => {
      const shopId = shops.length + 1
      const manager = users.find((user) => user.roleKey === 'manager' && user.shopId === undefined)
      if (manager && shopId > 1) manager.shopId = shopId
      const owner = shopId === 1 ? users[1] : manager
      const [longitude, latitude] = toCoord(regionPoints[region][index])
      shops.push({
        shopId,
        shopCode: `S${String(shopId).padStart(4, '0')}`,
        shopName: name,
        region,
        status: shopId === 7 ? '1' : shopId === 12 ? '2' : '0',
        managerId: owner?.userId,
        managerName: owner?.nickName,
        phone: phone(),
        address: `滨海市${label('store_region', region)}${pick(['人民', '解放', '中山', '建设', '和平'])}路 ${10 + Math.floor(random() * 300)} 号`,
        openDate: formatDay(daysAgo(200 + Math.floor(random() * 1500))),
        longitude,
        latitude,
        createTime: formatTime(daysAgo(200 + Math.floor(random() * 100)))
      })
    })
  }
}

const products = [
  ['精品咖啡豆 500g', 'CF-500', 128],
  ['冷萃茶礼盒', 'TE-GIFT', 198],
  ['手冲壶套装', 'KT-SET', 359],
  ['燕麦拿铁 12 瓶', 'LT-12', 96],
  ['挂耳咖啡 20 包', 'DP-20', 69],
  ['陶瓷马克杯', 'MG-01', 49],
  ['季节限定蛋糕', 'CK-SEA', 168]
] as const

let orderSeq = 0
let itemSeq = 0
export function createOrder(at: Date, shop = pick(shops.filter((item) => item.status === '0'))) {
  orderSeq += 1
  const items: OrderItem[] = Array.from({ length: 1 + Math.floor(random() * 3) }, () => {
    const [productName, sku, price] = pick(products)
    itemSeq += 1
    return { itemId: itemSeq, productName, sku, price, quantity: 1 + Math.floor(random() * 3) }
  })
  const age = (Date.now() - at.getTime()) / 3_600_000
  const status =
    age < 0.5
      ? pick(['0', '1'])
      : age < 24
        ? pick(['1', '1', '2', '4'])
        : pick(['3', '3', '3', '4'])
  const order: StoreOrder = {
    orderId: orderSeq,
    orderNo: `SO${formatDay(at).replace(/-/g, '')}${String(orderSeq).padStart(5, '0')}`,
    shopId: shop.shopId,
    shopName: shop.shopName,
    region: shop.region,
    channel: pick(['mall', 'mall', 'mini', 'mini', 'live', 'dist', 'store']),
    status,
    amount: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    customerName: personName(),
    customerPhone: phone(),
    createTime: formatTime(at),
    payTime:
      status === '0' || status === '4' ? undefined : formatTime(new Date(at.getTime() + 60_000)),
    shipTime:
      status === '2' || status === '3' ? formatTime(new Date(at.getTime() + 7_200_000)) : undefined,
    items
  }
  return order
}

/** Newest first, as the list endpoint returns them. */
export const orders: StoreOrder[] = []

/** Restores the seeded records, as when the dev server starts; tests call it via /__mock/reset. */
export function seed() {
  state = 20261018
  started = Date.now()
  orderSeq = 0
  itemSeq = 0
  seedUsers()
  seedShops()
  orders.splice(0)
  for (let minutes = 30 * 24 * 60; minutes > 0; minutes -= 40 + Math.floor(random() * 60)) {
    orders.unshift(createOrder(new Date(started - minutes * 60_000)))
  }
}
seed()
