import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Project } from "../types";

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setProjects(await api.listProjects());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const createProject = useCallback(
    async (name: string) => {
      const ts = new Date().toISOString();
      const project: Project = {
        id: crypto.randomUUID(),
        name,
        stage: "idea",
        color: null,
        created_at: ts,
        updated_at: ts,
      };
      await api.upsertProject(project);
      await reload();
    },
    [reload]
  );

  const updateProject = useCallback(
    async (project: Project) => {
      await api.upsertProject(project);
      await reload();
    },
    [reload]
  );

  const removeProject = useCallback(
    async (id: string) => {
      await api.deleteProject(id);
      await reload();
    },
    [reload]
  );

  return { projects, loading, reload, createProject, updateProject, removeProject };
}
