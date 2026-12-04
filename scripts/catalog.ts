import semver from 'semver'

export type Channel = 'dev' | 'alpha' | 'rc' | 'stable'
const oid = /^[a-f0-9]{40}$/

export function channelOf(version: string): Channel {
  const [tag] = semver.prerelease(version) ?? []
  if (tag === 'dev' || tag === 'alpha' || tag === 'rc') return tag
  if (tag === undefined) return 'stable'
  throw Error('Unknown distribution channel: ' + version)
}

export function parseCatalog(content: string): { version: string; commit: string }[] {
  const data = JSON.parse(content) as { format?: unknown; releases?: unknown } | null
  if (data?.format !== 1 || !Array.isArray(data.releases)) throw Error('Invalid distribution catalog')
  const seen = new Set<string>()
  return data.releases.map((value: unknown) => {
    if (!value || typeof value !== 'object') throw Error('Invalid distribution row')
    const { version, source, commit } = value as Record<string, unknown>
    if (typeof version !== 'string' || typeof source !== 'string' || typeof commit !== 'string' ||
      !oid.test(commit) || !oid.test(source) || semver.valid(version) !== version || version.includes('+') ||
      seen.has(version)) throw Error('Invalid or duplicate distribution version: ' + String(version))
    channelOf(version)
    seen.add(version)
    return { version, commit }
  })
}
