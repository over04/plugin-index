import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import semver from 'semver';
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index';

const indexUrl = 'https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const oid = /^[a-f0-9]{40}$/;
const tagPrefix = 'refs/tags/dsh-dist/v';
const previewLimit = 3;
const isPreview = version => semver.prerelease(version) !== null;

// All stable releases remain listed. Only the newest three previews are
// advertised; older Git tags are unaffected and can still be installed directly.
function visibleVersions(versions) {
  let previews = 0;
  return [...versions].sort((a,b) => semver.rcompare(a.version,b.version))
    .filter(row => !isPreview(row.version) || ++previews <= previewLimit);
}

function git(cwd, args) {
  const p = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 90000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, maxBuffer: 2 * 1024 * 1024 });
  if (p.status === 0) return p.stdout.trim();
  throw new Error('git ' + args[0] + ' failed: ' + (p.stderr?.trim() || p.error?.message || p.status));
}

export function parseTags(output) {
  const rows = [];
  for (const line of output.split('\n')) {
    const [commit, ref] = line.trim().split(/\s+/);
    if (!ref?.startsWith(tagPrefix)) continue;
    const version = ref.slice(tagPrefix.length);
    if (!oid.test(commit) || semver.valid(version) !== version || version.includes('+')) {
      throw Error('Invalid distribution tag: ' + ref);
    }
    rows.push({ commit, ref, version });
  }
  return rows.sort((a,b) => semver.compare(a.version,b.version));
}

export function reconcile(plugin, entries, legacySeed) {
  if (entries.length === 0) return false;
  const versions = new Map(plugin.versions
    .filter(v => v.source.type !== 'git' || v.source.commit !== legacySeed)
    .map(v => [v.version, v]));
  for (const v of entries) {
    const existing = versions.get(v.version);
    if (existing && (existing.source.type !== 'git' || existing.source.commit !== v.source.commit ||
      existing.source.url !== v.source.url)) throw Error('Distribution version cannot be repointed: ' + v.version);
    if (!existing) versions.set(v.version, v);
  }
  const sorted = visibleVersions(versions.values());
  const stable = sorted.find(v => !isPreview(v.version));
  const preview = sorted.find(v => isPreview(v.version) &&
    (!stable || semver.gt(v.version,stable.version)));
  const dist = { ...(stable ? { latest: stable.version } : {}), ...(preview ? { next: preview.version } : {}) };
  plugin.versions = sorted;
  plugin['dist-tags'] = dist;
  return true;
}

// Fetch public Git objects and inspect the JSON as data. No plugin code is run by the index.
export function readDistribution(temp, url, source, known = []) {
  const tags = parseTags(git(temp, ['ls-remote','--tags','--refs',url,tagPrefix + '*']));
  if (!tags.length) return [];
  const cached = new Map(known.map(v => [v.version,v]));
  const out = [];
  let initialized = false;
  // Check all known tags for retargeting before choosing what to display.
  for (const tag of tags) {
    const recorded = cached.get(tag.version);
    if (recorded && (recorded.source.type !== 'git' || recorded.source.commit !== tag.commit)) {
      throw Error('Distribution tag was changed after publication: '+tag.ref);
    }
  }
  // Avoid refetching every retired preview on each scheduled sync.
  for (const tag of visibleVersions(tags)) {
    const recorded = cached.get(tag.version);
    if (recorded) {
      out.push(recorded);
      continue;
    }
    if (!initialized) {
      git(temp,['init','-q']);
      initialized = true;
    }
    git(temp,['fetch','--quiet','--no-tags','--depth=1',url,tag.ref]);
    const commit = git(temp,['rev-parse','FETCH_HEAD^{commit}']);
    if (commit !== tag.commit) throw Error('Tag moved or is not a lightweight commit tag: '+tag.ref);
    const manifest = JSON.parse(git(temp,['show',commit+':package.json']));
    if (manifest.name !== source.name || manifest.version !== tag.version || !manifest.dsh?.bundle ||
      typeof manifest.engines?.dsh !== 'string' || !semver.validRange(manifest.engines.dsh)) {
      throw Error('Distribution tag and DSH package manifest disagree: '+tag.ref);
    }
    out.push({ version: tag.version, publishTimestamp: Number(git(temp,['show','-s','--format=%ct',commit])),
      source: { type:'git',url:'https://github.com/'+source.repository,commit:tag.commit },
      engines: { dsh:manifest.engines.dsh } });
  }
  return out;
}

export function sync() {
  const index = read('dsh-index.json');
  const sources = read('sources.json');
  parseMarketIndex(index,indexUrl);
  const temp = mkdtempSync(join(tmpdir(),'over04-plugin-index-'));
  try {
    for (const source of sources) {
      if (!/^over04\/[A-Za-z0-9_.-]+$/.test(source.repository) || !/^[a-z0-9._-]+$/.test(source.name)) {
        throw Error('Invalid published source');
      }
      const existing = index.plugins.find(plugin => plugin.name === source.name);
      const url = 'https://github.com/'+source.repository;
      const entries = readDistribution(mkdtempSync(join(temp,'plugin-')),url+'.git',source,existing?.versions);
      if (!entries.length) continue;
      const plugin = existing ?? { name:source.name,title:source.title,description:source.description,
        author:'over04',repository:{url},versions:[] };
      reconcile(plugin,entries,source.legacySeed);
      if (!existing) index.plugins.push(plugin);
      console.log('Indexed',source.name,JSON.stringify(plugin['dist-tags']));
    }
    parseMarketIndex(index,indexUrl);
    if (!process.argv.includes('--dry-run')) writeFileSync('dsh-index.json',JSON.stringify(index,null,2)+'\n');
    console.log('DSH index validated.');
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) sync();
