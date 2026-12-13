"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setLocale, useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

type NavItem = { slug: string; title: Record<Locale, string> };

function NavGroup({
  label,
  items,
  base,
  current,
  locale,
}: {
  label: string;
  items: NavItem[];
  base: string;
  current: string;
  locale: Locale;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <ul className="flex flex-col">
        {items.map((item) => {
          const href = `${base}${item.slug}/`;
          const active = current === href;
          return (
            <li key={item.slug}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                  active && "bg-muted font-medium text-foreground",
                )}
              >
                {item.title[locale]}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The frame of /docs/: header with the language switch, navigation, content. */
export function DocsShell({
  user,
  dev,
  children,
}: {
  user: NavItem[];
  dev: NavItem[];
  children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  // The path has no base path and ends with a slash (trailingSlash).
  const raw = usePathname() ?? "";
  const current = raw.endsWith("/") ? raw : `${raw}/`;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-2">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            {t.docsBackToApp}
          </Link>
          <Link
            href="/docs/"
            className="font-heading font-semibold tracking-tight"
          >
            {t.documentation}
          </Link>
        </div>
        <ToggleGroup
          aria-label={t.language}
          variant="outline"
          size="sm"
          value={[locale]}
          onValueChange={(value) => {
            if (value[0]) setLocale(value[0] as Locale);
          }}
        >
          <ToggleGroupItem value="en">English</ToggleGroupItem>
          <ToggleGroupItem value="ru">Русский</ToggleGroupItem>
        </ToggleGroup>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 p-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav
          aria-label={t.documentation}
          className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto"
        >
          <NavGroup
            label={t.docsForUsers}
            items={user}
            base="/docs/"
            current={current}
            locale={locale}
          />
          <NavGroup
            label={t.docsForDevelopers}
            items={dev}
            base="/docs/dev/"
            current={current}
            locale={locale}
          />
        </nav>
        <main className="min-w-0 max-w-3xl">{children}</main>
      </div>
    </div>
  );
}
