import { createClient } from "./client";
import type { HistoryEntry } from "@/lib/facts";
import type { ImportData } from "@/lib/import";
import type {
  AssertionField,
  Confidence,
  FuzzyDate,
  Originality,
  Person,
  SourceKind,
  SourceRole,
  Status,
  TreeData,
} from "@/lib/types";
import {
  assertionsFromRows,
  importFromRow,
  memberNamesFromRows,
  parentLinkFromRow,
  partnershipFromRow,
  personFromRow,
  readPages,
  sourceFromRow,
  toColumns,
  type ImportRecord,
} from "./mapping";

export { authorLabel, type ImportRecord } from "./mapping";

export type Role = "viewer" | "editor" | "owner";
export type TreeSummary = { id: string; name: string; role: Role };

/** A person as entered in the form, before it has an id. */
export type PersonDraft = Omit<Person, "id">;

let client: ReturnType<typeof createClient> | undefined;

/** One shared browser client, created on first use. */
export function supabase() {
  client ??= createClient();
  return client;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function fetchTrees(userId: string): Promise<TreeSummary[]> {
  const { data, error } = await supabase()
    .from("tree_members")
    .select("role, trees (id, name, created_at)")
    .eq("user_id", userId);
  fail(error);
  type Joined = { id: string; name: string; created_at: string };
  return (data ?? [])
    .flatMap((row) => {
      // The join comes back as one object or a one-item list by client version.
      const tree = (Array.isArray(row.trees) ? row.trees[0] : row.trees) as
        | Joined
        | null
        | undefined;
      return tree ? [{ tree, role: row.role as Role }] : [];
    })
    .sort((a, b) => a.tree.created_at.localeCompare(b.tree.created_at))
    .map(({ tree, role }) => ({ id: tree.id, name: tree.name, role }));
}

export async function createTree(name: string): Promise<TreeSummary> {
  const { data, error } = await supabase()
    .from("trees")
    .insert({ name })
    .select("id, name")
    .single();
  fail(error);
  return { id: data!.id, name: data!.name, role: "owner" };
}

/** Stores the color of one or more families of a tree. */
export async function saveFamilyColors(
  treeId: string,
  colors: Record<string, number>,
): Promise<void> {
  const rows = Object.entries(colors).map(([family, color]) => ({
    tree_id: treeId,
    family,
    color,
  }));
  if (rows.length === 0) return;
  const { error } = await supabase()
    .from("family_colors")
    .upsert(rows, { onConflict: "tree_id,family" });
  fail(error);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rows = Record<string, any>[];

/** Every row of a table of the tree, in pages of 1,000 (the server's limit). */
function allRows(table: string, treeId: string, columns = "*"): Promise<Rows> {
  const db = supabase();
  return readPages<Rows[number]>((from, to) =>
    db
      .from(table)
      .select(columns)
      .eq("tree_id", treeId)
      // A total order, so that no row repeats or is missed between pages.
      .order("id")
      .range(from, to),
  );
}

export async function fetchTree(treeId: string): Promise<TreeData> {
  const db = supabase();
  const [people, links, partnerships, colors, assertions, links2, sources, names] =
    await Promise.all([
      readPages<Rows[number]>((from, to) =>
        db
          .from("people")
          .select("*")
          .eq("tree_id", treeId)
          .order("created_at")
          .order("id")
          .range(from, to),
      ),
      allRows("parent_links", treeId),
      allRows("partnerships", treeId),
      db.from("family_colors").select("family, color").eq("tree_id", treeId),
      allRows("assertions", treeId),
      allRows("assertion_sources", treeId),
      allRows("sources", treeId),
      db.rpc("tree_member_names", { tree: treeId }),
    ]);
  fail(colors.error);
  fail(names.error);
  const versions = assertionsFromRows(assertions, links, links2);
  return {
    familyColors: Object.fromEntries(
      (colors.data ?? []).map((r) => [r.family as string, r.color as number]),
    ),
    people: people.map(personFromRow),
    parentLinks: links.map(parentLinkFromRow),
    partnerships: partnerships.map(partnershipFromRow),
    assertions: versions,
    sources: sources.map(sourceFromRow),
    memberNames: memberNamesFromRows((names.data ?? []) as Rows),
  };
}

function personColumns(p: PersonDraft) {
  const birth = toColumns(p.birth);
  const death = toColumns(p.living ? undefined : p.death);
  const text = (s: string | undefined) => s?.trim() || null;
  return {
    given_name: p.givenName.trim(),
    patronymic: text(p.patronymic),
    surname: p.surname.trim(),
    maiden_name: text(p.maidenName),
    gender: p.gender,
    birth_date: birth.date,
    birth_precision: birth.precision,
    birth_date_original: birth.original,
    birth_place: text(p.birthPlace),
    death_place: p.living ? null : text(p.deathPlace),
    residence_place: p.residence?.name ?? null,
    residence_lat: p.residence?.lat ?? null,
    residence_lng: p.residence?.lng ?? null,
    death_date: death.date,
    death_precision: death.precision,
    death_date_original: death.original,
    is_living: p.living,
    notes: text(p.notes),
  };
}

export async function createPerson(
  treeId: string,
  draft: PersonDraft,
): Promise<string> {
  const { data, error } = await supabase()
    .from("people")
    .insert({ tree_id: treeId, ...personColumns(draft) })
    .select("id")
    .single();
  fail(error);
  return data!.id;
}

export async function updatePerson(id: string, draft: PersonDraft) {
  const { error } = await supabase()
    .from("people")
    .update(personColumns(draft))
    .eq("id", id);
  fail(error);
}

/** Deletes the person; their links to relatives go with them. */
export async function deletePerson(id: string) {
  const { error } = await supabase().from("people").delete().eq("id", id);
  fail(error);
}

export async function addParentLink(
  treeId: string,
  childId: string,
  parentId: string,
) {
  const { error } = await supabase()
    .from("parent_links")
    .upsert(
      { tree_id: treeId, child_id: childId, parent_id: parentId },
      { onConflict: "child_id,parent_id", ignoreDuplicates: true },
    );
  fail(error);
}

export async function removeParentLink(childId: string, parentId: string) {
  const { error } = await supabase()
    .from("parent_links")
    .delete()
    .eq("child_id", childId)
    .eq("parent_id", parentId);
  fail(error);
}

export async function addPartnership(
  treeId: string,
  a: string,
  b: string,
  start: FuzzyDate | undefined,
) {
  const date = toColumns(start);
  const { error } = await supabase().from("partnerships").insert({
    tree_id: treeId,
    person_a: a,
    person_b: b,
    start_date: date.date,
    start_precision: date.precision,
    start_date_original: date.original,
  });
  fail(error);
}

/** Marks a partnership as over, or as going on again. */
export async function setPartnershipEnded(
  id: string,
  ended: boolean,
  end?: FuzzyDate,
) {
  const date = toColumns(ended ? end : undefined);
  const { error } = await supabase()
    .from("partnerships")
    .update({
      ended,
      end_date: date.date,
      end_precision: date.precision,
      end_date_original: date.original,
    })
    .eq("id", id);
  fail(error);
}

export async function removePartnership(id: string) {
  const { error } = await supabase().from("partnerships").delete().eq("id", id);
  fail(error);
}

// ---------------------------------------------------------------------------
// Reliability: versions of facts, sources, names, imports.
// Functions of the database; see docs/dev/functions.md.
// ---------------------------------------------------------------------------

/** What a version is about, by the ids the database uses. */
export type AssertionTarget =
  | { person: string }
  | { parentLink: string }
  | { partnership: string };

/** A new source, made together with the version that cites it. */
export type SourceInput = {
  title: string;
  kind: SourceKind;
  citation?: string;
  url?: string;
  accessedOn?: string;
  originality?: Originality;
  chain?: string;
  note?: string;
  informantUser?: string;
  informantName?: string;
};

/** A link of a version to a source of the tree, or to one made on the way. */
export type SourceCitation = (
  | { sourceId: string }
  | { source: SourceInput }
) & {
  role?: SourceRole;
  directness?: "direct" | "indirect";
  quote?: string;
};

export type SetAssertionInput = {
  treeId: string;
  subject: AssertionTarget;
  field: AssertionField;
  /** The canonical value of the field; null for an empty one. */
  value: unknown;
  status?: Status;
  confidence?: Confidence | null;
  rationale?: string | null;
  asWritten?: string | null;
  /** Undefined leaves the links of the version as they are; a list replaces them. */
  sources?: SourceCitation[];
  /** Undefined or true makes the version accepted; false keeps it aside. */
  accepted?: boolean;
  /** Changes this version instead of making a new one. */
  versionId?: string;
};

export type SetAssertionResult = {
  id: string;
  sourceIds: string[];
  /** The value the tree had was kept as a version. */
  kept: boolean;
};

/** Makes or changes a version, with its status and sources. */
export async function setAssertion(
  input: SetAssertionInput,
): Promise<SetAssertionResult> {
  const { data, error } = await supabase().rpc("set_assertion", {
    tree: input.treeId,
    subject: input.subject,
    fact_field: input.field,
    fact_value: input.value ?? null,
    fact_status: input.status ?? "unassessed",
    fact_confidence: input.confidence ?? null,
    fact_rationale: input.rationale ?? null,
    fact_as_written: input.asWritten ?? null,
    fact_sources: input.sources ?? null,
    make_accepted: input.accepted ?? null,
    version_id: input.versionId ?? null,
  });
  fail(error);
  const r = data as { id: string; sourceIds?: string[]; kept?: boolean };
  return { id: r.id, sourceIds: r.sourceIds ?? [], kept: Boolean(r.kept) };
}

/** Makes a version the accepted one and writes its value into the tree. */
export async function acceptAssertion(
  assertionId: string,
): Promise<{ id: string; previous: string | null; kept: boolean }> {
  const { data, error } = await supabase().rpc("accept_assertion", {
    assertion_id: assertionId,
  });
  fail(error);
  const r = data as { id: string; previous?: string | null; kept?: boolean };
  return { id: r.id, previous: r.previous ?? null, kept: Boolean(r.kept) };
}

/** Changes the member's own name in a tree; returns the name as saved. */
export async function setMemberName(
  treeId: string,
  name: string,
): Promise<string> {
  const { data, error } = await supabase().rpc("set_member_name", {
    tree: treeId,
    new_name: name,
  });
  fail(error);
  return data as string;
}

/** The package that `apply_import` takes; see docs/dev/functions.md. */
export type ApplyPackage = {
  format: "research" | "gedcom" | "csv" | "json";
  fileName?: string;
  case?: { id: string; title?: string };
  baseExportedAt?: string;
  people?: Record<string, unknown>[];
  sources?: Record<string, unknown>[];
  links?: Record<string, unknown>[];
  facts?: Record<string, unknown>[];
  removeVersions?: string[];
  report?: unknown;
};

export type ImportDecision = {
  /** Research package: the case and the id of the record in it. */
  caseId?: string;
  ref?: string;
  /** Other formats: the person of the tree. */
  personId?: string;
  field: string;
  valueHash: string;
  decision: "keep" | "accept" | "skip" | "same" | "new" | "remove";
};

export type ApplyResult = {
  importId: string;
  counters: Record<string, number>;
  refs: {
    people: Record<string, string>;
    sources: Record<string, string>;
    links: Record<string, string>;
    facts: Record<string, string>;
  };
};

/** Writes an import in one transaction in the database: whole, or not at all. */
export async function applyImport(
  treeId: string,
  pkg: ApplyPackage,
  decisions: ImportDecision[] = [],
): Promise<ApplyResult> {
  const { data, error } = await supabase().rpc("apply_import", {
    tree: treeId,
    package: pkg,
    decisions,
  });
  fail(error);
  const r = data as Partial<ApplyResult>;
  return {
    importId: r.importId!,
    counters: r.counters ?? {},
    refs: {
      people: r.refs?.people ?? {},
      sources: r.refs?.sources ?? {},
      links: r.refs?.links ?? {},
      facts: r.refs?.facts ?? {},
    },
  };
}

export type RevertResult = {
  importId: string;
  counters: Record<string, Record<string, number>>;
  /** Rows left as they are: changed after the import, or still in use. */
  skipped: {
    table: string;
    id: string;
    reason: "changed_after" | "has_dependents" | "error";
    message?: string;
  }[];
};

/** Takes an import back, whole; rows changed since are left and listed. */
export async function revertImport(importId: string): Promise<RevertResult> {
  const { data, error } = await supabase().rpc("revert_import", {
    import_id: importId,
  });
  fail(error);
  const r = data as Partial<RevertResult>;
  return {
    importId: r.importId ?? importId,
    counters: r.counters ?? {},
    skipped: r.skipped ?? [],
  };
}

/** The imports of a tree, newest first. Editors and owners only. */
export async function fetchImports(treeId: string): Promise<ImportRecord[]> {
  const rows = await readPages<Rows[number]>((from, to) =>
    supabase()
      .from("imports")
      .select("*")
      .eq("tree_id", treeId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  return rows.map(importFromRow);
}

/**
 * The log of some rows (`change_log`), oldest first, for the history of a fact
 * and for the author of a value that had none. Viewers may read it. Reads at
 * most 500 rows of the newest changes of each table asked about.
 */
export async function fetchHistory(
  treeId: string,
  refs: { table: "people" | "parent_links" | "partnerships" | "assertions"; id: string }[],
): Promise<HistoryEntry[]> {
  const tables = [...new Set(refs.map((r) => r.table))];
  const out: HistoryEntry[] = [];
  for (const table of tables) {
    const ids = refs.filter((r) => r.table === table).map((r) => r.id);
    const { data, error } = await supabase()
      .from("change_log")
      .select("*")
      .eq("tree_id", treeId)
      .eq("table_name", table)
      .in("row_id", ids)
      .order("id", { ascending: false })
      .limit(500);
    fail(error);
    for (const r of (data ?? []) as Rows) {
      out.push({
        id: Number(r.id),
        table: r.table_name,
        rowId: r.row_id,
        action: r.action,
        changedAt: r.changed_at,
        userId: r.user_id ?? undefined,
        userName: r.user_name || undefined,
        importId: r.import_id ?? undefined,
        oldRow: r.old_row ?? undefined,
        newRow: r.new_row ?? undefined,
      });
    }
  }
  return out.sort((a, b) => a.id - b.id);
}

/**
 * Adds everything read from a file to the tree, through `apply_import`, so
 * that it lands whole or not at all. Kept for callers that have no preview of
 * their own; the import dialog builds its package and calls `applyImport`.
 */
export async function importTree(
  treeId: string,
  data: ImportData,
  format: ApplyPackage["format"] = "json",
  fileName?: string,
): Promise<ApplyResult> {
  const people = data.people.map(({ ref, ...create }) => ({ ref, create }));
  const links = [
    ...data.parentLinks.map((l, i) => ({
      ref: `parent-${i}`,
      type: "parent",
      child: l.child,
      parent: l.parent,
      kind: l.kind,
    })),
    ...data.partnerships.map((p, i) => ({
      ref: `partnership-${i}`,
      type: "partnership",
      a: p.a,
      b: p.b,
      kind: p.kind,
      start: p.start,
      end: p.end,
      ended: Boolean(p.ended) || p.end !== undefined,
    })),
  ];
  return applyImport(treeId, { format, fileName, people, links });
}
// ---------------------------------------------------------------------------
// Sharing
// ---------------------------------------------------------------------------

/** What an invited person may do. Ownership is never handed out. */
export type ShareRole = Exclude<Role, "owner">;
export type Invite = {
  id: string;
  token: string;
  role: ShareRole;
  expires: string;
};
export type Member = { userId: string; email: string; role: Role };

/** Everything the share dialog does, so that it can be tried without a server. */
export type SharingApi = {
  invites: () => Promise<Invite[]>;
  createInvite: (role: ShareRole) => Promise<Invite>;
  deleteInvite: (id: string) => Promise<void>;
  members: () => Promise<Member[]>;
  setRole: (userId: string, role: ShareRole) => Promise<void>;
  remove: (userId: string) => Promise<void>;
};

type InviteRow = {
  id: string;
  token: string;
  role: string;
  expires_at: string;
};
const toInvite = (r: InviteRow): Invite => ({
  id: r.id,
  token: r.token,
  role: r.role as ShareRole,
  expires: r.expires_at,
});

export function sharingApi(treeId: string): SharingApi {
  const db = supabase();
  return {
    invites: async () => {
      const { data, error } = await db
        .from("invites")
        .select("id, token, role, expires_at")
        .eq("tree_id", treeId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at");
      fail(error);
      return (data ?? []).map(toInvite);
    },
    createInvite: async (role) => {
      const { data, error } = await db
        .from("invites")
        .insert({ tree_id: treeId, role })
        .select("id, token, role, expires_at")
        .single();
      fail(error);
      return toInvite(data!);
    },
    deleteInvite: async (id) => {
      const { error } = await db.from("invites").delete().eq("id", id);
      fail(error);
    },
    members: async () => {
      const { data, error } = await db.rpc("tree_member_list", {
        tree: treeId,
      });
      fail(error);
      type Row = { user_id: string; email: string; role: Role };
      return ((data ?? []) as Row[]).map((r) => ({
        userId: r.user_id,
        email: r.email,
        role: r.role,
      }));
    },
    setRole: async (userId, role) => {
      const { error } = await db
        .from("tree_members")
        .update({ role })
        .eq("tree_id", treeId)
        .eq("user_id", userId);
      fail(error);
    },
    remove: async (userId) => {
      const { error } = await db
        .from("tree_members")
        .delete()
        .eq("tree_id", treeId)
        .eq("user_id", userId);
      fail(error);
    },
  };
}

/** Joins the tree an invite link is for, and says which tree that is. */
export async function acceptInvite(token: string): Promise<string> {
  const { data, error } = await supabase().rpc("accept_invite", {
    invite_token: token,
  });
  fail(error);
  return data as string;
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

const BUCKET = "photos";
/** How long a link to a photo works. A reload of the tree makes new ones. */
const LINK_SECONDS = 24 * 60 * 60;

export type Photo = { id: string; path: string; url: string };

/** Everything the photo gallery does, so that it can be tried without a server. */
export type PhotosApi = {
  list: (personId: string) => Promise<Photo[]>;
  add: (personId: string, image: Blob) => Promise<Photo>;
  remove: (photo: Photo) => Promise<void>;
  /** The stored image itself, for cropping a profile picture out of it. */
  image: (photo: Photo) => Promise<Blob>;
  /** Sets the profile picture, or removes it with `null`. */
  setAvatar: (personId: string, image: Blob | null) => Promise<void>;
};

// Links already made, by path, so that a reload of the tree does not make the
// browser fetch every picture again.
const links = new Map<string, { url: string; until: number }>();

/** Temporary links to stored photos; a path that fails is left out. */
async function photoUrls(paths: string[]): Promise<Map<string, string>> {
  const now = Date.now();
  const missing = paths.filter(
    (p) => (links.get(p)?.until ?? 0) < now + 60_000,
  );
  if (missing.length > 0) {
    const { data, error } = await supabase()
      .storage.from(BUCKET)
      .createSignedUrls(missing, LINK_SECONDS);
    fail(error);
    for (const row of data ?? []) {
      if (row.path && row.signedUrl) {
        links.set(row.path, {
          url: row.signedUrl,
          until: now + LINK_SECONDS * 1000,
        });
      }
    }
  }
  const found = new Map<string, string>();
  for (const p of paths) {
    const link = links.get(p);
    if (link) found.set(p, link.url);
  }
  return found;
}

/** Fills in the link to each person's profile picture. */
export async function withAvatarUrls(tree: TreeData): Promise<TreeData> {
  const paths = tree.people.flatMap((p) => (p.avatar ? [p.avatar] : []));
  if (paths.length === 0) return tree;
  // A tree is still worth showing when its pictures cannot be reached.
  const urls = await photoUrls(paths).catch(() => new Map<string, string>());
  return {
    ...tree,
    people: tree.people.map((p) =>
      p.avatar ? { ...p, avatarUrl: urls.get(p.avatar) } : p,
    ),
  };
}

async function upload(path: string, image: Blob) {
  const { error } = await supabase()
    .storage.from(BUCKET)
    .upload(path, image, { contentType: "image/jpeg" });
  fail(error);
}

export function photosApi(treeId: string): PhotosApi {
  const db = supabase();
  const files = () => db.storage.from(BUCKET);
  const folder = (personId: string) => `${treeId}/${personId}`;
  return {
    list: async (personId) => {
      const { data, error } = await db
        .from("photos")
        .select("id, path")
        .eq("person_id", personId)
        .order("created_at");
      fail(error);
      const rows = (data ?? []) as { id: string; path: string }[];
      const urls = await photoUrls(rows.map((r) => r.path));
      return rows.flatMap((r) => {
        const url = urls.get(r.path);
        return url ? [{ id: r.id, path: r.path, url }] : [];
      });
    },
    add: async (personId, image) => {
      const path = `${folder(personId)}/${crypto.randomUUID()}.jpg`;
      await upload(path, image);
      const { data, error } = await db
        .from("photos")
        .insert({ tree_id: treeId, person_id: personId, path })
        .select("id")
        .single();
      fail(error);
      const url = (await photoUrls([path])).get(path) ?? "";
      return { id: data!.id, path, url };
    },
    remove: async (photo) => {
      const { error } = await db.from("photos").delete().eq("id", photo.id);
      fail(error);
      await files().remove([photo.path]);
    },
    image: async (photo) => {
      const { data, error } = await files().download(photo.path);
      fail(error);
      return data!;
    },
    setAvatar: async (personId, image) => {
      const { data: before, error: readError } = await db
        .from("people")
        .select("avatar_path")
        .eq("id", personId)
        .single();
      fail(readError);
      const path = image
        ? `${folder(personId)}/avatar-${crypto.randomUUID()}.jpg`
        : null;
      if (path && image) await upload(path, image);
      const { error } = await db
        .from("people")
        .update({ avatar_path: path })
        .eq("id", personId);
      fail(error);
      const old = (before as { avatar_path: string | null }).avatar_path;
      if (old) await files().remove([old]);
    },
  };
}

/** Removes a person's stored pictures. Their rows go with the person. */
export async function removePersonFiles(treeId: string, personId: string) {
  const files = supabase().storage.from(BUCKET);
  const { data } = await files.list(`${treeId}/${personId}`);
  const paths = (data ?? []).map((f) => `${treeId}/${personId}/${f.name}`);
  if (paths.length > 0) await files.remove(paths);
}
