'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {
  affiliateSection,
  lpFiles,
  normalizeLpContent
} = require('../scripts/insert-lp-monetization.cjs');

const root = path.resolve(__dirname, '..');

test('LP収益セクションの正規化は全対象でbyte-idempotent', () => {
  for (const file of lpFiles) {
    const absolutePath = path.join(root, file);
    const committed = fs.readFileSync(absolutePath, 'utf8');
    const once = normalizeLpContent(committed);
    const twice = normalizeLpContent(once);

    assert.equal(twice, once, `${file}: 2回目の正規化で差分が出ています`);
    assert.equal(
      (once.match(/class="lp-ad-container"/g) || []).length,
      1,
      `${file}: managed AdSense section must appear exactly once`
    );
    assert.ok(once.includes(affiliateSection.trim()), `${file}: canonical monetization section drifted`);
    assert.doesNotMatch(once, /class="lp-affiliate-box"|class="lp-affiliate-btn"/, `${file}: 削除済みの楽天アフィリエイト枠が残っています`);
    assert.doesNotMatch(once, /hb\.afl\.rakuten\.co\.jp|www\.rakuten\.co\.jp\/gpgiftcard/, `${file}: 削除済みの楽天リンクが残っています`);
    assert.doesNotMatch(once, /rel="sponsored/, `${file}: 不要なsponsored属性が残っています`);
  }
});

test('コミット済みLPはcanonical正規化済みである', () => {
  for (const file of lpFiles) {
    const absolutePath = path.join(root, file);
    const committed = fs.readFileSync(absolutePath, 'utf8');
    assert.equal(
      normalizeLpContent(committed),
      committed,
      `${file}: canonical buildの再実行で差分が出ます`
    );
  }
});
