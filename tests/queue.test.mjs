import test from 'node:test';
import assert from 'node:assert/strict';
import {SyncQueue} from '../src/queue.mjs';

const q=()=>new SyncQueue({leaseMs:100,maxAttempts:3});
test('FIFO and distinct claims',()=>{
  const s=q();s.enqueue('a','first');s.enqueue('b','second');
  const a=s.claim(0),b=s.claim(0);
  assert.equal(a.id,'a');assert.equal(b.id,'b');assert.notEqual(a.token,b.token);assert.equal(s.claim(0),null);
});
test('same id and payload is idempotent even after completion',()=>{
  const s=q();s.enqueue('a','x');const a=s.claim(0);
  s.enqueue('a','x');assert.equal(s.claim(1),null);
  assert.equal(s.ack('a',a.token,2),true);
  s.enqueue('a','x');assert.equal(s.claim(3),null);
  assert.equal(s.snapshot()[0].state,'done');
});
test('conflicting replay must not change original',()=>{
  const s=q();s.enqueue('a','x');assert.throws(()=>s.enqueue('a','y'));
  assert.equal(s.claim(0).payload,'x');
});
test('expired lease can be claimed again; stale tokens cannot ack or fail',()=>{
  const s=q();s.enqueue('a','x');const a=s.claim(0);
  assert.equal(s.claim(99),null);const b=s.claim(100);assert.equal(b.id,'a');assert.notEqual(b.token,a.token);
  assert.equal(s.ack('a',a.token,101),false);assert.equal(s.fail('a',a.token,101),false);
  assert.equal(s.ack('a',b.token,101),true);assert.equal(s.ack('a',b.token,102),false);
});
test('expired token cannot finish even before re-claim',()=>{
  const s=q();s.enqueue('a','x');const a=s.claim(0);
  assert.equal(s.ack('a',a.token,100),false);assert.equal(s.fail('a',a.token,100),false);
  assert.equal(s.claim(100).id,'a');
});
test('explicit failure retries at tail; third failure is terminal',()=>{
  const s=q();s.enqueue('a','x');s.enqueue('b','y');
  const a=s.claim(0);assert.equal(s.fail('a',a.token,1),true);
  const b=s.claim(1);assert.equal(b.id,'b');assert.equal(s.ack('b',b.token,2),true);
  const a2=s.claim(2);assert.equal(a2.id,'a');assert.equal(s.fail('a',a2.token,3),true);
  const a3=s.claim(3);assert.equal(s.fail('a',a3.token,4),true);
  assert.equal(s.claim(4),null);const row=s.snapshot().find(r=>r.id==='a');assert.equal(row.state,'dead');assert.equal(row.attempts,3);
});
test('lease expiration consumes attempt budget and eventually dead-letters',()=>{
  const s=q();s.enqueue('a','x');s.claim(0);s.claim(100);s.claim(200);
  assert.equal(s.claim(300),null);assert.equal(s.snapshot()[0].state,'dead');
});
test('wrong id, token and unknown id have no effect',()=>{
  const s=q();s.enqueue('a','x');s.enqueue('b','y');const a=s.claim(0),b=s.claim(0);
  assert.equal(s.ack('b',a.token,1),false);assert.equal(s.fail('a',b.token,1),false);
  assert.equal(s.ack('absent',a.token,1),false);assert.equal(s.ack('a',a.token,2),true);assert.equal(s.ack('b',b.token,2),true);
});
test('snapshot does not expose mutable state',()=>{
  const s=q();s.enqueue('a','x');const snap=s.snapshot();snap[0].payload='bad';snap[0].state='done';snap.push({});
  assert.equal(s.snapshot().length,1);assert.equal(s.claim(0).payload,'x');
});
test('invalid arguments and configuration rejected',()=>{
  for(const o of [{leaseMs:0},{leaseMs:-1},{leaseMs:1.5},{maxAttempts:0},{maxAttempts:2.5}])assert.throws(()=>new SyncQueue(o));
  const s=q();for(const [id,payload] of [['','x'],[null,'x'],['a',{}]])assert.throws(()=>s.enqueue(id,payload));
  s.enqueue('a','x');for(const n of [-1,NaN,0.5])assert.throws(()=>s.claim(n));
});
