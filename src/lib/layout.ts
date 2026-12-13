import {
  isHypothesisLink,
  isHypothesisPartnership,
  linkKey,
} from "./reliability.ts";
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
  /**
   * Parent links accepted as hypotheses, as `linkKey(childId, parentId)`.
   * They are left out of the maps above, so they neither move estimated years
   * nor count in the checks; the timeline draws them from `tree.parentLinks`.
   */
  hypothesisLinks: Set<string>;
  /** Ids of partnerships accepted as hypotheses; left out of `partners`. */
  hypothesisPartnerships: Set<string>;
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
  const hypothesisLinks = new Set<string>();
  const hypothesisPartnerships = new Set<string>();
  for (const link of tree.parentLinks) {
    if (!ids.has(link.childId) || !ids.has(link.parentId)) continue;
    if (isHypothesisLink(tree, link)) {
      hypothesisLinks.add(linkKey(link.childId, link.parentId));
      continue;
    }
    push(parents, link.childId, link.parentId);
    push(children, link.parentId, link.childId);
  }
  for (const p of tree.partnerships) {
    if (!ids.has(p.a) || !ids.has(p.b)) continue;
    if (isHypothesisPartnership(tree, p.id)) {
      hypothesisPartnerships.add(p.id);
      continue;
    }
    push(partners, p.a, p.b);
    push(partners, p.b, p.a);
  }
  return {
    parents,
    children,
    partners,
    hypothesisLinks,
    hypothesisPartnerships,
  };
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
 * above their descendants and couples sit next to each other. The parents of a
 * partner who married in are placed just above the couple.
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

  const push = (id: string) => {
    seen.add(id);
    order.push(id);
  };
  const sorted = (ids: string[] | undefined) => [...(ids ?? [])].sort(byBirth);

  // Puts a person's ancestors in the order, oldest first, without their other
  // descendants; `lifted` collects them so those can follow later.
  const liftAncestors = (id: string, lifted: string[]) => {
    for (const parent of sorted(rel.parents.get(id))) {
      if (seen.has(parent)) continue;
      liftAncestors(parent, lifted);
      push(parent);
      lifted.push(parent);
    }
  };

  // A person's partners, right under them, then the children of them all.
  // A partner's other partners come along, so nobody who married is left out.
  const descend = (id: string) => {
    const group = [id];
    for (const member of group) {
      for (const partner of sorted(rel.partners.get(member))) {
        if (group.includes(partner)) continue;
        if (!seen.has(partner)) push(partner);
        else if (member !== id) continue;
        group.push(partner);
      }
    }
    const kids = new Set<string>();
    for (const parent of group) {
      for (const kid of rel.children.get(parent) ?? []) kids.add(kid);
    }
    for (const kid of sorted([...kids])) place(kid);
  };

  const place = (id: string) => {
    if (seen.has(id)) return;
    // A partner who has parents in the tree brings them along: they go just
    // above the couple, so that the couple stays together and nobody's
    // parents end up far away.
    const lifted: string[] = [];
    for (const partner of sorted(rel.partners.get(id))) {
      if (!seen.has(partner)) liftAncestors(partner, lifted);
    }
    push(id);
    descend(id);
    // The partner's side of the family follows the couple's own descendants.
    for (const ancestor of lifted) descend(ancestor);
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
