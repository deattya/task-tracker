import type { Note, Project, Task } from "../types";
import { api } from "./api";

// Very small "last-write-wins by updated_at" sync client talking to the
// server in /server (Node+Express) — or to a Supabase REST endpoint if you
// swap the sync URL for your Supabase project URL + apikey header.
//
// This is intentionally simple: it pulls everything changed since the
// last sync, merges it in by upserting locally, then pushes everything
// local that changed since the last sync. Good enough for a single user
// syncing a laptop + phone; not a CRDT, so concurrent edits to the same
// row on two devices within the same sync window will pick whichever
// updated_at is newer.

const DEVICE_ID = (() => {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("deviceId", id);
  }
  return id;
})();

export function getSyncUrl() {
  return localStorage.getItem("syncUrl") || "http://localhost:4000";
}
export function setSyncUrl(url: string) {
  localStorage.setItem("syncUrl", url.trim().replace(/\/+$/, ""));
}

export function getSyncApiKey() {
  return localStorage.getItem("syncApiKey") || "";
}
export function setSyncApiKey(key: string) {
  localStorage.setItem("syncApiKey", key.trim());
}

export function getDeviceId() {
  return DEVICE_ID;
}

export function getLastSyncAt(): string | null {
  return localStorage.getItem(`lastSyncAt:${getSyncUrl()}`);
}

function authHeaders(): Record<string, string> {
  const key = getSyncApiKey();
  return key ? { "x-api-key": key } : {};
}

export async function syncNow(): Promise<{ pulled: number; pushed: number }> {
  const syncUrl = getSyncUrl();
  const key = `lastSyncAt:${syncUrl}`;
  const since = localStorage.getItem(key) || "1970-01-01T00:00:00.000Z";
  const now = new Date().toISOString();

  // 1. Pull remote changes and merge locally.
  const pullRes = await fetch(`${syncUrl}/sync/pull?since=${encodeURIComponent(since)}`, {
    headers: authHeaders(),
  });
  if (!pullRes.ok) throw new Error(`Сервер ответил ${pullRes.status} при получении данных`);
  const remote = (await pullRes.json()) as {
    projects: Project[];
    tasks: Task[];
    notes: Note[];
  };

  for (const p of remote.projects) await api.upsertProject(p);
  for (const n of remote.notes) await api.upsertNote(n);
  // Tasks need projects to exist first (foreign key), which is why
  // projects are merged before tasks above.
  for (const t of remote.tasks) await api.upsertTask(t);

  // 2. Push everything local that changed since `since`.
  const [projects, tasks, notes] = await Promise.all([
    api.listProjects(),
    api.listTasks(),
    api.listNotes(),
  ]);
  const changedSince = (updatedAt: string) => updatedAt > since;

  const payload = {
    deviceId: DEVICE_ID,
    projects: projects.filter((p) => changedSince(p.updated_at)),
    tasks: tasks.filter((t) => changedSince(t.updated_at)),
    notes: notes.filter((n) => changedSince(n.updated_at)),
  };

  const pushRes = await fetch(`${syncUrl}/sync/push`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!pushRes.ok) throw new Error(`Сервер ответил ${pushRes.status} при отправке данных`);

  localStorage.setItem(key, now);
  return {
    pulled: remote.projects.length + remote.tasks.length + remote.notes.length,
    pushed: payload.projects.length + payload.tasks.length + payload.notes.length,
  };
}
