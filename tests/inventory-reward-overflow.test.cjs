const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function loadInventoryModule() {
  const itemsSource = fs.readFileSync(path.join(__dirname, '../js/items.js'), 'utf8');
  const itemsUrl = 'data:text/javascript;base64,' + Buffer.from(itemsSource).toString('base64');
  const inventorySource = fs.readFileSync(path.join(__dirname, '../js/inventory.js'), 'utf8')
    .replace("import { ITEMS } from './items.js';", `import { ITEMS } from '${itemsUrl}';`);
  const inventoryUrl = 'data:text/javascript;base64,' + Buffer.from(inventorySource).toString('base64');
  return import(inventoryUrl);
}

test('overflow from a one-time reward is persisted and can be collected later', async () => {
  const store = new Map();
  global.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value))
  };
  const { Inventory } = await loadInventoryModule();
  const inventory = new Inventory();
  inventory.slots = new Array(inventory.maxSlots).fill(null);
  inventory.maxWeight = 1;

  assert.equal(inventory.addItemOnce('bandage', 8, 'daily:test:bandage'), 5);
  assert.equal(inventory.count('bandage'), 5);
  assert.deepEqual(inventory.pendingRewards, [{ id: 'bandage', qty: 3, rewardId: 'daily:test:bandage' }]);
  assert.equal(inventory.addItemOnce('bandage', 8, 'daily:test:bandage'), 0);

  const afterReload = new Inventory();
  assert.equal(afterReload.count('bandage'), 5);
  assert.equal(afterReload.pendingRewards[0].qty, 3);
  afterReload.maxWeight = 1.4;
  assert.equal(afterReload.claimPendingReward(0), 2);
  assert.equal(afterReload.count('bandage'), 7);
  assert.equal(afterReload.pendingRewards[0].qty, 1);
  afterReload.maxWeight = 2;
  assert.equal(afterReload.claimPendingReward(0), 1);
  assert.equal(afterReload.count('bandage'), 8);
  assert.equal(afterReload.pendingRewards.length, 0);
});

test('a pending reward stays available when the inventory has no room', async () => {
  const store = new Map();
  global.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value))
  };
  const { Inventory } = await loadInventoryModule();
  const inventory = new Inventory();
  inventory.slots = new Array(inventory.maxSlots).fill(null);
  inventory.maxWeight = 0;
  assert.equal(inventory.addItemOnce('medkit', 1, 'weekly:test:medkit'), 0);
  assert.equal(inventory.pendingRewards.length, 1);
  assert.equal(inventory.claimPendingReward(0), 0);
  assert.equal(inventory.pendingRewards[0].qty, 1);
});


test('crate batch is persisted in one operation and overflow remains claimable', async () => {
  const store = new Map();
  let writes = 0;
  global.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => { writes++; store.set(key, String(value)); }
  };
  const { Inventory } = await loadInventoryModule();
  const inventory = new Inventory();
  inventory.slots = new Array(inventory.maxSlots).fill(null);
  inventory.maxWeight = 0.5;
  const before = writes;
  assert.equal(inventory.addItemsOnce([
    { id: 'scrap', qty: 10 },
    { id: 'bandage', qty: 2 }
  ], 'crate:test-001'), true);
  assert.equal(writes, before + 1);
  assert.equal(inventory.count('scrap'), 1);
  assert.equal(inventory.pendingRewards.reduce((sum, reward) => sum + reward.qty, 0), 11);
  assert.equal(inventory.addItemsOnce([
    { id: 'scrap', qty: 10 },
    { id: 'bandage', qty: 2 }
  ], 'crate:test-001'), true);
  assert.equal(writes, before + 1);
});

test('crate batch rolls back in-memory state when the single save fails', async () => {
  const store = new Map();
  let fail = false;
  global.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => { if (fail) throw new Error('quota'); store.set(key, String(value)); }
  };
  const { Inventory } = await loadInventoryModule();
  const inventory = new Inventory();
  inventory.slots = new Array(inventory.maxSlots).fill(null);
  const beforeSlots = JSON.stringify(inventory.slots);
  fail = true;
  assert.equal(inventory.addItemsOnce([{ id: 'scrap', qty: 3 }], 'crate:failed'), false);
  assert.equal(JSON.stringify(inventory.slots), beforeSlots);
  assert.equal(inventory.hasRewardReceipt('crate:failed:0'), false);
  assert.equal(inventory.pendingRewards.length, 0);
});


test('restoring a save clamps invalid inventory quantities and weight', async () => {
  const store = new Map();
  global.localStorage = {
    getItem: (key) => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value))
  };
  const { Inventory } = await loadInventoryModule();
  const inventory = new Inventory();
  inventory.maxWeight = 1;
  inventory.importData([
    { id: 'scrap', qty: 999 },
    { id: 'bandage', qty: 1.5 },
    { id: 'not-an-item', qty: 4 },
    { id: 'food', qty: 4 }
  ]);
  assert.deepEqual(inventory.slots[0], { id: 'scrap', qty: 2 });
  assert.equal(inventory.slots[1], null);
  assert.equal(inventory.slots[2], null);
  assert.equal(inventory.slots[3], null);
  assert.ok(inventory.weight <= inventory.maxWeight);
});
