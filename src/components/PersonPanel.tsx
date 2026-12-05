"use client";

import { formatDate, fullName, lifespan, shortName, useT } from "@/lib/i18n";
import type { Relations, Row } from "@/lib/layout";
import type { Person } from "@/lib/types";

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
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
          {title}
        </h3>
        <ul className="flex flex-col gap-1">
          {ids.map((id) => {
            const other = people.get(id);
            if (!other) return null;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  className="flex w-full items-baseline justify-between gap-3 rounded-md border border-line px-3 py-2 text-left hover:border-accent"
                >
                  <span>{shortName(other)}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {lifespan(other, t)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <aside
      aria-label={fullName(p)}
      className="flex max-h-[60dvh] w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-line bg-panel p-4 md:max-h-none md:w-80 md:border-l md:border-t-0"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold leading-snug">{fullName(p)}</h2>
          {p.maidenName && (
            <p className="text-sm text-muted">
              {t.nee} {p.maidenName}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="-mr-1 -mt-1 rounded-md px-2 py-1 text-xl leading-none text-muted hover:bg-line/60 hover:text-fg"
        >
          ×
        </button>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">{t.born}</dt>
        <dd>
          {formatDate(p.birth, t)}
          {p.birthPlace ? `, ${p.birthPlace}` : ""}
        </dd>
        {!p.living && (
          <>
            <dt className="text-muted">{t.died}</dt>
            <dd>{formatDate(p.death, t)}</dd>
          </>
        )}
      </dl>

      {(row.startEstimated || row.endEstimated) && (
        <p className="rounded-md bg-line/50 px-3 py-2 text-sm text-muted">
          {t.estimated}
        </p>
      )}

      {group(t.parents, parents)}
      {group(t.partners, relations.partners.get(p.id) ?? [])}
      {group(t.children, relations.children.get(p.id) ?? [])}
      {group(t.siblings, [...siblings])}

      {p.notes && (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            {t.notes}
          </h3>
          <p className="whitespace-pre-wrap text-sm">{p.notes}</p>
        </section>
      )}
    </aside>
  );
}
