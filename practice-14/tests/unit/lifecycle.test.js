import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function fixture(close = (done) => done(), timeoutMs) {
  const calls = [];
  const server = {
    close(done) {
      calls.push('http');
      close(done);
    },
  };
  const pool = {
    async end() {
      calls.push('pool');
    },
  };
  const logger = {
    info: (event, data) => calls.push([event, data.signal]),
    error: (event, data) => calls.push([event, data.signal]),
  };
  return { calls, shutdown: createShutdown({ server, pool, logger, timeoutMs }) };
}

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  let drained;
  const { calls, shutdown } = fixture((done) => {
    drained = done;
  });
  const stopping = shutdown('SIGINT');
  await Promise.resolve();
  assert.deepEqual(calls, ['http']);
  drained();
  await stopping;
  assert.deepEqual(calls, ['http', 'pool', ['shutdown_complete', 'SIGINT']]);
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  const { calls, shutdown } = fixture();
  const first = shutdown('SIGTERM');
  assert.equal(shutdown('SIGINT'), first);
  await first;
  assert.deepEqual(calls, ['http', 'pool', ['shutdown_complete', 'SIGTERM']]);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  const { calls, shutdown } = fixture(() => {}, 15);
  await assert.rejects(() => shutdown('SIGTERM'), /Превышено время/);
  assert.deepEqual(calls, ['http', ['shutdown_failed', 'SIGTERM']]);
});

test('при ошибке закрытия HTTP пул всё равно освобождается', async () => {
  const fault = new Error('close failed');
  const { calls, shutdown } = fixture((done) => done(fault));
  await assert.rejects(() => shutdown('SIGTERM'), fault);
  assert.deepEqual(calls, ['http', 'pool', ['shutdown_failed', 'SIGTERM']]);
});
