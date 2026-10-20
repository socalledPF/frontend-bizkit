// The backend's OpenAPI document, shaped like springdoc's output for a RuoYi project; codegen
// reads it from /dev-api/v3/api-docs.
const dateTime = (description: string) => ({ type: 'string', format: 'date-time', description })

const operation = (summary: string) => ({ summary, responses: { 200: { description: 'OK' } } })

export const openapi = {
  openapi: '3.0.1',
  info: { title: '连锁门店运营平台', version: '1.0.0' },
  paths: {
    '/system/user/list': { get: operation('查询用户列表') },
    '/system/user': { post: operation('新增用户'), put: operation('修改用户') },
    '/system/user/{userIds}': { delete: operation('删除用户') },
    '/system/user/{userId}': { get: operation('用户详情') },
    '/system/user/resetPwd': { put: operation('重置密码') },
    '/system/user/changeStatus': { put: operation('状态修改') },
    '/system/user/export': { post: operation('导出用户') },
    '/system/user/importData': { post: operation('导入用户') },
    '/system/user/importTemplate': { post: operation('下载导入模板') },
    '/store/shop/list': { get: operation('查询门店列表') },
    '/store/shop/listAll': { get: operation('门店选项') },
    '/store/shop': { post: operation('新增门店'), put: operation('修改门店') },
    '/store/shop/{shopIds}': { delete: operation('删除门店') },
    '/store/shop/{shopId}': { get: operation('门店详情') },
    '/store/shop/export': { post: operation('导出门店') },
    '/store/order/list': { get: operation('查询订单列表') },
    '/store/order/{orderId}': { get: operation('订单详情') },
    '/store/order/ship/{orderIds}': { put: operation('订单发货') },
    '/store/order/export': { post: operation('导出订单') }
  },
  components: {
    schemas: {
      BaseEntity: {
        type: 'object',
        properties: {
          searchValue: { type: 'string' },
          createBy: { type: 'string' },
          createTime: dateTime('创建时间'),
          updateBy: { type: 'string' },
          updateTime: { type: 'string', format: 'date-time' },
          remark: { type: 'string', description: '备注', maxLength: 500 },
          params: { type: 'object', additionalProperties: true }
        }
      },
      SysUser: {
        allOf: [
          { $ref: '#/components/schemas/BaseEntity' },
          {
            type: 'object',
            required: ['userName', 'nickName'],
            properties: {
              userId: { type: 'integer', format: 'int64', description: '用户ID' },
              userName: { type: 'string', description: '用户账号', minLength: 2, maxLength: 30 },
              nickName: { type: 'string', description: '用户昵称', maxLength: 30 },
              password: {
                type: 'string',
                format: 'password',
                writeOnly: true,
                description: '用户密码',
                minLength: 5,
                maxLength: 20
              },
              phonenumber: {
                type: 'string',
                description: '手机号码',
                pattern: '^1[3-9]\\d{9}$'
              },
              email: { type: 'string', format: 'email', description: '用户邮箱', maxLength: 50 },
              sex: { type: 'string', description: '用户性别' },
              status: { type: 'string', description: '帐号状态' },
              admin: { type: 'boolean', readOnly: true }
            }
          }
        ]
      },
      StoreShop: {
        allOf: [
          { $ref: '#/components/schemas/BaseEntity' },
          {
            type: 'object',
            required: ['shopCode', 'shopName', 'region', 'status'],
            properties: {
              shopId: { type: 'integer', format: 'int64', description: '门店ID' },
              shopCode: {
                type: 'string',
                description: '门店编码',
                pattern: '^S\\d{4}$',
                maxLength: 5
              },
              shopName: { type: 'string', description: '门店名称', maxLength: 30 },
              region: { type: 'string', description: '所属区域' },
              status: { type: 'string', description: '营业状态' },
              managerId: { type: 'integer', format: 'int64', description: '店长' },
              managerName: { type: 'string', description: '店长姓名', readOnly: true },
              phone: { type: 'string', description: '联系电话', pattern: '^1[3-9]\\d{9}$' },
              address: { type: 'string', description: '门店地址', maxLength: 100 },
              openDate: { type: 'string', format: 'date', description: '开业日期' },
              longitude: { type: 'number', description: '地图横坐标' },
              latitude: { type: 'number', description: '地图纵坐标' },
              photo: { type: 'string', description: '门店照片' }
            }
          }
        ]
      },
      StoreOrderItem: {
        type: 'object',
        properties: {
          itemId: { type: 'integer', format: 'int64' },
          productName: { type: 'string', description: '商品' },
          sku: { type: 'string', description: 'SKU' },
          price: { type: 'number', description: '单价' },
          quantity: { type: 'integer', description: '数量' }
        }
      },
      StoreOrder: {
        allOf: [
          { $ref: '#/components/schemas/BaseEntity' },
          {
            type: 'object',
            properties: {
              orderId: { type: 'integer', format: 'int64', description: '订单ID' },
              orderNo: { type: 'string', description: '订单号', readOnly: true },
              shopId: { type: 'integer', format: 'int64', description: '门店' },
              shopName: { type: 'string', description: '门店名称', readOnly: true },
              channel: { type: 'string', description: '下单渠道' },
              status: { type: 'string', description: '订单状态' },
              amount: { type: 'number', description: '订单金额' },
              customerName: { type: 'string', description: '客户姓名' },
              customerPhone: { type: 'string', description: '客户电话' },
              payTime: dateTime('支付时间'),
              shipTime: dateTime('发货时间'),
              items: { type: 'array', items: { $ref: '#/components/schemas/StoreOrderItem' } }
            }
          }
        ]
      }
    }
  }
}
