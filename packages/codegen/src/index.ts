import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { generateCrud, unlabelledProperties, type GenerateOptions } from './generate'
import type { OpenApiDocument } from './openapi'

export { generateCrud, type GenerateOptions }
export { objectSchema, resolveRef, type JsonSchema, type OpenApiDocument } from './openapi'

const usage = `Usage: hotshoe-codegen <openapi.json|url> --schema <Name> [options]
  --name <Interface>      TypeScript interface name (default: schema name)
  --entity <noun>         Record noun for titles, e.g. 用户
  --base <path>           API base path, e.g. /system/user
  --preset ruoyi|rest     Endpoint conventions (default: ruoyi)
  --query a,b             Properties searchable in the query form
  --dict prop=type,...    Dictionary types, e.g. status=sys_normal_disable
  --label prop=text,...   Labels the document lacks, e.g. status=状态
  --omit a,b              Properties to leave out
  --import                Add spreadsheet import (ruoyi preset)
  --permission <prefix>   RuoYi permission prefix, e.g. system:user
  --request <path>        Module exporting \`request\` (default: ../../hotshoe)
  --out <dir>             Output directory (default: current directory)`

export interface CliOptions extends Omit<GenerateOptions, 'document'> {
  input: string
  out: string
}

const list = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const pairs = (value: string) =>
  Object.fromEntries(list(value).map((pair) => pair.split('=') as [string, string]))

export function parseArgs(args: string[]): CliOptions {
  const options: Partial<CliOptions> = { out: '.' }
  const value = (index: number) => {
    const next = args[index + 1]
    if (next === undefined || next.startsWith('--'))
      throw new Error(`Missing value for ${args[index]}\n${usage}`)
    return next
  }
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    switch (arg) {
      case '--schema':
        options.schema = value(index++)
        break
      case '--name':
        options.name = value(index++)
        break
      case '--entity':
        options.entity = value(index++)
        break
      case '--base':
        options.base = value(index++)
        break
      case '--preset':
        options.preset = value(index++) as CliOptions['preset']
        break
      case '--query':
        options.query = list(value(index++))
        break
      case '--omit':
        options.omit = list(value(index++))
        break
      case '--import':
        options.importable = true
        break
      case '--permission':
        options.permission = value(index++)
        break
      case '--request':
        options.requestImport = value(index++)
        break
      case '--out':
        options.out = value(index++)
        break
      case '--dict':
        options.dicts = pairs(value(index++))
        break
      case '--label':
        options.labels = pairs(value(index++))
        break
      default:
        if (arg.startsWith('-')) throw new Error(`Unknown option ${arg}\n${usage}`)
        options.input = arg
    }
  }
  if (!options.input || !options.schema) throw new Error(usage)
  if (options.preset && !['ruoyi', 'rest'].includes(options.preset)) {
    throw new Error(`Unknown preset "${options.preset}"; use ruoyi or rest`)
  }
  return options as CliOptions
}

export async function loadDocument(input: string): Promise<OpenApiDocument> {
  if (/^https?:\/\//.test(input)) {
    const response = await fetch(input)
    if (!response.ok) throw new Error(`Failed to fetch ${input}: ${response.status}`)
    return (await response.json()) as OpenApiDocument
  }
  return JSON.parse(await readFile(input, 'utf8')) as OpenApiDocument
}

export async function runCli(
  args = process.argv.slice(2),
  logger: Pick<Console, 'log' | 'error'> = console
): Promise<number> {
  try {
    const { input, out, ...options } = parseArgs(args)
    const source = { ...options, document: await loadDocument(input) }
    const files = generateCrud(source)
    const directory = resolve(out)
    await mkdir(directory, { recursive: true })
    for (const [file, content] of Object.entries(files)) {
      await writeFile(resolve(directory, file), content)
      logger.log(`Wrote ${resolve(directory, file)}`)
    }
    const unlabelled = unlabelledProperties(source)
    if (unlabelled.length) {
      logger.log(
        `No label for ${unlabelled.join(', ')}: the document does not describe them. ` +
          'Pass --label prop=text,… or edit schema.ts.'
      )
    }
    return 0
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error))
    return 1
  }
}
