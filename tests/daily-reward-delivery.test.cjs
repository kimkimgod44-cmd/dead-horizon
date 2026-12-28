const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let importId = 0;
function dataModule(source) {
  return 'data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + (++importId);
}
function makeStorage() {
  const values = new Map();
  global.localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value))
  };
  return values;
}
async function loadDailyMissions() {
  const root = path.join(__dirname, '../js');
  const wallet = dataModule(fs.readFileSync(path.join(root, 'reward-wallet.mjs'), 'utf8'));
  const guard = dataModule(fs.readFileSync(path.join(root, 'mission-claim-guard.mjs'), 'utf8'));
  let source = fs.readFileSync(path.join(root, 'daily-missions.js'), 'utf8');
  source = source.replace("'./reward-wallet.mjs'", `'${wallet}'`);
  source = source.replace("'./mission-claim-guard.mjs'", `'${guard}'`);
  return import(dataModule(source));
}

test('mission outbox retries failed inventory delivery without paying coins twice and without granting XP', async () => {
  makeStorage();
  const { DailyMissions } = await loadDailyMissions();
  const inventoryReceipts = new Set();
  let allowInventorySave = false;
  const inventory = {
    addItemOnce(id, qty, receipt) {
      if (!allowInventorySave) return 0;
      inventoryReceipts.add(receipt);
      return qty;
    },
    hasRewardReceipt(receipt) { return inventoryReceipts.has(receipt); }
  };
  const daily = Object.create(DailyMissions.prototype);
  daily.game = { inventory };
  daily.data = {
    pendingDeliveries: [{
      id: 'daily:2099-01-02:kills',
      xp: 120,
      coins: 30,
      items: [{ id: 'bandage', qty: 1 }]
    }]
  };

  daily.deliverPendingRewards();
  assert.equal(daily.data.pendingDeliveries.length, 1);
  const walletAfterFirstAttempt = JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1'));
  assert.equal(walletAfterFirstAttempt.coins, 380);
  assert.equal(walletAfterFirstAttempt.bonusXp, 0);

  allowInventorySave = true;
  daily.deliverPendingRewards();
  assert.equal(daily.data.pendingDeliveries.length, 0);
  const walletAfterRetry = JSON.parse(localStorage.getItem('cloneXit.rewardWallet.v1'));
  assert.equal(walletAfterRetry.coins, 380);
  assert.equal(walletAfterRetry.bonusXp, 0);
  assert.equal(inventoryReceipts.size, 1);
});
