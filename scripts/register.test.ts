import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { newSource, parseIndexConfig } from './index-config.ts'

const title = { en: 'Test', zh: '测试' }
const config = parseIndexConfig({ repository: 'example/index', title, allowedOwners: ['example'] })
const repository = 'example/new-plugin'
const name = 'my-plugin'

test('dispatch cannot overwrite existing entries or register outside the allowed owners', () => {
  const rows = [{ name, repository, title, description: title }]
  assert.equal(newSource(config, rows, '', ''), undefined)
  assert.equal(newSource(config, rows, name, repository.toUpperCase()), undefined)
  assert.throws(() => newSource(config, rows, name, 'example/fork'), /Conflicting/)
  assert.throws(() => newSource(config, rows, 'other', repository), /Conflicting/)
  assert.throws(() => newSource(config, [], name, 'other/new-plugin'), /owner not allowed/)
  assert.throws(() => newSource(config, [], name, 'example/..'), /Invalid GitHub/)
  assert.throws(() => newSource(config, [], '', repository), /Invalid/)
  assert.throws(() => newSource(config, [], name, ''), /Invalid/)
})

test('first push validates the real dist commit before writing sources and both indexes; retries are idempotent', t => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-enroll-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const repo = join(dir, 'plugin')
  mkdirSync(join(repo, 'locale'), { recursive: true })
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    ...args], { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim()
  const read = (file: string) => readFileSync(join(dir, file), 'utf8')
  const save = (file: string, value: unknown) => writeFileSync(join(dir, file), JSON.stringify(value))
  save('index.config.json', config)
  save('sources.json', [])
  const run = (plugin = name, ...args: string[]) => execFileSync(process.execPath, [fileURLToPath(new URL('./sync.ts', import.meta.url)), ...args], {
    cwd: dir, stdio: 'pipe', env: { ...process.env, PLUGIN_REPOSITORY: repository, PLUGIN_NAME: plugin,
      GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${repo}.insteadOf`, GIT_CONFIG_VALUE_0: `https://github.com/${repository}.git`,
      GIT_ALLOW_PROTOCOL: 'file' },
  })
  git('init', '-q', '-b', 'dist')
  const version = '0.0.1-dev.1'
  save('plugin/package.json', { name, version, description: 'Demo', engines: { dsh: '>=0.2.2-rc.5' }, dsh: { bundle: { patch: './cordis.patch.yml' } } })
  save('plugin/locale/zh.json', { meta: { title: '新插件', description: '插件简介' } })
  writeFileSync(join(repo, 'icon.svg'), '<svg/>')
  git('add', '.'); git('commit', '-qm', 'package')
  const commit = git('rev-parse', 'HEAD')
  save('plugin/dsh-distributions.json', { format: 1, releases: [{ version, commit, source: commit }] })
  git('add', '.'); git('commit', '-qm', 'catalog')
  assert.throws(() => run('wrong-name'), /manifest disagree/)
  run(name, '--dry-run')
  assert.equal(read('sources.json'), '[]')
  run()
  const source = JSON.parse(read('sources.json'))[0]
  assert.deepEqual(source.title, { en: name, zh: '新插件' })
  assert.deepEqual(source.description, { en: 'Demo', zh: '插件简介' })
  assert.equal(source.icon, `https://raw.githubusercontent.com/${repository}/${commit}/icon.svg`)
  for (const file of ['dsh-index-dev.json', 'dsh-index.json']) {
    const [plugin] = JSON.parse(read(file)).plugins
    assert.equal(plugin.name, name)
    assert.equal(plugin.versions[0].source.commit, commit)
  }
  const files = ['sources.json', 'dsh-index-dev.json', 'dsh-index.json']
  const before = files.map(read)
  run()
  assert.deepEqual(files.map(read), before)
})
