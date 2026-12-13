// The map of the documentation section (/docs/): which pages there are, which
// Markdown file each one is made from, and where a link between files leads.
// Pure data and functions: tests import this file directly, so imports carry
// ".ts". Reading the files is done at build time by src/app/docs/load.ts.
import { DOC_PAGES, type DocPage } from "./help.ts";
import type { Locale } from "./types.ts";

export const USER_PAGES: readonly DocPage[] = DOC_PAGES;

/** The pages for developers; English only, like README.md. */
export const DEV_PAGES = [
  { slug: "overview", file: "docs/dev/overview.md" },
  { slug: "data-model", file: "docs/dev/data-model.md" },
  { slug: "functions", file: "docs/dev/functions.md" },
  { slug: "file-formats", file: "docs/dev/file-formats.md" },
  { slug: "import-files", file: "docs/IMPORT.md" },
  { slug: "research-package", file: "docs/RESEARCH-IMPORT.md" },
  { slug: "app-structure", file: "docs/dev/app-structure.md" },
] as const;
export type DevPage = (typeof DEV_PAGES)[number]["slug"];

export const LOCALES: Locale[] = ["en", "ru"];

export function userFile(page: string, locale: Locale): string {
  return `docs/user/${locale}/${page}.md`;
}

export function userHref(page: string, anchor?: string): string {
  return `/docs/${page}/${anchor ? `#${anchor}` : ""}`;
}

export function devHref(page: string, anchor?: string): string {
  return `/docs/dev/${page}/${anchor ? `#${anchor}` : ""}`;
}

// Links between the Markdown files, by file name.
const DEV_FILES: Record<string, DevPage> = {
  "overview.md": "overview",
  "data-model.md": "data-model",
  "functions.md": "functions",
  "file-formats.md": "file-formats",
  "IMPORT.md": "import-files",
  "import-files.md": "import-files",
  "RESEARCH-IMPORT.md": "research-package",
  "research-package.md": "research-package",
  "app-structure.md": "app-structure",
};

/**
 * Where a link written in a Markdown file leads. `from` says which part the
 * file belongs to: a link to "statuses.md" in a user page is the user page, and
 * a link to "functions.md" in a developer page is the developer page.
 * Pages of the other part are written as "/docs/..." paths. Returns null for a
 * link to a file that is not a page (a source file, for example), which is
 * then shown as plain text.
 */
export function resolveDocLink(
  href: string,
  from: "user" | "dev",
): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return href;
  if (href.startsWith("#")) return href;
  if (href.startsWith("/docs/")) return href;
  const [path, hash] = href.split("#");
  const file = path.split("/").pop() ?? "";
  const anchor = hash ? `#${hash}` : "";
  if (!file.endsWith(".md")) return null;
  if (from === "user") {
    const page = file.replace(/\.md$/, "");
    return (USER_PAGES as readonly string[]).includes(page)
      ? `/docs/${page}/${anchor}`
      : null;
  }
  const page = DEV_FILES[file];
  return page ? `/docs/dev/${page}/${anchor}` : null;
}
