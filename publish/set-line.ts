/** 切换版本线，是修改 X.Y 的唯一入口。 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import semver from 'semver'
import { IDENTITY, LINE_MARKER, git, parseCatalog, publishedLine } from './publish-dsh.ts'

const DIST = 'refs/heads/dist'
const TRACKING = 'refs/remotes/origin/dist'
const CATALOG = 'dsh-distributions.json'
const MANIFEST = 'package.json'
const LOCK = 'package-lock.json'

/** 把 package.json 的版本改为 X.Y.0，并推送到 dev。 */
export function setLine(options: {
  cwd?: string
  line?: string
  source?: string
  target?: string
  dryRun?: boolean
  log?: (message: string) => void
} = {}): string | null {
  const { cwd = process.cwd(), line = '', source, target = 'refs/heads/dev', dryRun = false, log = console.log } = options
  if (!/^\d+\.\d+$/.test(line)) throw Error('版本线格式应为 X.Y，收到 ' + JSON.stringify(line))
  const commit = source ?? git(cwd, ['rev-parse', 'HEAD'])
  const manifest = JSON.parse(git(cwd, ['show', commit + ':' + MANIFEST])) as { name: string; version: string }
  const lock = JSON.parse(git(cwd, ['show', commit + ':' + LOCK])) as {
    version?: string; packages?: Record<string, { version?: string }>
  }
  if (!lock.packages?.['']) throw Error('缺少根锁文件信息: ' + commit)

  let dist = ''
  try {
    git(cwd, ['fetch', '--quiet', '--no-tags', 'origin', DIST + ':' + TRACKING])
    dist = git(cwd, ['rev-parse', TRACKING])
  } catch { dist = '' }
  const named = 'dsh-distributions.' + manifest.name + '.json'
  const catalog = dist !== '' && git(cwd, ['ls-tree', dist, '--', named]) !== '' ? named : CATALOG
  const entries = dist === '' ? [] : parseCatalog(git(cwd, ['show', dist + ':' + catalog]))
  const current = publishedLine(entries)
  if (current === line) { log('已处于 ' + line + ' 版本线，无需切换'); return null }
  if (current !== '' && semver.gt(current + '.0', line + '.0')) throw Error('版本线只能前进，当前为 ' + current)

  const version = line + '.0'
  if (dryRun) { log('将切换到 ' + version + ' (dry run)'); return version }

  const tree = mkdtempSync(join(tmpdir(), 'dsh-line-'))
  let next = ''
  try {
    const env = { GIT_INDEX_FILE: join(tree, 'index'), ...IDENTITY }
    git(cwd, ['read-tree', commit], { env })
    const manifestNext = { ...manifest, version }
    const lockNext = { ...lock, version, packages: { ...lock.packages, '': { ...lock.packages['']!, version } } }
    for (const [file, contents] of [[MANIFEST, manifestNext], [LOCK, lockNext]] as const) {
      const blob = git(cwd, ['hash-object', '-w', '--stdin'], { input: JSON.stringify(contents, null, 2) + '\n', env })
      git(cwd, ['update-index', '--cacheinfo', '100644,' + blob + ',' + file], { env })
    }
    next = git(cwd, ['commit-tree', git(cwd, ['write-tree'], { env }), '-p', commit], {
      env, input: 'Switch the version line to ' + line + '\n\n' + LINE_MARKER + line + '\n',
    })
  } finally { rmSync(tree, { recursive: true, force: true }) }
  git(cwd, ['push', '--quiet', 'origin', next + ':' + target])
  log(version + ': ' + next + ' <- ' + commit)
  return version
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const argv = process.argv.slice(2)
  const option = (name: string): string | undefined => {
    const index = argv.indexOf('--' + name)
    return index < 0 ? undefined : argv[index + 1]
  }
  setLine({ line: option('line'), source: option('source'), dryRun: argv.includes('--dry-run') })
}
