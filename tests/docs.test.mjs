// The documentation (docs/, src/app/docs): every hint in src/lib/help.ts leads
// to a page and an anchor that exist, every user page exists in English and
// Russian with the same anchors, every link between pages resolves, and the
// Markdown reader does what the pages rely on. The coverage of tables and
// functions in supabase/migrations is tests/migrations.test.mjs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEV_PAGES, LOCALES, USER_PAGES, devHref, resolveDocLink, userFile, userHref } from "../src/lib/docs.ts";
import { ANCHOR_PATTERN, DOC_PAGES, HINTS, hintHref } from "../src/lib/help.ts";
import { anchorsOf, parseInline, parseMarkdown } from "../src/lib/markdown.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(root + file, "utf8");

// ---------------------------------------------------------------------------
// The Markdown reader
// ---------------------------------------------------------------------------
{
  const doc = parseMarkdown(
    [
      "# Title",
      "",
      "Text with `code`, **bold**, *italic* and [a link](x.md#a).",
      "",
      "## Same",
      "## Same",
      "## Named {#fixed}",
      "",
      "- one",
      "  wrapped",
      "- two",
      "",
      "1. first",
      "2. second",
      "",
      "| A | B |",
      "| --- | --- |",
      "| `x\\|y` | 2 |",
      "",
      "```json",
      '{ "a": 1 }',
      "```",
    ].join("\n"),
    { resolveHref: (h) => (h.startsWith("x.md") ? "/docs/x/" + h.slice(4) : h) },
  );
  assert.equal(doc.title, "Title");
  assert.deepEqual(anchorsOf(doc), ["title", "same", "same-1", "fixed"]);
  const kinds = doc.blocks.map((b) => b.t);
  assert.deepEqual(kinds, ["heading", "p", "heading", "heading", "heading", "ul", "ol", "table", "code"]);
  const p = doc.blocks[1];
  assert.deepEqual(p.c.map((x) => x.t), ["text", "code", "text", "strong", "text", "em", "text", "link", "text"]);
  assert.equal(p.c[7].href, "/docs/x/#a");
  assert.deepEqual(doc.blocks[5].items.length, 2);
  assert.equal(doc.blocks[7].rows[0][0][0].v, "x|y");
  assert.equal(doc.blocks[8].v, '{ "a": 1 }');
  // Unsafe links are drawn as text; a link to a file that is not a page too.
  assert.deepEqual(parseInline("[x](javascript:run)"), [{ t: "text", v: "x" }]);
  assert.deepEqual(parseInline("[x](a.ts)", { resolveHref: () => null }), [{ t: "text", v: "x" }]);
  // Markup in text stays text.
  assert.deepEqual(parseInline("<b>x</b>"), [{ t: "text", v: "<b>x</b>" }]);
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
assert.deepEqual([...USER_PAGES], [...DOC_PAGES]);
assert.equal(USER_PAGES.length, 8);

/** Parsed pages by route: "user/<locale>/<page>" and "dev/<slug>". */
const pages = new Map();
const files = [];
for (const page of USER_PAGES) {
  for (const locale of LOCALES) {
    const file = userFile(page, locale);
    assert.ok(existsSync(root + file), `missing ${file}`);
    files.push([file, "user", `user/${locale}/${page}`]);
  }
}
for (const { slug, file } of DEV_PAGES) {
  assert.ok(existsSync(root + file), `missing ${file}`);
  files.push([file, "dev", `dev/${slug}`]);
}
for (const [file, from, key] of files) {
  const doc = parseMarkdown(read(file), { resolveHref: (h) => resolveDocLink(h, from) });
  assert.ok(doc.title, `${file} has no title`);
  const anchors = anchorsOf(doc);
  // The title's anchor follows its text, which differs between languages.
  const inner = doc.blocks.flatMap((b) => (b.t === "heading" && b.level > 1 ? [b.id] : []));
  assert.equal(new Set(anchors).size, anchors.length, `${file} repeats an anchor`);
  for (const a of anchors) assert.match(a, /^[\p{L}\p{N}_-]+$/u, `${file}: odd anchor ${a}`);
  pages.set(key, { file, doc, anchors: new Set(anchors), inner: new Set(inner) });
}

// The two languages of a user page have the same explicit anchors.
for (const page of USER_PAGES) {
  const en = pages.get(`user/en/${page}`).inner;
  const ru = pages.get(`user/ru/${page}`).inner;
  const only = (a, b) => [...a].filter((x) => !b.has(x));
  assert.deepEqual(only(en, ru), [], `${page}: anchors only in English`);
  assert.deepEqual(only(ru, en), [], `${page}: anchors only in Russian`);
}

// ---------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------
assert.ok(HINTS.length > 20);
for (const hint of HINTS) {
  assert.match(hint.anchor, ANCHOR_PATTERN, `${hint.key}: the anchor is not a slug`);
  assert.ok(USER_PAGES.includes(hint.page), `${hint.key}: no page ${hint.page}`);
  assert.equal(hintHref(hint), `/docs/${hint.page}#${hint.anchor}`);
  for (const locale of LOCALES) {
    const page = pages.get(`user/${locale}/${hint.page}`);
    assert.ok(
      page.anchors.has(hint.anchor),
      `${hint.key}: ${page.file} has no heading with the anchor #${hint.anchor}`,
    );
  }
}

// Every status and every kind of import change has a hint (and so an anchor).
const keys = new Set(HINTS.map((h) => h.key));
const union = (file, name) => {
  const m = new RegExp(`export type ${name} =([^;]*);`).exec(read(file));
  assert.ok(m, `${name} not found in ${file}`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
};
const statuses = union("src/lib/types.ts", "Status");
assert.equal(statuses.length, 7);
for (const s of statuses) assert.ok(keys.has(`status.${s}`), `no hint for status ${s}`);
for (const k of union("src/lib/import-merge.ts", "ChangeKind")) {
  assert.ok(keys.has(`import.kind.${k}`), `no hint for the change kind ${k}`);
}

// Every data check has a heading in the data-checks pages.
const kebab = (code) => code.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const codes = union("src/lib/checks.ts", "IssueCode");
assert.ok(codes.length >= 21);
for (const code of codes) {
  for (const locale of LOCALES) {
    assert.ok(
      pages.get(`user/${locale}/data-checks`).anchors.has(kebab(code)),
      `data-checks (${locale}) does not describe the check ${code} (#${kebab(code)})`,
    );
  }
}

// ---------------------------------------------------------------------------
// Links between pages
// ---------------------------------------------------------------------------
function walk(inline, found) {
  for (const x of inline) {
    if (x.t === "link") found.push(x.href);
    if ("c" in x) walk(x.c, found);
  }
}
function linksOf(doc) {
  const found = [];
  for (const b of doc.blocks) {
    if (b.t === "p" || b.t === "quote" || b.t === "heading") walk(b.c, found);
    if (b.t === "ul" || b.t === "ol") b.items.forEach((i) => walk(i, found));
    if (b.t === "table") [...b.head, ...b.rows.flat()].forEach((cell) => walk(cell, found));
  }
  return found;
}
/** The page a site path leads to. */
function target(path) {
  const m = /^\/docs\/(?:(dev)\/)?([^/#]*)\/?$/.exec(path);
  if (!m) return null;
  if (m[1]) return DEV_PAGES.some((p) => p.slug === m[2]) ? `dev/${m[2]}` : undefined;
  return USER_PAGES.includes(m[2]) ? `user/en/${m[2]}` : undefined;
}
let checked = 0;
for (const [key, { file, doc, anchors }] of pages) {
  for (const href of linksOf(doc)) {
    checked++;
    if (/^https?:/.test(href)) continue;
    const [path, hash] = href.split("#");
    if (!path) {
      assert.ok(anchors.has(hash), `${file}: no heading for ${href}`);
      continue;
    }
    if (path === "/privacy/" || path === "/docs/" || path === "/docs/dev/" || path === "/") continue;
    const page = target(path);
    assert.ok(page, `${file}: the link ${href} leads nowhere`);
    if (hash) {
      // A user page link is checked in the language of the page that holds it.
      const want = page.startsWith("user/") && key.startsWith("user/") ? `user/${key.split("/")[1]}/${page.split("/")[2]}` : page;
      assert.ok(pages.get(want).anchors.has(hash), `${file}: ${href} has no heading #${hash} in ${want}`);
    }
  }
}
assert.ok(checked > 30);
assert.equal(userHref("statuses", "hypothesis"), "/docs/statuses/#hypothesis");
assert.equal(devHref("functions"), "/docs/dev/functions/");
assert.equal(resolveDocLink("statuses.md#x", "user"), "/docs/statuses/#x");
assert.equal(resolveDocLink("functions.md", "dev"), "/docs/dev/functions/");
assert.equal(resolveDocLink("RESEARCH-IMPORT.md", "dev"), "/docs/dev/research-package/");
assert.equal(resolveDocLink("src/lib/import.ts", "dev"), null);
assert.equal(resolveDocLink("https://example.org/a", "user"), "https://example.org/a");

// ---------------------------------------------------------------------------
// The rest of what the specification asks for
// ---------------------------------------------------------------------------
// The developer pages list every page of the section.
const overview = read("docs/dev/overview.md");
for (const { slug } of DEV_PAGES) {
  if (slug !== "overview") assert.ok(overview.includes(`${slug}.md`), `overview does not link ${slug}`);
}
// The rule that keeps the documentation current.
assert.match(read("AGENTS.md"), /migration[^\n]*(function|status|file format)[^\n]*docs|docs[^\n]*migration/i);
// The account menu opens the documentation in a new tab, for everyone.
const menu = read("src/components/UserMenu.tsx");
assert.match(menu, /\/docs\//);
assert.match(menu, /_blank/);
// Privacy: names for all members, emails for the owner only.
const privacy = read("src/app/privacy/page.tsx");
assert.match(privacy, /display name|names of members|member names|names of the people/i);
assert.match(privacy, /имена участников|имя участника/);
console.log(`docs: ${pages.size} pages, ${HINTS.length} hints, ${checked} links ok`);
