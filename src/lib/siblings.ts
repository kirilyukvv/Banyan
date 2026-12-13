import type { ParentKind } from "./types";

/**
 * What the sibling groups of a person are computed from: the accepted links
 * (see `Relations` in `layout.ts`) and the kind of each parent link.
 */
export type SiblingInput = {
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
  /** The kind of the link from child to parent; missing means biological. */
  kindOf: (childId: string, parentId: string) => ParentKind | undefined;
};

export type SiblingGroups = {
  /** Both parents in common: родные. */
  full: string[];
  /** Exactly one parent in common and a different other parent on each side. */
  half: { parentId: string; ids: string[] }[];
  /** No parent in common, joined by a step link or a parent's partner: сводные. */
  step: string[];
  /** One parent in common, but a second parent is not recorded on one side. */
  unknown: string[];
};

/**
 * Splits a person's brothers and sisters into full, half and step siblings.
 * A parent counts when the link is biological or adoptive; a step link only
 * makes a step sibling. Half siblings are grouped by the parent they share.
 */
export function siblingGroups(id: string, rel: SiblingInput): SiblingGroups {
  const blood = (person: string) =>
    new Set(
      (rel.parents.get(person) ?? []).filter(
        (parent) => rel.kindOf(person, parent) !== "step",
      ),
    );
  const mine = blood(id);
  const myParents = rel.parents.get(id) ?? [];

  // Everyone reached through a parent: their children, and the children of
  // their partners.
  const candidates = new Set<string>();
  const addKids = (parent: string) => {
    for (const kid of rel.children.get(parent) ?? []) {
      if (kid !== id) candidates.add(kid);
    }
  };
  for (const parent of myParents) {
    addKids(parent);
    if (mine.has(parent)) {
      for (const partner of rel.partners.get(parent) ?? []) addKids(partner);
    }
  }

  const groups: SiblingGroups = { full: [], half: [], step: [], unknown: [] };
  const half = new Map<string, string[]>();
  for (const other of candidates) {
    const theirs = blood(other);
    const shared = [...mine].filter((parent) => theirs.has(parent));
    if (shared.length >= 2) groups.full.push(other);
    else if (shared.length === 0) groups.step.push(other);
    else if (mine.size >= 2 && theirs.size >= 2) {
      half.set(shared[0], [...(half.get(shared[0]) ?? []), other]);
    } else groups.unknown.push(other);
  }
  groups.half = [...half].map(([parentId, ids]) => ({ parentId, ids }));
  return groups;
}
