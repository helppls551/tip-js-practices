import { ApiError } from './errors.js';

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function parseFilters(searchParams) {
  const allowed = new Set(['completed', 'priority', 'categoryId', 'q']);
  const found = new Set();
  const invalid = () => { throw new ApiError(400, 'INVALID_QUERY', 'Некорректные параметры запроса.'); };
  for (const key of searchParams.keys()) {
    if (!allowed.has(key) || found.has(key)) invalid();
    found.add(key);
  }

  const filters = { completed: null, priority: null, categoryId: null, q: '' };
  if (found.has('completed')) {
    const raw = searchParams.get('completed');
    if (raw !== 'true' && raw !== 'false') invalid();
    filters.completed = raw === 'true';
  }
  if (found.has('priority')) {
    const raw = searchParams.get('priority');
    if (!['low', 'medium', 'high'].includes(raw)) invalid();
    filters.priority = raw;
  }
  if (found.has('categoryId')) {
    const categoryId = parsePositiveId(searchParams.get('categoryId'));
    if (categoryId === null) invalid();
    filters.categoryId = categoryId;
  }
  if (found.has('q')) {
    filters.q = searchParams.get('q').trim();
    if (filters.q.length > 100) invalid();
  }
  return filters;
}
export function validateTaskDraft(draft) {
  const errors = {};

  if (typeof draft?.title !== 'string' ||
      draft.title.trim() === '') {
    errors.title = 'Название задачи не должно быть пустым';
  }

  return errors;
}