import { readFileSync } from 'node:fs'

export interface Localized { en: string; zh: string }
export interface IndexConfig {
  repository: string
  title: Localized
  allowedOwners: readonly string[]
}
export interface Source {
  readonly name: string
  readonly repository: string
  readonly title: Localized
  readonly description: Localized
  readonly icon?: string
  readonly legacySeed?: string
  readonly replaces?: string
  readonly packageCatalog?: boolean
}

const OWNER = /^[a-z\d](?:[a-z\d-]{0,38})$/i
const REPO = /^[A-Za-z0-9_.-]{1,100}$/
const NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

export function repositoryName(value: unknown): string {
  if (typeof value !== 'string') throw Error('Expected GitHub repository as owner/name')
  const parts = value.split('/')
  if (parts.length !== 2 || !OWNER.test(parts[0]) || !REPO.test(parts[1]) || /^\.+$|\.git$/i.test(parts[1])) {
    throw Error('Invalid GitHub repository: ' + value)
  }
  return value
}

function object(value: unknown, key: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected object: ' + key)
  return value as Record<string, unknown>
}

function localized(value: unknown, key: string): Localized {
  const { en, zh } = object(value, key)
  if (typeof en !== 'string' || !en.trim() || typeof zh !== 'string' || !zh.trim()) throw Error('Missing en/zh text: ' + key)
  return { en: en.trim(), zh: zh.trim() }
}

export function parseIndexConfig(value: unknown): IndexConfig {
  const input = object(value, 'index.config.json')
  const repository = repositoryName(input.repository)
  const { allowedOwners } = input
  if (!Array.isArray(allowedOwners) || !allowedOwners.length || allowedOwners.some(owner => typeof owner !== 'string' || !OWNER.test(owner))) {
    throw Error('allowedOwners must list GitHub repository owners')
  }
  return { repository, title: localized(input.title, 'title'), allowedOwners: [...new Set(allowedOwners.map(owner => owner.toLowerCase()))] }
}

export const rawIndexBase = (config: IndexConfig) => 'https://raw.githubusercontent.com/' + config.repository + '/main/'
export const githubURL = (repository: string) => 'https://github.com/' + repository

export function parseSources(value: unknown, config: IndexConfig): Source[] {
  if (!Array.isArray(value)) throw Error('sources.json must be an array')
  const names = new Set<string>()
  return value.map((item, index) => {
    const input = object(item, 'sources[' + index + ']')
    const { name, icon, legacySeed, replaces, packageCatalog } = input
    if (typeof name !== 'string' || !NAME.test(name) || names.has(name)) throw Error('Invalid or duplicate plugin name: ' + String(name))
    names.add(name)
    const repository = repositoryName(input.repository)
    if (!config.allowedOwners.includes(repository.split('/')[0].toLowerCase())) throw Error('Repository owner not allowed: ' + repository)
    if (icon !== undefined) {
      if (typeof icon !== 'string') throw Error('Expected icon URL: ' + name)
      const url = new URL(icon)
      if (url.protocol !== 'https:' || url.username || url.password) throw Error('Expected a public HTTPS icon: ' + name)
    }
    if (legacySeed !== undefined && (typeof legacySeed !== 'string' || !/^[a-f0-9]{40}$/.test(legacySeed))) throw Error('Invalid legacySeed for ' + name)
    if (replaces !== undefined && (typeof replaces !== 'string' || !NAME.test(replaces) || replaces === name)) throw Error('Invalid replaces for ' + name)
    if (packageCatalog !== undefined && typeof packageCatalog !== 'boolean') throw Error('Invalid packageCatalog for ' + name)
    return { name, repository, title: localized(input.title, name + '.title'), description: localized(input.description, name + '.description'),
      ...(icon === undefined ? {} : { icon }), ...(legacySeed === undefined ? {} : { legacySeed }),
      ...(replaces === undefined ? {} : { replaces }), ...(packageCatalog === undefined ? {} : { packageCatalog }) }
  })
}

/** A dispatch may add an allowed repository, never change an existing mapping. */
export function newSource(config: IndexConfig, sources: readonly Source[], name: string, repository: string): Source | undefined {
  if (!name && !repository) return
  const label = { en: name, zh: name }
  const candidate = parseSources([{ name, repository, title: label, description: label }], config)[0]!
  const sameRepo = (row: Source) => row.repository.toLowerCase() === candidate.repository.toLowerCase()
  const current = sources.find(row => row.name === name)
  if (current && sameRepo(current)) return
  if (current || sources.some(row => sameRepo(row) || row.replaces === name)) {
    throw Error('Conflicting plugin registration: ' + name + ' (' + repository + ')')
  }
  return candidate
}

export const readIndexJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'))
