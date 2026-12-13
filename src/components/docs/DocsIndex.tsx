"use client";

import Link from "next/link";
import { useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type NavItem = { slug: string; title: Record<Locale, string> };

function Group({
  title,
  intro,
  items,
  base,
  locale,
}: {
  title: string;
  intro: string;
  items: NavItem[];
  base: string;
  locale: Locale;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-lg font-semibold leading-snug">
        {title}
      </h2>
      <p className="text-sm text-muted-foreground">{intro}</p>
      <ul className="flex flex-col gap-1.5 pl-5 text-sm">
        {items.map((item) => (
          <li key={item.slug} className="list-disc">
            <Link
              href={`${base}${item.slug}/`}
              className="text-primary underline underline-offset-4"
            >
              {item.title[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The first page of the documentation: the two parts and their pages. */
export function DocsIndex({ user, dev }: { user: NavItem[]; dev: NavItem[] }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {t.documentation}
      </h1>
      <Group
        title={t.docsForUsers}
        intro={t.docsIntro}
        items={user}
        base="/docs/"
        locale={locale}
      />
      <Group
        title={t.docsForDevelopers}
        intro={t.docsDevIntro}
        items={dev}
        base="/docs/dev/"
        locale={locale}
      />
    </div>
  );
}
