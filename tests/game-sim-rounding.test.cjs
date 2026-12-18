'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'games', 'game-sim.js'), 'utf8');
const ctx = { window: { __TEST_ENV__: true }, document: { readyState: 'loading', addEventListener() {} } };
vm.runInNewContext(source, ctx);
const { calculateGamePoints, localeConfigs } = ctx.window.PP_GAME_SIM_TEST;

for (const [amount, rate, expected] of [[22.5, 1.4, 32], [42.5, 1.4, 60], [82.5, 1.4, 116], [22.49, 1.4, 31], [22.51, 1.4, 32]]) {
    test(`US $ ${amount} at ${rate} pts/$ yields ${expected} pts`, () => {
        const r = calculateGamePoints(amount, 1, rate, localeConfigs.en);
        assert.equal(r.valid, true);
        assert.equal(r.points, expected);
    });
}
test('purchase-by-purchase rounding stays separate from the billing total', () => {
    const r = calculateGamePoints(2.97, 1, 1.6, localeConfigs.en, { purchaseCount: 3, amountPerPurchase: 0.99 });
    assert.equal(r.pointsPerPurchase, 2);
    assert.equal(r.points, 6);
});
test('explicit 0 remains taxable-zero and invalid amounts are not rounded into validity', () => {
    const r = calculateGamePoints(22.5, 1, 1.4, localeConfigs.en, { eligibleAmountPerPurchase: 0 });
    assert.equal(r.points, 0);
    assert.equal(r.usesEligibleAmount, true);
    assert.equal(calculateGamePoints(22.5, 1, 1.4, localeConfigs.en, { eligibleAmountPerPurchase: 22.51 }).valid, false);
});
test('regional rates still apply to their published spending unit', () => {
    for (const [locale, spend, rate, expected] of [['ja', 150, 1, 2], ['ko', 1500, 1, 2], ['zh-TW', 15, 1, 1]]) {
        assert.equal(calculateGamePoints(spend, 1, rate, localeConfigs[locale]).points, expected);
    }
});
