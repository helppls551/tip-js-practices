-- Для ранее созданной базы ПР11. В новой базе столбец уже есть.
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
SELECT id, title, completed, priority,
       category_id, created_at
FROM public.tasks
WHERE completed = false
AND priority = 'high'
ORDER BY created_at ASC, id ASC;