import test from 'node:test';
import assert from 'node:assert/strict';
import { accept } from './sync.mjs';
const seed = () => ({ 'dist-tags': { latest: '0.1.0' }, versions: [{version:'0.1.0',source:{commit:'original'}}] });
const entry = version => ({version,source:{commit:'new'}});
test('same version and rollback do not repoint the install commit', () => {
  const p=seed();
  assert.equal(accept(p,'latest',entry('0.1.0')),false);
  assert.equal(accept(p,'latest',entry('0.0.9')),false);
  assert.equal(p.versions[0].source.commit,'original');
});
test('preview and stable share index, not the recommended version', () => {
  const p=seed();
  assert.equal(accept(p,'next',entry('0.1.1-dev.1')),true);
  assert.deepEqual(p['dist-tags'],{latest:'0.1.0',next:'0.1.1-dev.1'});
  assert.equal(accept(p,'latest',entry('0.1.1-dev.2')),false);
  assert.equal(accept(p,'next',entry('0.1.1')),false);
  assert.equal(accept(p,'latest',entry('0.1.1')),true);
  assert.deepEqual(p['dist-tags'],{latest:'0.1.1'});
  assert.equal(p.versions.length,3);
});
