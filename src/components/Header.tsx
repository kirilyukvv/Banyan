"use client";

import { ThemeMenu } from "./ThemeMenu";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setLocale, useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const locales: { id: Locale; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "ru", label: "РУ" },
];

/** The app bar. Its view tabs belong to the `Tabs` that wraps the workspace. */
export function Header() {
  const t = useT();
  const locale = useLocale();
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2 text-card-foreground">
      <div className="flex items-baseline gap-2">
        <span className="font-heading text-lg font-semibold tracking-tight">
          {t.appName}
        </span>
        <span className="hidden text-sm text-muted-foreground sm:inline">
          {t.tagline}
        </span>
      </div>
      {/* On a phone the tabs take a full row of their own under the bar. */}
      <TabsList
        aria-label={t.view}
        className="order-last w-full sm:order-none sm:w-fit"
      >
        <TabsTrigger value="timeline" className="px-3">
          {t.timeline}
        </TabsTrigger>
        <TabsTrigger value="people" className="px-3">
          {t.people}
        </TabsTrigger>
      </TabsList>
      <div className="ml-auto flex items-center gap-1">
        <ToggleGroup
          aria-label={t.language}
          variant="outline"
          size="sm"
          spacing={0}
          value={[locale]}
          onValueChange={(value) => {
            // Pressing the current language again leaves the group empty;
            // one language always stays chosen.
            const next = locales.find((l) => l.id === value[0]);
            if (next) setLocale(next.id);
          }}
        >
          {locales.map((l) => (
            <ToggleGroupItem
              key={l.id}
              value={l.id}
              className="text-muted-foreground aria-pressed:text-foreground"
            >
              {l.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ThemeMenu />
      </div>
    </header>
  );
}
