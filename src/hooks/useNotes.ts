import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Note } from "../types";

/** `folderId === undefined` → all notes. `null` → notes with no folder.
 *  A string → notes in that specific folder. */
export function useNotes(folderId?: string | null) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setNotes(await api.listNotes(folderId));
    } finally {
      setLoading(false);
    }
  }, [folderId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const addNote = useCallback(
    async (body: string, title?: string, source?: string, tags?: string, targetFolderId?: string | null) => {
      const ts = new Date().toISOString();
      const note: Note = {
        id: crypto.randomUUID(),
        kind: "note",
        folder_id: targetFolderId ?? (folderId || null),
        title: title || null,
        body,
        source: source || null,
        tags: tags || null,
        created_at: ts,
        updated_at: ts,
        deleted: false,
      };
      await api.upsertNote(note);
      await reload();
      return note;
    },
    [folderId, reload]
  );

  const saveNote = useCallback(
    async (note: Note) => {
      await api.upsertNote(note);
      await reload();
    },
    [reload]
  );

  const removeNote = useCallback(
    async (id: string) => {
      await api.deleteNote(id);
      await reload();
    },
    [reload]
  );

  return { notes, loading, reload, addNote, saveNote, removeNote };
}
