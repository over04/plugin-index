/** Build the two DSH market indexes: dev builds and released versions. */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import semver from 'semver'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import { channelOf, parseCatalog, type Channel } from '../publish/publish-dsh.ts'

const DEV_FILE = 'dsh-index-dev.json'
const MAIN_FILE = 'dsh-index.json'
const CATALOG_REF = 'refs/heads/dist'
const DEV_LIMIT = 10
const PREVIEW_LIMIT = 3
const OID = /^[a-f0-9]{40}$/

export interface Source {
  readonly name: string
  readonly repository: string
  readonly title: { en: string; zh: string }
  readonly description: { en: string; zh: string }
  readonly icon?: string
  readonly legacySeed?: string
  readonly replaces?: string
  readonly packageCatalog?: boolean
}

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

const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'))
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
  git(temp, ['fetch', '--quiet', '--no-tags', '--depth=1', url, CATALOG_REF])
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
      source: { type: 'git' as const, url: 'https://github.com/' + source.repository, commit },
      engines: { dsh: manifest.engines.dsh },
    }
  })
}

function pluginOf(source: Source, versions: readonly MarketVersion[]): MarketPlugin {
  const plugin: MarketPlugin = {
    name: source.name, title: source.title, description: source.description,
    author: 'over04', repository: { url: 'https://github.com/' + source.repository }, versions: [...versions],
  }
  if (source.icon) plugin.icon = source.icon
  return plugin
}

export function sync({ dryRun = false } = {}): { dev: MarketFile; main: MarketFile } {
  const sources = read('sources.json') as Source[]
  const load = (file: string): MarketFile => {
    try { return read(file) as MarketFile } catch { return { format: 1, title: { en: '', zh: '' }, plugins: [] } }
  }
  const known = [load(MAIN_FILE), load(DEV_FILE)].flatMap((file) => file.plugins).flatMap((plugin) => plugin.versions)
  const files: Record<'dev' | 'main', MarketFile> = {
    dev: { format: 1, title: { en: 'over04 Plugin Index (dev)', zh: 'over04 插件索引（开发版）' }, plugins: [] },
    main: { format: 1, title: { en: 'over04 Plugin Index', zh: 'over04 插件索引' }, plugins: [] },
  }
  const temp = mkdtempSync(join(tmpdir(), 'over04-plugin-index-'))
  try {
    for (const source of sources) {
      if (!/^over04\/[A-Za-z0-9_.-]+$/.test(source.repository) || !/^[a-z0-9._-]+$/.test(source.name)) {
        throw Error('Invalid published source')
      }
      const url = 'https://github.com/' + source.repository + '.git'
      const entries = readDistribution(mkdtempSync(join(temp, 'plugin-')), url, source, known)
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
    for (const [name, file] of [[DEV_FILE, files.dev], [MAIN_FILE, files.main]] as const) {
      parseMarketIndex(file, 'https://raw.githubusercontent.com/over04/plugin-index/main/' + name)
      if (!dryRun) writeFileSync(name, JSON.stringify(file, null, 2) + '\n')
    }
    console.log('DSH indexes validated.')
    return files
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  sync({ dryRun: process.argv.includes('--dry-run') })
}
