import type {
  Assertion,
  AssertionSubject,
  EntryMethod,
  Origin,
  Source,
  TreeData,
} from "./types.ts";

/** What the caller knows about the tree that the data itself does not say. */
export type ExportMeta = {
  treeId?: string;
  treeName?: string;
  /** ISO timestamp; defaults to now. */
  exportedAt?: string;
};

export const EXPORT_FORMAT = "banyan";
export const EXPORT_VERSION = 2;

const origin = (o?: Origin): Origin | undefined => {
  if (!o) return undefined;
  const out: Origin = {};
  if (o.importId) out.importId = o.importId;
  if (o.caseId) out.caseId = o.caseId;
  if (o.ref) out.ref = o.ref;
  return Object.keys(out).length ? out : undefined;
};

/** How a record got in: by hand, from a file, or from a research package. */
export function entryMethod(o?: Origin): EntryMethod {
  if (!o?.importId && !o?.caseId && !o?.ref) return "manual";
  return o.caseId ? "package" : "file";
}

/** The author's name only, never an email address or a user id. */
function authorName(
  tree: TreeData,
  name?: string,
  userId?: string,
): string | undefined {
  const n = name || (userId ? tree.memberNames?.[userId] : undefined);
  return n && !n.includes("@") ? n : n ? n.split("@")[0] : undefined;
}

function subject(s: AssertionSubject) {
  if ("person" in s) return { person: s.person };
  if ("link" in s) return { link: { child: s.link.childId, parent: s.link.parentId } };
  return { partnership: s.partnership };
}

function exportAssertion(tree: TreeData, a: Assertion) {
  return {
    id: a.id,
    subject: subject(a.subject),
    field: a.field,
    value: a.value,
    asWritten: a.asWritten,
    status: a.status,
    confidence: a.confidence,
    rationale: a.rationale,
    accepted: a.accepted,
    sources: a.sources.map((s) => ({
      sourceId: s.sourceId,
      role: s.role,
      directness: s.directness,
      quote: s.quote,
    })),
    origin: origin(a.origin),
    entryMethod: entryMethod(a.origin),
    authorName: authorName(tree, a.authorName, a.createdBy),
    createdAt: a.createdAt,
  };
}

function exportSource(tree: TreeData, s: Source) {
  const informant =
    s.informantName ??
    (s.informantUser ? tree.memberNames?.[s.informantUser] : undefined);
  return {
    id: s.id,
    title: s.title,
    kind: s.kind,
    citation: s.citation,
    url: s.url,
    accessedOn: s.accessedOn,
    originality: s.originality,
    chain: s.chain,
    note: s.note,
    informantName: informant && !informant.includes("@") ? informant : undefined,
    origin: origin(s.origin),
    entryMethod: entryMethod(s.origin),
    authorName: authorName(tree, s.authorName, s.createdBy),
    createdAt: s.createdAt,
  };
}

/**
 * The base a research is built on: the tree with ids, statuses, versions,
 * sources and who entered what. Contains no email addresses.
 */
export function buildExport(tree: TreeData, meta: ExportMeta = {}) {
  return {
    meta: {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      treeId: meta.treeId,
      treeName: meta.treeName,
      exportedAt: meta.exportedAt ?? new Date().toISOString(),
    },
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
      deathPlace: p.deathPlace,
      living: p.living,
      notes: p.notes,
      origin: origin(p.origin),
      updatedAt: p.updatedAt,
    })),
    parents: tree.parentLinks.map((l) => ({
      id: l.id,
      child: l.childId,
      parent: l.parentId,
      kind: l.kind,
      origin: origin(l.origin),
    })),
    partnerships: tree.partnerships.map((p) => ({
      id: p.id,
      a: p.a,
      b: p.b,
      kind: p.kind,
      start: p.start,
      ended: p.ended || undefined,
      end: p.end,
      origin: origin(p.origin),
    })),
    sources: (tree.sources ?? []).map((s) => exportSource(tree, s)),
    assertions: (tree.assertions ?? []).map((a) => exportAssertion(tree, a)),
  };
}

/**
 * A tree as a JSON file in Banyan's own format, the one `docs/IMPORT.md`
 * describes, so that an export can be imported again.
 */
export function exportJson(tree: TreeData, meta?: ExportMeta): string {
  return JSON.stringify(buildExport(tree, meta), null, 2);
}
