import { invoke } from "@tauri-apps/api/core";
import type { Folder, Note, Project, SearchResult, Task, TrashItem } from "../types";

// Thin wrapper around the Rust #[tauri::command]s declared in
// src-tauri/src/commands.rs. Keeping all invoke() calls in one file
// makes it trivial to swap the backend later (e.g. point at the sync
// server directly) without touching components.

export const api = {
  // Projects
  listProjects: () => invoke<Project[]>("list_projects"),
  upsertProject: (project: Project) => invoke<Project>("upsert_project", { project }),
  deleteProject: (id: string) => invoke<void>("delete_project", { id }),

  // Tasks
  listTasks: (projectId?: string | null) => invoke<Task[]>("list_tasks", { projectId: projectId ?? null }),
  addTask: (title: string, projectId?: string | null, parentId?: string | null) =>
    invoke<Task>("add_task", { title, projectId: projectId ?? null, parentId: parentId ?? null }),
  updateTask: (task: Task) => invoke<void>("update_task", { task }),
  upsertTask: (task: Task) => invoke<void>("upsert_task", { task }),
  deleteTask: (id: string) => invoke<void>("delete_task", { id }),

  // Folders
  listFolders: () => invoke<Folder[]>("list_folders"),
  upsertFolder: (folder: Folder) => invoke<Folder>("upsert_folder", { folder }),
  deleteFolder: (id: string) => invoke<void>("delete_folder", { id }),

  // Notes
  listNotes: (folderId?: string | null) => invoke<Note[]>("list_notes", { folderId: folderId ?? null }),
  upsertNote: (note: Note) => invoke<Note>("upsert_note", { note }),
  deleteNote: (id: string) => invoke<void>("delete_note", { id }),
  listTrash: () => invoke<TrashItem[]>("list_trash"),
  restoreTrash: (kind: TrashItem["kind"], id: string) => invoke<void>("restore_trash", { kind, id }),

  // Search
  searchAll: (query: string) => invoke<SearchResult[]>("search_all", { query }),

  // Misc
  testNotification: () => invoke<void>("test_notification"),
};
