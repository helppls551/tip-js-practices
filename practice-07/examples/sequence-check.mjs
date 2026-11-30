import assert from 'node:assert/strict';
import { addTask, updateTask, removeTask } from '../src/domain/task-service.js';

const value = { title: 'Тест', priority: 'medium', categoryId: 1 };
const created = addTask([], value, 1);
assert.equal(created[0].title, 'Тест');
const edited = updateTask(created, 1, { ...value, title: 'Изменённая задача' });
assert.equal(edited[0].title, 'Изменённая задача');
assert.equal(created[0].title, 'Тест');
const removed = removeTask(edited, 1);
assert.deepEqual(removed, []);
console.log('Проверка создания, редактирования и удаления пройдена.');
