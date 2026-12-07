import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });
  assert.deepEqual(config, {
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });
  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('readConfig отклоняет отсутствие DATABASE_URL и строку из пробелов', () => {
  for (const DATABASE_URL of [undefined, '   ']) {
    assert.throws(() => readConfig({ DATABASE_URL }), /DATABASE_URL/);
  }
});

test('readConfig отклоняет порт вне диапазона и нечисловой порт', () => {
  for (const API_PORT of ['1023', '65536', 'abc', '1.5', '05505', ' 5505 ']) {
    assert.throws(() => readConfig({ DATABASE_URL: 'postgresql://test', API_PORT }), /API_PORT/);
  }
});

test('readConfig принимает только true или false для ENABLE_DEBUG_RESET', () => {
  const DATABASE_URL = 'postgresql://test';
  assert.equal(readConfig({ DATABASE_URL, ENABLE_DEBUG_RESET: 'false' }).enableDebugReset, false);
  assert.throws(() => readConfig({ DATABASE_URL, ENABLE_DEBUG_RESET: '1' }), /ENABLE_DEBUG_RESET/);
});
