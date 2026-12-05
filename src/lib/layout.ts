import type { Person, TreeData } from "./types";

export type Row = {
  person: Person;
  row: number;
  /** First and last year of the bar. */
  start: number;
  end: number;
  /** True when the year was inferred from relatives rather than recorded. */
  startEstimated: boolean;
  endEstimated: boolean;
};

export type Relations = {
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
};

export type Layout = {
  rows: Row[];
  byId: Map<string, Row>;
  minYear: number;
  maxYear: number;
};

const GENERATION_GAP = 25;
const ASSUMED_LIFESPAN = 70;

function push(map: Map<string, string[]>, key: string, value: string) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function buildRelations(tree: TreeData): Relations {
  const ids = new Set(tree.people.map((p) => p.id));
  const parents = new Map<string, string[]>();
  const children = new Map<string, string[]>();
  const partners = new Map<string, string[]>();
  for (const link of tree.parentLinks) {
    if (!ids.has(link.childId) || !ids.has(link.parentId)) continue;
    push(parents, link.childId, link.parentId);
    push(children, link.parentId, link.childId);
  }
  for (const p of tree.partnerships) {
    if (!ids.has(p.a) || !ids.has(p.b)) continue;
    push(partners, p.a, p.b);
    push(partners, p.b, p.a);
  }
  return { parents, children, partners };
}

/** Birth years, with missing ones inferred from children, parents or partners. */
function estimateBirthYears(
  tree: TreeData,
  rel: Relations,
  currentYear: number,
) {
  const known = new Map<string, number>();
  for (const p of tree.people) if (p.birth) known.set(p.id, p.birth.year);
  const years = new Map(known);

  const lookup = (ids: string[] | undefined) =>
    (ids ?? []).map((id) => years.get(id)).filter((y) => y !== undefined);

  // Each pass can resolve people whose relatives were resolved in the previous one.
  for (let pass = 0; pass < tree.people.length; pass++) {
    let changed = false;
    for (const p of tree.people) {
      if (years.has(p.id)) continue;
      const fromParents = lookup(rel.parents.get(p.id));
      const fromChildren = lookup(rel.children.get(p.id));
      const fromPartners = lookup(rel.partners.get(p.id));
      let guess: number | undefined;
      if (fromParents.length) guess = Math.max(...fromParents) + GENERATION_GAP;
      else if (fromChildren.length)
        guess = Math.min(...fromChildren) - GENERATION_GAP;
      else if (fromPartners.length) guess = fromPartners[0];
      if (guess === undefined) continue;
      if (p.death) guess = Math.min(guess, p.death.year);
      years.set(p.id, guess);
      changed = true;
    }
    if (!changed) break;
  }

  // People with no dated relatives at all: fall back to their death, or the present.
  for (const p of tree.people) {
    if (!years.has(p.id)) {
      years.set(p.id, (p.death?.year ?? currentYear) - ASSUMED_LIFESPAN);
    }
  }
  return { years, known };
}

/**
 * One row per person. Rows are ordered by walking each family from its oldest
 * ancestor: a person, then their partners, then their children, so parents sit
 * above their descendants and couples sit next to each other.
 */
export function layoutTimeline(tree: TreeData, currentYear: number): Layout {
  const rel = buildRelations(tree);
  const { years, known } = estimateBirthYears(tree, rel, currentYear);
  const people = new Map(tree.people.map((p) => [p.id, p]));
  const birth = (id: string) => years.get(id) ?? currentYear;
  const byBirth = (a: string, b: string) => birth(a) - birth(b);

  const order: string[] = [];
  const seen = new Set<string>();
  const hasParents = (id: string) => (rel.parents.get(id)?.length ?? 0) > 0;

  const place = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    order.push(id);
    const partners = [...(rel.partners.get(id) ?? [])].sort(byBirth);
    for (const partner of partners) {
      // A partner with parents in the tree is placed within their own family.
      if (seen.has(partner) || hasParents(partner)) continue;
      seen.add(partner);
      order.push(partner);
    }
    const kids = new Set<string>();
    for (const parent of [id, ...partners]) {
      for (const kid of rel.children.get(parent) ?? []) kids.add(kid);
    }
    for (const kid of [...kids].sort(byBirth)) place(kid);
  };

  const ids = tree.people.map((p) => p.id);
  const roots = ids.filter((id) => !hasParents(id)).sort(byBirth);
  // Start with founders who have descendants, so in-married partners follow them.
  for (const id of roots) if (rel.children.has(id)) place(id);
  for (const id of roots) place(id);
  for (const id of [...ids].sort(byBirth)) place(id);

  const rows: Row[] = order.map((id, row) => {
    const person = people.get(id)!;
    const start = birth(id);
    let end: number;
    let endEstimated = false;
    if (person.death) end = person.death.year;
    else if (person.living) end = currentYear;
    else {
      end = Math.min(start + ASSUMED_LIFESPAN, currentYear);
      endEstimated = true;
    }
    return {
      person,
      row,
      start,
      end: Math.max(end, start),
      startEstimated: !known.has(id),
      endEstimated,
    };
  });

  const starts = rows.map((r) => r.start);
  return {
    rows,
    byId: new Map(rows.map((r) => [r.person.id, r])),
    minYear: starts.length ? Math.min(...starts) : currentYear - 100,
    maxYear: currentYear,
  };
}
