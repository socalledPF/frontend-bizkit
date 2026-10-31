# 连锁门店运营平台（模拟项目）

用来验证组件库的示例项目：由 `@hotshoe/create` 生成骨架，页面由 `hotshoe-codegen` 从后端的 OpenAPI 文档生成后再修改，按 RuoYi 的约定与内置的模拟后端通过 HTTP 通信。验证过程与发现见文档 [模拟项目验证](../../apps/docs/guide/validation.md)。

```bash
pnpm build              # 项目使用各包的构建产物
pnpm dev:example        # http://localhost:4185
```

| 账号     | 密码     | 角色                                         |
| -------- | -------- | -------------------------------------------- |
| admin    | admin123 | 管理员：全部页面与运营大屏                   |
| zhangsan | 123456   | 店长：看板、订单、门店，只能看到旗舰店的数据 |

- `BACKEND=http://localhost:8080 pnpm dev:example` 改为代理到真实的 RuoYi 后端，不再启用模拟后端。
- 模拟后端在 `mock/`：`data.ts` 是种子数据，`server.ts` 是接口，`openapi.ts` 是给代码生成用的文档，`geo.ts` 是虚构城市“滨海市”的地图（不对应任何真实地点）。
- 测试用的接口：`POST /dev-api/__mock/reset` 恢复种子数据，`POST /dev-api/__mock/expire` 让所有会话过期。

重新生成页面（开发服务器运行时）：

```bash
pnpm hotshoe-codegen http://127.0.0.1:4185/dev-api/v3/api-docs --schema StoreShop --name Shop \
  --entity 门店 --base /store/shop --query shopName,shopCode,region,status \
  --dict region=store_region,status=store_status --permission store:shop \
  --request @/hotshoe --out src/views/store/shop
```
