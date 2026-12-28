import test from 'node:test';
import assert from 'node:assert/strict';
import { XP_TABLE, levelFromXp, xpFromStats } from '../js/xp-table.mjs';

test('la tabla tiene 100 niveles crecientes y coincide con los hitos conocidos', () => {
  assert.equal(XP_TABLE.length, 100);
  assert.ok(XP_TABLE.every((v, i) => i === 0 || v > XP_TABLE[i - 1]));
  assert.equal(XP_TABLE[9], 6004);
  assert.equal(XP_TABLE[49], 279860);
  assert.equal(XP_TABLE[99], 32032284);
});

test('el nivel sale de la XP total y llega al máximo en 100', () => {
  assert.equal(levelFromXp(0).level, 1);
  assert.equal(levelFromXp(47).level, 1);
  assert.equal(levelFromXp(48).level, 2);
  assert.equal(levelFromXp(6004).level, 10);
  assert.equal(levelFromXp(32032283).level, 99);
  assert.equal(levelFromXp(32032284).isMax, true);
});

test('la XP solo viene de estadísticas de partida', () => {
  assert.equal(xpFromStats({ kills: 60, days: 3, timeTotal: 1800, victories: 1 }), 450);
  assert.equal(xpFromStats({}), 0);
  assert.equal(xpFromStats({ kills: -5, bonusXp: 99999 }), 0);
});
