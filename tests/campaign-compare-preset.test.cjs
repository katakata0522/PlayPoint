'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../campaign/3x/compare.js'), 'utf8');
const example = 'https://playpoint-sim.com/?mode=main&status=1.75&target=diamond&points=3000&multiplier=3';

function compareLinks(hash) {
  const links = [{ href: example }, { href: example }];
  vm.runInNewContext(script, {
    URL, URLSearchParams, window: { location: { hash }, addEventListener() {} },
    document: { querySelectorAll: () => links }
  });
  return links.map(link => new URL(link.href));
}

test('3倍比較は2つの計算リンクに元の条件を渡し、特別獲得率だけを3にする', () => {
  for (const link of compareLinks('#mode=main&status=1&target=gold&points=800&baseRate=1.2&multiplier=1&other=test')) {
    assert.deepEqual(Object.fromEntries(link.searchParams), {
      mode: 'main', status: '1', target: 'gold', points: '800', multiplier: '3', baseRate: '1.2'
    });
  }
  for (const hash of ['', '#official-sources', '#mode=main&points=800']) {
    assert.ok(compareLinks(hash).every(url => url.href === example));
  }
});
