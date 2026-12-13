// Every table, column and function in supabase/migrations must be described in
// docs/dev/ (data-model.md for tables and columns, functions.md for functions).
// An undescribed one fails the test; see "How the documentation stays current"
// in AGENTS.md.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const migrationsDir = root + "supabase/migrations/";
const docsDir = root + "docs/dev/";

const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
assert.ok(files.length >= 11, "migrations are missing");
const docs = Object.fromEntries(
  readdirSync(docsDir).filter((f) => f.endsWith(".md")).map((f) => [f, readFileSync(docsDir + f, "utf8")]),
);
const allDocs = Object.values(docs).join("\n");

/** SQL without comments, in one string per migration. */
function sql(file) {
  return readFileSync(migrationsDir + file, "utf8")
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n");
}

/** The items of a parenthesised list, split at the commas of its top level. */
function topLevel(text, open) {
  const items = [];
  let depth = 0;
  let current = "";
  let quote = "";
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      current += c;
      if (c === quote) quote = "";
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      current += c;
    } else if (c === "(") {
      depth++;
      if (depth > 1) current += c;
    } else if (c === ")") {
      depth--;
      if (depth === 0) {
        items.push(current);
        return items;
      }
      current += c;
    } else if (c === "," && depth === 1) {
      items.push(current);
      current = "";
    } else current += c;
  }
  throw new Error("unbalanced parentheses");
}

const NOT_COLUMNS = new Set(["primary", "unique", "foreign", "check", "constraint", "exclude"]);
const tables = new Map(); // name -> Set of columns
const functions = new Set();
const triggerFunctions = new Set();

for (const file of files) {
  const text = sql(file);
  for (const m of text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_0-9]+)\s*\(/gi)) {
    const name = m[1];
    const columns = tables.get(name) ?? new Set();
    for (const item of topLevel(text, m.index + m[0].length - 1)) {
      const word = item.trim().split(/\s+/)[0]?.replace(/"/g, "");
      if (word && !NOT_COLUMNS.has(word.toLowerCase())) columns.add(word);
    }
    tables.set(name, columns);
  }
  // Columns added later: alter table <name> add column [if not exists] <column>, ...
  for (const m of text.matchAll(/alter\s+table\s+(?:only\s+)?(?:public\.)?([a-z_0-9]+)\b([^;]*);/gi)) {
    if (!tables.has(m[1])) continue; // storage.objects and the like
    for (const c of m[2].matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?([a-z_0-9]+)/gi)) {
      tables.get(m[1]).add(c[1]);
    }
  }
  for (const m of text.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_0-9]+)\s*\(/gi)) {
    functions.add(m[1]);
  }
  for (const m of text.matchAll(/create\s+(?:or\s+replace\s+)?trigger\s+([a-z_0-9]+)[^;]*?execute\s+function\s+([a-z_0-9]+)/gis)) {
    triggerFunctions.add(m[2]);
  }
}

assert.ok(tables.size >= 14, `expected the tables of all migrations, found ${tables.size}`);
assert.ok(functions.size >= 30, `expected the functions of all migrations, found ${functions.size}`);
for (const must of ["assertions", "sources", "assertion_sources", "imports", "import_decisions"]) {
  assert.ok(tables.has(must), `the test did not find table ${must}`);
}
for (const must of ["apply_import", "revert_import", "accept_assertion", "set_assertion", "set_member_name"]) {
  assert.ok(functions.has(must), `the test did not find function ${must}`);
}

const dataModel = docs["data-model.md"] ?? "";
const functionsDoc = docs["functions.md"] ?? "";
assert.ok(dataModel && functionsDoc, "docs/dev/data-model.md and docs/dev/functions.md are required");

/** The part of data-model.md under the heading of a table. */
function section(table) {
  const start = dataModel.search(new RegExp(`^#{2,3} \`${table}\`\\s*$`, "m"));
  if (start < 0) return null;
  const rest = dataModel.slice(dataModel.indexOf("\n", start) + 1);
  const next = rest.search(/^#{2,3} /m);
  return next < 0 ? rest : rest.slice(0, next);
}

const missing = [];
for (const [table, columns] of tables) {
  const text = section(table);
  if (text === null) {
    missing.push(`table ${table}: no heading "### \`${table}\`" in docs/dev/data-model.md`);
    continue;
  }
  for (const column of columns) {
    if (!text.includes(`| \`${column}\` |`)) {
      missing.push(`column ${table}.${column}: no row in the table of docs/dev/data-model.md`);
    }
  }
}
for (const fn of functions) {
  if (!new RegExp(`^#{2,4} \`${fn}\`\\s*$`, "m").test(functionsDoc)) {
    missing.push(`function ${fn}: no heading "### \`${fn}\`" in docs/dev/functions.md`);
  }
}
for (const fn of triggerFunctions) {
  if (!functions.has(fn) && fn !== "suppress_redundant_updates_trigger") {
    missing.push(`trigger function ${fn} is not created by a migration`);
  }
}
assert.deepEqual(missing, [], "undescribed:\n  " + missing.slice(0, 40).join("\n  "));

// Documentation of things that do not exist is as wrong as none.
const documentedFunctions = [...functionsDoc.matchAll(/^#{2,4} `([a-z_0-9]+)`\s*$/gm)].map((m) => m[1]);
const stale = documentedFunctions.filter((f) => !functions.has(f));
assert.deepEqual(stale, [], "docs/dev/functions.md describes functions that no migration creates: " + stale.join(", "));
const documentedTables = [...dataModel.matchAll(/^### `([a-z_0-9]+)`\s*$/gm)].map((m) => m[1]);
const staleTables = documentedTables.filter((t) => !tables.has(t));
assert.deepEqual(staleTables, [], "docs/dev/data-model.md describes tables that no migration creates: " + staleTables.join(", "));

// The documented shape of the import package names the keys the function reads.
for (const key of ["format", "fileName", "people", "sources", "links", "facts", "removeVersions", "confirmLiving", "valueHash"]) {
  assert.ok(allDocs.includes(key), `docs/dev/functions.md should mention "${key}"`);
}

console.log(`migrations: ${tables.size} tables, ${functions.size} functions described`);
