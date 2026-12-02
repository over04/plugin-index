import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseTags,reconcile,readDistribution} from './sync.mjs';

const build = (version, commit = 'a'.repeat(40)) => ({
  version, source: { type:'git',url:'https://github.com/over04/fixture',commit }
});

test('a preview without stable drops legacy seed and only exposes next', () => {
  const packageView = { 'dist-tags': { latest:'0.1.0' }, versions:[build('0.1.0','seed')] };
  assert.equal(reconcile(packageView,[build('0.1.1-dev.1')],'seed'),true);
  assert.deepEqual(packageView['dist-tags'],{next:'0.1.1-dev.1'});
  assert.deepEqual(packageView.versions.map(v => v.version),['0.1.1-dev.1']);
});

test('stable replaces a completed preview series; higher preview remains separate', () => {
  const plugin = {versions:[]};
  reconcile(plugin,[build('0.1.1-dev.2'),build('0.1.1'),build('0.1.2-dev.1')]);
  assert.deepEqual(plugin['dist-tags'],{latest:'0.1.1',next:'0.1.2-dev.1'});
  reconcile(plugin,[build('0.1.2')]);
  assert.deepEqual(plugin['dist-tags'],{latest:'0.1.2'});
  assert.throws(() => reconcile(plugin,[build('0.1.2','b'.repeat(40))]),/repointed/);
});

test('only three newest previews remain visible while every stable version is preserved', () => {
  const plugin = {versions:[]};
  const published = [
    '0.1.1','0.1.2','0.1.3','0.1.4','0.1.4-dev.9','0.1.5-dev.2',
    '0.1.5-dev.11','0.1.5-dev.10','0.1.5-dev.3'
  ].map(v => build(v));
  reconcile(plugin,published);
  assert.deepEqual(plugin.versions.map(v => v.version),[
    '0.1.5-dev.11','0.1.5-dev.10','0.1.5-dev.3','0.1.4','0.1.3','0.1.2','0.1.1'
  ]);
  assert.deepEqual(plugin['dist-tags'],{latest:'0.1.4',next:'0.1.5-dev.11'});
  reconcile(plugin,[build('0.1.5')]);
  assert.deepEqual(plugin['dist-tags'],{latest:'0.1.5'});
  assert.equal(plugin.versions.length,8);
  reconcile(plugin,[build('0.1.6-dev.1')]);
  assert.deepEqual(plugin['dist-tags'],{latest:'0.1.5',next:'0.1.6-dev.1'});
  assert.deepEqual(plugin.versions.filter(v => v.version.includes('-')).map(v => v.version),
    ['0.1.6-dev.1','0.1.5-dev.11','0.1.5-dev.10']);
});

test('only semver tags in the trusted distribution namespace are accepted', () => {
  const hash = 'a'.repeat(40);
  assert.equal(parseTags(hash+'\trefs/tags/other/v0.1.0').length,0);
  assert.equal(parseTags(hash+'\trefs/tags/dsh-dist/v0.1.1-dev.1')[0].version,'0.1.1-dev.1');
  assert.throws(() => parseTags(hash+'\trefs/tags/dsh-dist/vfoo'),/Invalid distribution tag/);
});

test('real Git tag is read and its manifest version is verified', t => {
  const dir = mkdtempSync(join(tmpdir(),'over04-index-test-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const repo = join(dir,'source'); const scratch = join(dir,'consumer');
  mkdirSync(repo); mkdirSync(scratch);
  const git = (...args) => execFileSync('git',['-c','user.name=Tester','-c','user.email=test@example.invalid',...args],{cwd:repo,stdio:'pipe',encoding:'utf8'}).trim();
  git('init','-q');
  writeFileSync(join(repo,'package.json'),JSON.stringify({name:'fixture',version:'0.1.1-dev.1',
    engines:{dsh:'>=0.2.0-0'},dsh:{bundle:{patch:'./cordis.patch.yml'}}}));
  git('add','.'); git('commit','-qm','fixture'); git('tag','dsh-dist/v0.1.1-dev.1');
  const source={name:'fixture',repository:'over04/fixture'};
  const versions=readDistribution(scratch,repo,source);
  assert.equal(versions[0].source.commit,git('rev-parse','HEAD'));
  git('tag','dsh-dist/v0.1.1-dev.2');
  assert.throws(() => readDistribution(scratch,repo,source,versions),/manifest disagree/);
});

test('sync reads only retained preview objects and still checks previously indexed Git tags', t => {
  const root = mkdtempSync(join(tmpdir(),'over04-index-retention-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const repo = join(root,'source'), scratch = join(root,'consumer');
  mkdirSync(repo); mkdirSync(scratch);
  const git = (...args) => execFileSync('git',['-c','user.name=Tester','-c','user.email=test@example.invalid',
    ...args],{cwd:repo,stdio:'pipe',encoding:'utf8'}).trim();
  const publish = (version, manifestVersion = version) => {
    writeFileSync(join(repo,'package.json'),JSON.stringify({name:'fixture',version:manifestVersion,
      engines:{dsh:'>=0.2.0-0'},dsh:{bundle:{patch:'./cordis.patch.yml'}}}));
    git('add','.'); git('commit','-qm',version); git('tag','dsh-dist/v'+version);
  };
  git('init','-q');
  publish('0.1.1-dev.1','0.1.0'); // retired preview objects need not be downloaded
  for (const version of ['0.1.1-dev.2','0.1.1-dev.3','0.1.1','0.1.2-dev.1']) publish(version);
  const source={name:'fixture',repository:'over04/fixture'};
  const result = readDistribution(scratch,repo,source);
  assert.deepEqual(result.map(v => v.version),['0.1.2-dev.1','0.1.1','0.1.1-dev.3','0.1.1-dev.2']);
  publish('0.1.2-dev.2');
  git('tag','-f','dsh-dist/v0.1.1-dev.2'); // now outside the window, but known from the previous index
  assert.throws(() => readDistribution(scratch,repo,source,result),/tag was changed/);
});
