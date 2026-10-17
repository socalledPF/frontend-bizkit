// An ambient declaration cannot be imported; referencing it from this module lets apps that
// type-check these sources pick it up through the import graph.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./env.d.ts" />
import enUS from 'vant/es/locale/lang/en-US.mjs'
import zhCN from 'vant/es/locale/lang/zh-CN.mjs'

export { enUS, zhCN }
