import type { FieldOption, UploadItem } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import { departmentOptions, mockApi, regionOptions } from './mock'

export interface DemoProfile {
  name: string
  enabled: boolean
  nickname: string
  notify: boolean
  password: string
  bio: string
  age: number | null
  city: string
  dept: string
  region: string[]
  leader: number | null
  gender: string
  hobbies: string[]
  tags: string[]
  birthday: string
  joinedAt: string
  remindAt: string
  period: [string, string] | null
  shift: [string, string] | null
  contacts: Contact[]
  attachments: UploadItem[]
}

export interface Contact {
  name: string
  phone: string
  relation: string
}

/** One row of the contacts sub table: its own rules, defaults and options. */
const contactColumns = defineSchema<Contact>([
  { prop: 'name', label: '联系人', rules: [{ required: true }] },
  { prop: 'phone', label: '手机号', rules: [{ required: true }, { format: 'mobile' }] },
  {
    prop: 'relation',
    label: '关系',
    valueType: 'select',
    defaultValue: 'family',
    options: [
      { label: '家人', value: 'family' },
      { label: '朋友', value: 'friend' },
      { label: '同事', value: 'colleague' }
    ]
  }
])

const cities: FieldOption[] = [
  { label: '杭州', value: 'hz' },
  { label: '上海', value: 'sh' },
  { label: '北京', value: 'bj' }
]

/** Every builtin value type, so each playground exercises the full field contract. */
export const demoSchema = defineSchema<DemoProfile>([
  {
    prop: 'name',
    label: '姓名',
    placeholder: '请输入姓名',
    defaultValue: '',
    rules: [{ required: true }]
  },
  { prop: 'enabled', label: '启用', valueType: 'switch', defaultValue: false },
  {
    prop: 'nickname',
    label: '昵称',
    placeholder: '启用后可填写',
    defaultValue: '',
    disabled: (model) => !model.enabled
  },
  {
    prop: 'notify',
    label: '接收通知',
    valueType: 'switch',
    defaultValue: true,
    visible: (model) => model.enabled
  },
  {
    prop: 'password',
    label: '登录密码',
    valueType: 'password',
    defaultValue: '',
    rules: [{ min: 6, message: '密码至少 6 位' }]
  },
  { prop: 'bio', label: '简介', valueType: 'textarea', defaultValue: '' },
  {
    prop: 'age',
    label: '年龄',
    valueType: 'number',
    rules: [{ min: 18, max: 65 }],
    list: false
  },
  { prop: 'city', label: '城市', valueType: 'select', options: cities },
  {
    prop: 'dept',
    label: '部门',
    valueType: 'treeSelect',
    defaultValue: 'platform',
    options: departmentOptions
  },
  {
    prop: 'region',
    label: '所在地区',
    valueType: 'cascader',
    defaultValue: ['33', '3301', '330106'],
    options: regionOptions
  },
  {
    prop: 'leader',
    label: '直属上级',
    valueType: 'remoteSelect',
    defaultValue: 2,
    remote: { search: mockApi.searchUsers, resolve: mockApi.resolveUsers }
  },
  { prop: 'gender', label: '性别', valueType: 'radio', dict: 'sys_user_sex' },
  {
    prop: 'hobbies',
    label: '爱好',
    valueType: 'checkbox',
    defaultValue: [],
    options: [
      { label: '阅读', value: 'read' },
      { label: '运动', value: 'sport' },
      { label: '音乐', value: 'music' }
    ]
  },
  {
    prop: 'tags',
    label: '标签',
    valueType: 'multiSelect',
    defaultValue: ['vip'],
    options: [
      { label: '重点客户', value: 'vip' },
      { label: '新用户', value: 'new' },
      { label: '待回访', value: 'follow-up' },
      { label: '已流失', value: 'churned' }
    ]
  },
  { prop: 'birthday', label: '生日', valueType: 'date' },
  {
    prop: 'joinedAt',
    label: '入职时间',
    valueType: 'datetime',
    defaultValue: '2026-03-02 09:00:00'
  },
  { prop: 'remindAt', label: '每日提醒', valueType: 'time', defaultValue: '09:30:00' },
  { prop: 'period', label: '有效期', valueType: 'dateRange' },
  { prop: 'shift', label: '值班时段', valueType: 'datetimeRange' },
  {
    prop: 'contacts',
    label: '紧急联系人',
    valueType: 'subTable',
    columns: contactColumns,
    defaultValue: [{ name: '李雷', phone: '13800000000', relation: 'friend' }],
    rules: [{ required: true }, { max: 3 }],
    fieldProps: { maxRows: 3 }
  },
  {
    prop: 'attachments',
    label: '附件',
    valueType: 'upload',
    defaultValue: [],
    fieldProps: { accept: '.pdf,.png,.jpg', maxSize: 5, maxCount: 3 }
  }
])

export interface User {
  id: number
  name: string
  gender: string
  status: string
  age: number | null
  email: string
  roles: string[]
  createdAt: string
  remark: string
  avatar: UploadItem[]
}

/**
 * A realistic admin resource: one schema drives the query form, table, dialog and detail.
 * Six query fields, so the query form folds the later ones behind "展开".
 */
export const userSchema = defineSchema<User>([
  { prop: 'id', label: '编号', form: false, table: { width: 80 }, list: false, detail: false },
  {
    prop: 'name',
    label: '姓名',
    rules: [{ required: true }, { max: 20 }],
    query: { placeholder: '支持模糊搜索' }
  },
  {
    prop: 'gender',
    label: '性别',
    valueType: 'radio',
    dict: 'sys_user_sex',
    defaultValue: '1',
    query: { valueType: 'select', order: 20 }
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dict: 'sys_normal_disable',
    defaultValue: '0',
    query: true
  },
  {
    prop: 'age',
    label: '年龄',
    valueType: 'number',
    rules: [{ min: 18, max: 65 }],
    table: { sortable: true },
    list: false
  },
  {
    prop: 'email',
    label: '邮箱',
    rules: [{ required: true }, { format: 'email' }],
    query: { placeholder: '支持模糊搜索', order: 20 },
    table: { minWidth: 200 }
  },
  {
    prop: 'roles',
    label: '角色',
    valueType: 'checkbox',
    defaultValue: [],
    options: [
      { label: '管理员', value: 'admin' },
      { label: '审计员', value: 'auditor' },
      { label: '操作员', value: 'operator' }
    ],
    query: { valueType: 'select', order: 20 },
    form: { span: 2 },
    table: { minWidth: 180 },
    list: false
  },
  {
    prop: 'createdAt',
    label: '创建时间',
    valueType: 'date',
    form: false,
    table: { sortable: true },
    query: { valueType: 'dateRange', order: 10 },
    transform: (value) => {
      const [beginTime, endTime] = Array.isArray(value) ? value : []
      return { beginTime, endTime }
    }
  },
  {
    prop: 'avatar',
    label: '头像',
    valueType: 'upload',
    defaultValue: [],
    fieldProps: { accept: 'image/*', maxSize: 2, maxCount: 1, listType: 'picture' },
    table: false,
    list: false,
    detail: false
  },
  {
    prop: 'remark',
    label: '备注',
    valueType: 'textarea',
    table: false,
    form: { span: 2 },
    detail: { span: 2 }
  }
])

export interface Department {
  deptId: number
  parentId: number
  deptName: string
  leader: string
  members: number
  budget: number
  status: string
  children?: Department[]
}

/** RuoYi's department tree: the backend returns a flat list, the page builds the tree. */
export const deptSchema = defineSchema<Department>([
  { prop: 'deptName', label: '部门名称', table: { minWidth: 200 } },
  { prop: 'leader', label: '负责人', table: { width: 120 } },
  { prop: 'members', label: '人数', valueType: 'number', table: { width: 100, align: 'right' } },
  {
    prop: 'budget',
    label: '年度预算',
    valueType: 'number',
    table: { width: 160, align: 'right', format: 'money' }
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dict: 'sys_normal_disable',
    table: { width: 100 }
  }
])

export { departmentOptions, regionOptions } from './mock'
