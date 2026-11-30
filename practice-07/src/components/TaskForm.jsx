import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

function createDraft(initialTask, categories) {
  return {
    title: initialTask?.title ?? '',
    priority: initialTask?.priority ?? 'medium',
    categoryId: String(initialTask?.categoryId ?? categories[0]?.id ?? ''),
  };
}

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => createDraft(initialTask, categories));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');

  function change(field, value) {
    setDraft(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
    setStatus('');
  }

  function submit(event) {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    setStatus('');
    if (!result.valid) return;

    if (onSave(result.value)) {
      if (!initialTask) setDraft(createDraft(null, categories));
      setStatus('Задача сохранена.');
    } else {
      setErrors({});
      setStatus('Не удалось сохранить задачу.');
    }
  }

  function cancel() {
    setDraft(createDraft(null, categories));
    setErrors({});
    setStatus('');
    onCancel();
  }

  return (
    <section aria-label="Форма задачи">
      <h2>{initialTask ? 'Редактирование задачи' : 'Новая задача'}</h2>
      <form noValidate onSubmit={submit}>
        <label htmlFor="task-title">Название
          <input id="task-title" name="title" value={draft.title}
            onChange={event => change('title', event.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'task-title-error' : undefined} />
        </label>
        {errors.title && <p className="error" id="task-title-error">{errors.title}</p>}

        <label htmlFor="task-priority">Приоритет
          <select id="task-priority" name="priority" value={draft.priority}
            onChange={event => change('priority', event.target.value)}
            aria-invalid={Boolean(errors.priority)}
            aria-describedby={errors.priority ? 'task-priority-error' : undefined}>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>
        {errors.priority && <p className="error" id="task-priority-error">{errors.priority}</p>}

        <label htmlFor="task-category">Категория
          <select id="task-category" name="categoryId" value={draft.categoryId}
            onChange={event => change('categoryId', event.target.value)}
            aria-invalid={Boolean(errors.categoryId)}
            aria-describedby={errors.categoryId ? 'task-category-error' : undefined}>
            {categories.map(category => (
              <option key={category.id} value={String(category.id)}>{category.name}</option>
            ))}
          </select>
        </label>
        {errors.categoryId && <p className="error" id="task-category-error">{errors.categoryId}</p>}

        <div className="actions">
          <button type="submit">{initialTask ? 'Сохранить изменения' : 'Создать задачу'}</button>
          <button type="button" onClick={cancel}>Отмена</button>
        </div>
        <p role={status.startsWith('Не удалось') ? 'alert' : 'status'}>{status}</p>
      </form>
    </section>
  );
}
