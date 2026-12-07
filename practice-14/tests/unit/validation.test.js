import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

function invalid(value, keys, partial = false) {
  assert.throws(
    () => validateTaskInput(value, { partial, categoryIds: categories }),
    (error) => {
      assert.equal(error.status, 400);
      assert.equal(error.code, 'VALIDATION_ERROR');
      assert.deepEqual(Object.keys(error.details ?? {}).sort(), keys);
      return true;
    },
  );
}

test('validateTaskInput отклоняет не-объект, массив и null', () => {
  for (const body of [null, [], 1, 'строка', new Date()]) {
    invalid(body, []);
  }
});

test('validateTaskInput сообщает обязательные и неизвестные поля POST', () => {
  invalid({ id: 4, completed: false }, ['categoryId', 'completed', 'id', 'priority', 'title']);
});

test('validateTaskInput отклоняет пустой PATCH и несуществующую категорию', () => {
  invalid({}, ['body'], true);
  invalid({ categoryId: 99 }, ['categoryId'], true);
  invalid({ categoryId: '2' }, ['categoryId'], true);
});

test('validateTaskInput проверяет границы title, priority и тип completed', () => {
  assert.equal(
    validateTaskInput({ title: 'x'.repeat(100) }, { partial: true, categoryIds: categories }).title
      .length,
    100,
  );
  for (const title of [false, '   ', 'x'.repeat(101)]) {
    invalid(
      { title, completed: 'false', priority: 'urgent' },
      ['completed', 'priority', 'title'],
      true,
    );
  }
});
