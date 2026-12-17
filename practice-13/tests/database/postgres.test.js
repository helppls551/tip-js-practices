import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';
import { verifyRollback } from '../support/rollback.js';
import { request, startServer } from '../support/http.js';

function openPool() {
  const url = process.env.DATABASE_URL?.trim();
  assert.ok(url, 'Укажите DATABASE_URL отдельной учебной базы.');
  return createPool(url);
}

test('HTTP CRUD + SELECT PostgreSQL + перезапуск API', async (t) => {
  const pool = openPool();
  const start = () => startServer(createApp({ store: createPostgresStore(pool) }));
  let running;
  let id;
  try {
    running = await start();
    const title = String.raw`КР5 100%_\план ${Date.now()}`;
    const task = { title, priority: 'high', categoryId: 2 };
    const created = await request(running.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    assert.equal(created.response.status, 201);
    id = created.body.data.id;
    const sql = 'SELECT title, priority FROM public.tasks WHERE id = $1';
    const saved = await pool.query(sql, [id]);
    assert.deepEqual(saved.rows, [{ title, priority: 'high' }]);
    t.diagnostic(`POST /api/tasks: 201, SELECT id=${id}: priority=high`);
    const path = `/api/tasks/${id}`;
    assert.equal(created.response.headers.get('location'), path);
    const updated = await request(running.origin, path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: 'low', completed: true }),
    });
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

    const changed = await pool.query(sql, [id]);
    assert.deepEqual(changed.rows, [{ title, priority: 'low' }]);
    assert.equal((await request(running.origin, path, { method: 'DELETE' })).response.status, 204);
    assert.equal((await request(running.origin, path)).response.status, 404);
    assert.equal((await pool.query(sql, [id])).rowCount, 0);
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

test('CHECK 23514: ROLLBACK сохраняет обе таблицы', async () => {
  const pool = openPool();
  try {
    await verifyRollback(pool);
  } finally {
    await pool.end();
  }
});
