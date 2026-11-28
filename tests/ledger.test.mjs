import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/ledger.mjs';
test('empty and signed integer amounts', () => {
  assert.equal(summarize([]), 0);
  assert.equal(summarize([{id:'a',cents:100},{id:'b',cents:-25}]),75);
});
test('identical replay is counted once', () => {
  assert.equal(summarize([{id:'a',cents:100},{id:'a',cents:100},{id:'b',cents:25}]),125);
});
test('conflicting replay is rejected', () => {
  assert.throws(()=>summarize([{id:'a',cents:100},{id:'a',cents:101}]));
});
test('invalid input and overflow are rejected', () => {
  for (const e of [{id:'',cents:1},{id:'a',cents:1.5},{id:'a',cents:NaN},{id:'a',cents:Number.MAX_SAFE_INTEGER+1}]) assert.throws(()=>summarize([e]));
  assert.throws(()=>summarize([{id:'a',cents:Number.MAX_SAFE_INTEGER},{id:'b',cents:1}]));
});
test('input is unchanged', () => {
  const entries=Object.freeze([Object.freeze({id:'a',cents:1}),Object.freeze({id:'a',cents:1})]);
  assert.equal(summarize(entries),1);
});
