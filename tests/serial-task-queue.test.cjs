const test = require('node:test');
const assert = require('node:assert/strict');

test('serializa guardados y ejecuta el más reciente después del anterior', async () => {
  const { SerialTaskQueue } = await import('../js/serial-task-queue.mjs');
  const queue = new SerialTaskQueue();
  const order = [];
  let release;
  const gate = new Promise((resolve) => { release = resolve; });

  const first = queue.enqueue(async () => {
    order.push('start-1');
    await gate;
    order.push('end-1');
  });
  const second = queue.enqueue(async () => {
    order.push('start-2');
    order.push('end-2');
  });

  await Promise.resolve();
  assert.deepEqual(order, ['start-1']);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(order, ['start-1', 'end-1', 'start-2', 'end-2']);
});

test('un guardado fallido no bloquea los siguientes', async () => {
  const { SerialTaskQueue } = await import('../js/serial-task-queue.mjs');
  const queue = new SerialTaskQueue();
  const order = [];
  await assert.rejects(queue.enqueue(async () => { throw new Error('fallo esperado'); }));
  await queue.enqueue(async () => { order.push('ok'); });
  assert.deepEqual(order, ['ok']);
});
