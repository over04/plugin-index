import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bumpVersion } from './bump.ts'

test('每个版本位加一，其余低位归零', () => {
  assert.equal(bumpVersion('0.2.1', 'patch'), '0.2.2')
  assert.equal(bumpVersion('0.2.1', 'minor'), '0.3.0')
  assert.equal(bumpVersion('0.2.1', 'major'), '1.0.0')
})

test('从最近一次构建推算，不跨过已有构建', () => {
  assert.equal(bumpVersion('0.2.2-dev.3', 'patch'), '0.2.3')
  assert.equal(bumpVersion('0.2.0-win-linux', 'patch'), '0.2.1')
})

test('未知版本位直接报错', () => {
  assert.throws(() => bumpVersion('0.2.1', 'x' as never), /未知的版本位/)
})
