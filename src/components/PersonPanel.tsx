"use client";

import { InfoIcon, XIcon } from "lucide-react";
import { PersonItem } from "./PersonItem";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDate, fullName, useT } from "@/lib/i18n";
import type { Relations, Row } from "@/lib/layout";
import type { Person } from "@/lib/types";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

export function PersonPanel({
  row,
  people,
  relations,
  onSelect,
  onClose,
}: {
  row: Row;
  people: Map<string, Person>;
  relations: Relations;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const p = row.person;
  const parents = relations.parents.get(p.id) ?? [];
  const siblings = new Set<string>();
  for (const parent of parents) {
    for (const kid of relations.children.get(parent) ?? []) {
      if (kid !== p.id) siblings.add(kid);
    }
  }

  const group = (title: string, ids: string[]) =>
    ids.length > 0 && (
      <section>
        <SectionTitle>{title}</SectionTitle>
        <ul className="flex flex-col gap-1.5">
          {ids.map((id) => {
            const other = people.get(id);
            if (!other) return null;
            return (
              <li key={id}>
                <PersonItem person={other} onSelect={onSelect} />
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <aside
      aria-label={fullName(p)}
      className="flex max-h-[60dvh] w-full shrink-0 flex-col gap-4 overflow-y-auto border-t bg-card p-4 text-card-foreground md:max-h-none md:w-80 md:border-t-0 md:border-l"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg leading-snug font-semibold">
            {fullName(p)}
          </h2>
          {p.maidenName && (
            <p className="text-sm text-muted-foreground">
              {t.nee} {p.maidenName}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t.close}
          className="-mt-1 -mr-1"
        >
          <XIcon />
        </Button>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t.born}</dt>
        <dd>
          {formatDate(p.birth, t)}
          {p.birthPlace ? `, ${p.birthPlace}` : ""}
        </dd>
        {!p.living && (
          <>
            <dt className="text-muted-foreground">{t.died}</dt>
            <dd>{formatDate(p.death, t)}</dd>
          </>
        )}
      </dl>

      {(row.startEstimated || row.endEstimated) && (
        // A standing note, not a live announcement, so not role="alert".
        <Alert role="note" className="bg-muted/50">
          <InfoIcon />
          <AlertDescription>{t.estimated}</AlertDescription>
        </Alert>
      )}

      {group(t.parents, parents)}
      {group(t.partners, relations.partners.get(p.id) ?? [])}
      {group(t.children, relations.children.get(p.id) ?? [])}
      {group(t.siblings, [...siblings])}

      {p.notes && (
        <section>
          <SectionTitle>{t.notes}</SectionTitle>
          <p className="text-sm whitespace-pre-wrap">{p.notes}</p>
        </section>
      )}
    </aside>
  );
}
