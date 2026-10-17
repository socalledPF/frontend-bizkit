import { defineConfig } from 'tsup'

/** Pure TypeScript packages: ESM only, bundled declarations, no Vue SFC. */
export function createTsupConfig(entry: string[] = ['src/index.ts']) {
  return defineConfig({
    entry,
    format: ['esm'],
    target: 'es2022',
    dts: true,
    sourcemap: true,
    clean: true,
    splitting: false
  })
}
