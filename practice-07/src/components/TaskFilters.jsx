const emptyFilters = { q: '', completed: '', priority: '', categoryId: '' };

export default function TaskFilters({ filters, categories, onChange }) {
  function change(field, value) {
    onChange({ ...filters, [field]: value });
  }

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>
      <div className="fields">
        <label htmlFor="search">Поиск по названию
          <input id="search" type="search" value={filters.q}
            onChange={event => change('q', event.target.value)} />
        </label>
        <label htmlFor="filter-status">Статус
          <select id="filter-status" value={filters.completed}
            onChange={event => change('completed', event.target.value)}>
            <option value="">Все</option>
            <option value="false">В работе</option>
            <option value="true">Выполнена</option>
          </select>
        </label>
        <label htmlFor="filter-priority">Приоритет
          <select id="filter-priority" value={filters.priority}
            onChange={event => change('priority', event.target.value)}>
            <option value="">Все</option>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>
        <label htmlFor="filter-category">Категория
          <select id="filter-category" value={filters.categoryId}
            onChange={event => change('categoryId', event.target.value)}>
            <option value="">Все</option>
            {categories.map(category => (
              <option key={category.id} value={String(category.id)}>{category.name}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" onClick={() => onChange({ ...emptyFilters })}>Сбросить фильтры</button>
    </section>
  );
}
