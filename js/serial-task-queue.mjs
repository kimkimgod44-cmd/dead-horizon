// Serializa escrituras remotas para que una respuesta lenta nunca sobrescriba un guardado más reciente.
export class SerialTaskQueue {
  constructor() {
    this.tail = Promise.resolve();
  }

  enqueue(task) {
    const result = this.tail.then(task, task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
