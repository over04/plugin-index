import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseCatalog,reconcile,readDistribution} from './sync.mjs';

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

const catalog = releases => JSON.stringify({format:1,releases});

test('catalog validates both commit hashes and rejects duplicate versions', () => {
  const entry = {version:'0.1.1-dev.1',commit:'a'.repeat(40),source:'b'.repeat(40)};
  assert.deepEqual(parseCatalog(catalog([entry])),[entry]);
  assert.throws(() => parseCatalog(catalog([entry,entry])),/duplicate/);
  assert.throws(() => parseCatalog(catalog([{...entry,commit:'HEAD'}])),/Invalid/);
});

test('loads a tagless release branch, retains three previews and rejects reassigned hashes', t => {
  const dir = mkdtempSync(join(tmpdir(),'over04-index-test-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const repo = join(dir,'source'), scratch = join(dir,'consumer');
  mkdirSync(repo); mkdirSync(scratch);
  const git = (...args) => execFileSync('git',['-c','user.name=Tester','-c','user.email=test@example.invalid',
    ...args],{cwd:repo,stdio:'pipe',encoding:'utf8'}).trim();
  git('init','-q','-b','dist');
  writeFileSync(join(repo,'README.md'),'source');
  git('add','.'); git('commit','-qm','source');
  const parent = git('rev-parse','HEAD');
  const records = [];
  const add = (version, manifestVersion = version) => {
    writeFileSync(join(repo,'package.json'),JSON.stringify({name:'fixture',version:manifestVersion,
      engines:{dsh:'>=0.2.0-0'},dsh:{bundle:{patch:'./cordis.patch.yml'}}}));
    git('add','.'); git('commit','-qm',version);
    records.push({version,commit:git('rev-parse','HEAD'),source:parent});
  };
  const save = (file = 'dsh-distributions.json') => {
    writeFileSync(join(repo,file),catalog(records));
    git('add','.'); git('commit','-qm','catalog');
  };
  add('0.1.1-dev.1','0.1.0');
  for (const version of ['0.1.1-dev.2','0.1.1-dev.3','0.1.1','0.1.2-dev.1']) add(version);
  save();
  const source = {name:'fixture',repository:'over04/fixture'};
  const result = readDistribution(scratch,repo,source);
  assert.deepEqual(result.map(v => v.version),['0.1.2-dev.1','0.1.1','0.1.1-dev.3','0.1.1-dev.2']);
  const independent = {...source,packageCatalog:true};
  assert.deepEqual(readDistribution(scratch,repo,independent),[]);
  save('dsh-distributions.fixture.json');
  assert.deepEqual(readDistribution(scratch,repo,independent),result);
  assert.equal(git('tag','--list'),'');
  add('0.1.2-dev.2','wrong');
  save();
  assert.throws(() => readDistribution(scratch,repo,source,result),/manifest disagree/);
  records.at(-1).version = '0.1.1-dev.2';
  records.splice(1,1); save();
  assert.throws(() => readDistribution(scratch,repo,source,result),/cannot be repointed/);
});
