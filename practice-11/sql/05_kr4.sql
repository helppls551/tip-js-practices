-- Для ранее созданной базы ПР11. В новой базе столбец уже есть.
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
