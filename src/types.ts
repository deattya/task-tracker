export interface Project {
  id: string;
  name: string;
  stage: "idea" | "in_progress" | "paused" | "review" | "done" | string;
  color?: string | null;
  description?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  project_id?: string | null;
  parent_id?: string | null;
  title: string;
  notes?: string | null;
  image?: string | null;
  done: boolean;
  priority: number; // 0..2
  due_at?: string | null;
  reminder_at?: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  deleted: boolean;
}

export interface Folder {
  id: string;
  name: string;
  color?: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  /** legacy field, no longer surfaced in the UI — always "note" for new notes */
  kind: string;
  folder_id?: string | null;
  project_id?: string | null;
  title?: string | null;
  body: string;
  source?: string | null;
  tags?: string | null;
  created_at: string;
  updated_at: string;
  deleted: boolean;
}

export type TrashKind = "task" | "project" | "note" | "folder";
export interface TrashItem { id: string; kind: TrashKind; title: string; updated_at: string }

export interface SearchResult {
  kind: "task" | "project" | "note";
  id: string;
  title: string;
  snippet: string;
}

export const STAGES: { value: Project["stage"]; label: string }[] = [
  { value: "idea", label: "Идея" },
  { value: "in_progress", label: "В работе" },
  { value: "paused", label: "На паузе" },
  { value: "review", label: "На проверке" },
  { value: "done", label: "Завершён" },
];

export const FOLDER_COLORS = ["#7c8dfa", "#5fd0a3", "#e8b86d", "#f0707a", "#c084fc", "#60c5e0"];
