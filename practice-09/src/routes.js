import { Router } from 'express';
import { ApiError } from './errors.js';
import { parsePositiveId, parseFilters } from './validation.js';
import { validateTaskDraft } from './validation.js';
export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => res.json({ data: { status: 'ok' } }));

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    const filters = parseFilters(params);
    const data = store.listTasks(filters);
    res.json({ data, meta: { total: data.length, filters } });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Неверный идентификатор задачи.');
    const data = store.getTask(id);
    if (!data) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.json({ data });
  });

  const methodNotAllowed = (req, res) => {
    res.set('Allow', 'GET, HEAD, OPTIONS');
    throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.');
  };
  router.post('/tasks', (req, res) => {
  const draft = req.body;
  const errors = validateTaskDraft(draft);

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Некорректные данные',
        details: errors
      }
    });
  }

  const task = store.createTask(draft.title.trim());

  return res.status(201).json({ data: task });
});
  router.all('/health', methodNotAllowed);
  router.all('/categories', methodNotAllowed);
  router.all('/tasks', methodNotAllowed);
  router.all('/tasks/:id', methodNotAllowed);
  return router;
}
