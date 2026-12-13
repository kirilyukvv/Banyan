import { dateOfRecord, parseDateRecord, withOriginal } from "./dates.ts";
import {
  readImportFile,
  RESEARCH_FORMAT,
  type ParseOptions,
  type PackageResult,
} from "./research-import.ts";
import type { FuzzyDate, Gender, ParentKind, Place } from "./types";

/**
 * Reading a family tree from a file: GEDCOM, CSV or Banyan's own JSON.
 * The formats are described for people in docs/IMPORT.md; keep the two in step.
 * This file depends only on `dates.ts`, so that it can be tested on its own.
 */

export type ImportPerson = {
  /** The person's id inside the file; links refer to it. */
  ref: string;
  givenName: string;
  patronymic?: string;
  surname: string;
  maidenName?: string;
  gender: Gender;
  birth?: FuzzyDate;
  birthPlace?: string;
  death?: FuzzyDate;
  /** The city of residence. Only Banyan's own JSON carries it. */
  residence?: Place;
  living: boolean;
  notes?: string;
};

export type ImportData = {
  people: ImportPerson[];
  parentLinks: { child: string; parent: string; kind: ParentKind }[];
  partnerships: {
    a: string;
    b: string;
    kind: "married" | "partners";
    ended?: boolean;
    start?: FuzzyDate;
    end?: FuzzyDate;
  }[];
};

export type ImportFormat = "gedcom" | "csv" | "json";

/** Things that were left out or changed, with how many times each happened. */
export type ImportWarnings = {
  /** Dates that could not be understood and were left empty. */
  badDates: number;
  /** Links to an id that is not in the file. */
  unknownRefs: number;
  /** People whose id repeats an earlier one. */
  duplicateIds: number;
};

export type ImportError =
  | "empty"
  | "unreadable"
  | "noHeader"
  | "noPeople"
  | "tooMany";

export type ImportResult =
  | {
      ok: true;
      format: ImportFormat;
      data: ImportData;
      warnings: ImportWarnings;
    }
  | { ok: false; error: ImportError };

export const MAX_IMPORT_PEOPLE = 5000;
/** A longer date record is cut. The database column has the same limit. */
const MAX_DATE_RECORD = 255;
const OLDEST_LIVING_AGE = 110;

/** A person as read from a file, before ids and dates have been checked. */
type RawPerson = Omit<ImportPerson, "living" | "birth" | "death"> & {
  birth?: FuzzyDate | null;
  death?: FuzzyDate | null;
  /** Left out when the file does not say. */
  living?: boolean;
  /** The file says the person died, with or without a date. */
  dead?: boolean;
};

type RawData = {
  people: RawPerson[];
  parentLinks: ImportData["parentLinks"];
  partnerships: {
    a: string;
    b: string;
    kind: "married" | "partners";
    ended?: boolean;
    start?: FuzzyDate | null;
    end?: FuzzyDate | null;
  }[];
};

/**
 * Decodes a file's bytes. Files are expected in UTF-8; UTF-16 is recognized by
 * its byte-order mark, and anything else is read as Windows-1251, which is
 * what Excel writes for Cyrillic text unless "CSV UTF-8" is chosen.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1251").decode(bytes);
  }
}

function validDate(
  year: number,
  month: number | undefined,
  day: number | undefined,
  approx: boolean,
  currentYear: number,
): FuzzyDate | null {
  if (year < 1000 || year > currentYear) return null;
  // "About" applies to the date as far as it is given.
  const about = approx ? { approx: true } : {};
  if (month === undefined) return { year, ...about };
  if (month < 1 || month > 12) return null;
  if (day === undefined) return { year, month, ...about };
  // Day 0 of the next month is the last day of this one.
  if (day < 1 || day > new Date(year, month, 0).getDate()) return null;
  return { year, month, day, ...about };
}

const APPROX = /^(~|≈|abt\.?|about|circa|ca\.?|c\.|около|ок\.?|примерно)\s*/i;

/**
 * Reads a date written as 1922, 1922-03, 1922-03-14, 03.1922 or 14.03.1922,
 * with "~" or "about" in front for an approximate year. Returns undefined for
 * an empty value and null for one that cannot be understood.
 */
export function parseDateText(
  value: unknown,
  currentYear: number,
): FuzzyDate | null | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") {
    return validDate(value, undefined, undefined, false, currentYear);
  }
  if (typeof value === "object") {
    const d = value as Record<string, unknown>;
    if (typeof d.year !== "number") return null;
    const date = validDate(
      d.year,
      typeof d.month === "number" ? d.month : undefined,
      typeof d.day === "number" ? d.day : undefined,
      Boolean(d.approx),
      currentYear,
    );
    // An export keeps the date as its source recorded it.
    return date && typeof d.original === "string"
      ? withOriginal(date, d.original.slice(0, MAX_DATE_RECORD))
      : date;
  }
  let text = String(value).trim();
  if (!text) return undefined;
  const approx = APPROX.test(text) || /\?$/.test(text);
  text = text.replace(APPROX, "").replace(/\?$/, "").trim();
  const num = (s: string | undefined) => (s ? Number(s) : undefined);
  const iso = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(text);
  if (iso) {
    return validDate(
      Number(iso[1]),
      num(iso[2]),
      num(iso[3]),
      approx,
      currentYear,
    );
  }
  const dotted = /^(?:(?:(\d{1,2})[./])?(\d{1,2})[./])?(\d{4})$/.exec(text);
  if (dotted) {
    return validDate(
      Number(dotted[3]),
      num(dotted[2]),
      num(dotted[1]),
      approx,
      currentYear,
    );
  }
  return null;
}

/**
 * Reads a GEDCOM date such as "14 MAR 1922", "ABT 1895", "BET 1890 AND 1895"
 * or "@#DJULIAN@ 12 MAR 1890". A range or a qualified date becomes its first
 * date, approximate; what else the record says is kept as `original`.
 */
function parseGedcomDate(
  value: string,
  currentYear: number,
): FuzzyDate | null | undefined {
  const text = value.trim();
  if (!text) return undefined;
  const record = parseDateRecord(text);
  if (!record) return null;
  const date = dateOfRecord(record);
  if (date.year < 1000 || date.year > currentYear) return null;
  return withOriginal(date, text.slice(0, MAX_DATE_RECORD));
}

function parseGender(value: unknown): Gender {
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["f", "female", "ж", "жен", "женский", "w"].includes(v)) return "female";
  if (["m", "male", "м", "муж", "мужской"].includes(v)) return "male";
  if (["x", "o", "other", "другой"].includes(v)) return "other";
  return "unknown";
}

function parseBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["yes", "y", "true", "1", "да", "жив", "жива"].includes(v)) return true;
  if (["no", "n", "false", "0", "нет"].includes(v)) return false;
  return undefined;
}

const text = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value).trim();

const optional = (value: unknown): string | undefined =>
  text(value) || undefined;

/** Checks ids and dates, drops what cannot be used, and counts what it dropped. */
function finalize(
  format: ImportFormat,
  raw: RawData,
  currentYear: number,
): ImportResult {
  const warnings: ImportWarnings = {
    badDates: 0,
    unknownRefs: 0,
    duplicateIds: 0,
  };
  const date = (d: FuzzyDate | null | undefined) => {
    if (d === null) warnings.badDates++;
    return d ?? undefined;
  };

  const seen = new Set<string>();
  const people: ImportPerson[] = [];
  for (const p of raw.people) {
    if (seen.has(p.ref)) {
      warnings.duplicateIds++;
      continue;
    }
    seen.add(p.ref);
    const birth = date(p.birth);
    const death = date(p.death);
    // When the file does not say, a person counts as living only if their
    // birth year is known and recent enough.
    const living =
      !death &&
      !p.dead &&
      (p.living ??
        (birth !== undefined && currentYear - birth.year <= OLDEST_LIVING_AGE));
    people.push({
      ref: p.ref,
      givenName: p.givenName,
      patronymic: p.patronymic,
      surname: p.surname,
      maidenName: p.maidenName,
      gender: p.gender,
      birth,
      birthPlace: p.birthPlace,
      residence: p.residence,
      death,
      living,
      notes: p.notes,
    });
  }
  if (people.length === 0) return { ok: false, error: "noPeople" };
  if (people.length > MAX_IMPORT_PEOPLE) return { ok: false, error: "tooMany" };

  const linkKeys = new Set<string>();
  const parentLinks = raw.parentLinks.filter((l) => {
    if (!seen.has(l.child) || !seen.has(l.parent)) {
      warnings.unknownRefs++;
      return false;
    }
    const key = `${l.child}\n${l.parent}`;
    if (l.child === l.parent || linkKeys.has(key)) return false;
    linkKeys.add(key);
    return true;
  });

  const pairKeys = new Set<string>();
  const partnerships: ImportData["partnerships"] = [];
  for (const p of raw.partnerships) {
    if (!seen.has(p.a) || !seen.has(p.b)) {
      warnings.unknownRefs++;
      continue;
    }
    // A couple listed from both sides is one partnership.
    const key = [p.a, p.b].sort().join("\n");
    if (p.a === p.b || pairKeys.has(key)) continue;
    pairKeys.add(key);
    partnerships.push({ ...p, start: date(p.start), end: date(p.end) });
  }

  return {
    ok: true,
    format,
    data: { people, parentLinks, partnerships },
    warnings,
  };
}

// ---------------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------------

/** A city as Banyan exports it: a name with its coordinates. */
function parsePlace(value: unknown): Place | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { name, lat, lng } = value as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim()) return undefined;
  if (typeof lat !== "number" || typeof lng !== "number") return undefined;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return { name: name.trim(), lat, lng };
}

function parseJson(source: string, currentYear: number): ImportResult {
  let root: unknown;
  try {
    root = JSON.parse(source);
  } catch {
    return { ok: false, error: "unreadable" };
  }
  if (!root || typeof root !== "object")
    return { ok: false, error: "unreadable" };
  const doc = root as Record<string, unknown>;
  const list = (value: unknown) =>
    (Array.isArray(value) ? value : []).filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object",
    );
  const d = (value: unknown) => parseDateText(value, currentYear);

  const people = list(doc.people).map(
    (p, index): RawPerson => ({
      ref: text(p.id) || `#${index + 1}`,
      givenName: text(p.givenName),
      patronymic: optional(p.patronymic),
      surname: text(p.surname),
      maidenName: optional(p.maidenName),
      gender: parseGender(p.gender),
      birth: d(p.birth),
      birthPlace: optional(p.birthPlace),
      residence: parsePlace(p.residence),
      death: d(p.death),
      living: parseBoolean(p.living),
      notes: optional(p.notes),
    }),
  );
  const kinds: ParentKind[] = ["biological", "adoptive", "step"];
  const parentLinks = list(doc.parents).map((l) => ({
    child: text(l.child),
    parent: text(l.parent),
    kind: kinds.includes(l.kind as ParentKind)
      ? (l.kind as ParentKind)
      : "biological",
  }));
  const partnerships = list(doc.partnerships).map((p) => ({
    a: text(p.a),
    b: text(p.b),
    kind: p.kind === "partners" ? ("partners" as const) : ("married" as const),
    start: d(p.start),
    ended: parseBoolean(p.ended),
    end: d(p.end),
  }));
  return finalize("json", { people, parentLinks, partnerships }, currentYear);
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Splits CSV text into rows of cells. Quoted cells may hold the delimiter. */
function parseCsvRows(source: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Column names that are accepted for each field, lower-cased, no separators. */
const CSV_COLUMNS: Record<string, string[]> = {
  id: ["id", "ид", "номер"],
  givenName: ["givenname", "firstname", "name", "имя"],
  patronymic: ["patronymic", "middlename", "отчество"],
  surname: ["surname", "lastname", "familyname", "фамилия"],
  maidenName: ["maidenname", "birthsurname", "девичьяфамилия"],
  gender: ["gender", "sex", "пол"],
  birth: ["birth", "birthdate", "born", "датарождения", "рождение"],
  birthPlace: ["birthplace", "месторождения"],
  death: ["death", "deathdate", "died", "датасмерти", "смерть"],
  living: ["living", "alive", "жив", "живой"],
  notes: ["notes", "note", "заметки", "примечания"],
  father: ["fatherid", "father", "отец"],
  mother: ["motherid", "mother", "мать"],
  partners: [
    "partnerids",
    "partners",
    "partner",
    "spouse",
    "spouses",
    "супруг",
    "супруги",
  ],
};

function parseCsv(source: string, currentYear: number): ImportResult {
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const delimiter = [",", ";", "\t"].reduce((best, ch) =>
    count(ch) > count(best) ? ch : best,
  );
  const rows = parseCsvRows(source, delimiter);
  if (rows.length === 0) return { ok: false, error: "empty" };

  const header = rows[0].map((h) => h.toLowerCase().replace(/[\s_\-.]/g, ""));
  const column: Record<string, number> = {};
  for (const [field, names] of Object.entries(CSV_COLUMNS)) {
    column[field] = header.findIndex((h) => names.includes(h));
  }
  if (column.givenName < 0 && column.surname < 0) {
    return { ok: false, error: "noHeader" };
  }

  const people: RawPerson[] = [];
  const parentLinks: RawData["parentLinks"] = [];
  const partnerships: RawData["partnerships"] = [];
  rows.slice(1).forEach((row, index) => {
    const get = (field: string) =>
      column[field] >= 0 ? (row[column[field]] ?? "").trim() : "";
    // Without an id column a row can still be imported, just not linked to.
    const ref = get("id") || `#${index + 2}`;
    people.push({
      ref,
      givenName: get("givenName"),
      patronymic: optional(get("patronymic")),
      surname: get("surname"),
      maidenName: optional(get("maidenName")),
      gender: parseGender(get("gender")),
      birth: parseDateText(get("birth"), currentYear),
      birthPlace: optional(get("birthPlace")),
      death: parseDateText(get("death"), currentYear),
      living: parseBoolean(get("living")),
      notes: optional(get("notes")),
    });
    for (const parent of [get("father"), get("mother")]) {
      if (parent) parentLinks.push({ child: ref, parent, kind: "biological" });
    }
    // Partners are ids separated by ";", each optionally followed by ":year".
    for (const entry of get("partners")
      .split(/[;,|\s]+/)
      .filter(Boolean)) {
      const [partner, year] = entry.split(":");
      partnerships.push({
        a: ref,
        b: partner,
        kind: "married",
        start: parseDateText(year, currentYear),
      });
    }
  });
  // When each partner lists the other and only one gives the year, keep it.
  partnerships.sort(
    (x, y) => Number(Boolean(y.start)) - Number(Boolean(x.start)),
  );
  return finalize("csv", { people, parentLinks, partnerships }, currentYear);
}

// ---------------------------------------------------------------------------
// GEDCOM
// ---------------------------------------------------------------------------

type GedNode = {
  tag: string;
  xref?: string;
  value: string;
  children: GedNode[];
};

function parseGedcomLines(source: string): GedNode[] {
  const roots: GedNode[] = [];
  const stack: GedNode[] = [];
  for (const line of source.split(/\r\n|\r|\n/)) {
    const m = /^\s*(\d+)\s+(?:(@[^@]+@)\s+)?(\S+)(?: (.*))?$/.exec(line);
    if (!m) continue;
    const level = Number(m[1]);
    const node: GedNode = {
      tag: m[3].toUpperCase(),
      xref: m[2],
      value: m[4] ?? "",
      children: [],
    };
    stack.length = Math.min(stack.length, level);
    if (level === 0 || stack.length === 0) roots.push(node);
    else stack[stack.length - 1].children.push(node);
    stack[level] = node;
  }
  return roots;
}

const PATRONYMIC =
  /(ович|евич|ьич|овна|евна|ична|ovich|evich|ovna|evna|ichna)$/i;

function parseGedcom(source: string, currentYear: number): ImportResult {
  const records = parseGedcomLines(source);
  if (records.length === 0) return { ok: false, error: "unreadable" };
  const child = (node: GedNode | undefined, tag: string) =>
    node?.children.find((c) => c.tag === tag);
  const children = (node: GedNode, tag: string) =>
    node.children.filter((c) => c.tag === tag);
  // A long value continues on CONT (new line) and CONC (same line) lines.
  const fullText = (node: GedNode) =>
    node.children.reduce(
      (acc, c) =>
        c.tag === "CONT"
          ? `${acc}\n${c.value}`
          : c.tag === "CONC"
            ? acc + c.value
            : acc,
      node.value,
    );
  const sharedNotes = new Map(
    records
      .filter((r) => r.tag === "NOTE" && r.xref)
      .map((r) => [r.xref!, fullText(r)]),
  );
  const gedDate = (event: GedNode | undefined) => {
    const node = child(event, "DATE");
    return node ? parseGedcomDate(node.value, currentYear) : undefined;
  };

  const people: RawPerson[] = [];
  const adopted = new Set<string>();
  for (const r of records) {
    if (r.tag !== "INDI" || !r.xref) continue;
    const name = child(r, "NAME");
    const parts = /^([^/]*)\/([^/]*)\//.exec(name?.value ?? "");
    let given = (
      child(name, "GIVN")?.value ??
      parts?.[1] ??
      name?.value ??
      ""
    ).trim();
    const born = (child(name, "SURN")?.value ?? parts?.[2] ?? "").trim();
    const married = (
      child(name, "_MARNM")?.value ??
      child(r, "_MARNM")?.value ??
      ""
    ).trim();
    // Programs that have no field for a patronymic keep it after the given name.
    let patronymic: string | undefined;
    const words = given.split(/\s+/);
    if (words.length === 2 && PATRONYMIC.test(words[1])) {
      [given, patronymic] = words;
    }
    const birth = child(r, "BIRT");
    const death = child(r, "DEAT");
    const notes = children(r, "NOTE")
      .map((n) =>
        /^@[^@]+@$/.test(n.value.trim())
          ? (sharedNotes.get(n.value.trim()) ?? "")
          : fullText(n),
      )
      .filter(Boolean)
      .join("\n\n");
    for (const famc of children(r, "FAMC")) {
      const pedigree = child(famc, "PEDI")?.value.trim().toLowerCase();
      if (pedigree === "adopted" || pedigree === "foster") {
        adopted.add(`${famc.value.trim()}\n${r.xref}`);
      }
    }
    people.push({
      ref: r.xref,
      givenName: given,
      patronymic,
      surname: married || born,
      maidenName: married && born && married !== born ? born : undefined,
      gender: parseGender(child(r, "SEX")?.value),
      birth: gedDate(birth),
      birthPlace: optional(child(birth, "PLAC")?.value),
      death: gedDate(death),
      dead: Boolean(death),
      notes: notes || undefined,
    });
  }

  const parentLinks: RawData["parentLinks"] = [];
  const partnerships: RawData["partnerships"] = [];
  for (const r of records) {
    if (r.tag !== "FAM") continue;
    const parents = [...children(r, "HUSB"), ...children(r, "WIFE")]
      .map((n) => n.value.trim())
      .filter(Boolean);
    for (const kid of children(r, "CHIL")) {
      const kidRef = kid.value.trim();
      const kind = adopted.has(`${r.xref}\n${kidRef}`)
        ? "adoptive"
        : "biological";
      for (const parent of parents) {
        parentLinks.push({ child: kidRef, parent, kind });
      }
    }
    if (parents.length === 2) {
      const marriage = child(r, "MARR");
      partnerships.push({
        a: parents[0],
        b: parents[1],
        kind: marriage ? "married" : "partners",
        start: gedDate(marriage),
        end: gedDate(child(r, "DIV")),
      });
    }
  }
  return finalize("gedcom", { people, parentLinks, partnerships }, currentYear);
}

// ---------------------------------------------------------------------------

/** Reads a file's text as the format its name or its first characters suggest. */
export function parseImport(
  fileName: string,
  source: string,
  currentYear: number,
): ImportResult {
  const content = source.replace(/^﻿/, "");
  if (!content.trim()) return { ok: false, error: "empty" };
  const extension = fileName.toLowerCase().split(".").pop();
  const start = content.trimStart();
  const format: ImportFormat =
    extension === "ged" || extension === "gedcom" || /^0\s+HEAD\b/.test(start)
      ? "gedcom"
      : extension === "json" || start.startsWith("{")
        ? "json"
        : "csv";
  if (format === "gedcom") return parseGedcom(content, currentYear);
  if (format === "json") return parseJson(content, currentYear);
  return parseCsv(content, currentYear);
}

// ---------------------------------------------------------------------------
// Any file: the entry point of the import dialog
// ---------------------------------------------------------------------------

/**
 * True when the text is a research package: a JSON object whose "format" is
 * "banyan-research". Cheap, so that the dialog can tell before parsing.
 */
export function isResearchPackage(source: string): boolean {
  const content = source.replace(/^\uFEFF/, "").trimStart();
  if (!content.startsWith("{")) return false;
  if (!content.includes(RESEARCH_FORMAT)) return false;
  try {
    const root: unknown = JSON.parse(content);
    return (
      Boolean(root) &&
      typeof root === "object" &&
      (root as Record<string, unknown>).format === RESEARCH_FORMAT
    );
  } catch {
    return false;
  }
}

/**
 * Reads a file of any of the four formats to the normalized package that the
 * merge works on (`lib/import-merge.ts`). A research package is read by
 * `lib/research-import.ts`; GEDCOM, CSV and JSON are read by `parseImport`
 * above, whose results do not change, and brought to the same shape.
 */
export function readImport(
  fileName: string,
  source: string,
  options: ParseOptions = {},
): PackageResult {
  return readImportFile(fileName, source, options);
}
