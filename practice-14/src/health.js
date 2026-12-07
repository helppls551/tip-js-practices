import { Router } from 'express';

export function readHealthMetrics() {
  const { rss, heapUsed, heapTotal } = process.memoryUsage();
  return {
    uptimeSeconds: process.uptime(),
    memoryBytes: { rss, heapUsed, heapTotal },
  };
}

export function createHealthRouter({ store, releaseVersion, readinessTimeoutMs = 1000 }) {
  const router = Router({ caseSensitive: true });

  router.get('/live', (req, res) => res.json({ status: 'ok' }));

  router.get('/ready', async (req, res) => {
    let timer;
    try {
      const deadline = new Promise((resolve) => {
        timer = setTimeout(resolve, readinessTimeoutMs, false);
      });
      if (await Promise.race([store.ping(), deadline])) {
        return res.json({ status: 'ready', version: releaseVersion });
      }
    } catch {
      // Текст ошибки драйвера остаётся внутри сервера.
    } finally {
      clearTimeout(timer);
    }
    res.status(503).json({ status: 'not_ready', version: releaseVersion });
  });

  router.get('/metrics', (req, res) => res.json({ status: 'ok', ...readHealthMetrics() }));

  return router;
}
