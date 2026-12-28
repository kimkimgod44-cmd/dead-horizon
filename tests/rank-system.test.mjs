import test from 'node:test';
import assert from 'node:assert/strict';
import { RANK_STEPS, rankFromRp, scoreMatch, applyDelta } from '../js/rank-system.mjs';

test('rangos con los puntos de entrada de Free Fire', () => {
  assert.equal(rankFromRp(1000).name, 'Bronce I');
  assert.equal(rankFromRp(1300).name, 'Plata I');
  assert.equal(rankFromRp(1600).name, 'Oro I');
  assert.equal(rankFromRp(2100).name, 'Platino I');
  assert.equal(rankFromRp(2600).name, 'Diamante I');
  assert.equal(rankFromRp(3200).name, 'Heroico');
  assert.ok(RANK_STEPS.every((r, i) => i === 0 || r.rp > RANK_STEPS[i - 1].rp));
});

test('cada partida suma entre +1 y +95 o resta entre -1 y -35, nunca 0', () => {
  const all = [];
  for (let t = 0; t <= 6000; t += 300) for (let k = 0; k <= 150; k += 25) for (const d of [1, 2, 8]) for (const died of [true, false]) {
    all.push(scoreMatch({ time: t, kills: k, distance: t * 3, explored: t / 10, days: d, died, victory: !died && d > 3 }).delta);
  }
  assert.ok(Math.min(...all) >= -35 && Math.min(...all) < 0);
  assert.ok(Math.max(...all) <= 95 && Math.max(...all) > 0);
  assert.ok(!all.includes(0));
});

test('morir el primer día resta menos si se sobrevivió bien las primeras horas', () => {
  const rapido = scoreMatch({ time: 60, kills: 0, distance: 20, explored: 2, days: 1, died: true }).delta;
  const bueno = scoreMatch({ time: 1200, kills: 30, distance: 1800, explored: 70, days: 1, died: true }).delta;
  assert.ok(rapido < bueno && bueno < 0);
  assert.ok(scoreMatch({ time: 1500, kills: 25, distance: 1500, explored: 50, days: 3, died: true }).delta > 0);
});

test('los PR no bajan de Bronce I', () => {
  assert.equal(applyDelta(1010, -35), 1000);
  assert.equal(applyDelta(1000, 95), 1095);
});
