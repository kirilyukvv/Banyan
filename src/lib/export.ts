import type { TreeData } from "./types";

/**
 * A tree as a JSON file in Banyan's own format, the one `docs/IMPORT.md`
 * describes, so that an export can be imported again.
 */
export function exportJson(tree: TreeData): string {
  return JSON.stringify(
    {
      people: tree.people.map((p) => ({
        id: p.id,
        givenName: p.givenName,
        patronymic: p.patronymic,
        surname: p.surname,
        maidenName: p.maidenName,
        gender: p.gender,
        birth: p.birth,
        birthPlace: p.birthPlace,
        residence: p.residence,
        death: p.death,
        living: p.living,
        notes: p.notes,
      })),
      parents: tree.parentLinks.map((l) => ({
        child: l.childId,
        parent: l.parentId,
        kind: l.kind,
      })),
      partnerships: tree.partnerships.map((p) => ({
        a: p.a,
        b: p.b,
        kind: p.kind,
        start: p.start,
        ended: p.ended || undefined,
        end: p.end,
      })),
    },
    null,
    2,
  );
}
