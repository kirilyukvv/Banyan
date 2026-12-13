import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const h = await import("../src/lib/help.ts");
const { ALL_STATUSES } = await import("../src/lib/reliability.ts");
const { CHANGE_KINDS } = await import("../src/lib/import-merge.ts");

// Names and descriptions exist for all seven statuses, in both languages.
assert.deepEqual(Object.keys(h.STATUS_INFO).sort(), [...ALL_STATUSES].sort());
for (const s of ALL_STATUSES) {
  for (const l of ["en", "ru"]) {
    assert.ok(h.statusName(s, l).length > 0, `${s} name ${l}`);
    assert.ok(h.statusDescription(s, l).length > 0, `${s} text ${l}`);
  }
  assert.ok(h.getHint(h.statusHintKey(s)), `hint for ${s}`);
}
for (const k of CHANGE_KINDS) assert.ok(h.getHint(h.importKindHintKey(k)), `hint for kind ${k}`);

// Every hint is well-formed.
const keys = new Set();
for (const hint of h.HINTS) {
  assert.ok(!keys.has(hint.key), `duplicate key ${hint.key}`);
  keys.add(hint.key);
  assert.ok(h.DOC_PAGES.includes(hint.page), `${hint.key}: unknown page ${hint.page}`);
  assert.match(hint.anchor, h.ANCHOR_PATTERN, `${hint.key}: bad anchor`);
  for (const l of ["en", "ru"]) {
    assert.ok(hint.title[l]?.trim(), `${hint.key}: title ${l}`);
    assert.ok(hint.text[l]?.trim(), `${hint.key}: text ${l}`);
    assert.ok(hint.text[l].length <= 260, `${hint.key}: text ${l} is too long for a hint`);
  }
  assert.equal(h.hintHref(hint), `/docs/${hint.page}#${hint.anchor}`);
}
assert.equal(h.slugify("Not resolved: why?"), "not-resolved-why");

// Pages and anchors exist in docs/user/<locale>/<page>.md for both languages.
// A heading gives an anchor by its slug or by an explicit "{#anchor}" at its end.
const root = new URL("../docs/user/", import.meta.url);
const anchorsOf = (file) => {
  const set = new Set();
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = /^#{1,6}\s+(.*?)\s*$/.exec(line);
    if (!m) continue;
    const explicit = /\{#([a-z0-9-]+)\}\s*$/.exec(m[1]);
    if (explicit) set.add(explicit[1]);
    set.add(h.slugify(m[1].replace(/\s*\{#[^}]*\}\s*$/, "")));
  }
  return set;
};
let checked = 0;
for (const page of h.DOC_PAGES) {
  for (const l of ["en", "ru"]) {
    const file = new URL(`${l}/${page}.md`, root);
    assert.ok(existsSync(file), `missing docs/user/${l}/${page}.md`);
    const anchors = anchorsOf(file);
    for (const hint of h.HINTS.filter((x) => x.page === page)) {
      assert.ok(anchors.has(hint.anchor), `${hint.key}: no heading for #${hint.anchor} in docs/user/${l}/${page}.md`);
    }
    checked++;
  }
}
console.log(`help: checked ${checked} documentation pages`);
console.log("help ok");
