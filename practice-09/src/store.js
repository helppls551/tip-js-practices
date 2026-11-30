import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

// Для каждого приложения собственные копии данных, без открытия порта.
export function createStore() {
  const tasks = seedTasks.map(task => ({ ...task }));
  const categories = seedCategories.map(category => ({ ...category }));
  return {
    createTask(title) {
  const task = {
      id: Math.max(0, ...tasks.map(t => t.id)) + 1,
      title,
      completed: false,
      priority: 'medium',
      categoryId: categories[0].id
    };

    tasks.push(task);
    return task;
  },
    listTasks: filters => selectTasks(tasks, filters),
    getTask: id => findTask(tasks, id),
    listCategories: () => categories.map(category => ({ ...category })),
  };
}
