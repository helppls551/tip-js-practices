import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const DATABASE_URL = 'postgresql://test';

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig({ DATABASE_URL, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  for (const API_HOST of ['', ' ', 'api server', 'a'.repeat(256)]) {
    assert.throws(() => readConfig({ DATABASE_URL, API_HOST }), /API_HOST/);
  }
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const config = readConfig({ DATABASE_URL });
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.environment, 'development');
  assert.equal(config.logLevel, 'info');
  assert.equal(config.releaseVersion, '0.0.0-local');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  for (const [key, value] of [
    ['NODE_ENV', 'other'],
    ['LOG_LEVEL', 'trace'],
    ['RELEASE_VERSION', '1.2/3'],
    ['RELEASE_VERSION', 'x'.repeat(65)],
  ]) {
    assert.throws(() => readConfig({ DATABASE_URL, [key]: value }), new RegExp(key));
  }
  const config = readConfig({
    DATABASE_URL,
    NODE_ENV: 'test',
    LOG_LEVEL: 'warn',
    RELEASE_VERSION: '1.0-dev',
  });
  assert.equal(config.environment, 'test');
  assert.equal(config.logLevel, 'warn');
  assert.equal(config.releaseVersion, '1.0-dev');
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  const env = { DATABASE_URL, NODE_ENV: 'production' };
  assert.equal(readConfig(env).enableDebugReset, false);
  assert.throws(() => readConfig({ ...env, ENABLE_DEBUG_RESET: 'true' }), /ENABLE_DEBUG_RESET/);
});
