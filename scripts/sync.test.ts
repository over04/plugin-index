import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { knownVersions, readDistribution, selectVersions, type MarketFile, type MarketVersion, type Source } from './sync.ts'
import { parseIndexConfig, parseSources } from './index-config.ts'
import { channelOf } from './catalog.ts'

const entry = (version: string) => ({ version })
const versions = (entries: readonly { version: string }[]): string[] => entries.map((item) => item.version)

test('the dev index keeps the ten newest builds and no releases', () => {
  const entries = ['0.1.1', '0.1.2-dev.1', '0.1.2-dev.2', '0.1.2-dev.3', '0.1.2-dev.4', '0.1.2-dev.5',
    '0.1.2-dev.6', '0.1.2-dev.7', '0.1.2-dev.8', '0.1.2-dev.9', '0.1.2-dev.10', '0.1.2-dev.11'].map(entry)
  const kept = versions(selectVersions(entries, 'dev'))
  assert.equal(kept.length, 10)
  assert.equal(kept[0], '0.1.2-dev.11')
  assert.equal(kept.at(-1), '0.1.2-dev.2')
  assert.ok(kept.every((version) => version.includes('-dev.')))
})

test('a plugin without a release keeps its newest build in the main index', () => {
  assert.deepEqual(versions(selectVersions(['0.1.0-dev.1', '0.1.0-dev.2'].map(entry), 'main')), ['0.1.0-dev.2'])
  assert.deepEqual(versions(selectVersions(['0.1.0-dev.2', '0.1.0-alpha.1'].map(entry), 'main')), ['0.1.0-alpha.1'])
})

test('the main index keeps every release plus the newest alpha and rc builds', () => {
  const entries = ['0.1.0', '0.1.1', '0.1.2',
    '0.1.3-alpha.1', '0.1.3-alpha.2', '0.1.3-alpha.3', '0.1.3-alpha.4',
    '0.1.2-rc.1', '0.1.2-rc.2', '0.1.2-rc.3', '0.1.2-rc.4',
    '0.1.3-dev.1', '0.1.3-dev.2'].map(entry)
  assert.deepEqual(versions(selectVersions(entries, 'main')), [
    '0.1.3-alpha.4', '0.1.3-alpha.3', '0.1.3-alpha.2',
    '0.1.2', '0.1.2-rc.4', '0.1.2-rc.3', '0.1.2-rc.2',
    '0.1.1', '0.1.0',
  ])
})

test('loads a tagless release branch, keeps channels apart and rejects reassigned hashes', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'over04-index-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const repo = join(dir, 'source'), scratch = join(dir, 'consumer')
  mkdirSync(repo); mkdirSync(scratch)
  const git = (...args: string[]): string => execFileSync('git', ['-c', 'user.name=Tester',
    '-c', 'user.email=test@example.invalid', ...args], { cwd: repo, stdio: 'pipe', encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'dist')
  writeFileSync(join(repo, 'README.md'), 'source')
  git('add', '.'); git('commit', '-qm', 'source')
  const parent = git('rev-parse', 'HEAD')
  const records: { version: string; commit: string; source: string }[] = []
  const add = (version: string, manifestVersion = version): void => {
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'fixture', version: manifestVersion,
      engines: { dsh: '>=0.2.0-0' }, dsh: { bundle: { patch: './cordis.patch.yml' } } }))
    git('add', '.'); git('commit', '-qm', version)
    records.push({ version, commit: git('rev-parse', 'HEAD'), source: parent })
  }
  const save = (file = 'dsh-distributions.json'): void => {
    writeFileSync(join(repo, file), JSON.stringify({ format: 1, releases: records }))
    git('add', '.'); git('commit', '-qm', 'catalog')
  }
  add('0.1.1-dev.1')
  for (const version of ['0.1.1-dev.2', '0.1.1-alpha.1', '0.1.1-rc.1', '0.1.1', '0.1.2-dev.1']) add(version)
  save()
  const source: Source = { name: 'fixture', repository: 'over04/fixture',
    title: { en: 'Fixture', zh: '夹具' }, description: { en: 'Fixture', zh: '夹具' } }
  const result = readDistribution(scratch, repo, source)
  assert.deepEqual(versions(selectVersions(result.map((row) => ({
    version: row.version, source: 'a'.repeat(40), commit: row.source.commit, channel: channelOf(row.version),
  })), 'main')), ['0.1.1', '0.1.1-rc.1', '0.1.1-alpha.1'])
  assert.deepEqual(readDistribution(scratch, repo, { ...source, packageCatalog: true }), [])
  save('dsh-distributions.fixture.json')
  assert.equal(readDistribution(scratch, repo, { ...source, packageCatalog: true }).length, 6)
  assert.equal(git('tag', '--list'), '')
  add('0.1.2-dev.2', 'wrong')
  save()
  assert.throws(() => readDistribution(scratch, repo, source, result), /manifest disagree/)
  records.at(-1)!.version = '0.1.1-dev.2'
  records.splice(1, 1); save()
  assert.throws(() => readDistribution(scratch, repo, source, result), /cannot be repointed/)
})

test('different publishers and plugins may independently use 0.0.1-dev.1', () => {
  const title = { en: 'Fixture', zh: '夹具' }
  const a: Source = { name: 'one', repository: 'example/one', title, description: title }
  const b: Source = { ...a, name: 'two', repository: 'example/two' }
  const moved: Source = { ...a, repository: 'other/one' }
  function version(source: Source, commit: string): MarketVersion {
    return { version: '0.0.1-dev.1', publishTimestamp: 1, engines: { dsh: '0.2.2-rc.5' },
      source: { type: 'git', url: 'https://github.com/' + source.repository, commit: commit.repeat(40) } }
  }
  const index = (rows: [Source, MarketVersion][]): MarketFile => ({ format: 1, title,
    plugins: rows.map(([source, entry]) => ({ ...source, author: 'example', repository: { url: entry.source.url }, versions: [entry] })) })
  const both = index([[a, version(a, 'a')], [b, version(b, 'b')]])
  assert.deepEqual(knownVersions([both, both], a), [version(a, 'a')])
  assert.deepEqual(knownVersions([both, both], b), [version(b, 'b')])
  assert.deepEqual(knownVersions([both], moved), [])
  assert.throws(() => knownVersions([both, index([[a, version(a, 'c')]])], a), /disagree/)
})

test('validates a self-owned index before Git operations', () => {
  const title = { en: 'Example', zh: '示例' }
  const config = parseIndexConfig({ repository: 'example/plugins', title, allowedOwners: ['Example'] })
  const row = { name: 'my-plugin', repository: 'example/my-plugin', title, description: title }
  assert.deepEqual(parseSources([row], config), [row])
  assert.throws(() => parseSources([row, row], config), /duplicate plugin name/)
  assert.throws(() => parseSources([{ ...row, repository: 'another/my-plugin' }], config), /owner not allowed/)
  assert.throws(() => parseSources([{ ...row, repository: 'example/..' }], config), /Invalid GitHub repository/)
})
