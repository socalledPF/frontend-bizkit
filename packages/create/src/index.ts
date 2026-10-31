import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import {
  appVue,
  hotshoeTs,
  envDts,
  indexHtml,
  mainTs,
  packageJson,
  tsconfig,
  userApiTs,
  userPageVue,
  userSchemaTs,
  viteConfig,
  type TemplateOptions,
  type UiLibrary
} from './templates'

export type { UiLibrary }

export interface CreateOptions {
  directory: string
  ui?: UiLibrary
  /** Wire requests, dictionaries, uploads and permissions to RuoYi; default true. */
  ruoyi?: boolean
  name?: string
  /** Write into a non-empty directory. */
  force?: boolean
  /** Version range for the `@hotshoe/*` packages; defaults to this scaffolder's own version. */
  kitVersion?: string
}

const uiLibraries: readonly UiLibrary[] = ['element-plus', 'naive', 'vant']

async function ownVersion() {
  const manifest = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8')
  ) as { version: string }
  return `^${manifest.version}`
}

/** The files of a new project, keyed by path. */
export function renderProject(options: TemplateOptions): Record<string, string> {
  return {
    'package.json': packageJson(options),
    'index.html': indexHtml(options),
    'vite.config.ts': viteConfig,
    'tsconfig.json': tsconfig,
    'src/env.d.ts': envDts,
    'src/main.ts': mainTs(options),
    'src/hotshoe.ts': hotshoeTs(options),
    'src/App.vue': appVue,
    'src/views/user/schema.ts': userSchemaTs(options),
    'src/views/user/api.ts': userApiTs(options),
    'src/views/user/UserPage.vue': userPageVue
  }
}

export async function createProject(options: CreateOptions): Promise<string> {
  const directory = resolve(options.directory)
  const ui = options.ui ?? 'element-plus'
  if (!uiLibraries.includes(ui)) {
    throw new Error(`Unknown UI library "${ui}"; choose one of ${uiLibraries.join(', ')}.`)
  }
  await mkdir(directory, { recursive: true })
  if ((await readdir(directory)).length && !options.force) {
    throw new Error(`Target directory is not empty: ${directory} (use --force to write anyway)`)
  }
  const files = renderProject({
    name: options.name ?? basename(directory),
    ui,
    ruoyi: options.ruoyi ?? true,
    kitVersion: options.kitVersion ?? (await ownVersion())
  })
  for (const [path, content] of Object.entries(files)) {
    const target = resolve(directory, path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content)
  }
  return directory
}

const usage =
  'Usage: create-hotshoe <directory> [--ui element-plus|naive|vant] [--no-ruoyi] [--force]'

export function parseArgs(args: string[]): CreateOptions {
  const options: CreateOptions = { directory: '' }
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === '--ui') options.ui = args[++index] as UiLibrary
    else if (arg.startsWith('--ui=')) options.ui = arg.slice(5) as UiLibrary
    else if (arg === '--no-ruoyi') options.ruoyi = false
    else if (arg === '--force') options.force = true
    else if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}\n${usage}`)
    else options.directory = arg
  }
  if (!options.directory) throw new Error(usage)
  return options
}

export async function runCli(
  args = process.argv.slice(2),
  logger: Pick<Console, 'log' | 'error'> = console
): Promise<number> {
  try {
    const options = parseArgs(args)
    const directory = await createProject(options)
    logger.log(
      `Created ${directory}\n\nNext steps:\n  cd ${options.directory}\n  pnpm install\n  pnpm dev`
    )
    return 0
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error))
    return 1
  }
}
