import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/logger.js';
import { request, startServer } from '../support/http.js';

async function check(ping, path, status, expected, options = {}) {
  const server = await startServer(
    createApp({ store: { ping }, releaseVersion: '1.0.0', ...options }),
  );
  try {
    const answer = await request(server.origin, path, { signal: AbortSignal.timeout(2000) });
    assert.equal(answer.response.status, status);
    assert.ok(answer.response.headers.get('x-request-id'));
    if (expected) {
      assert.deepEqual(answer.body, expected);
    }
    return answer.body;
  } finally {
    await server.close();
  }
}

test('GET /health/live отвечает 200 без обращения к PostgreSQL', async () => {
  await check(() => assert.fail('Liveness must not call ping'), '/health/live', 200, {
    status: 'ok',
  });
});

test('GET /health/ready отвечает 200 и сообщает версию при доступной базе', async () => {
  let calls = 0;
  await check(async () => ++calls === 1, '/health/ready', 200, {
    status: 'ready',
    version: '1.0.0',
  });
  assert.equal(calls, 1);
});

test('GET /health/ready отвечает 503 без внутренних деталей при отказе базы', async () => {
  const expected = { status: 'not_ready', version: '1.0.0' };
  await check(
    async () => {
      throw new Error('private database details');
    },
    '/health/ready',
    503,
    expected,
  );
  await check(async () => false, '/health/ready', 503, expected);
});

test('вариант 3: зависший ping ограничен таймаутом и даёт 503', async () => {
  await check(
    () => new Promise(() => {}),
    '/health/ready',
    503,
    {
      status: 'not_ready',
      version: '1.0.0',
    },
    { readinessTimeoutMs: 20 },
  );
});

test('КР5: /health/metrics отдаёт время работы и память без PostgreSQL', async () => {
  const result = await check(
    () => assert.fail('Metrics must not call ping'),
    '/health/metrics',
    200,
  );
  assert.equal(result.status, 'ok');
  assert.ok(Number.isFinite(result.uptimeSeconds) && result.uptimeSeconds > 0);
  for (const key of ['rss', 'heapUsed', 'heapTotal']) {
    assert.ok(Number.isInteger(result.memoryBytes[key]) && result.memoryBytes[key] > 0);
  }
});

test('КР5: GET /api/health возвращает метрики и фиксируется в JSON-логе', async () => {
  let log;
  const logger = createLogger({ output: { write: (line) => (log = JSON.parse(line)) } });
  const server = await startServer(createApp({ store: { ping: async () => true }, logger }));
  try {
    const { response, body } = await request(server.origin, '/api/health');
    assert.equal(response.status, 200);
    assert.equal(body.data.status, 'ok');
    assert.ok(Number.isFinite(body.data.uptimeSeconds) && body.data.uptimeSeconds > 0);
    for (const key of ['rss', 'heapUsed', 'heapTotal']) {
      assert.ok(Number.isInteger(body.data.memoryBytes[key]) && body.data.memoryBytes[key] > 0);
    }
    const requestId = response.headers.get('x-request-id');
    assert.ok(requestId);
    assert.equal(log.requestId, requestId);
    assert.equal(log.path, '/api/health');
    assert.equal(log.method, 'GET');
    assert.equal(log.status, 200);
  } finally {
    await server.close();
  }
});
