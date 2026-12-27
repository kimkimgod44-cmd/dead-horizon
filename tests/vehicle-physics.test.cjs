'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('CarDynamics no gira sobre el sitio cuando está detenido', async () => {
  const { CarDynamics } = await import('../js/vehicle-physics.js');
  const car = new CarDynamics({ maxSteer: 0.6, wheelBase: 2.7, grip: 8 });
  for (let i = 0; i < 600; i++) car.step(1 / 60, 0, 1, false, false, 1);
  assert.equal(car.heading, 0);
  assert.equal(car.yaw, 0);
});

test('CarDynamics limita la guiñada y permite girar al avanzar', async () => {
  const { CarDynamics } = await import('../js/vehicle-physics.js');
  const car = new CarDynamics({ maxSteer: 0.6, wheelBase: 2.7, grip: 8 });
  car.vz = 16;
  for (let i = 0; i < 120; i++) {
    car.step(1 / 60, 0, 1, false, false, 1);
    assert.ok(Math.abs(car.yaw) <= 1.101, 'yaw supera el límite');
  }
  assert.ok(Math.abs(car.heading) > 0, 'el vehículo debe girar al avanzar');
});


test('SuspensionBody responde a frenada y curva con cabeceo y balanceo visual', async () => {
  const { SuspensionBody } = await import('../js/vehicle-physics.js');
  const suspension = new SuspensionBody({
    wheelRadius: 0.38,
    wheels: [
      { lx: -0.72, lz: 1.05, front: true },
      { lx: 0.72, lz: 1.05, front: true },
      { lx: -0.72, lz: -1.05, front: false },
      { lx: 0.72, lz: -1.05, front: false }
    ],
    restLen: 0.32
  });
  for (let i = 0; i < 120; i++) {
    suspension.step(1 / 60, 0, 0, 0, () => 0, 7, 4);
  }
  assert.ok(Math.abs(suspension.pitch) > 0.0001, 'debe notarse el cabeceo');
  assert.ok(Math.abs(suspension.roll) > 0.0001, 'debe notarse el balanceo');
  assert.ok(Number.isFinite(suspension.y), 'la altura debe mantenerse finita');
});

test('SuspensionBody mantiene valores finitos al pasar por terreno irregular', async () => {
  const { SuspensionBody } = await import('../js/vehicle-physics.js');
  const suspension = new SuspensionBody({
    wheelRadius: 0.38,
    wheels: [
      { lx: -0.72, lz: 1.05, front: true },
      { lx: 0.72, lz: 1.05, front: true },
      { lx: -0.72, lz: -1.05, front: false },
      { lx: 0.72, lz: -1.05, front: false }
    ],
    restLen: 0.32
  });
  const ground = (x, z) => (x > 0.4 && z > 0 ? 0.16 : 0);
  for (let i = 0; i < 240; i++) {
    suspension.step(1 / 60, i * 0.012, 0, 0, ground, 0, 0);
  }
  for (const value of [suspension.y, suspension.pitch, suspension.roll, suspension.vy, suspension.pitchRate, suspension.rollRate]) {
    assert.ok(Number.isFinite(value), 'la suspensión no debe producir NaN ni infinito');
  }
  assert.ok(suspension.wheels.every(w => Number.isFinite(w.visualY)), 'cada rueda debe conservar una altura visual válida');
});


test('SuspensionBody conserva estabilidad con pasos de tiempo variables y baches', async () => {
  const { SuspensionBody } = await import('../js/vehicle-physics.js');
  const suspension = new SuspensionBody({
    wheelRadius: 0.38,
    wheels: [
      { lx: -0.72, lz: 1.05, front: true },
      { lx: 0.72, lz: 1.05, front: true },
      { lx: -0.72, lz: -1.05, front: false },
      { lx: 0.72, lz: -1.05, front: false }
    ],
    restLen: 0.32,
    freq: 1.55
  });
  const ground = (x, z) => (x > 0.35 && x < 0.9 && z > -0.2 && z < 0.5 ? 0.18 : 0);
  const steps = [1 / 60, 1 / 30, 0.05, 1 / 60, 1 / 45];
  for (let i = 0; i < 1200; i++) {
    const dt = steps[i % steps.length];
    const pulse = i > 120 && i < 145 ? 7 : 0;
    suspension.step(dt, (i % 300) * 0.012, 0, 0, ground, pulse, pulse * 0.55);
    for (const value of [suspension.y, suspension.vy, suspension.pitch, suspension.roll, suspension.pitchRate, suspension.rollRate]) {
      assert.ok(Number.isFinite(value), 'la suspensión no debe producir NaN ni infinito');
    }
    assert.ok(Math.abs(suspension.pitch) <= 0.381, 'el cabeceo debe respetar el límite físico');
    assert.ok(Math.abs(suspension.roll) <= 0.381, 'el balanceo debe respetar el límite físico');
    assert.ok(suspension.wheels.every(w => Number.isFinite(w.visualY)), 'las ruedas deben conservar alturas válidas');
  }
});

test('CarDynamics mantiene guiñada limitada al retroceder y girar', async () => {
  const { CarDynamics } = await import('../js/vehicle-physics.js');
  const car = new CarDynamics({ maxSteer: 0.6, wheelBase: 2.7, grip: 8 });
  car.vz = -12;
  for (let i = 0; i < 180; i++) {
    car.step(1 / 60, 0, -1, false, false, 1);
    assert.ok(Math.abs(car.yaw) <= 1.101, 'yaw supera el límite en reversa');
    assert.ok(Number.isFinite(car.heading), 'el rumbo debe permanecer finito');
  }
  assert.ok(Math.abs(car.heading) > 0, 'debe poder maniobrar en reversa');
});
