-- Alternative to the Node/Express server: use Supabase (hosted Postgres +
-- auto REST API) instead. Run this in the Supabase SQL editor, then point
-- the app's sync client at your project's REST URL + anon/service key
-- (you'll need to adapt src/lib/sync.ts to call PostgREST's endpoints
-- and auth headers instead of /sync/pull and /sync/push, or write two
-- small Supabase Edge Functions that expose the same /sync/pull and
-- /sync/push contract used by server/index.js so the client code does
-- not need to change).

create table if not exists projects (
  id uuid primary key,
  name text not null,
  stage text not null default 'idea',
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

create table if not exists tasks (
  id uuid primary key,
  project_id uuid references projects(id) on delete set null,
  parent_id uuid references tasks(id) on delete cascade,
  title text not null,
  notes text,
  done boolean not null default false,
  priority int not null default 0,
  due_at timestamptz,
  reminder_at timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

create table if not exists notes (
  id uuid primary key,
  kind text not null default 'note',
  title text,
  body text not null,
  source text,
  tags text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

create index if not exists idx_tasks_project on tasks(project_id);
create index if not exists idx_tasks_updated on tasks(updated_at);
create index if not exists idx_projects_updated on projects(updated_at);
create index if not exists idx_notes_updated on notes(updated_at);

-- Row Level Security: enable and scope to a single user via auth.uid()
-- if you add a user_id column and multi-user auth later. For a purely
-- personal single-user setup, you can keep RLS off and instead rely on
-- keeping your anon/service key private.
