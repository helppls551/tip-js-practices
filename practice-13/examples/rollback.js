import { readConfig } from '../src/config.js';
import { createPool } from '../src/db.js';
import { verifyRollback } from '../tests/support/rollback.js';

const pool = createPool(readConfig().connectionString);
try {
  await verifyRollback(pool, console.log);
} finally {
  await pool.end();
}
