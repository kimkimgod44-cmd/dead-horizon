const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let importId = 0;
async function loadWallet() {
  const source = fs.readFileSync(path.join(__dirname, '../js/reward-wallet.mjs'), 'utf8');
  const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + (++importId);
  return import(url);
}
function storage(seed = {}) {
  const values = new Map(Object.entries(seed));
  global.localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => { if (global.failWalletWrites && key === 'cloneXit.rewardWallet.v1') throw new Error('quota'); values.set(key, String(value)); },
    removeItem: (key) => values.delete(key)
  };
  return values;
}

test('migrates existing coins, bonus XP and weekly cap into one wallet record', async () => {
  const values = storage({
    'cloneXit.coins.v1': '725',
    'cloneXit.bonusXp': '340',
    'cloneXit.weekXpCap.v1': JSON.stringify({ week: 'old-week', earned: 900 })
  });
  const wallet = await loadWallet();
  const data = wallet.getRewardWallet();
  assert.equal(data.coins, 725);
  assert.equal(data.bonusXp, 340);
  assert.equal(data.weekly.earned, 0);
  assert.ok(values.has('cloneXit.rewardWallet.v1'));
});

test('XP and its weekly cap update atomically and a receipt prevents duplicates', async () => {
  storage({ 'cloneXit.coins.v1': '350' });
  const wallet = await loadWallet();
  const first = wallet.addXp(600, 'daily:2026-12-24:kills:xp');
  const duplicate = wallet.addXp(600, 'daily:2026-12-24:kills:xp');
  assert.deepEqual(first, { ok: true, amount: 600 });
  assert.equal(duplicate.duplicate, true);
  assert.equal(wallet.getRewardWallet().bonusXp, 600);
  assert.equal(wallet.getRewardWallet().weekly.earned, 600);
});

test('coins reward receipt is idempotent', async () => {
  storage();
  const wallet = await loadWallet();
  assert.equal(wallet.addCoinsOnce(80, 'weekly:2026-W52:kills:coins').amount, 80);
  assert.equal(wallet.addCoinsOnce(80, 'weekly:2026-W52:kills:coins').amount, 0);
  assert.equal(wallet.getRewardWallet().coins, 430);
});

test('a failed wallet write does not report a successful XP grant', async () => {
  storage();
  const wallet = await loadWallet();
  global.failWalletWrites = true;
  assert.equal(wallet.addXp(100, 'test:xp').ok, false);
  global.failWalletWrites = false;
  assert.equal(wallet.getRewardWallet().bonusXp, 0);
});


test('a completed match XP reward is idempotent by run id', async () => {
  storage();
  const wallet = await loadWallet();
  const rewardId = 'match:run-test-001:xp';
  const first = wallet.addXp(900, rewardId);
  const repeated = wallet.addXp(900, rewardId);
  assert.equal(first.amount, 900);
  assert.equal(repeated.amount, 0);
  assert.equal(wallet.getRewardWallet().bonusXp, 900);
});


test('rejects unsafe coin balances and additions instead of overflowing', async () => {
  storage();
  const wallet = await loadWallet();
  assert.equal(wallet.setWalletCoins(Number.MAX_SAFE_INTEGER + 1), false);
  assert.equal(wallet.addCoinsOnce(Number.MAX_SAFE_INTEGER, 'overflow:coins').ok, false);
  assert.equal(wallet.getRewardWallet().coins, 350);
});

test('rejects XP additions that would exceed safe integer precision', async () => {
  storage({ 'cloneXit.rewardWallet.v1': JSON.stringify({
    version: 1, coins: 350, bonusXp: Number.MAX_SAFE_INTEGER - 2,
    weekly: { week: '2099-W01', earned: 0 }, receipts: []
  }) });
  const wallet = await loadWallet();
  const result = wallet.addXp(10, 'overflow:xp');
  assert.equal(result.ok, false);
  assert.equal(wallet.getRewardWallet().bonusXp, Number.MAX_SAFE_INTEGER - 2);
});
