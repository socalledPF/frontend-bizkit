import type { Recordable } from '@bizkit/shared'

export const zhCN = {
  'common.confirmTitle': '提示',
  'common.confirm': '确定',
  'common.cancel': '取消',
  'common.close': '关闭',
  'common.submit': '提交',
  'common.save': '保存',
  'common.reset': '重置',
  'common.search': '查询',
  'common.expand': '展开',
  'common.collapse': '收起',
  'common.create': '新增',
  'common.edit': '编辑',
  'common.view': '查看',
  'common.delete': '删除',
  'common.actions': '操作',
  'common.yes': '是',
  'common.no': '否',
  'common.empty': '暂无数据',
  'common.loading': '加载中...',
  'common.inputPlaceholder': '请输入{label}',
  'common.selectPlaceholder': '请选择{label}',
  'common.startDate': '开始日期',
  'common.endDate': '结束日期',
  'common.increase': '增加',
  'common.decrease': '减少',
  'table.total': '共 {total} 条',
  'table.pageSize': '每页条数',
  'table.jumpToPage': '跳转页码',
  'table.selectAll': '全选',
  'table.selectRow': '选择行',
  'list.finished': '没有更多了',
  'upload.select': '选择文件',
  'upload.uploading': '上传中',
  'upload.failed': '上传失败',
  'upload.remove': '删除 {name}',
  'upload.removeAction': '删除',
  'upload.retry': '重试',
  'upload.count': '最多上传 {max} 个文件',
  'upload.type': '不支持的文件类型：{name}',
  'upload.size': '{name} 超过 {max} MB',
  'upload.unavailable': '未配置上传方法',
  'crud.removeSelected': '批量删除',
  'crud.export': '导出',
  'crud.import': '导入',
  'crud.createTitle': '新增{entity}',
  'crud.editTitle': '编辑{entity}',
  'crud.viewTitle': '{entity}详情',
  'crud.removeConfirm': '确定删除{entity}「{name}」吗？',
  'crud.removeSelectedConfirm': '确定删除选中的 {count} 条{entity}吗？',
  'crud.created': '新增成功',
  'crud.updated': '修改成功',
  'crud.removed': '删除成功',
  'crud.exported': '导出成功',
  'import.title': '导入数据',
  'import.file': '数据文件',
  'import.updateSupport': '更新已有数据',
  'import.template': '下载模板',
  'import.submit': '开始导入',
  'import.success': '导入成功',
  'list.error': '加载失败，点击重试',
  'validation.required': '{label}不能为空',
  'validation.minLength': '{label}长度不能少于 {min} 个字符',
  'validation.maxLength': '{label}长度不能超过 {max} 个字符',
  'validation.minValue': '{label}不能小于 {min}',
  'validation.maxValue': '{label}不能大于 {max}',
  'validation.minItems': '{label}至少选择 {min} 项',
  'validation.maxItems': '{label}最多选择 {max} 项',
  'validation.pattern': '{label}格式不正确',
  'validation.email': '请输入正确的邮箱地址',
  'validation.mobile': '请输入正确的手机号码',
  'validation.url': '请输入正确的网址',
  'validation.invalid': '{label}校验未通过'
} as const

export type MessageKey = keyof typeof zhCN
export type Messages = Record<MessageKey, string>

export const enUS: Messages = {
  'common.confirmTitle': 'Confirm',
  'common.confirm': 'OK',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.submit': 'Submit',
  'common.save': 'Save',
  'common.reset': 'Reset',
  'common.search': 'Search',
  'common.expand': 'Expand',
  'common.collapse': 'Collapse',
  'common.create': 'Create',
  'common.edit': 'Edit',
  'common.view': 'View',
  'common.delete': 'Delete',
  'common.actions': 'Actions',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.empty': 'No data',
  'common.loading': 'Loading...',
  'common.inputPlaceholder': 'Enter {label}',
  'common.selectPlaceholder': 'Select {label}',
  'common.startDate': 'Start date',
  'common.endDate': 'End date',
  'common.increase': 'Increase',
  'common.decrease': 'Decrease',
  'table.total': '{total} in total',
  'table.pageSize': 'Page size',
  'table.jumpToPage': 'Go to page',
  'table.selectAll': 'Select all',
  'table.selectRow': 'Select row',
  'list.finished': 'No more data',
  'upload.select': 'Choose files',
  'upload.uploading': 'Uploading',
  'upload.failed': 'Upload failed',
  'upload.remove': 'Remove {name}',
  'upload.removeAction': 'Remove',
  'upload.retry': 'Retry',
  'upload.count': 'Upload at most {max} files',
  'upload.type': 'Unsupported file type: {name}',
  'upload.size': '{name} exceeds {max} MB',
  'upload.unavailable': 'No upload method is configured',
  'crud.removeSelected': 'Delete selected',
  'crud.export': 'Export',
  'crud.import': 'Import',
  'crud.createTitle': 'New {entity}',
  'crud.editTitle': 'Edit {entity}',
  'crud.viewTitle': '{entity} details',
  'crud.removeConfirm': 'Delete {entity} "{name}"?',
  'crud.removeSelectedConfirm': 'Delete {count} selected {entity}?',
  'crud.created': 'Created',
  'crud.updated': 'Updated',
  'crud.removed': 'Deleted',
  'crud.exported': 'Exported',
  'import.title': 'Import data',
  'import.file': 'Data file',
  'import.updateSupport': 'Update existing',
  'import.template': 'Download template',
  'import.submit': 'Import',
  'import.success': 'Imported',
  'list.error': 'Failed to load, tap to retry',
  'validation.required': '{label} is required',
  'validation.minLength': '{label} must be at least {min} characters',
  'validation.maxLength': '{label} must be at most {max} characters',
  'validation.minValue': '{label} must be at least {min}',
  'validation.maxValue': '{label} must be at most {max}',
  'validation.minItems': 'Select at least {min} for {label}',
  'validation.maxItems': 'Select at most {max} for {label}',
  'validation.pattern': '{label} is not in a valid format',
  'validation.email': 'Enter a valid email address',
  'validation.mobile': 'Enter a valid mobile number',
  'validation.url': 'Enter a valid URL',
  'validation.invalid': '{label} is invalid'
}

const builtinMessages: Record<string, Messages> = { 'zh-CN': zhCN, 'en-US': enUS }

export interface LocaleConfig {
  /** Defaults to `zh-CN`. */
  locale?: string
  fallbackLocale?: string
  /** Overrides or additional languages, merged over the built-in packs. */
  messages?: Record<string, Partial<Messages>>
}

export interface Translator {
  (key: MessageKey, params?: Recordable): string
  readonly locale: string
}

export function interpolate(template: string, params: Recordable = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match
  )
}

export function createTranslator(config: LocaleConfig = {}): Translator {
  const locale = config.locale ?? 'zh-CN'
  const fallbackLocale = config.fallbackLocale ?? 'zh-CN'
  const pack = (name: string): Partial<Messages> => ({
    ...builtinMessages[name],
    ...config.messages?.[name]
  })
  const messages: Partial<Messages> = { ...pack(fallbackLocale), ...pack(locale) }
  const translate = (key: MessageKey, params?: Recordable) =>
    interpolate(messages[key] ?? key, params)
  return Object.assign(translate, { locale })
}
