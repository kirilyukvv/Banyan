"use client";

import { ThemeMenu } from "./ThemeMenu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setLocale, useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const locales: { id: Locale; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "ru", label: "РУ" },
];

/** The language switch and the theme menu, shown on every screen. */
export function Preferences() {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="flex items-center gap-1">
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
  );
}
