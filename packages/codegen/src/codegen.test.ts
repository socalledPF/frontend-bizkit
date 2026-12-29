import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import document from './__fixtures__/ruoyi.json'
import { generateCrud, objectSchema, parseArgs, runCli, type OpenApiDocument } from './index'

const doc = document as OpenApiDocument

describe('objectSchema', () => {
  it('merges allOf parts and reports unknown schemas', () => {
    const user = objectSchema(doc, 'SysUser')
    const props = Object.keys(user.properties!)
    // Own fields first, inherited audit fields after them.
    expect(props.slice(0, 2)).toEqual(['userId', 'userName'])
    expect(props.indexOf('createTime')).toBeGreaterThan(props.indexOf('roles'))
    expect(user.required).toEqual(['userName', 'nickName'])
    expect(() => objectSchema(doc, 'Nope')).toThrow('available: BaseEntity, SysDept, SysUser')
    expect(() => objectSchema({ definitions: { A: { $ref: '#/definitions/B' } } }, 'A')).toThrow(
      'Unresolved reference'
    )
  })
})

describe('generateCrud (ruoyi)', () => {
  const files = generateCrud({
    document: doc,
    schema: 'SysUser',
    name: 'User',
    entity: '用户',
    base: '/system/user',
    query: ['userName', 'status', 'createTime'],
    dicts: { sex: 'sys_user_sex' }
  })
  const schema = files['schema.ts']

  it('maps properties to typed fields with rules and facets', () => {
    expect(schema).toContain("import { ruoyiDateRange } from '@hotshoe/adapter-ruoyi'")
    expect(schema).toContain('export interface User {')
    expect(schema).toContain('  userId?: number')
    expect(schema).toContain('  userName: string')
    expect(schema).toContain("  status?: '0' | '1'")
    expect(schema).toContain('  roleIds?: number[]')
    expect(schema).toContain(
      "{ prop: 'userId', label: '用户ID', valueType: 'number', form: false, list: false, detail: false }"
    )
    expect(schema).toContain(
      "{ prop: 'userName', label: '用户账号', rules: [{ required: true }, { min: 2 }, { max: 30 }], query: true }"
    )
    expect(schema).toContain(`label: '用户"昵称"'`)
    expect(schema).toContain("rules: [{ format: 'email' }]")
    expect(schema).toContain("rules: [{ pattern: new RegExp('^1[3-9]\\\\d{9}$') }]")
    expect(schema).toContain(
      "valueType: 'select', options: [{ label: '正常', value: '0' }, { label: '停用', value: '1' }], query: true"
    )
    expect(schema).toContain("valueType: 'select', dict: 'sys_user_sex'")
    expect(schema).toContain('rules: [{ min: 18 }, { max: 65 }]')
    expect(schema).toContain("valueType: 'date'")
    expect(schema).toContain("valueType: 'textarea'")
    // Entered when a user is created, never shown back in the table or details.
    expect(schema).toContain(
      "{ prop: 'password', label: '密码', valueType: 'password', rules: [{ min: 5 }, { max: 20 }], table: false, detail: false, visible: (model) => !model.userId }"
    )
    expect(schema).toContain(
      "form: false, table: { format: 'datetime' }, query: { valueType: 'dateRange' }, transform: ruoyiDateRange()"
    )
  })

  it('skips nested objects, RuoYi audit fields and undescribed read-only helpers', () => {
    for (const prop of ['dept', 'roles', 'createBy', 'params', 'searchValue', 'admin']) {
      expect(schema).not.toContain(`prop: '${prop}'`)
    }
    expect(schema.indexOf("prop: 'userId'")).toBeLessThan(schema.indexOf("prop: 'createTime'"))
  })

  it('generates RuoYi endpoints and a CRUD page', () => {
    expect(files['api.ts']).toContain("request.get('/system/user/list', { params, signal })")
    expect(files['api.ts']).toContain(
      "request.delete(`/system/user/${rows.map((row) => row.userId).join(',')}`)"
    )
    expect(files['api.ts']).toContain("export: ruoyiExport(request, '/system/user/export')")
    expect(files['api.ts']).toContain("import { request } from '../../hotshoe'")
    expect(files['api.ts']).not.toMatch(/,\s*,/)
    expect(files['Page.vue']).toContain('entity="用户"')
    expect(files['Page.vue']).toContain('row-key="userId"')
    expect(files['Page.vue']).toContain('title-prop="userName"')
  })
})

describe('generateCrud options', () => {
  it('adds RuoYi import endpoints and permission codes', () => {
    const files = generateCrud({
      document: doc,
      schema: 'SysUser',
      entity: '用户',
      base: '/system/user',
      importable: true,
      permission: 'system:user'
    })

    expect(files['api.ts']).toContain(
      "import { ruoyiExport, ruoyiImport, ruoyiImportTemplate } from '@hotshoe/adapter-ruoyi'"
    )
    expect(files['api.ts']).toContain("import: ruoyiImport(request, '/system/user/importData')")
    expect(files['api.ts']).toContain(
      "importTemplate: ruoyiImportTemplate(request, '/system/user/importTemplate', '用户导入模板.xlsx')"
    )
    expect(files['Page.vue']).toContain(
      "import { HsCrudPage, type CrudPermissions } from '@hotshoe/vue'"
    )
    expect(files['Page.vue']).toContain(
      "  remove: 'system:user:remove',\n  export: 'system:user:export',\n  import: 'system:user:import'"
    )
    expect(files['Page.vue']).toContain(':permissions="permissions"')
  })

  it('generates only the operations the document lists, with their permissions', () => {
    const files = generateCrud({
      document: {
        paths: {
          '/store/order/list': { get: {} },
          '/store/order/{orderId}': { get: {} },
          '/store/order/ship/{orderIds}': { put: {} },
          '/store/order/export': { post: {} }
        },
        components: {
          schemas: {
            StoreOrder: {
              type: 'object',
              required: ['shopName'],
              properties: {
                orderId: { type: 'integer' },
                orderNo: { type: 'string', readOnly: true, description: '订单号' },
                shopCode: { type: 'string', description: '门店编码' },
                shopName: { type: 'string', description: '门店' }
              }
            }
          }
        }
      },
      schema: 'StoreOrder',
      base: '/store/order',
      permission: 'store:order',
      importable: true
    })

    expect(files['api.ts']).toContain(
      "list: (params, { signal }) => request.get('/store/order/list'"
    )
    expect(files['api.ts']).toContain("export: ruoyiExport(request, '/store/order/export')")
    for (const operation of ['create:', 'update:', 'remove:', 'import:']) {
      expect(files['api.ts']).not.toContain(operation)
    }
    expect(files['api.ts']).toContain("import { ruoyiExport } from '@hotshoe/adapter-ruoyi'")
    expect(files['Page.vue']).toContain(
      "const permissions: CrudPermissions = {\n  export: 'store:order:export'\n}"
    )
    // A required *Name field names the record.
    expect(files['Page.vue']).toContain('title-prop="shopName"')
  })

  it('refuses import outside the RuoYi preset', () => {
    expect(() =>
      generateCrud({ document: doc, schema: 'SysUser', preset: 'rest', importable: true })
    ).toThrow('use the ruoyi preset')
  })
})

describe('generateCrud (rest)', () => {
  it('uses REST endpoints, an id key and no RuoYi imports', () => {
    const files = generateCrud({
      document: {
        components: {
          schemas: {
            Item: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                createdAt: { type: 'string', format: 'date-time' }
              }
            }
          }
        }
      },
      schema: 'Item',
      preset: 'rest',
      query: ['createdAt'],
      requestImport: '@/request'
    })

    expect(files['schema.ts']).not.toContain('ruoyi')
    expect(files['schema.ts']).toContain("query: { valueType: 'dateRange' }")
    expect(files['api.ts']).toContain("request.get('/item', { params, signal })")
    expect(files['api.ts']).toContain('request.put(`/item/${payload.id}`, payload)')
    expect(files['api.ts']).toContain(
      'Promise.all(rows.map((row) => request.delete(`/item/${row.id}`)))'
    )
    expect(files['Page.vue']).toContain('entity="Item"')
  })

  it('keys records by a read-only id that has no description', () => {
    const files = generateCrud({
      document: {
        components: {
          schemas: {
            Shop: {
              type: 'object',
              properties: {
                id: { type: 'integer', readOnly: true },
                deptId: { type: 'integer', description: '所属部门' },
                shopName: { type: 'string', description: '门店名称' }
              }
            }
          }
        }
      },
      schema: 'Shop',
      preset: 'rest'
    })

    // Not the first `*Id`: deleting a shop must not delete the one whose id is its deptId.
    expect(files['api.ts']).toContain('request.put(`/shop/${payload.id}`, payload)')
    expect(files['api.ts']).toContain('request.delete(`/shop/${row.id}`)')
    expect(files['Page.vue']).toContain('row-key="id"')
    expect(files['schema.ts']).toContain('  id?: number\n')
    expect(files['schema.ts']).toContain(
      "{ prop: 'id', label: 'id', valueType: 'number', form: false, list: false, detail: false }"
    )
    expect(files['schema.ts']).toContain(
      "{ prop: 'deptId', label: '所属部门', valueType: 'number' }"
    )
  })

  it('gives each queried date range its own params keys', () => {
    const files = generateCrud({
      document: {
        components: {
          schemas: {
            SysLogininfor: {
              type: 'object',
              properties: {
                infoId: { type: 'integer' },
                userName: { type: 'string', description: '用户账号' },
                createTime: { type: 'string', format: 'date-time', description: '创建时间' },
                loginTime: { type: 'string', format: 'date-time', description: '访问时间' }
              }
            }
          }
        }
      },
      schema: 'SysLogininfor',
      query: ['userName', 'createTime', 'loginTime']
    })

    // Both in `params[beginTime]` would keep only the last range.
    expect(files['schema.ts']).toContain(
      "transform: ruoyiDateRange('beginCreateTime', 'endCreateTime')"
    )
    expect(files['schema.ts']).toContain(
      "transform: ruoyiDateRange('beginLoginTime', 'endLoginTime')"
    )
    expect(files['schema.ts']).toContain("import { ruoyiDateRange } from '@hotshoe/adapter-ruoyi'")
  })

  it('picks lists of plain values from options instead of typing them', () => {
    const files = generateCrud({
      document: {
        components: {
          schemas: {
            Shop: {
              type: 'object',
              properties: {
                shopId: { type: 'integer' },
                tagIds: { type: 'array', items: { type: 'integer' }, description: '标签' },
                services: { type: 'array', items: { type: 'string' }, description: '服务' },
                days: { type: 'array', items: { type: 'string', enum: ['sat', 'sun'] } }
              }
            }
          }
        }
      },
      schema: 'Shop',
      dicts: { services: 'store_service' }
    })
    const schema = files['schema.ts']

    expect(schema).toMatch(/prop: 'tagIds'.*valueType: 'multiSelect', options: \[\] \/\* TODO/)
    expect(schema).toMatch(/prop: 'services'.*valueType: 'multiSelect', dict: 'store_service'/)
    expect(schema).toMatch(/prop: 'days'.*valueType: 'multiSelect', options: \[\{ label: 'sat'/)
    expect(schema).toContain('tagIds?: number[]')
    expect(schema).toContain("days?: ('sat' | 'sun')[]")
  })

  it('rejects schemas without scalar properties', () => {
    expect(() =>
      generateCrud({ document: { definitions: { Empty: { type: 'object' } } }, schema: 'Empty' })
    ).toThrow('no scalar properties')
  })
})

describe('cli', () => {
  it('parses options', () => {
    expect(
      parseArgs([
        'api.json',
        '--schema',
        'SysUser',
        '--query',
        'a, b',
        '--dict',
        'sex=sys_user_sex',
        '--import',
        '--permission',
        'system:user',
        '--out',
        'x'
      ])
    ).toMatchObject({
      input: 'api.json',
      schema: 'SysUser',
      query: ['a', 'b'],
      dicts: { sex: 'sys_user_sex' },
      importable: true,
      permission: 'system:user',
      out: 'x'
    })
    expect(() => parseArgs(['api.json'])).toThrow('Usage')
    expect(() => parseArgs(['api.json', '--schema'])).toThrow('Missing value for --schema')
    expect(() => parseArgs(['api.json', '--schema', 'A', '--preset', 'soap'])).toThrow(
      'Unknown preset'
    )
    expect(() => parseArgs(['api.json', '--wat'])).toThrow('Unknown option --wat')
  })

  it('writes the generated files and reports errors', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'hotshoe-codegen-'))
    const input = join(directory, 'api.json')
    await writeFile(input, JSON.stringify(doc))
    const logger = { log: vi.fn(), error: vi.fn() }

    expect(
      await runCli(
        [input, '--schema', 'SysUser', '--name', 'User', '--out', join(directory, 'user')],
        logger
      )
    ).toBe(0)
    expect(await readFile(join(directory, 'user/schema.ts'), 'utf8')).toContain(
      'export const userSchema'
    )
    expect(logger.log).toHaveBeenCalledTimes(3)
    expect(await runCli([input, '--schema', 'Missing'], logger)).toBe(1)
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('not found'))
    await rm(directory, { recursive: true })
  })

  it('loads documents over HTTP', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(doc)))
      .mockResolvedValueOnce(new Response('', { status: 404 }))
    const { loadDocument } = await import('./index')

    expect(await loadDocument('https://api.example.com/v3/api-docs')).toEqual(doc)
    await expect(loadDocument('https://api.example.com/missing')).rejects.toThrow('404')
    fetch.mockRestore()
  })
})
