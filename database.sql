-- ============================================================
-- Task Manager Extended - database schema
-- Author: Fatih Alkan (Student ID: 79731)
--
-- Run this whole file ONCE in the SQL Editor of a separate
-- demonstration Supabase project (not the project used by the
-- earlier assignments).
-- ============================================================


-- ------------------------------------------------------------
-- 1. Table "categories" (the "one" side of the relationship)
-- ------------------------------------------------------------
CREATE TABLE categories (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
       CHECK (length(trim(name)) BETWEEN 1 AND 40)
);


-- ------------------------------------------------------------
-- 2. Table "tasks" (the "many" side of the relationship)
--    category_id is a FOREIGN KEY that points to categories.id
--    -> one category can have many tasks,
--    -> every task belongs to exactly one category.
-- ------------------------------------------------------------
CREATE TABLE tasks (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       TEXT NOT NULL
              CHECK (length(trim(title)) BETWEEN 1 AND 120),
  description TEXT,
  completed   BOOLEAN NOT NULL DEFAULT false,
  category_id BIGINT NOT NULL
              REFERENCES categories (id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index on the foreign key: makes "tasks of one category" fast
CREATE INDEX tasks_category_id_idx ON tasks (category_id);


-- ------------------------------------------------------------
-- 3. Row Level Security (RLS)
--    The demo application has no login, so it uses only the
--    public "anon" role. The policies allow exactly what the
--    application needs and nothing more:
--      categories: read + create   (no update, no delete)
--      tasks:      read + create + update + delete
--    Bad data is still blocked by NOT NULL, CHECK and the
--    FOREIGN KEY constraints above.
-- ------------------------------------------------------------
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks      ENABLE ROW LEVEL SECURITY;

CREATE POLICY "demo: anyone can read categories"
  ON categories FOR SELECT TO anon USING (true);

CREATE POLICY "demo: anyone can create categories"
  ON categories FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "demo: anyone can read tasks"
  ON tasks FOR SELECT TO anon USING (true);

CREATE POLICY "demo: anyone can create tasks"
  ON tasks FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "demo: anyone can update tasks"
  ON tasks FOR UPDATE TO anon USING (true) WITH CHECK (true);

CREATE POLICY "demo: anyone can delete tasks"
  ON tasks FOR DELETE TO anon USING (true);

-- Table privileges for the REST API (match the policies above)
GRANT SELECT, INSERT                 ON categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON tasks      TO anon;


-- ------------------------------------------------------------
-- 4. Demo data (ids 1, 2, 3 are used in the README examples)
-- ------------------------------------------------------------
INSERT INTO categories (name) VALUES
  ('University'),   -- id = 1
  ('Work'),         -- id = 2
  ('Personal');     -- id = 3

INSERT INTO tasks (title, description, completed, category_id) VALUES
  ('Prepare Team Project presentation', 'Slides and speaker notes', false, 1),
  ('Revise SQL JOIN queries',           'Lecture 4 materials',      true,  1),
  ('Finish weekly report',              NULL,                       false, 2),
  ('Reply to client e-mails',           'Before Friday',            true,  2),
  ('Buy groceries',                     'Milk, bread, apples',      false, 3);


-- ------------------------------------------------------------
-- 5. Useful queries (for checking the data in the SQL Editor)
-- ------------------------------------------------------------

-- Tasks together with the name of their category (INNER JOIN)
-- SELECT t.id, t.title, t.completed, c.name AS category
-- FROM tasks t
-- JOIN categories c ON c.id = t.category_id
-- ORDER BY t.id;

-- Number of tasks in each category, also categories with 0 tasks
-- SELECT c.name, COUNT(t.id) AS task_count
-- FROM categories c
-- LEFT JOIN tasks t ON t.category_id = c.id
-- GROUP BY c.name
-- ORDER BY c.name;
