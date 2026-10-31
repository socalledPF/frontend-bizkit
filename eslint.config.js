import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import vue from 'eslint-plugin-vue'

const uiLibraries = ['element-plus', 'element-plus/*', 'naive-ui', 'naive-ui/*', 'vant', 'vant/*']
const uiPackages = ['@hotshoe/element-plus', '@hotshoe/naive', '@hotshoe/vant']

function restrict(patterns, message) {
  return {
    'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }]
  }
}

export default [
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.vitepress/dist/**',
      '**/.vitepress/cache/**',
      '**/.vitepress/.temp/**',
      '**/.turbo/**',
      '**/.api-extractor/**',
      '**/etc/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/coverage/**'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Correctness rules only; Prettier owns formatting.
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.vue']
      }
    }
  },
  {
    files: ['**/*.{ts,vue}'],
    rules: {
      'no-undef': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true }
      ],
      // Same as frontend-kit: generic callables and prop contracts need `any`.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      'vue/multi-word-component-names': 'off'
    }
  },
  {
    files: ['scripts/**/*.mjs', '*.config.cjs', '*.config.js'],
    languageOptions: {
      globals: {
        console: 'readonly',
        module: 'readonly',
        process: 'readonly'
      }
    }
  },
  // Layering: the protocol, headless core and Vue binding never reach a UI library.
  {
    files: ['packages/{shared,core,vue}/src/**/*.{ts,vue}'],
    rules: restrict(
      [...uiLibraries, ...uiPackages],
      'shared/core/vue must stay UI-library agnostic; put UI code in an adapter package.'
    )
  },
  {
    files: ['packages/{shared,utils,theme}/src/**/*.ts'],
    rules: restrict(
      [...uiLibraries, ...uiPackages, 'vue', '@hotshoe/*'],
      'shared/utils/theme are the bottom layer and must not depend on Vue or other kit packages.'
    )
  },
  {
    files: ['packages/request/src/**/*.ts'],
    rules: restrict(
      [...uiLibraries, ...uiPackages, 'vue', '@hotshoe/core', '@hotshoe/vue', '@hotshoe/theme'],
      '@hotshoe/request only builds on @hotshoe/shared and @hotshoe/utils.'
    )
  },
  {
    files: ['packages/adapter-ruoyi/src/**/*.ts'],
    rules: restrict(
      [...uiLibraries, ...uiPackages, 'vue', '@hotshoe/core', '@hotshoe/vue', '@hotshoe/theme'],
      'Backend adapters implement host interfaces from @hotshoe/shared on top of @hotshoe/request.'
    )
  },
  {
    files: ['packages/core/src/**/*.ts'],
    rules: restrict(
      [...uiLibraries, ...uiPackages, 'vue', '@hotshoe/vue', '@hotshoe/request', '@hotshoe/theme'],
      '@hotshoe/core is framework-free; reactive state belongs in @hotshoe/vue.'
    )
  },
  {
    files: ['packages/charts-core/src/**/*.ts'],
    rules: restrict(
      [
        ...uiLibraries,
        ...uiPackages,
        'vue',
        'echarts',
        'echarts/*',
        '@hotshoe/core',
        '@hotshoe/vue',
        '@hotshoe/theme',
        '@hotshoe/request',
        '@hotshoe/charts'
      ],
      '@hotshoe/charts-core is framework-free and builds only on @hotshoe/shared and @hotshoe/utils.'
    )
  },
  {
    files: ['packages/charts/src/**/*.{ts,vue}'],
    rules: restrict(
      [...uiLibraries, ...uiPackages],
      'Charts render on every adapter; reach UI components through the @hotshoe/vue registry.'
    )
  },
  {
    files: ['packages/screen/src/**/*.{ts,vue}'],
    rules: restrict(
      [...uiLibraries, ...uiPackages, '@hotshoe/vue'],
      'Screens run without UI adapters; build on @hotshoe/charts and plain DOM.'
    )
  },
  {
    files: ['packages/element-plus/src/**/*.{ts,vue}'],
    rules: restrict(
      ['naive-ui', 'naive-ui/*', 'vant', 'vant/*', '@hotshoe/naive', '@hotshoe/vant'],
      'Adapter packages must not depend on another UI library.'
    )
  },
  {
    files: ['packages/naive/src/**/*.{ts,vue}'],
    rules: restrict(
      [
        'element-plus',
        'element-plus/*',
        'vant',
        'vant/*',
        '@hotshoe/element-plus',
        '@hotshoe/vant'
      ],
      'Adapter packages must not depend on another UI library.'
    )
  },
  {
    files: ['packages/vant/src/**/*.{ts,vue}'],
    rules: restrict(
      [
        'element-plus',
        'element-plus/*',
        'naive-ui',
        'naive-ui/*',
        '@hotshoe/element-plus',
        '@hotshoe/naive'
      ],
      'Adapter packages must not depend on another UI library.'
    )
  },
  // Cross-UI demo pages are written against the contract only.
  {
    files: ['apps/playground-shared/src/**/*.{ts,vue}'],
    rules: restrict(
      [...uiLibraries, ...uiPackages],
      'Shared demo pages must only use @hotshoe/vue contracts so they render on every adapter.'
    )
  }
]
