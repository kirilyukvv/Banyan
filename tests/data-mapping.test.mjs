import assert from "node:assert/strict";
const m = await import("../src/lib/supabase/mapping.ts");

// Paging: full pages continue, a short page ends, errors throw.
{
  const calls = [];
  const rows = Array.from({ length: 2300 }, (_, i) => i);
  const got = await m.readPages(async (from, to) => {
    calls.push([from, to]);
    return { data: rows.slice(from, to + 1), error: null };
  });
  assert.equal(got.length, 2300);
  assert.deepEqual(calls, [[0, 999], [1000, 1999], [2000, 2999]]);
  const exact = await m.readPages(async (from, to) => ({ data: rows.slice(0, 2000).slice(from, to + 1), error: null }));
  assert.equal(exact.length, 2000);
  await assert.rejects(m.readPages(async () => ({ data: null, error: { message: "boom" } })), /boom/);
}

// Dates round-trip.
{
  const d = { year: 1895, month: 2, day: 18, approx: true };
  const c = m.toColumns(d);
  assert.deepEqual(m.fromColumns(c.date, c.precision, c.original), d);
  assert.equal(m.fromColumns(null, null, null), undefined);
}

// A person without new columns maps as before; origin is empty.
{
  const p = m.personFromRow({ id: "a", given_name: "Ivan", surname: "Orlov", gender: "male", is_living: false, death_place: "Tver", origin_import: null, origin_case: null, origin_ref: null });
  assert.equal(p.origin, undefined);
  assert.equal(p.deathPlace, "Tver");
  const q = m.personFromRow({ id: "b", given_name: "A", surname: "B", gender: "female", is_living: true, origin_import: "i1", origin_ref: "p1" });
  assert.deepEqual(q.origin, { importId: "i1", ref: "p1" });
}

// Versions: subject by link id, sources grouped, unknown link dropped.
{
  const links = [{ id: "L1", child_id: "c", parent_id: "p" }];
  const list = m.assertionsFromRows(
    [
      { id: "a1", parent_link_id: "L1", field: "link", value: null, status: "hypothesis", is_accepted: true, created_by: "u1", author_name: null },
      { id: "a2", person_id: "p", field: "birth", value: { year: 1900 }, status: "single-source", is_accepted: false, author_name: "Olga" },
      { id: "a3", parent_link_id: "missing", field: "link", status: "unassessed" },
    ],
    links,
    [{ assertion_id: "a2", source_id: "s1", role: "supports", directness: null, quote: "q" }],
  );
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].subject, { link: { childId: "c", parentId: "p" } });
  assert.deepEqual(list[1].sources, [{ sourceId: "s1", role: "supports", directness: undefined, quote: "q" }]);
  assert.equal(list[1].authorName, "Olga");
}

// Authors: stamped name, then current name, then the fallback; never an email.
{
  const names = m.memberNamesFromRows([{ user_id: "u1", display_name: " Olga " }, { user_id: "u2", display_name: "" }]);
  assert.deepEqual(names, { u1: "Olga" });
  assert.equal(m.authorLabel({ authorName: "Ann", createdBy: "u1" }, names, "former"), "Ann");
  assert.equal(m.authorLabel({ createdBy: "u1" }, names, "former"), "Olga");
  assert.equal(m.authorLabel({ createdBy: "gone" }, names, "former"), "former");
  assert.equal(m.authorLabel({}, names, "former"), undefined);
}

// Imports history row.
{
  const r = m.importFromRow({ id: "i", format: "gedcom", file_name: "a.ged", created_at: "2027-01-01", summary: null, reverted_at: null });
  assert.equal(r.fileName, "a.ged");
  assert.deepEqual(r.summary, {});
  assert.equal(r.revertedAt, undefined);
}
console.log("data-mapping ok");
