export function createShutdown({ server, pool, logger, timeoutMs = 10_000 }) {
  let stopping;

  async function closeResources() {
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    } finally {
      await pool.end();
    }
  }

  async function stop(signal) {
    let timer;
    const deadline = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Превышено время завершения работы.')), timeoutMs);
    });
    try {
      await Promise.race([closeResources(), deadline]);
      logger.info('shutdown_complete', { signal });
    } catch (error) {
      logger.error('shutdown_failed', { signal });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  return (signal) => (stopping ??= Promise.resolve().then(() => stop(signal)));
}
