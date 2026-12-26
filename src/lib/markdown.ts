// A deliberately tiny Markdown-ish renderer: just enough to make notes
// look nicely formatted (bold, italic, underline, strikethrough,
// headings, lists, quotes, links) without pulling in a full Markdown
// dependency. Not spec-complete — good enough for personal notes.

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inline(s: string): string {
  let out = escapeHtml(s);
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(?<!\*)\*(?!\*)(.+?)\*(?!\*)/g, "<em>$1</em>");
  out = out.replace(/_(.+?)_/g, "<u>$1</u>");
  out = out.replace(/~~(.+?)~~/g, "<s>$1</s>");
  out = out.replace(/`(.+?)`/g, "<code>$1</code>");
  out = out.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  return out;
}

export function renderMarkdown(src: string): string {
  const lines = (src || "").split("\n");
  const html: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const closeList = () => {
    if (listType) {
      html.push(listType === "ul" ? "</ul>" : "</ol>");
      listType = null;
    }
  };

  const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
      closeList();
      const header = cells(line);
      html.push("<table><thead><tr>" + header.map(c => "<th>" + inline(c) + "</th>").join("") + "</tr></thead><tbody>");
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        const row = cells(lines[i]);
        html.push("<tr>" + header.map((_, n) => "<td>" + inline(row[n] || "") + "</td>").join("") + "</tr>");
        i++;
      }
      html.push("</tbody></table>");
      i--;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const numbered = /^\d+\.\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);

    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level + 2}>${inline(heading[2])}</h${level + 2}>`);
    } else if (bullet) {
      if (listType !== "ul") {
        closeList();
        html.push("<ul>");
        listType = "ul";
      }
      html.push(`<li>${inline(bullet[1])}</li>`);
    } else if (numbered) {
      if (listType !== "ol") {
        closeList();
        html.push("<ol>");
        listType = "ol";
      }
      html.push(`<li>${inline(numbered[1])}</li>`);
    } else if (quote) {
      closeList();
      html.push(`<blockquote>${inline(quote[1])}</blockquote>`);
    } else if (line.trim() === "") {
      closeList();
      html.push("<br/>");
    } else {
      closeList();
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return html.join("\n");
}

/** Strips markdown syntax down to plain text — used when sharing to
 *  Telegram or copying, where raw `**bold**` markers would look odd. */
export function markdownToPlainText(src: string): string {
  return (src || "")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(?<!\*)\*(?!\*)(.+?)\*(?!\*)/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\((.+?)\)/g, "$1 ($2)")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+/gm, "• ")
    .trim();
}

export type ToolbarAction = "bold" | "italic" | "underline" | "strike" | "h1" | "ul" | "ol" | "quote" | "link";

/** Given a textarea's current value + selection, returns the new value
 *  and where the cursor/selection should end up after wrapping/prefixing
 *  the selected text with the chosen Markdown syntax. */
export function applyToolbarAction(
  action: ToolbarAction,
  value: string,
  selStart: number,
  selEnd: number
): { value: string; selStart: number; selEnd: number } {
  const before = value.slice(0, selStart);
  const selected = value.slice(selStart, selEnd) || "текст";
  const after = value.slice(selEnd);

  const wrap = (mark: string, mark2 = mark) => ({
    value: `${before}${mark}${selected}${mark2}${after}`,
    selStart: selStart + mark.length,
    selEnd: selStart + mark.length + selected.length,
  });

  const linePrefix = (prefix: string) => {
    // Apply prefix to the start of the current line.
    const lineStart = before.lastIndexOf("\n") + 1;
    const head = value.slice(0, lineStart);
    const rest = value.slice(lineStart);
    return {
      value: `${head}${prefix}${rest}`,
      selStart: selStart + prefix.length,
      selEnd: selEnd + prefix.length,
    };
  };

  switch (action) {
    case "bold":
      return wrap("**");
    case "italic":
      return wrap("*");
    case "underline":
      return wrap("_");
    case "strike":
      return wrap("~~");
    case "h1":
      return linePrefix("## ");
    case "ul":
      return linePrefix("- ");
    case "ol":
      return linePrefix("1. ");
    case "quote":
      return linePrefix("> ");
    case "link": {
      const res = wrap("[", "](https://)");
      return res;
    }
    default:
      return { value, selStart, selEnd };
  }
}
