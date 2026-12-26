/** Build the two DSH market indexes: dev builds and released versions. */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import semver from 'semver'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import { channelOf, parseCatalog, type Channel } from './catalog.ts'
import { githubURL, newSource, parseIndexConfig, parseSources, rawIndexBase, readIndexJson, type Source } from './index-config.ts'
export type { Source } from './index-config.ts'

const DEV_FILE = 'dsh-index-dev.json'
const MAIN_FILE = 'dsh-index.json'
const CATALOG_REF = 'refs/heads/dist'
const DEV_LIMIT = 10
const PREVIEW_LIMIT = 3
/** One installable version as the market index defines it. */
export interface MarketVersion {
  readonly version: string
  readonly publishTimestamp: number
  readonly source: { readonly type: 'git'; readonly url: string; readonly commit: string }
  readonly engines: { readonly dsh: string }
}

export interface MarketPlugin {
  name: string
  title: Source['title']
  description: Source['description']
  author: string
  repository: { url: string }
  icon?: string
  versions: MarketVersion[]
}

export interface MarketFile {
  readonly format: 1
  readonly title: Source['title']
  plugins: MarketPlugin[]
}

const descending = (a: { version: string }, b: { version: string }): number => semver.rcompare(a.version, b.version)

/** Versions one index advertises: every dev build up to the limit, or every release plus recent previews. */
export function selectVersions<T extends { version: string }>(entries: readonly T[], index: 'dev' | 'main'): T[] {
  const sorted = [...entries].sort(descending)
  const channel = (entry: T): Channel => channelOf(entry.version)
  if (index === 'dev') return sorted.filter((entry) => channel(entry) === 'dev').slice(0, DEV_LIMIT)
  const preview = (name: Channel): T[] => sorted.filter((entry) => channel(entry) === name).slice(0, PREVIEW_LIMIT)
  const released = [...sorted.filter((entry) => channel(entry) === 'stable'), ...preview('rc'), ...preview('alpha')]
  // A plugin that has never released keeps its newest build visible until it does.
  if (released.length === 0) return sorted.filter((entry) => channel(entry) === 'dev').slice(0, 1)
  return released.sort(descending)
}

function git(cwd: string, args: readonly string[]): string {
  const result = spawnSync('git', args, {
    cwd, encoding: 'utf8', timeout: 90000, maxBuffer: 2 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  if (result.status === 0) return result.stdout.trim()
  throw Error('git ' + String(args[0]) + ' failed: ' + (result.stderr?.trim() || result.error?.message || String(result.status)))
}

/**
 * Read one plugin's distribution branch and validate every commit it advertises.
 * Public Git objects are fetched and their JSON inspected; no plugin code is executed by the index.
 */
export function readDistribution(temp: string, url: string, source: Source, known: readonly MarketVersion[] = []): MarketVersion[] {
  git(temp, ['init', '-q'])
  try { git(temp, ['fetch', '--quiet', '--no-tags', '--depth=1', url, CATALOG_REF]) }
  catch (error) {
    const lookup = spawnSync('git', ['ls-remote', '--exit-code', '--refs', url, CATALOG_REF], {
      cwd: temp, timeout: 30000, stdio: 'ignore', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    })
    if (lookup.status === 2 && known.length === 0) return [] // Registered before its first distribution.
    throw error
  }
  const catalog = source.packageCatalog ? 'dsh-distributions.' + source.name + '.json' : 'dsh-distributions.json'
  if (source.packageCatalog && git(temp, ['ls-tree', 'FETCH_HEAD', '--', catalog]) === '') return []
  const entries = parseCatalog(git(temp, ['show', 'FETCH_HEAD:' + catalog]))
    .filter((entry) => entry.commit !== source.legacySeed)
  // Only the versions an index can advertise are inspected; older builds stay installable by hash.
  const visible = new Set([...selectVersions(entries, 'dev'), ...selectVersions(entries, 'main')]
    .map((entry) => entry.version))
  const cached = new Map(known.map((version) => [version.version, version]))
  for (const entry of entries) {
    if (!visible.has(entry.version)) continue
    const old = cached.get(entry.version)
    if (old && (old.source.type !== 'git' || old.source.commit !== entry.commit)) {
      throw Error('Distribution cannot be repointed: ' + entry.version)
    }
  }
  return entries.filter((entry) => visible.has(entry.version)).map((entry) => {
    const old = cached.get(entry.version)
    if (old) return old
    git(temp, ['fetch', '--quiet', '--no-tags', '--depth=1', url, entry.commit])
    const commit = git(temp, ['rev-parse', 'FETCH_HEAD^{commit}'])
    if (commit !== entry.commit) throw Error('Distribution commit mismatch: ' + entry.version)
    const manifest = JSON.parse(git(temp, ['show', commit + ':package.json'])) as {
      name?: string; version?: string; engines?: { dsh?: string }; dsh?: { bundle?: unknown }
    }
    if (manifest.name !== source.name || manifest.version !== entry.version || !manifest.dsh?.bundle ||
      typeof manifest.engines?.dsh !== 'string' || !semver.validRange(manifest.engines.dsh)) {
      throw Error('Distribution and DSH package manifest disagree: ' + entry.version)
    }
    return {
      version: entry.version,
      publishTimestamp: Number(git(temp, ['show', '-s', '--format=%ct', commit])),
      source: { type: 'git' as const, url: githubURL(source.repository), commit },
      engines: { dsh: manifest.engines.dsh },
    }
  })
}

/** Only read data from an install commit already verified by readDistribution. */
function publishedSource(dir: string, candidate: Source, commit: string): Source {
  const files = new Set(git(dir, ['ls-tree', '-r', '--name-only', commit, '--', 'locale/en.json', 'locale/zh.json', 'icon.svg', 'docs/icon.svg']).split('\n'))
  const json = (file: string): unknown => JSON.parse(git(dir, ['show', commit + ':' + file]))
  const label = (value: unknown) => typeof value === 'string' ? value.trim() : ''
  const manifest = json('package.json')
  const description = manifest && typeof manifest === 'object' && 'description' in manifest ? label(manifest.description) : ''
  function locale(lang: string) {
    const file = 'locale/' + lang + '.json'
    const data = files.has(file) ? json(file) : undefined
    const meta = data && typeof data === 'object' && 'meta' in data ? data.meta : undefined
    const info = meta && typeof meta === 'object' ? meta : {}
    return {
      title: ('title' in info && label(info.title)) || candidate.name,
      description: ('description' in info && label(info.description)) || description || candidate.name,
    }
  }
  const en = locale('en'), zh = locale('zh')
  const icon = ['icon.svg', 'docs/icon.svg'].find(file => files.has(file))
  return {
    ...candidate, title: { en: en.title, zh: zh.title }, description: { en: en.description, zh: zh.description },
    ...(icon ? { icon: `https://raw.githubusercontent.com/${candidate.repository}/${commit}/${icon}` } : {}),
  }
}

function pluginOf(source: Source, versions: readonly MarketVersion[]): MarketPlugin {
  const plugin: MarketPlugin = {
    name: source.name, title: source.title, description: source.description,
    author: source.repository.split('/')[0]!, repository: { url: githubURL(source.repository) }, versions: [...versions],
  }
  if (source.icon) plugin.icon = source.icon
  return plugin
}

export function knownVersions(indexes: readonly MarketFile[], source: Source): MarketVersion[] {
  const url = githubURL(source.repository).toLowerCase()
  const normalize = (value: string) => value.toLowerCase().replace(/\.git$/, '')
  const byVersion = new Map<string, MarketVersion>()
  for (const file of indexes) {
    for (const plugin of file.plugins) {
      if (plugin.name !== source.name || normalize(plugin.repository.url) !== url) continue
      for (const version of plugin.versions) {
        if (normalize(version.source.url) !== url) continue
        const previous = byVersion.get(version.version)
        if (previous && previous.source.commit !== version.source.commit) {
          throw Error('Published indexes disagree for ' + source.name + '@' + version.version)
        }
        byVersion.set(version.version, version)
      }
    }
  }
  return [...byVersion.values()]
}

export function verifySourceConfig() {
  const config = parseIndexConfig(readIndexJson('index.config.json'))
  const registered = readIndexJson('sources.json')
  if (!Array.isArray(registered)) throw Error('sources.json must be an array')
  return { config, sources: parseSources(registered, config), registered }
}

export function sync({ dryRun = false, name = '', repository = '' } = {}): { dev: MarketFile; main: MarketFile } {
  const { config, sources, registered } = verifySourceConfig()
  const pending = newSource(config, sources, name, repository)
  const base = rawIndexBase(config)
  const load = (file: string): MarketFile => {
    try {
      const value = readIndexJson(file)
      parseMarketIndex(value, base + file)
      return value as MarketFile
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return { format: 1, title: config.title, plugins: [] }
    }
  }
  const prior = [load(MAIN_FILE), load(DEV_FILE)]
  const files: Record<'dev' | 'main', MarketFile> = {
    dev: { format: 1, title: { en: config.title.en + ' (dev)', zh: config.title.zh + '（开发版）' }, plugins: [] },
    main: { format: 1, title: config.title, plugins: [] },
  }
  const temp = mkdtempSync(join(tmpdir(), 'dsh-plugin-index-'))
  try {
    for (const row of pending ? [...sources, pending] : sources) {
      const dir = mkdtempSync(join(temp, 'plugin-'))
      const url = githubURL(row.repository) + '.git'
      const entries = readDistribution(dir, url, row, row === pending ? [] : knownVersions(prior, row))
      if (entries.length === 0) {
        if (row === pending) throw Error('No published distribution for ' + row.name)
        console.log('pending distribution', row.name)
        continue
      }
      const source = row === pending ? publishedSource(dir, row, entries.at(-1)!.source.commit) : row
      if (row === pending) registered.push(source)
      for (const index of ['dev', 'main'] as const) {
        const versions = selectVersions(entries, index)
        if (versions.length === 0) continue
        files[index].plugins.push(pluginOf(source, versions))
        console.log(index, source.name, versions.length, versions[0]!.version)
      }
      for (const index of ['dev', 'main'] as const) {
        if (source.replaces) files[index].plugins = files[index].plugins.filter((plugin) => plugin.name !== source.replaces)
      }
    }
    const filesToWrite = [[DEV_FILE, files.dev], [MAIN_FILE, files.main]] as const
    for (const [name, file] of filesToWrite) parseMarketIndex(file, base + name)
    if (pending) parseSources(registered, config)
    if (!dryRun) {
      if (pending) writeFileSync('sources.json', JSON.stringify(registered, null, 2) + '\n')
      for (const [name, file] of filesToWrite) writeFileSync(name, JSON.stringify(file, null, 2) + '\n')
    }
    console.log('DSH indexes validated.')
    return files
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.includes('--check-sources')) {
    const { sources } = verifySourceConfig()
    console.log('Index source configuration validated:', sources.length, 'plugins')
  } else sync({ dryRun: process.argv.includes('--dry-run'), name: process.env.PLUGIN_NAME, repository: process.env.PLUGIN_REPOSITORY })
}
