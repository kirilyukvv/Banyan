// Reads the Markdown of the documentation at build time. Used by the pages of
// /docs/ only; the text is part of the build, so a page always matches the
// version of the site it is served with.
import { readFileSync } from "node:fs";
import path from "node:path";
import { DEV_PAGES, LOCALES, USER_PAGES, resolveDocLink, userFile } from "@/lib/docs";
import { type Doc, parseMarkdown } from "@/lib/markdown";
import type { Locale } from "@/lib/types";

function load(file: string, from: "user" | "dev"): Doc {
  const source = readFileSync(path.join(process.cwd(), file), "utf8");
  return parseMarkdown(source, {
    resolveHref: (href) => resolveDocLink(href, from),
  });
}

export function loadUserPage(page: string): Record<Locale, Doc> {
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, load(userFile(page, locale), "user")]),
  ) as Record<Locale, Doc>;
}

export function loadDevPage(slug: string): Doc {
  const entry = DEV_PAGES.find((p) => p.slug === slug);
  if (!entry) throw new Error(`Unknown developer page: ${slug}`);
  return load(entry.file, "dev");
}

export type NavItem = { slug: string; title: Record<Locale, string> };

/** The titles of every page, for the navigation. */
export function loadNav(): { user: NavItem[]; dev: NavItem[] } {
  return {
    user: USER_PAGES.map((slug) => {
      const docs = loadUserPage(slug);
      return {
        slug,
        title: { en: docs.en.title, ru: docs.ru.title },
      };
    }),
    dev: DEV_PAGES.map(({ slug }) => {
      const title = loadDevPage(slug).title;
      return { slug, title: { en: title, ru: title } };
    }),
  };
}
