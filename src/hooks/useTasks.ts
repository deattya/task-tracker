import { useCallback, useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { api } from "../lib/api";
import type { Task } from "../types";

/** Loads tasks (optionally scoped to a project) and exposes CRUD helpers.
 *  Also listens for the "quick-add-task" event fired by the global
 *  hotkey / tray so the UI can pop an inline input without extra wiring. */
export function useTasks(projectId?: string | null) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setTasks(await api.listTasks(projectId));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const unlisten = listen("quick-add-task", () => setQuickAddOpen(true));
    return () => {
      unlisten.then((f) => f());
    };
  }, []);

  const addTask = useCallback(
    async (title: string, parentId?: string | null) => {
      if (!title.trim()) return;
      await api.addTask(title.trim(), projectId, parentId ?? null);
      await reload();
    },
    [projectId, reload]
  );

  const toggleDone = useCallback(
    async (task: Task) => {
      await api.updateTask({ ...task, done: !task.done });
      await reload();
    },
    [reload]
  );

  const saveTask = useCallback(
    async (task: Task) => {
      await api.updateTask(task);
      await reload();
    },
    [reload]
  );

  const removeTask = useCallback(
    async (id: string) => {
      await api.deleteTask(id);
      await reload();
    },
    [reload]
  );

  return {
    tasks,
    loading,
    reload,
    addTask,
    toggleDone,
    saveTask,
    removeTask,
    quickAddOpen,
    setQuickAddOpen,
  };
}
