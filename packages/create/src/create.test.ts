import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createProject, parseArgs, renderProject, runCli } from './index'

const directories: string[] = []
async function tempDir() {
  const directory = await mkdtemp(join(tmpdir(), 'create-hotshoe-'))
  directories.push(directory)
  return directory
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true })))
})

describe('renderProject', () => {
  it('wires the chosen UI library and RuoYi host capabilities', () => {
    const files = renderProject({ name: 'demo', ui: 'naive', ruoyi: true, kitVersion: '^1.2.3' })
    const manifest = JSON.parse(files['package.json'])

    expect(Object.keys(files)).toEqual([
      'package.json',
      '.gitignore',
      'index.html',
      'vite.config.ts',
      'tsconfig.json',
      'src/env.d.ts',
      'src/main.ts',
      'src/hotshoe.ts',
      'src/App.vue',
      'src/views/user/schema.ts',
      'src/views/user/api.ts',
      'src/views/user/UserPage.vue'
    ])
    expect(manifest.dependencies).toMatchObject({
      '@hotshoe/naive': '^1.2.3',
      '@hotshoe/adapter-ruoyi': '^1.2.3',
      'naive-ui': expect.any(String)
    })
    expect(files['src/main.ts']).toContain('naiveAdapter()')
    expect(files['src/main.ts']).not.toContain('index.css')
    expect(files['src/hotshoe.ts']).toContain('ruoyiDictLoader(request)')
    // The template has no login page: navigating to one would load the same page, and its 401, again.
    expect(files['src/hotshoe.ts']).toContain('onUnauthorized')
    expect(files['src/hotshoe.ts']).not.toContain('location')
    expect(files['src/views/user/schema.ts']).toContain('ruoyiDateRange()')
    // RuoYi accepts a user without a password, who then cannot sign in.
    expect(files['src/views/user/schema.ts']).toContain("prop: 'password'")
    expect(files['src/views/user/api.ts']).toContain('ruoyiExport')
    // RuoYi replaces a user's posts and roles with the payload's: an edit has to load them first.
    expect(files['src/views/user/api.ts']).toContain('return { ...data, postIds, roleIds }')
  })

  it('omits RuoYi for other backends and imports UI styles where needed', () => {
    const files = renderProject({ name: 'm', ui: 'vant', ruoyi: false, kitVersion: '^0.1.0' })

    expect(JSON.parse(files['package.json']).dependencies).not.toHaveProperty(
      '@hotshoe/adapter-ruoyi'
    )
    expect(files['src/main.ts']).toContain("import 'vant/lib/index.css'")
    expect(files['index.html']).toContain('viewport-fit=cover')
    expect(files['src/hotshoe.ts']).not.toContain('ruoyi')
    expect(files['src/views/user/schema.ts']).not.toContain('ruoyi')
    expect(files['src/views/user/schema.ts']).not.toContain('password')
    expect(files['src/views/user/api.ts']).not.toContain('ruoyiExport')
    expect(files['src/views/user/api.ts']).not.toContain('roleIds')
  })
})

describe('the admin template', () => {
  it('writes a RuoYi admin named after the project', async () => {
    const directory = await tempDir()
    await createProject({ directory, template: 'admin', name: 'ops' })
    const read = (path: string) => readFile(join(directory, path), 'utf8')

    expect(JSON.parse(await read('package.json')).dependencies).toMatchObject({
      '@hotshoe/adapter-ruoyi': expect.any(String),
      pinia: expect.any(String),
      'vue-router': expect.any(String)
    })
    expect(await read('index.html')).toContain('<title>ops</title>')
    expect(await read('src/router/index.ts')).toContain("APP_TITLE = 'ops'")
    expect(await read('src/views/system/user/index.vue')).toContain('HsCrudPage')
    expect(await read('src/views/system/user/api.ts')).toContain("from '@/hotshoe'")
    expect(await read('src/views/system/user/api.ts')).toContain('detail:')
    expect((await read('.gitignore')).split('\n')).toEqual(
      expect.arrayContaining(['node_modules', 'dist', '*.local'])
    )
  })

  it('is only offered for Element Plus with RuoYi', async () => {
    const directory = await tempDir()

    await expect(createProject({ directory, template: 'admin', ui: 'vant' })).rejects.toThrow(
      'needs Element Plus and RuoYi'
    )
    await expect(createProject({ directory, template: 'admin', ruoyi: false })).rejects.toThrow(
      'needs Element Plus and RuoYi'
    )
    await expect(createProject({ directory, template: 'blog' as never })).rejects.toThrow(
      'Unknown template'
    )
    expect(parseArgs(['app', '--template', 'admin'])).toMatchObject({ template: 'admin' })
    expect(parseArgs(['app', '--template=admin'])).toMatchObject({ template: 'admin' })
  })
})

describe('createProject', () => {
  it('writes the project using its own version for @hotshoe packages', async () => {
    const directory = await tempDir()
    await createProject({ directory, ui: 'element-plus' })

    const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))
    const own = JSON.parse(await readFile(join(import.meta.dirname, '../package.json'), 'utf8'))
    expect(manifest.name).toMatch(/^create-hotshoe-/)
    expect(manifest.dependencies['@hotshoe/vue']).toBe(`^${own.version}`)
    expect(await readFile(join(directory, 'src/views/user/UserPage.vue'), 'utf8')).toContain(
      'HsCrudPage'
    )
  })

  it('refuses non-empty directories unless forced and rejects unknown UI libraries', async () => {
    const directory = await tempDir()
    await writeFile(join(directory, 'keep.txt'), 'x')

    await expect(createProject({ directory })).rejects.toThrow('not empty')
    await expect(createProject({ directory, force: true, name: 'n' })).resolves.toBe(directory)
    await expect(createProject({ directory, force: true, ui: 'antd' as never })).rejects.toThrow(
      'Unknown UI library'
    )
  })

  it('keeps the .gitignore of an existing repository', async () => {
    const directory = await tempDir()
    await writeFile(join(directory, '.gitignore'), 'secrets\n')
    await createProject({ directory, force: true, name: 'n' })

    expect(await readFile(join(directory, '.gitignore'), 'utf8')).toBe('secrets\n')
  })
})

describe('cli', () => {
  it('parses flags in both forms', () => {
    expect(parseArgs(['app', '--ui', 'vant', '--no-ruoyi', '--force'])).toEqual({
      directory: 'app',
      ui: 'vant',
      ruoyi: false,
      force: true
    })
    expect(parseArgs(['--ui=naive', 'app'])).toMatchObject({ directory: 'app', ui: 'naive' })
    expect(() => parseArgs([])).toThrow('Usage')
    expect(() => parseArgs(['app', '--nope'])).toThrow('Unknown option --nope')
  })

  it('reports success and failure through the exit code', async () => {
    const logger = { log: vi.fn(), error: vi.fn() }
    const directory = await tempDir()

    expect(await runCli([directory], logger)).toBe(0)
    expect(logger.log.mock.calls[0][0]).toContain('pnpm dev')
    expect(await runCli([], logger)).toBe(1)
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Usage'))
  })
})
