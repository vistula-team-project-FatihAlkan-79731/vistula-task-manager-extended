# Task Manager Extended

**Practical Assignment – Advanced Task Manager & Team Collaboration**
Course: Team Project – IT, Vistula University

| | |
|---|---|
| **Author** | Fatih Alkan |
| **Student ID** | 79731 |
| **Team partner** | Student ID 79879 (statistics page) |
| **Live application** | https://vistula-team-project-fatihalkan-79731.github.io/vistula-task-manager-extended/ |
| **Statistics page** | https://vistula-team-project-fatihalkan-79731.github.io/vistula-task-manager-extended/statistics.html |
| **info.json** | https://vistula-team-project-fatihalkan-79731.github.io/vistula-task-manager-extended/info.json |

## What the application does

A task manager that keeps all data in **Supabase (PostgreSQL)**. The web page is
plain HTML, CSS and JavaScript hosted on **GitHub Pages**; it talks directly to
the **Supabase REST API** with `fetch()`. No separate backend server is used.

The user can:

- display, create, edit and delete tasks,
- mark a task as completed or incomplete (checkbox),
- display the list of categories and create a new category,
- choose a category for a new task and change the category of an existing task
  (in the edit form or with the small category list next to each task),
- see the category name next to every task,
- filter tasks by category **and** by completion status at the same time
  (for example: only incomplete tasks of the *University* category),
- see the last REST API requests that the page sent (panel at the bottom of the page),
- open the statistics page (implemented by the team partner through a Pull Request).

All data stays in Supabase, so it is still there after refreshing the page.

## Files

| File | Purpose |
|---|---|
| `index.html` | Main page: task form, categories, task list with filters, request log |
| `app.js` | Application logic and all REST API calls |
| `style.css` | Styles (also used by the statistics page) |
| `statistics.html` | Statistics page (added by the team partner via Pull Request) |
| `config.json` | Public Supabase configuration (project URL + publishable key) |
| `info.json` | Application information: `studentId`, `applicationName`, `version` |
| `database.sql` | SQL that creates the tables, the relationship, RLS policies and demo data |

## Database structure

The application uses a **separate demonstration Supabase project**, so the
database of the earlier assignments is not changed.

**Table `categories`**

| Column | Type | Rules |
|---|---|---|
| `id` | BIGINT | Primary key, generated automatically (identity) |
| `name` | TEXT | Required, unique, 1–40 characters |

**Table `tasks`**

| Column | Type | Rules |
|---|---|---|
| `id` | BIGINT | Primary key, generated automatically (identity) |
| `title` | TEXT | Required, 1–120 characters |
| `description` | TEXT | Optional |
| `completed` | BOOLEAN | Default `false` |
| `category_id` | BIGINT | Foreign key → `categories.id`, required |
| `created_at` | TIMESTAMPTZ | Default `now()` |

An index on `tasks.category_id` makes filtering by category fast.

### Relationship between tasks and categories

It is a **one-to-many** relationship:

```
categories (1) ──────< (many) tasks
   id  <──────────────── category_id   (FOREIGN KEY)
```

- One category (for example *University*) can contain many tasks.
- Every task belongs to exactly one category, because `category_id` is
  `NOT NULL` and is a foreign key to `categories.id`.
- The database rejects a task whose `category_id` does not exist
  (foreign key violation, error code `23503`).
- `ON DELETE RESTRICT`: a category that still has tasks cannot be deleted,
  so no task is ever left with a missing category.

Because of the foreign key, Supabase can return a task **together with the name
of its category** in one request: `select=*,categories(name)`. This works like a
SQL `JOIN`:

```sql
SELECT t.*, c.name
FROM tasks t
JOIN categories c ON c.id = t.category_id;
```

### Row Level Security

RLS is enabled on both tables. The demo has no login, so the page uses only the
public `anon` role and the policies allow exactly what the application needs:

| Table | Allowed for `anon` |
|---|---|
| `categories` | SELECT, INSERT (categories cannot be changed or deleted) |
| `tasks` | SELECT, INSERT, UPDATE, DELETE |

Wrong data is still blocked by the `NOT NULL`, `CHECK`, `UNIQUE` and
`FOREIGN KEY` constraints. Only the public **publishable (anon) key** is in
`config.json`; the service role key and the database password are never
published.

## REST API requests

Base URL: `https://<project-id>.supabase.co/rest/v1`
Every request sends the header `apikey: <publishable key from config.json>`.
The ids below are real records created by `database.sql`
(1 = University, 2 = Work, 3 = Personal).

| Method | Endpoint | What it does | Used in the app |
|---|---|---|---|
| GET | `/categories?select=*` | All categories | category list, selects |
| POST | `/categories` | Create a category | "Add category" |
| GET | `/tasks?select=*,categories(name)` | Tasks with category names | task list |
| GET | `/tasks?category_id=eq.1` | Tasks of category 1 (University) | category filter |
| GET | `/tasks?completed=eq.false` | Incomplete tasks | status filter |
| PATCH | `/tasks?id=eq.1` | Update task 1 (also its category) | edit, checkbox, category change |
| POST | `/tasks` | Create a task | "Add task" |
| DELETE | `/tasks?id=eq.1` | Delete task 1 | "Delete" |

Filters can be combined. The app sends, for example:

```
GET /tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false&order=id.desc
```

### Examples with curl

```bash
URL="https://<project-id>.supabase.co/rest/v1"
KEY="<publishable key from config.json>"

# All categories
curl "$URL/categories?select=*" -H "apikey: $KEY"

# Create a category
curl -X POST "$URL/categories" -H "apikey: $KEY" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" \
  -d '{"name": "Sport"}'

# Tasks together with category names
curl "$URL/tasks?select=*,categories(name)" -H "apikey: $KEY"

# Tasks of category 1 (University)
curl "$URL/tasks?category_id=eq.1" -H "apikey: $KEY"

# Incomplete tasks
curl "$URL/tasks?completed=eq.false" -H "apikey: $KEY"

# Move task 1 to category 2 (Work) and mark it as completed
curl -X PATCH "$URL/tasks?id=eq.1" -H "apikey: $KEY" \
  -H "Content-Type: application/json" -H "Prefer: return=representation" \
  -d '{"category_id": 2, "completed": true}'
```

Example response of `GET /tasks?select=*,categories(name)&id=eq.1`:

```json
[
  {
    "id": 1,
    "title": "Prepare Team Project presentation",
    "description": "Slides and speaker notes",
    "completed": false,
    "category_id": 1,
    "created_at": "2026-12-02T10:15:00+00:00",
    "categories": { "name": "University" }
  }
]
```

## Statistics page (team collaboration)

`statistics.html` was implemented by the team partner (student ID 79879)
through a Pull Request to this repository, which I reviewed and merged.
It shows the total number of tasks, completed and incomplete tasks, the
percentage of completed tasks and the number of tasks in each category.
All values are calculated from live REST API data; the **Refresh Statistics**
button loads the latest data again. I implemented the same page in my
partner's repository through my own Pull Request.

## Pull Requests

- Partner's Pull Request merged into this repository: _link will be added_
- My Pull Request merged into the partner's repository: _link will be added_

## How to run it yourself

1. Create a new Supabase project and run `database.sql` in the SQL Editor.
2. Put the project URL and the publishable key into `config.json`.
3. Open the page through a web server (for example GitHub Pages, or
   `npx serve .` locally). Opening `index.html` directly as a file does not
   work, because the page loads `config.json` with `fetch()`.
