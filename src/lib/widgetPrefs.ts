import { emitTo } from "@tauri-apps/api/event";

const KEY = "widgetOpacity";
export const DEFAULT_OPACITY = 0.88;

export function getWidgetOpacity(): number {
  const raw = localStorage.getItem(KEY);
  const n = raw ? parseFloat(raw) : DEFAULT_OPACITY;
  return Number.isFinite(n) ? Math.min(1, Math.max(0.2, n)) : DEFAULT_OPACITY;
}

export async function setWidgetOpacity(value: number): Promise<void> {
  localStorage.setItem(KEY, String(value));
  try {
    // Live-update the widget window if it's open; it also reads this
    // value from localStorage on its own mount, so a restart works too.
    await emitTo("widget", "widget-opacity-changed", value);
  } catch {
    // widget window may not exist yet — fine, it'll pick up the stored value on open
  }
}
