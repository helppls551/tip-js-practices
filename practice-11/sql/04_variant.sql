-- Вариант 3. Сначала выполненные задачи высокого приоритета, затем по id.
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE priority = 'high'
ORDER BY completed DESC, id;
