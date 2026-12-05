"use client";

import { setLocale, useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const locales: { id: Locale; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "ru", label: "РУ" },
];

export function Header({
  view,
  onView,
}: {
  view: "timeline" | "people";
  onView: (view: "timeline" | "people") => void;
}) {
  const t = useT();
  const locale = useLocale();
  const tab = (id: "timeline" | "people", label: string) => (
    <button
      type="button"
      onClick={() => onView(id)}
      aria-pressed={view === id}
      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
        view === id
          ? "bg-accent text-bg"
          : "text-muted hover:bg-line/60 hover:text-fg"
      }`}
    >
      {label}
    </button>
  );
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-panel px-4 py-2">
      <div className="flex items-baseline gap-2">
        <span className="text-lg font-semibold tracking-tight">
          {t.appName}
        </span>
        <span className="hidden text-sm text-muted sm:inline">{t.tagline}</span>
      </div>
      <nav className="flex gap-1">
        {tab("timeline", t.timeline)}
        {tab("people", t.people)}
      </nav>
      <div
        role="group"
        aria-label={t.language}
        className="ml-auto flex overflow-hidden rounded-md border border-line text-sm"
      >
        {locales.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLocale(l.id)}
            aria-pressed={locale === l.id}
            className={`px-2.5 py-1 ${
              locale === l.id ? "bg-fg text-bg" : "text-muted hover:text-fg"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>
    </header>
  );
}
