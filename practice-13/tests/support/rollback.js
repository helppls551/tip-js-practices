import assert from 'node:assert/strict';
import { createPostgresStore } from '../../src/store.js';

async function snapshot(pool) {
  const tasks = await pool.query('SELECT * FROM public.tasks ORDER BY id');
  const categories = await pool.query('SELECT * FROM public.categories ORDER BY id');
  return { tasks: tasks.rows, categories: categories.rows };
}

export async function verifyRollback(pool, log = () => {}) {
  const before = await snapshot(pool);
  assert.ok(before.tasks.length > 0 && before.categories.length > 0, 'Загрузите 02_seed.sql.');
  log(
    `PostgreSQL | До reset: задач — ${before.tasks.length}, категорий — ${before.categories.length}`,
  );
  let deleted = 0;
  let rollback;
  const store = createPostgresStore({
    query: pool.query.bind(pool),
    async connect() {
      const client = await pool.connect();
      return {
        async query(sql, values) {
          // Отправляем реальный INSERT, меняя лишь priority первой задачи.
          if (sql.startsWith('INSERT INTO public.tasks')) {
            values = values.with(3, 'urgent');
            log(`INSERT INTO tasks: priority = '${values[3]}'`);
          }
          try {
            const result = await client.query(sql, values);
            if (sql === 'BEGIN' || sql === 'ROLLBACK') {
              log(result.command);
            }
            if (sql === 'ROLLBACK') {
              rollback = result.command;
            } else if (sql === 'DELETE FROM public.tasks') {
              deleted = result.rowCount;
              log(`${sql}: удалено строк — ${deleted}`);
            }
            return result;
          } catch (error) {
            log(`SQLSTATE ${error.code} | CHECK ${error.constraint}`);
            throw error;
          }
        },
        release: client.release.bind(client),
      };
    },
  });

  await assert.rejects(() => store.reset(), { code: '23514', constraint: 'tasks_priority_valid' });
  assert.equal(deleted, before.tasks.length);
  assert.equal(rollback, 'ROLLBACK');
  const after = await snapshot(pool);
  assert.deepEqual(after, before);
  log(`После отката: задач — ${after.tasks.length}, категорий — ${after.categories.length}`);
  log('OK: все строки обеих таблиц совпадают с исходными.');
}
