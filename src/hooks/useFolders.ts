import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Folder } from "../types";
import { FOLDER_COLORS } from "../types";

export function useFolders() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setFolders(await api.listFolders());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const createFolder = useCallback(
    async (name: string) => {
      const ts = new Date().toISOString();
      const folder: Folder = {
        id: crypto.randomUUID(),
        name,
        color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
        position: folders.length,
        created_at: ts,
        updated_at: ts,
      };
      await api.upsertFolder(folder);
      await reload();
      return folder;
    },
    [folders.length, reload]
  );

  const renameFolder = useCallback(
    async (folder: Folder, name: string) => {
      await api.upsertFolder({ ...folder, name });
      await reload();
    },
    [reload]
  );

  const removeFolder = useCallback(
    async (id: string) => {
      await api.deleteFolder(id);
      await reload();
    },
    [reload]
  );

  return { folders, loading, reload, createFolder, renameFolder, removeFolder };
}
