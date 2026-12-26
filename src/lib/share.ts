import { openUrl } from "@tauri-apps/plugin-opener";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

/** Opens Telegram's share dialog (in the system's default browser or the
 *  Telegram app, if installed and registered to handle t.me links) with
 *  the note's text pre-filled. */
export async function shareToTelegram(text: string) {
  const url = `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
  await openUrl(url);
}

/** Copies plain text to the clipboard. Uses the standard web Clipboard
 *  API, which works fine inside the Tauri webview — no extra plugin
 *  needed. */
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

/** Opens a native "Save as" dialog and writes the given text content to
 *  wherever the user picks (Documents, Desktop, Downloads, etc.). */
export async function saveTextAsFile(suggestedName: string, content: string): Promise<string | null> {
  const path = await save({
    defaultPath: suggestedName,
    filters: [
      { name: "Markdown", extensions: ["md"] },
      { name: "Текстовый файл", extensions: ["txt"] },
    ],
  });
  if (!path) return null;
  await writeTextFile(path, content);
  return path;
}

/** Builds a safe-ish file name from a note's title/body for the save dialog. */
export function suggestFileName(title: string | null | undefined, body: string): string {
  const base = (title || body.slice(0, 40) || "note")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .trim()
    .slice(0, 60);
  return `${base || "note"}.md`;
}
