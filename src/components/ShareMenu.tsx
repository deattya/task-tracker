import { useEffect, useRef, useState } from "react";
import { copyText, saveTextAsFile, shareToTelegram, suggestFileName } from "../lib/share";
import { markdownToPlainText } from "../lib/markdown";
import type { Note } from "../types";

export function ShareMenu({ note }: { note: Note }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const plainText = () => {
    const parts = [note.title, markdownToPlainText(note.body), note.source ? `— ${note.source}` : ""];
    return parts.filter(Boolean).join("\n\n");
  };

  const flash = (text: string) => {
    setStatus(text);
    setTimeout(() => setStatus(""), 1800);
  };

  return (
    <div className="share-menu" ref={ref}>
      <button type="button" className="icon-btn" title="Поделиться" onClick={() => setOpen((v) => !v)}>
        ⤴
      </button>
      {open && (
        <div className="share-dropdown">
          <button
            type="button"
            onClick={async () => {
              await shareToTelegram(plainText());
              setOpen(false);
            }}
          >
            ✈️ Отправить в Telegram
          </button>
          <button
            type="button"
            onClick={async () => {
              await copyText(plainText());
              flash("Скопировано");
            }}
          >
            📋 Скопировать текст
          </button>
          <button
            type="button"
            onClick={async () => {
              const path = await saveTextAsFile(suggestFileName(note.title, note.body), plainText());
              if (path) flash("Сохранено");
              setOpen(false);
            }}
          >
            💾 Сохранить как файл
          </button>
        </div>
      )}
      {status && <span className="share-status">{status}</span>}
    </div>
  );
}
