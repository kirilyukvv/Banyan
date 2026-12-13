"use client";

import { useEffect } from "react";
import { Markdown } from "./Markdown";
import { useLocale, useT } from "@/lib/i18n";
import type { Doc } from "@/lib/markdown";
import type { Locale } from "@/lib/types";

/** The page's headings (levels 2 and 3) as a table of contents. */
function Contents({ doc }: { doc: Doc }) {
  const t = useT();
  const entries = doc.blocks.flatMap((b) =>
    b.t === "heading" && (b.level === 2 || b.level === 3) ? [b] : [],
  );
  if (entries.length < 3) return null;
  const list = (
    <ul className="flex flex-col gap-1 text-sm">
      {entries.map((h) => (
        <li key={h.id} className={h.level === 3 ? "pl-4" : undefined}>
          <a
            href={`#${h.id}`}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  );
  const title = (
    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {t.docsOnThisPage}
    </span>
  );
  // A long list (the database pages) is folded away until asked for.
  return entries.length > 14 ? (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer">{title}</summary>
      <div className="mt-3 max-h-80 overflow-y-auto">{list}</div>
    </details>
  ) : (
    <nav aria-label={t.docsOnThisPage} className="flex flex-col gap-2 rounded-lg border p-3">
      {title}
      {list}
    </nav>
  );
}

/**
 * One documentation page in the language of the app. Both languages come from
 * the build; only one is drawn, so that an anchor exists once on the page. A
 * page with one language (developer pages) is drawn as it is.
 */
export function DocView({
  docs,
}: {
  docs: Partial<Record<Locale, Doc>>;
}) {
  const locale = useLocale();
  const doc = docs[locale] ?? docs.en ?? Object.values(docs)[0];
  const t = useT();
  const translated = Boolean(docs[locale]);

  // The browser scrolls to the anchor of the address before the language is
  // known; scroll again once the page of the right language is drawn.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [locale]);

  if (!doc) return null;
  const first = doc.blocks.findIndex((b) => b.t === "heading" && b.level === 1);
  return (
    <article lang={translated ? locale : "en"} className="flex flex-col gap-4">
      {first >= 0 && <Markdown blocks={doc.blocks.slice(first, first + 1)} />}
      {!translated && (
        <p className="text-sm text-muted-foreground">{t.docsEnglishOnly}</p>
      )}
      <Contents doc={doc} />
      <Markdown blocks={doc.blocks.filter((_, i) => i !== first)} />
    </article>
  );
}
