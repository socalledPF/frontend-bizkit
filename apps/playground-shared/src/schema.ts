import type { FieldOption, UploadItem } from '@bizkit/shared'
import { defineSchema } from '@bizkit/core'

export interface DemoProfile {
  name: string
  enabled: boolean
  nickname: string
  notify: boolean
  bio: string
  age: number | null
  city: string
  gender: string
  hobbies: string[]
  birthday: string
  period: [string, string] | null
  attachments: UploadItem[]
}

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
  { prop: 'bio', label: '简介', valueType: 'textarea', defaultValue: '' },
  {
    prop: 'age',
    label: '年龄',
    valueType: 'number',
    rules: [{ min: 18, max: 65 }],
    list: false
  },
  { prop: 'city', label: '城市', valueType: 'select', options: cities },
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
  { prop: 'birthday', label: '生日', valueType: 'date' },
  { prop: 'period', label: '有效期', valueType: 'dateRange' },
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
