const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const bases = fs.readFileSync(path.join(__dirname, '../js/bases.js'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8');
test('base: puerta con código, cofre seguro, foco, refuerzo y reparación', () => {
  for (const token of ['Puerta con código','Cofre seguro','Foco de base','useDoor','useChest','repairCost','applyLevelVisual','attachHealthBar']) assert.ok(bases.includes(token), token);
  assert.ok(main.includes('nearbyAction'));
  assert.ok(bases.includes("filter((s) => s.fixed)"));
});
