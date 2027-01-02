'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { withStorageWriteLock } = require('../js/storage-write-lock.js');
const defaults = {setTimeout,clearTimeout,AbortController};
test('native-only lock acquires key and returns callback result', async()=>{
  let called=0;
  const platform={...defaults,navigator:{locks:{request(name,options,fn){assert.equal(name,'playpoint-storage-write-v1:key');assert.equal(options.mode,'exclusive');called++;return Promise.resolve(fn());}}}};
  assert.equal(await withStorageWriteLock('key',()=>42,platform),42);assert.equal(called,1);
});
test('rejected native lock must never attempt an alternate write',async()=>{
  let writes=0,alternate=0;
  const platform={...defaults,navigator:{locks:{request(){return Promise.reject(Error('denied'));}}},indexedDB:{open(){alternate++;throw Error('alternate');}}};
  await assert.rejects(withStorageWriteLock('key',()=>writes++,platform),/denied/);assert.equal(writes,0);assert.equal(alternate,0);
});
test('missing coordination or invalid arguments rejects without write',async()=>{
  let writes=0;await assert.rejects(withStorageWriteLock('key',()=>writes++,{...defaults,navigator:{}}),/No safe/);await assert.rejects(withStorageWriteLock('',()=>writes++,defaults),/required/);assert.equal(writes,0);
});
test('native timeout with no AbortController rejects and prevents late callback from writing',async()=>{
  let timer,held,writes=0,resolveRequest;
  const platform={setTimeout(fn){timer=fn;return 1;},clearTimeout(){},navigator:{locks:{request(_name,_options,fn){held=fn;return new Promise(resolve=>{resolveRequest=resolve;});}}}};
  const request=withStorageWriteLock('key',()=>writes++,platform);await Promise.resolve();timer();await assert.rejects(request,/timed out/);assert.throws(()=>held(),/timed out/);resolveRequest();assert.equal(writes,0);
});
