import type {
  FieldOption,
  FieldOptionValue,
  PermissionOptions,
  Recordable,
  UploadRequest
} from '@hotshoe/shared'
import type { Department, User } from './schema'
import { buildStats, type StatsPeriod } from './stats'

const dicts: Record<string, FieldOption[]> = {
  sys_user_sex: [
    { label: '男', value: '0' },
    { label: '女', value: '1' }
  ],
  sys_normal_disable: [
    { label: '正常', value: '0', tone: 'success' },
    { label: '停用', value: '1', tone: 'danger' }
  ]
}

const names = ['张伟', '王芳', '李娜', '刘洋', '陈静', '杨磊', '赵敏', '黄勇', '周婷', '吴强']
let users: User[] = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  name: `${names[index % names.length]}${index < names.length ? '' : index}`,
  gender: String(index % 2),
  status: index % 7 === 3 ? '1' : '0',
  age: 22 + (index % 30),
  email: `user${index + 1}@example.com`,
  roles: index % 3 === 0 ? ['admin', 'auditor'] : ['operator'],
  createdAt: `2026-0${(index % 9) + 1}-${String((index % 27) + 1).padStart(2, '0')}`,
  remark: index % 4 === 0 ? '重点客户，需要定期回访。' : '',
  avatar: []
}))
let nextId = users.length + 1

const delay = <T>(value: T, ms = 120) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(structuredClone(value)), ms))

/** RuoYi's sort parameters: `orderByColumn` is the prop, `isAsc` is `asc` or `desc`. */
function sortRows<T extends object>(rows: T[], params: Recordable) {
  const { orderByColumn, isAsc } = params
  if (!orderByColumn) return rows
  const key = String(orderByColumn) as keyof T
  const direction = isAsc === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    const left = a[key] ?? ''
    const right = b[key] ?? ''
    return (left < right ? -1 : left > right ? 1 : 0) * direction
  })
}

const departments: Department[] = [
  {
    deptId: 100,
    parentId: 0,
    deptName: '总部',
    leader: '张伟',
    members: 0,
    budget: 0,
    status: '0'
  },
  {
    deptId: 101,
    parentId: 100,
    deptName: '研发中心',
    leader: '王芳',
    members: 0,
    budget: 0,
    status: '0'
  },
  {
    deptId: 102,
    parentId: 101,
    deptName: '平台组',
    leader: '李娜',
    members: 12,
    budget: 1800000,
    status: '0'
  },
  {
    deptId: 103,
    parentId: 101,
    deptName: '移动组',
    leader: '刘洋',
    members: 8,
    budget: 960000,
    status: '0'
  },
  {
    deptId: 104,
    parentId: 100,
    deptName: '市场部',
    leader: '陈静',
    members: 6,
    budget: 1200000,
    status: '0'
  },
  {
    deptId: 105,
    parentId: 100,
    deptName: '客服部',
    leader: '杨磊',
    members: 15,
    budget: 720000,
    status: '1'
  },
  {
    deptId: 106,
    parentId: 0,
    deptName: '华东分公司',
    leader: '赵敏',
    members: 9,
    budget: 1500000,
    status: '0'
  }
]

/** The same departments as tree options for `treeSelect` fields. */
export const departmentOptions: FieldOption[] = [
  {
    label: '总部',
    value: 'hq',
    children: [
      {
        label: '研发中心',
        value: 'rd',
        children: [
          { label: '平台组', value: 'platform' },
          { label: '移动组', value: 'mobile' }
        ]
      },
      { label: '市场部', value: 'marketing' },
      { label: '客服部', value: 'support', disabled: true }
    ]
  },
  { label: '华东分公司', value: 'east' }
]

export const regionOptions: FieldOption[] = [
  {
    label: '浙江省',
    value: '33',
    children: [
      {
        label: '杭州市',
        value: '3301',
        children: [
          { label: '西湖区', value: '330106' },
          { label: '滨江区', value: '330108' }
        ]
      },
      { label: '宁波市', value: '3302', children: [{ label: '鄞州区', value: '330212' }] }
    ]
  },
  {
    label: '广东省',
    value: '44',
    children: [
      {
        label: '深圳市',
        value: '4403',
        children: [
          { label: '南山区', value: '440305' },
          { label: '福田区', value: '440304' }
        ]
      }
    ]
  }
]

const userOption = (user: User): FieldOption => ({ label: user.name, value: user.id })

function filterUsers(params: Recordable) {
  const { name, gender, status, email, roles, beginTime, endTime } = params
  return users.filter(
    (user) =>
      (!name || user.name.includes(String(name))) &&
      (!gender || user.gender === gender) &&
      (!status || user.status === status) &&
      (!email || user.email.includes(String(email))) &&
      (!roles || user.roles.includes(String(roles))) &&
      (!beginTime || user.createdAt >= String(beginTime)) &&
      (!endTime || user.createdAt <= String(endTime))
  )
}

const upload: UploadRequest = (file, { signal, onProgress }) =>
  new Promise((resolve, reject) => {
    let percent = 0
    const timer = setInterval(() => {
      percent += 25
      onProgress(percent)
      if (percent < 100) return
      clearInterval(timer)
      resolve({ name: file.name, url: URL.createObjectURL(file), size: file.size, type: file.type })
    }, 80)
    signal.addEventListener('abort', () => {
      clearInterval(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

/** The signed-in demo user may do everything except import. */
const permissions = [
  'system:user:list',
  'system:user:add',
  'system:user:edit',
  'system:user:remove',
  'system:user:export'
]

/** In-memory stand-in for a RuoYi-style backend: `{ rows, total }` pages and dictionaries. */
export const mockApi = {
  dict: (type: string) => delay(dicts[type] ?? []),
  upload,
  permission: { permissions: () => permissions } satisfies PermissionOptions,
  list(params: Recordable) {
    const { pageNum = 1, pageSize = 10 } = params
    const matches = sortRows(filterUsers(params), params)
    const start = (Number(pageNum) - 1) * Number(pageSize)
    return delay({
      code: 200,
      rows: matches.slice(start, start + Number(pageSize)),
      total: matches.length
    })
  },
  save(payload: Recordable) {
    const user = payload as unknown as User
    if (user.id) {
      users = users.map((item) => (item.id === user.id ? { ...item, ...user } : item))
    } else {
      users = [{ ...user, id: nextId++, createdAt: '2026-10-17' }, ...users]
    }
    return delay(true)
  },
  export(params: Recordable) {
    const header = '编号,姓名,邮箱,创建时间'
    const lines = filterUsers(params).map((user) =>
      [user.id, user.name, user.email, user.createdAt].join(',')
    )
    const csv = `\uFEFF${[header, ...lines].join('\n')}`
    return delay({ data: new Blob([csv], { type: 'text/csv' }), fileName: '用户数据.csv' })
  },
  stats: (period: StatsPeriod) => delay(buildStats(period), 300),
  /** Department rows as RuoYi returns them: one flat list with parent ids. */
  departments: () => delay({ code: 200, data: departments }),
  /** A user search for `remoteSelect`: at most 8 names matching the keyword. */
  searchUsers: (keyword: string) =>
    delay(
      users
        .filter((user) => user.name.includes(keyword))
        .slice(0, 8)
        .map(userOption),
      200
    ),
  resolveUsers: (ids: FieldOptionValue[]) =>
    delay(users.filter((user) => ids.includes(user.id)).map(userOption)),
  /** Demo only: reports what a real backend would import from the sheet. */
  import(file: File, { updateSupport }: { updateSupport: boolean }) {
    return delay({
      message: `已接收 ${file.name}，${updateSupport ? '更新' : '跳过'}已有用户`
    })
  },
  importTemplate() {
    const csv = '\uFEFF姓名,性别,状态,邮箱\n'
    return delay({ data: new Blob([csv], { type: 'text/csv' }), fileName: '用户导入模板.csv' })
  },
  /** The full record, as RuoYi's `GET /system/user/{id}` returns it. */
  detail: (id: number) => delay(users.find((user) => user.id === id)),
  /** RuoYi's `PUT /system/user/changeStatus`. */
  changeStatus(id: number, status: string) {
    users = users.map((user) => (user.id === id ? { ...user, status } : user))
    return delay(true, 300)
  },
  remove(ids: number[]) {
    users = users.filter((user) => !ids.includes(user.id))
    return delay(true)
  }
}
