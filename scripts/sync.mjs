import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import semver from 'semver';
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index';

const indexUrl = 'https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const oid = /^[a-f0-9]{40}$/;
const namePattern = /^[a-z0-9._-]+$/;
const branchPattern = /^[A-Za-z0-9][A-Za-z0-9_./-]*$/;

export function accept(plugin, channel, candidate) {
  if (!candidate) return false;
  const { version } = candidate;
  if (!semver.valid(version) || Boolean(semver.prerelease(version)) !== (channel === 'next')) return false;
  if (plugin.versions.some(v => semver.eq(v.version, version))) return false;
  const current = plugin['dist-tags']?.[channel];
  const stable = plugin['dist-tags']?.latest;
  if (current && !semver.gt(version, current)) return false;
  if (channel === 'next' && stable && !semver.gt(version, stable)) return false;
  plugin.versions.push(candidate);
  plugin.versions.sort((a,b) => semver.rcompare(a.version,b.version));
  (plugin['dist-tags'] ??= {})[channel] = version;
  if (channel === 'latest' && plugin['dist-tags'].next && !semver.gt(plugin['dist-tags'].next, version)) {
    delete plugin['dist-tags'].next;
  }
  return true;
}

function git(cwd, args, optional = false) {
  const p = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, maxBuffer: 2 * 1024 * 1024 });
  if (p.status === 0) return p.stdout.trim();
  if (optional && p.status === 128 &&
    /does not exist in|exists on disk, but not in/i.test(p.stderr ?? '')) return null;
  throw new Error('git ' + args[0] + ' failed: ' + (p.stderr?.trim() || p.error?.message || p.status));
}

function at(cwd, sha) {
  const raw = git(cwd, ['show', sha + ':package.json'], true);
  return raw === null ? null : JSON.parse(raw);
}

function readBranch(root, source, channel, branch, current) {
  if (!/^over04\/[A-Za-z0-9_.-]+$/.test(source.repository) || !namePattern.test(source.name) ||
    !branchPattern.test(branch) || branch.includes('..')) throw Error('Invalid source repository or branch');
  const domain = 'https://github.com/' + source.repository;
  const checkout = mkdtempSync(join(root, 'plugin-'));
  git(root, ['clone', '--quiet', '--no-checkout', '--filter=blob:none', '--single-branch', '--branch', branch, domain + '.git', checkout]);
  const head = git(checkout, ['rev-parse', 'HEAD']);
  const manifest = at(checkout, head);
  if (!manifest || manifest.name !== source.name || !semver.valid(manifest.version) ||
    Boolean(semver.prerelease(manifest.version)) !== (channel === 'next') ||
    (current && !semver.gt(manifest.version, current))) return null;

  // Pin the first commit carrying this version, not a later same-version code change.
  const history = git(checkout, ['log', '--first-parent', '--format=%H', 'HEAD', '--', 'package.json']).split('\n');
  let commit = head;
  for (const sha of history) {
    if (!oid.test(sha) || at(checkout, sha)?.version !== manifest.version) break;
    commit = sha;
  }
  const pinned = at(checkout, commit);
  if (pinned?.name !== source.name || !pinned.dsh?.bundle || !semver.validRange(pinned.engines?.dsh ?? 'not-a-range')) {
    throw Error('The version commit is not a valid DSH bundle: ' + source.name + ' ' + commit);
  }
  return { version: pinned.version, publishTimestamp: Number(git(checkout, ['show', '-s', '--format=%ct', commit])),
    source: { type: 'git', url: domain, commit }, engines: { dsh: pinned.engines.dsh } };
}

export function sync() {
  const index = read('dsh-index.json');
  const sources = read('sources.json');
  parseMarketIndex(index, indexUrl);
  const root = mkdtempSync(join(tmpdir(), 'over04-plugin-index-'));
  try {
    for (const source of sources) {
      const plugin = index.plugins.find(p => p.name === source.name);
      if (!plugin) throw Error('Add the plugin’s initial verified version to the index first: ' + source.name);
      for (const channel of ['latest', 'next']) {
        const branch = source.channels[channel];
        if (!branch) continue;
        const candidate = readBranch(root, source, channel, branch, plugin['dist-tags']?.[channel]);
        if (accept(plugin,channel,candidate)) console.log('Indexed', plugin.name, channel, candidate.version, candidate.source.commit);
      }
    }
    parseMarketIndex(index, indexUrl);
    if (!process.argv.includes('--dry-run')) writeFileSync('dsh-index.json', JSON.stringify(index,null,2) + '\n');
    console.log('DSH index validated.');
  } finally { rmSync(root, { recursive: true, force: true }); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) sync();
