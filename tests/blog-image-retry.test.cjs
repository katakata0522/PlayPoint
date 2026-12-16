'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { retryableBlogImages, RetryableBlogImagesError, verifyBlogWithOneImageRetry } = require('../.github/scripts/blog-image-retry.cjs');
const image='/articles/thumbnails/test.webp', icon='/images/game-icons/example.webp';
const req = url => 'request: net::ERR_FAILED ' + url;
const fail = 'console: Failed to load resource: net::ERR_FAILED';
test('only matching transient image GET records are eligible, deduplicated', () => {
 assert.deepEqual(retryableBlogImages([req(image),fail,req(icon),fail,req(icon)],[image,icon,icon],[image,icon]),[image,icon]);
 for(const extras of ['response: 404 '+image,'response: 500 '+image,'pageerror: JS', 'request: net::ERR_FAILED /assets/site.css','console: unrelated']) {
   assert.deepEqual(retryableBlogImages([req(image),fail,extras],[image]),[]);
 }
 for(const path of ['/other/test.webp', '/images/game-icons/test.svg', 'https://example.com/images/game-icons/example.webp','/images/game-icons/test.webp?x=1','/images/game-icons/a/b.webp']) {
   assert.deepEqual(retryableBlogImages([req(path),fail],[path]),[]);
 }
 assert.deepEqual(retryableBlogImages([req(image), fail,fail],[image],[image,image]),[]);
 assert.deepEqual(retryableBlogImages([req(image),fail],[image],[icon]),[]);
 assert.deepEqual(retryableBlogImages([req(image),fail],[image]),[]);
 assert.deepEqual(retryableBlogImages([fail],[image]),[]);
 assert.deepEqual(retryableBlogImages([req(image)],[icon]),[]);
 assert.deepEqual(retryableBlogImages(Array(13).fill(req(image)),Array(13).fill(image)),[]);
});
test('successful Blog has zero retry; a real assertion is never retried', async() => {
 let n=0; const onRetry=()=>assert.fail('should never retry');
 assert.deepEqual(await verifyBlogWithOneImageRetry(async()=>{n++;return {ok:true}},onRetry),{ok:true});
 await assert.rejects(verifyBlogWithOneImageRetry(async()=>{n++;throw new Error('Blog result status missing')},onRetry),/Blog result/);
 assert.equal(n,2);
});
test('starts a fresh full check once with the exact list of images', async() => {
 const attempts=[], diagnostics=[];
 const checked=await verifyBlogWithOneImageRetry(async(paths,canRetry)=>{
  attempts.push({paths,canRetry});
  if(canRetry) throw new RetryableBlogImagesError([image,icon],'request failure');
  return {initial:{cards:1}};
 },(...args)=>diagnostics.push(args));
 assert.deepEqual(attempts,[{paths:[],canRetry:true},{paths:[image,icon],canRetry:false}]);
 assert.deepEqual(checked,{initial:{cards:1},recoveredImages:[image,icon]});
 assert.deepEqual(diagnostics,[[[image,icon],'request failure']]);
});
test('repeat fault, invalid media or failed evidence writes never turn green', async() => {
 for(const reason of ['HTTP 404', 'wrong MIME type', 'image decode failure', 'page layout changed']) {
  let n=0;
  await assert.rejects(verifyBlogWithOneImageRetry(async()=>{if(++n===1)throw new RetryableBlogImagesError([image],'first');throw new Error(reason);},()=>{}),e=>e.message===reason);
  assert.equal(n,2);
 }
 let n=0;
 await assert.rejects(verifyBlogWithOneImageRetry(async()=>{n++;throw new RetryableBlogImagesError([image],'first');},()=>{throw new Error('Disk write failed')}),/Disk write failed/);
 assert.equal(n,1);
});
