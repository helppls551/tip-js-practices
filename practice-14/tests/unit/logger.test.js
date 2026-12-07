import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

const timestamp = '2026-01-01T00:00:00.000Z';

function capture(level = 'info') {
  const lines = [];
  const logger = createLogger({
    level,
    output: { write: (line) => lines.push(line) },
    clock: () => new Date(timestamp),
  });
  return { logger, lines };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const { logger, lines } = capture();
  logger.info('server_started', { port: 5505 });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].split('\n').length, 2);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp,
    level: 'info',
    event: 'server_started',
    port: 5505,
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const { logger, lines } = capture('warn');
  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).level),
    ['warn', 'error'],
  );
  assert.throws(() => capture('trace'), /уровень/);
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const { logger, lines } = capture();
  logger.warn('test', {
    password: 'a',
    nested: { Authorization: 'b', Cookie: 'c', connectionString: 'd', status: 503 },
  });
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.password, '[REDACTED]');
  assert.deepEqual(entry.nested, {
    Authorization: '[REDACTED]',
    Cookie: '[REDACTED]',
    connectionString: '[REDACTED]',
    status: 503,
  });
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', () => {
  const { logger, lines } = capture();
  const ticks = [1, 5.25];
  const middleware = requestLogger({
    logger,
    createRequestId: () => 'request-1',
    clock: () => ticks.shift(),
  });
  const response = new EventEmitter();
  const headers = {};
  response.set = (key, value) => (headers[key] = value);
  middleware(
    { method: 'GET', path: '/api/tasks', originalUrl: '/api/tasks?q=private' },
    response,
    () => {
      assert.equal(lines.length, 0);
      response.statusCode = 400;
      response.emit('finish');
    },
  );
  assert.equal(headers['X-Request-Id'], 'request-1');
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp,
    level: 'info',
    event: 'http_request',
    requestId: 'request-1',
    method: 'GET',
    path: '/api/tasks',
    status: 400,
    durationMs: 4.25,
  });
});
