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
