import express from "express";
import cors from "cors";
import { db } from "./db.js";

// Minimal single-user sync server. In production, put this behind auth
// (an API key header is enough for a personal laptop+phone setup) and
// HTTPS (a reverse proxy like Caddy/nginx, or just run it on Fly.io /
// Railway / a VPS with a TLS cert).

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

const API_KEY = process.env.SYNC_API_KEY; // optional but recommended
app.use((req, res, next) => {
  if (API_KEY && req.header("x-api-key") !== API_KEY) {
    return res.status(401).json({ error: "unauthorized" });
  }
  next();
});

const upsertProject = db.prepare(`
  INSERT INTO projects (id, name, stage, color, created_at, updated_at)
  VALUES (@id, @name, @stage, @color, @created_at, @updated_at)
  ON CONFLICT(id) DO UPDATE SET
    name=excluded.name, stage=excluded.stage, color=excluded.color, updated_at=excluded.updated_at
  WHERE excluded.updated_at > projects.updated_at
`);

const upsertTask = db.prepare(`
  INSERT INTO tasks (id, project_id, parent_id, title, notes, done, priority, due_at, reminder_at, position, created_at, updated_at, deleted)
  VALUES (@id, @project_id, @parent_id, @title, @notes, @done, @priority, @due_at, @reminder_at, @position, @created_at, @updated_at, @deleted)
  ON CONFLICT(id) DO UPDATE SET
    project_id=excluded.project_id, parent_id=excluded.parent_id, title=excluded.title, notes=excluded.notes,
    done=excluded.done, priority=excluded.priority, due_at=excluded.due_at, reminder_at=excluded.reminder_at,
    position=excluded.position, updated_at=excluded.updated_at, deleted=excluded.deleted
  WHERE excluded.updated_at > tasks.updated_at
`);

const upsertNote = db.prepare(`
  INSERT INTO notes (id, kind, title, body, source, tags, created_at, updated_at, deleted)
  VALUES (@id, @kind, @title, @body, @source, @tags, @created_at, @updated_at, @deleted)
  ON CONFLICT(id) DO UPDATE SET
    kind=excluded.kind, title=excluded.title, body=excluded.body, source=excluded.source, tags=excluded.tags,
    updated_at=excluded.updated_at, deleted=excluded.deleted
  WHERE excluded.updated_at > notes.updated_at
`);

app.get("/sync/pull", (req, res) => {
  const since = req.query.since || "1970-01-01T00:00:00.000Z";
  const projects = db.prepare("SELECT * FROM projects WHERE updated_at > ?").all(since);
  const tasks = db
    .prepare("SELECT *, CAST(done as INTEGER) as done, CAST(deleted as INTEGER) as deleted FROM tasks WHERE updated_at > ?")
    .all(since)
    .map((t) => ({ ...t, done: !!t.done, deleted: !!t.deleted }));
  const notes = db
    .prepare("SELECT *, CAST(deleted as INTEGER) as deleted FROM notes WHERE updated_at > ?")
    .all(since)
    .map((n) => ({ ...n, deleted: !!n.deleted }));

  res.json({ projects, tasks, notes });
});

app.post("/sync/push", (req, res) => {
  const { projects = [], tasks = [], notes = [] } = req.body || {};

  const run = db.transaction(() => {
    for (const p of projects) upsertProject.run(p);
    for (const t of tasks) upsertTask.run({ ...t, done: t.done ? 1 : 0, deleted: t.deleted ? 1 : 0 });
    for (const n of notes) upsertNote.run({ ...n, deleted: n.deleted ? 1 : 0 });
  });
  run();

  res.json({ ok: true, received: { projects: projects.length, tasks: tasks.length, notes: notes.length } });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Sync server listening on :${port}`));
