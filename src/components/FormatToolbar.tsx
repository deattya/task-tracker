import type { RefObject } from "react";
import { applyToolbarAction, type ToolbarAction } from "../lib/markdown";

interface Props {
  textareaRef: RefObject<HTMLTextAreaElement>;
  value: string;
  onChange: (value: string) => void;
}

const BUTTONS: { action: ToolbarAction; label: string; title: string }[] = [
  { action: "bold", label: "B", title: "Жирный (**текст**)" },
  { action: "italic", label: "I", title: "Курсив (*текст*)" },
  { action: "underline", label: "U", title: "Подчёркнутый (_текст_)" },
  { action: "strike", label: "S", title: "Зачёркнутый (~~текст~~)" },
  { action: "h1", label: "H", title: "Заголовок" },
  { action: "ul", label: "•", title: "Маркированный список" },
  { action: "ol", label: "1.", title: "Нумерованный список" },
  { action: "quote", label: "❝", title: "Цитата" },
  { action: "link", label: "🔗", title: "Ссылка" },
];

/** A small Markdown-syntax toolbar: inserts/wraps the textarea's current
 *  selection with the right marker and restores focus + selection so
 *  the user can keep typing without missing a beat. */
export function FormatToolbar({ textareaRef, value, onChange }: Props) {
  const apply = (action: ToolbarAction) => {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd } = el;
    const result = applyToolbarAction(action, value, selectionStart, selectionEnd);
    onChange(result.value);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.selStart, result.selEnd);
    });
  };

  return (
    <div className="format-toolbar">
      {BUTTONS.map((b) => (
        <button
          key={b.action}
          type="button"
          className="format-btn"
          title={b.title}
          onMouseDown={(e) => e.preventDefault() /* keep textarea focus/selection */}
          onClick={() => apply(b.action)}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}
