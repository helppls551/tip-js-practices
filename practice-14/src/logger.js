import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const levels = ['debug', 'info', 'warn', 'error'];
const privateKeys = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

function redact(key, value) {
  return privateKeys.has(key.toLowerCase()) ? '[REDACTED]' : value;
}

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date(),
} = {}) {
  const threshold = levels.indexOf(level);
  if (threshold === -1) {
    throw new RangeError('Недопустимый уровень журнала.');
  }
  return Object.fromEntries(
    levels.map((eventLevel, rank) => [
      eventLevel,
      (event, fields = {}) => {
        if (rank < threshold) {
          return;
        }
        const entry = { ...fields, timestamp: clock().toISOString(), level: eventLevel, event };
        output.write(`${JSON.stringify(entry, redact)}\n`);
      },
    ]),
  );
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const started = clock();
    const path = req.path;
    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      logger.info('http_request', {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: clock() - started,
      });
    });
    next();
  };
}
