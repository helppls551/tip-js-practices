import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';
import { request, startServer } from '../support/http.js';

function openPool() {
  const url = process.env.DATABASE_URL?.trim();
  assert.ok(url, 'Укажите DATABASE_URL отдельной учебной базы.');
  return createPool(url);
}

test('HTTP API сохраняет CRUD в PostgreSQL и читает запись после повторного запуска', async () => {
  const pool = openPool();
  const start = () => startServer(createApp({ store: createPostgresStore(pool) }));
  let running;
  let id;
  try {
    running = await start();
    const makeRequest = (path, method, value) =>
      request(running.origin, path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(value),
      });
    const title = String.raw`КР5 100%_\план ${Date.now()}`;
    const created = await makeRequest('/api/tasks', 'POST', {
      title,
      priority: 'high',
      categoryId: 2,
    });
    assert.equal(created.response.status, 201);
    id = created.body.data.id;
    const path = `/api/tasks/${id}`;
    assert.equal(created.response.headers.get('location'), path);
    const updated = await makeRequest(path, 'PATCH', { priority: 'low', completed: true });
    assert.equal(updated.response.status, 200);
    assert.deepEqual(updated.body.data, {
      id,
      title,
      priority: 'low',
      completed: true,
      categoryId: 2,
    });

    await running.close();
    running = null;
    running = await start();
    const found = await request(running.origin, path);
    assert.equal(found.response.status, 200);
    assert.deepEqual(found.body.data, updated.body.data);
    const q = encodeURIComponent(title.slice(4));
    const low = await request(running.origin, `/api/tasks?priority=low&q=${q}`);
    const high = await request(running.origin, `/api/tasks?priority=high&q=${q}`);
    assert.deepEqual(low.body.data, [updated.body.data]);
    assert.deepEqual(high.body.data, []);

    const { rows } = await pool.query('SELECT title, priority FROM public.tasks WHERE id = $1', [
      id,
    ]);
    assert.deepEqual(rows, [{ title, priority: 'low' }]);
    assert.equal((await request(running.origin, path, { method: 'DELETE' })).response.status, 204);
    assert.equal((await request(running.origin, path)).response.status, 404);
  } finally {
    try {
      await running?.close();
    } finally {
      try {
        if (id !== undefined) {
          await pool.query('DELETE FROM public.tasks WHERE id = $1', [id]);
        }
      } finally {
        await pool.end();
      }
    }
  }
});

test('ошибка после удаления строк откатывает reset в настоящей PostgreSQL', async (t) => {
  const pool = openPool();
  const store = createPostgresStore(pool);
  try {
    const tasksBefore = await store.listTasks();
    const categoriesBefore = await store.listCategories();
    assert.ok(tasksBefore.length >= 12);
    let rollbackCommand;
    const failingStore = createPostgresStore({
      query: pool.query.bind(pool),
      async connect() {
        const client = await pool.connect();
        return {
          async query(sql, values) {
            if (sql.startsWith('INSERT INTO public.tasks')) {
              return client.query('SELECT 1 / 0');
            }
            const result = await client.query(sql, values);
            if (sql === 'ROLLBACK') {
              rollbackCommand = result.command;
            }
            return result;
          },
          release: client.release.bind(client),
        };
      },
    });
    await assert.rejects(() => failingStore.reset(), { code: '22012' });
    assert.equal(rollbackCommand, 'ROLLBACK');
    assert.deepEqual(await store.listTasks(), tasksBefore);
    assert.deepEqual(await store.listCategories(), categoriesBefore);
    t.diagnostic('SQLSTATE 22012 → ROLLBACK. Задачи и категории совпадают со снимком до reset.');
  } finally {
    await pool.end();
  }
});
