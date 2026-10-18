import type { FieldOption, PermissionOptions, Recordable, UploadRequest } from '@bizkit/shared'
import type { User } from './schema'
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
    const matches = filterUsers(params)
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
  remove(ids: number[]) {
    users = users.filter((user) => !ids.includes(user.id))
    return delay(true)
  }
}
