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
