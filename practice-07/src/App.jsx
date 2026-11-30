import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { selectTasks, getTaskStats, addTask, updateTask, toggleTask, removeTask } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = tasks.find(task => task.id === editingId) ?? null;

  function handleSave(value) {
    if (editingId !== null) {
      if (!tasks.some(task => task.id === editingId)) return false;
      setTasks(previous => updateTask(previous, editingId, value));
      setEditingId(null);
      setMessage('Задача изменена.');
    } else {
      setTasks(previous => {
        const nextId = Math.max(0, ...previous.map(task => task.id)) + 1;
        return addTask(previous, value, nextId);
      });
      setMessage('Задача добавлена.');
    }
    return true;
  }

  function handleToggle(id) {
    setTasks(previous => toggleTask(previous, id));
    setMessage('Статус задачи изменён.');
  }

  function handleDelete(id) {
    const task = tasks.find(item => item.id === id);
    if (!task || !window.confirm(`Удалить задачу «${task.title}»?`)) return;

    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setMessage('Задача удалена.');
  }

  function handleEdit(id) {
    setEditingId(id);
    setMessage('');
  }

  function handleCancel() {
    setEditingId(null);
    setMessage('');
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>Практическая работа №7. Данные хранятся в памяти страницы.</p>
      <p role="status" aria-live="polite" className="status-message">{message}</p>

      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingId ?? 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={handleCancel}
      />
      <TaskList
        tasks={visibleTasks}
        totalCount={tasks.length}
        categories={categories}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </main>
  );
}
