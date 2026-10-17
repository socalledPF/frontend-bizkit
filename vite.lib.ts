import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vitest/config'
import { createCoverageConfig } from './vitest.shared.ts'

interface Manifest {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

/**
 * Vue SFC adapter packages: ESM only, one output module per source module so consumers
 * tree-shake naturally, CSS extracted to dist/style.css and never imported from JS.
 */
export function createVueLibConfig(packageDir: string) {
  const manifest = JSON.parse(readFileSync(resolve(packageDir, 'package.json'), 'utf8')) as Manifest
  const externals = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
  const isExternal = (id: string) =>
    externals.some((name) => id === name || id.startsWith(`${name}/`))

  return defineConfig({
    plugins: [
      vue(),
      dts({
        tsconfigPath: resolve(packageDir, 'tsconfig.json'),
        entryRoot: 'src',
        include: ['src'],
        exclude: ['src/**/*.test.ts', 'src/__tests__/**'],
        pathsToAliases: false
      })
    ],
    build: {
      lib: {
        entry: { index: resolve(packageDir, 'src/index.ts') },
        formats: ['es'],
        cssFileName: 'style'
      },
      sourcemap: true,
      rolldownOptions: {
        external: isExternal,
        output: {
          preserveModules: true,
          preserveModulesRoot: resolve(packageDir, 'src'),
          entryFileNames: '[name].js'
        }
      }
    },
    resolve: {
      dedupe: ['vue']
    },
    test: {
      environment: 'jsdom',
      // Component suites render real UI libraries; leave headroom when turbo runs them in parallel.
      testTimeout: 15_000,
      coverage: createCoverageConfig()
    }
  })
}
