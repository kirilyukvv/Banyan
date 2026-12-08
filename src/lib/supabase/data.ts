import { createClient } from "./client";
import { withOriginal } from "@/lib/dates";
import type { ImportData } from "@/lib/import";
import type {
  FuzzyDate,
  Gender,
  ParentKind,
  Person,
  TreeData,
} from "@/lib/types";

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

type DateColumns = {
  date: string | null;
  precision: string | null;
  /** The date as its source records it; see `lib/dates.ts`. */
  original: string | null;
};

function toColumns(d: FuzzyDate | undefined): DateColumns {
  if (!d) return { date: null, precision: null, original: null };
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  const exact = Boolean(d.month && d.day);
  // An approximate date keeps as much of itself as was given.
  const precision = exact
    ? d.approx
      ? "about_exact"
      : "exact"
    : d.month
      ? d.approx
        ? "about_month"
        : "month"
      : d.approx
        ? "about"
        : "year";
  // Parts that are not known are stored as the first month or day.
  return {
    date: `${pad(d.year, 4)}-${pad(d.month ?? 1)}-${pad(exact ? d.day! : 1)}`,
    precision,
    original: d.original ?? null,
  };
}

function fromColumns(
  date: string | null,
  precision: string | null,
  original: string | null,
): FuzzyDate | undefined {
  if (!date) return undefined;
  const [year, month, day] = date.split("-").map(Number);
  const stored = (): FuzzyDate => {
    if (precision === "about") return { year, approx: true };
    if (precision === "about_month") return { year, month, approx: true };
    if (precision === "about_exact") return { year, month, day, approx: true };
    if (precision === "exact") return { year, month, day };
    if (precision === "month") return { year, month };
    return { year };
  };
  // A record is only as good as its agreement with the date: one left behind
  // by a later change of the date is not shown.
  return withOriginal(stored(), original);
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

export async function fetchTree(treeId: string): Promise<TreeData> {
  const db = supabase();
  const [people, links, partnerships, colors] = await Promise.all([
    db.from("people").select("*").eq("tree_id", treeId).order("created_at"),
    db.from("parent_links").select("*").eq("tree_id", treeId),
    db.from("partnerships").select("*").eq("tree_id", treeId),
    db.from("family_colors").select("family, color").eq("tree_id", treeId),
  ]);
  fail(colors.error);
  fail(people.error);
  fail(links.error);
  fail(partnerships.error);
  return {
    familyColors: Object.fromEntries(
      (colors.data ?? []).map((r) => [r.family as string, r.color as number]),
    ),
    people: (people.data ?? []).map((r) => ({
      id: r.id,
      givenName: r.given_name,
      patronymic: r.patronymic ?? undefined,
      surname: r.surname,
      maidenName: r.maiden_name ?? undefined,
      gender: r.gender as Gender,
      birth: fromColumns(
        r.birth_date,
        r.birth_precision,
        r.birth_date_original ?? null,
      ),
      death: fromColumns(
        r.death_date,
        r.death_precision,
        r.death_date_original ?? null,
      ),
      birthPlace: r.birth_place ?? undefined,
      residence:
        r.residence_place !== null &&
        r.residence_lat !== null &&
        r.residence_lng !== null
          ? {
              name: r.residence_place,
              lat: r.residence_lat,
              lng: r.residence_lng,
            }
          : undefined,
      living: r.is_living,
      notes: r.notes ?? undefined,
      avatar: r.avatar_path ?? undefined,
    })),
    parentLinks: (links.data ?? []).map((r) => ({
      childId: r.child_id,
      parentId: r.parent_id,
      kind: r.kind as ParentKind,
    })),
    partnerships: (partnerships.data ?? []).map((r) => ({
      id: r.id,
      a: r.person_a,
      b: r.person_b,
      kind: r.kind,
      start: fromColumns(
        r.start_date,
        r.start_precision,
        r.start_date_original ?? null,
      ),
      ended: Boolean(r.ended) || r.end_date !== null,
      end: fromColumns(
        r.end_date,
        r.end_precision,
        r.end_date_original ?? null,
      ),
    })),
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

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

/**
 * Adds everything read from a file to the tree. If a step fails, the people
 * already added are removed again, so an import lands whole or not at all.
 */
export async function importTree(treeId: string, data: ImportData) {
  const db = supabase();
  // New ids are made here so that links can be saved without reading back.
  const ids = new Map(data.people.map((p) => [p.ref, crypto.randomUUID()]));
  const id = (ref: string) => ids.get(ref)!;
  const added: string[] = [];
  try {
    for (const part of chunks(data.people, 500)) {
      const rows = part.map((p) => ({
        id: id(p.ref),
        tree_id: treeId,
        ...personColumns(p),
      }));
      const { error } = await db.from("people").insert(rows);
      fail(error);
      added.push(...rows.map((r) => r.id));
    }
    const links = data.parentLinks.map((l) => ({
      tree_id: treeId,
      child_id: id(l.child),
      parent_id: id(l.parent),
      kind: l.kind,
    }));
    for (const part of chunks(links, 500)) {
      const { error } = await db.from("parent_links").insert(part);
      fail(error);
    }
    const partnerships = data.partnerships.map((p) => {
      const start = toColumns(p.start);
      const end = toColumns(p.end);
      return {
        tree_id: treeId,
        person_a: id(p.a),
        person_b: id(p.b),
        kind: p.kind,
        start_date: start.date,
        start_precision: start.precision,
        start_date_original: start.original,
        ended: Boolean(p.ended) || end.date !== null,
        end_date: end.date,
        end_precision: end.precision,
        end_date_original: end.original,
      };
    });
    for (const part of chunks(partnerships, 500)) {
      const { error } = await db.from("partnerships").insert(part);
      fail(error);
    }
  } catch (error) {
    // Deleting a person also deletes their links.
    for (const part of chunks(added, 100)) {
      await db.from("people").delete().in("id", part);
    }
    throw error;
  }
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
