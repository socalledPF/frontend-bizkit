import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  appVue,
  gitignore,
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
  type ProjectTemplate,
  type TemplateOptions,
  type UiLibrary
} from './templates'

export type { ProjectTemplate, UiLibrary }

export interface CreateOptions {
  directory: string
  ui?: UiLibrary
  /**
   * `page` (default) is one CRUD page to start from. `admin` is a RuoYi admin on Element Plus:
   * captcha login, menus and routes from the backend, error pages and session expiry.
   */
  template?: ProjectTemplate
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
    '.gitignore': gitignore,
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

// Real files, so that they are linted, formatted and tested like the rest of the repository. The
// folder is next to both src and dist.
const adminDirectory = fileURLToPath(new URL('../templates/admin', import.meta.url))

/** The files of a new RuoYi admin, keyed by path. */
export async function renderAdmin(options: TemplateOptions): Promise<Record<string, string>> {
  const files: Record<string, string> = {
    'package.json': packageJson({ ...options, template: 'admin' }),
    '.gitignore': gitignore,
    'src/views/system/user/schema.ts': userSchemaTs(options),
    'src/views/system/user/api.ts': userApiTs(options, '@/hotshoe'),
    'src/views/system/user/index.vue': userPageVue
  }
  for (const entry of await readdir(adminDirectory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = resolve(entry.parentPath, entry.name)
    const content = await readFile(path, 'utf8')
    files[relative(adminDirectory, path).split(sep).join('/')] = content.replaceAll(
      '__APP_TITLE__',
      options.name
    )
  }
  return files
}

export async function createProject(options: CreateOptions): Promise<string> {
  const directory = resolve(options.directory)
  const ui = options.ui ?? 'element-plus'
  if (!uiLibraries.includes(ui)) {
    throw new Error(`Unknown UI library "${ui}"; choose one of ${uiLibraries.join(', ')}.`)
  }
  const template = options.template ?? 'page'
  if (!['page', 'admin'].includes(template)) {
    throw new Error(`Unknown template "${template}"; choose page or admin.`)
  }
  if (template === 'admin' && (ui !== 'element-plus' || options.ruoyi === false)) {
    throw new Error('The admin template needs Element Plus and RuoYi.')
  }
  await mkdir(directory, { recursive: true })
  const existing = await readdir(directory)
  if (existing.length && !options.force) {
    throw new Error(`Target directory is not empty: ${directory} (use --force to write anyway)`)
  }
  const files = await (template === 'admin' ? renderAdmin : renderProject)({
    name: options.name ?? basename(directory),
    ui,
    ruoyi: options.ruoyi ?? true,
    kitVersion: options.kitVersion ?? (await ownVersion())
  })
  // An existing repository may keep its own secrets out of git with it.
  if (existing.includes('.gitignore')) delete files['.gitignore']
  for (const [path, content] of Object.entries(files)) {
    const target = resolve(directory, path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content)
  }
  return directory
}

const usage =
  'Usage: create-hotshoe <directory> [--template page|admin] [--ui element-plus|naive|vant] [--no-ruoyi] [--force]'

export function parseArgs(args: string[]): CreateOptions {
  const options: CreateOptions = { directory: '' }
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === '--ui') options.ui = args[++index] as UiLibrary
    else if (arg.startsWith('--ui=')) options.ui = arg.slice(5) as UiLibrary
    else if (arg === '--template') options.template = args[++index] as ProjectTemplate
    else if (arg.startsWith('--template=')) options.template = arg.slice(11) as ProjectTemplate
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
