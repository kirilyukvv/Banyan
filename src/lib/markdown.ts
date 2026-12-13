// A small Markdown reader for the documentation pages (docs/**). It turns text
// into plain data (no HTML), which src/components/docs/Markdown.tsx draws, so
// nothing from a page can inject markup. It reads what the pages use:
// headings, paragraphs, bullet and numbered lists (with wrapped lines), fenced
// code, tables, block quotes, rules, and inline code, bold, italic and links.
// A heading may end with "{#anchor}" to name its anchor; otherwise the anchor
// is the GitHub-style slug of its text. Pure: tests import this file directly,
// so imports carry ".ts".
import { slugify } from "./help.ts";

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "link"; href: string; c: Inline[] };

export type Block =
  | { t: "heading"; level: number; id: string; text: string; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "ul"; items: Inline[][] }
  | { t: "ol"; items: Inline[][] }
  | { t: "code"; lang: string; v: string }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "quote"; c: Inline[] }
  | { t: "hr" };

export type Doc = { title: string; blocks: Block[] };

export type ParseOptions = {
  /** Maps a link target to the one to draw; null draws the text unlinked. */
  resolveHref?: (href: string) => string | null;
};

/** Links that may be followed: pages of the site, web and mail addresses. */
export function isSafeHref(href: string): boolean {
  if (href.startsWith("#") || href.startsWith("/")) return true;
  if (/^(https?:|mailto:)/i.test(href)) return true;
  // Anything else with a scheme (javascript:, data:) is refused.
  return !/^[a-z][a-z0-9+.-]*:/i.test(href);
}

// ---------------------------------------------------------------------------
// Inline
// ---------------------------------------------------------------------------

function closing(src: string, from: number, mark: string): number {
  let i = from;
  while (i < src.length) {
    if (src[i] === "\\") {
      i += 2;
      continue;
    }
    if (src[i] === "`") {
      // Code spans are not searched for marks.
      const end = src.indexOf("`", i + 1);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (src.startsWith(mark, i)) return i;
    i++;
  }
  return -1;
}

export function parseInline(src: string, opts: ParseOptions = {}): Inline[] {
  const out: Inline[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ t: "text", v: text });
    text = "";
  };
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\" && i + 1 < src.length && /[\\`*_[\]{}()#+\-.!|<>~]/.test(src[i + 1])) {
      text += src[i + 1];
      i += 2;
      continue;
    }
    if (c === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i) {
        flush();
        out.push({ t: "code", v: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (c === "*" && src[i + 1] === "*") {
      const end = closing(src, i + 2, "**");
      if (end > i + 2) {
        flush();
        out.push({ t: "strong", c: parseInline(src.slice(i + 2, end), opts) });
        i = end + 2;
        continue;
      }
    }
    if (c === "*" && src[i + 1] !== "*" && src[i + 1] !== " " && i + 1 < src.length) {
      const end = closing(src, i + 1, "*");
      if (end > i + 1 && src[end - 1] !== " ") {
        flush();
        out.push({ t: "em", c: parseInline(src.slice(i + 1, end), opts) });
        i = end + 1;
        continue;
      }
    }
    if (c === "[") {
      const mid = closing(src, i + 1, "](");
      if (mid > i) {
        const end = src.indexOf(")", mid + 2);
        if (end > mid) {
          const raw = src.slice(mid + 2, end).trim();
          const resolved = opts.resolveHref ? opts.resolveHref(raw) : raw;
          const inner = parseInline(src.slice(i + 1, mid), opts);
          flush();
          if (resolved && isSafeHref(resolved)) {
            out.push({ t: "link", href: resolved, c: inner });
          } else {
            out.push(...inner);
          }
          i = end + 1;
          continue;
        }
      }
    }
    text += c;
    i++;
  }
  flush();
  return out;
}

/** The plain text of inline content (a heading's title, for example). */
export function inlineText(items: Inline[]): string {
  return items
    .map((x) =>
      x.t === "text" || x.t === "code" ? x.v : inlineText(x.c),
    )
    .join("");
}

// ---------------------------------------------------------------------------
// Blocks
// ---------------------------------------------------------------------------

const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const ORDERED = /^\s{0,3}\d+[.)]\s+(.*)$/;
const FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([\w-]*)/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  let body = line.trim();
  if (body.startsWith("|")) body = body.slice(1);
  if (body.endsWith("|") && !body.endsWith("\\|")) body = body.slice(0, -1);
  const cells: string[] = [];
  let cell = "";
  let inCode = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "`") inCode = !inCode;
    if (c === "\\" && body[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (c === "|" && !inCode) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += c;
    }
  }
  cells.push(cell.trim());
  return cells;
}

/** Splits "Title {#anchor}" into the title and the explicit anchor. */
function explicitAnchor(text: string): { title: string; id?: string } {
  const m = /^(.*?)\s*\{#([A-Za-z0-9_-]+)\}\s*$/.exec(text);
  return m ? { title: m[1], id: m[2] } : { title: text };
}

export function parseMarkdown(src: string, opts: ParseOptions = {}): Doc {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const used = new Map<string, number>();
  const unique = (base: string) => {
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    return n === 0 ? base : `${base}-${n}`;
  };
  const inline = (s: string) => parseInline(s, opts);

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const mark = fence[1];
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(mark)) {
        body.push(lines[i]);
        i++;
      }
      i++; // the closing fence
      blocks.push({ t: "code", lang: fence[2], v: body.join("\n") });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const { title, id } = explicitAnchor(heading[2]);
      const c = inline(title);
      const text = inlineText(c);
      blocks.push({
        t: "heading",
        level: heading[1].length,
        id: unique(id ?? (slugify(text) || "section")),
        text,
        c,
      });
      i++;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ t: "hr" });
      i++;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEPARATOR.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitRow(line).map(inline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const cells = splitRow(lines[i]).map(inline);
        while (cells.length < head.length) cells.push([]);
        rows.push(cells.slice(0, head.length));
        i++;
      }
      blocks.push({ t: "table", head, rows });
      continue;
    }
    if (line.trimStart().startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        body.push(lines[i].trimStart().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ t: "quote", c: inline(body.join(" ")) });
      continue;
    }
    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    if (bullet || ordered) {
      const pattern = bullet ? BULLET : ORDERED;
      const items: Inline[][] = [];
      while (i < lines.length) {
        const m = pattern.exec(lines[i]);
        if (!m) break;
        const parts = [m[1]];
        i++;
        // Wrapped lines of the item are indented.
        while (
          i < lines.length &&
          lines[i].trim() &&
          /^\s{2,}\S/.test(lines[i]) &&
          !pattern.test(lines[i])
        ) {
          parts.push(lines[i].trim());
          i++;
        }
        items.push(inline(parts.join(" ")));
        // A blank line between items still continues the list.
        if (i < lines.length && !lines[i].trim() && pattern.test(lines[i + 1] ?? "")) i++;
      }
      blocks.push({ t: bullet ? "ul" : "ol", items });
      continue;
    }
    const para: string[] = [line.trim()];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !HEADING.test(lines[i]) &&
      !FENCE.test(lines[i]) &&
      !BULLET.test(lines[i]) &&
      !ORDERED.test(lines[i]) &&
      !lines[i].trimStart().startsWith(">") &&
      !RULE.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ t: "p", c: inline(para.join(" ")) });
  }

  const first = blocks.find((b) => b.t === "heading" && b.level === 1);
  return { title: first && first.t === "heading" ? first.text : "", blocks };
}

/** The anchors of a parsed page. */
export function anchorsOf(doc: Doc): string[] {
  return doc.blocks.flatMap((b) => (b.t === "heading" ? [b.id] : []));
}
