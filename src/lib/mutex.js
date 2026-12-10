const queues = new Map();

async function withLocks(keys, work) {
  const acquired = [];
  for (const key of [...new Set(keys)].sort()) {
    const previous = queues.get(key) || Promise.resolve();
    let unlock;
    const gate = new Promise((resolve) => { unlock = resolve; });
    const tail = previous.then(() => gate);
    queues.set(key, tail);
    await previous;
    acquired.push(() => {
      unlock();
      if (queues.get(key) === tail) queues.delete(key);
    });
  }
  try {
    return await work();
  } finally {
    for (const unlock of acquired.reverse()) unlock();
  }
}

module.exports = { withLocks };
