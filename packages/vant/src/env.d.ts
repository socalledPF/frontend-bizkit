// Vant ships language packs as ES modules with `.d.ts` siblings that TypeScript cannot pair
// with an explicit `.mjs` specifier, which Node needs.
declare module 'vant/es/locale/lang/*.mjs' {
  const messages: Record<string, unknown>
  export default messages
}
