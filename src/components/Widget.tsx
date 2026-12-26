import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTasks } from "../hooks/useTasks";
import { getWidgetOpacity } from "../lib/widgetPrefs";

/** Compact, transparent, always-on-top desktop widget: a short task list
 *  plus a quick-add input. Meant to be pinned to the side of the screen
 *  (set its position/size once in tauri.conf.json, or let the user drag
 *  it — decorations are off so there's no native title bar). */
export function Widget() {
  const { tasks, addTask, toggleDone, quickAddOpen, setQuickAddOpen } = useTasks(null);
  const [input, setInput] = useState("");
  const [opacity, setOpacity] = useState(getWidgetOpacity());
  const inputRef = useRef<HTMLInputElement>(null);
  const win = getCurrentWindow();

  useEffect(() => {
    const unlisten = listen<number>("widget-opacity-changed", (e) => setOpacity(e.payload));
    return () => {
      unlisten.then((f) => f());
    };
  }, []);

  useEffect(() => {
    if (quickAddOpen) inputRef.current?.focus();
  }, [quickAddOpen]);

  useEffect(() => {
    const unlisten = listen("quick-add-task", () => setQuickAddOpen(true));
    return () => {
      unlisten.then((f) => f());
    };
  }, [setQuickAddOpen]);

  const pending = tasks.filter((t) => !t.done && !t.parent_id).slice(0, 12);

  return (
    <div
      className="widget-root"
      style={{ background: `rgba(16, 17, 22, ${opacity})` }}
    >
      <div className="widget-header" data-tauri-drag-region>
        <span>Задачи</span>
        <button className="widget-close" onClick={() => win.hide()}>
          –
        </button>
      </div>

      <form
        className="widget-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) {
            addTask(input.trim());
            setInput("");
          }
          setQuickAddOpen(false);
        }}
      >
        <input
          ref={inputRef}
          placeholder="+ задача…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuickAddOpen(false)}
        />
      </form>

      <div className="widget-list">
        {pending.map((t) => (
          <label key={t.id} className="widget-task">
            <input type="checkbox" checked={t.done} onChange={() => toggleDone(t)} />
            <span>{t.title}</span>
          </label>
        ))}
        {pending.length === 0 && <p className="widget-empty">Всё сделано 🎉</p>}
      </div>
    </div>
  );
}
