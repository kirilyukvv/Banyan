"use client";

import { CircleAlertIcon, DownloadIcon } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImportDialog } from "./ImportDialog";
import { ImportHistory } from "./import/ImportHistory";
import { ShareDialog } from "./ShareDialog";
import { SignIn } from "./SignIn";
import { type TreeEditor, TreeWorkspace } from "./TreeWorkspace";
import { TreeNameForm, UserMenu } from "./UserMenu";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { fill, useHydrated, useLocale, useT } from "@/lib/i18n";
import { exportJson } from "@/lib/export";
import { assignFamilyColors } from "@/lib/families";
import {
  forgetInvite,
  keepInviteFromAddress,
  pendingInvite,
} from "@/lib/invite";
import { sampleTree } from "@/lib/sample-data";
import {
  acceptInvite,
  addParentLink,
  addPartnership,
  createPerson,
  createTree,
  deletePerson,
  fetchTree,
  fetchTrees,
  removeParentLink,
  removePartnership,
  saveFamilyColors,
  setMemberName,
  setPartnershipEnded,
  photosApi,
  removePersonFiles,
  sharingApi,
  supabase,
  type TreeSummary,
  updatePerson,
  withAvatarUrls,
} from "@/lib/supabase/data";
import { useSession } from "@/lib/supabase/session";
import type { TreeData } from "@/lib/types";

const TREE_KEY = "banyan.tree";

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center p-4 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function SignedIn({ session }: { session: Session }) {
  const t = useT();
  const userId = session.user.id;
  const email = session.user.email ?? "";
  const [trees, setTrees] = useState<TreeSummary[] | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(() =>
    window.localStorage.getItem(TREE_KEY),
  );
  const [loaded, setLoaded] = useState<{ id: string; data: TreeData } | null>(
    null,
  );
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importHistory, setImportHistory] = useState(false);
  const [sharing, setSharing] = useState(false);

  const current = trees?.find((tree) => tree.id === pickedId) ?? trees?.[0];
  const currentId = current?.id;

  useEffect(() => {
    let stale = false;
    fetchTrees(userId).then(
      (list) => !stale && setTrees(list),
      (error: Error) => !stale && setFailed(error.message),
    );
    return () => {
      stale = true;
    };
  }, [userId, attempt]);

  // Loads a tree and gives a color to each family that has none yet. For
  // someone who may edit, those colors are stored, so that they stay.
  const canEdit = current !== undefined && current.role !== "viewer";
  const load = useCallback(
    async (treeId: string): Promise<TreeData> => {
      const data = await withAvatarUrls(await fetchTree(treeId));
      const { colors, fresh } = assignFamilyColors(
        data.people,
        data.familyColors,
      );
      if (canEdit) await saveFamilyColors(treeId, fresh).catch(() => {});
      return { ...data, familyColors: colors };
    },
    [canEdit],
  );

  const reload = useCallback(async () => {
    if (!currentId) return;
    const data = await load(currentId);
    setLoaded({ id: currentId, data });
  }, [currentId, load]);

  useEffect(() => {
    let stale = false;
    if (!currentId) return;
    load(currentId).then(
      (data) => !stale && setLoaded({ id: currentId, data }),
      (error: Error) => !stale && setFailed(error.message),
    );
    return () => {
      stale = true;
    };
  }, [currentId, attempt, load]);

  const pick = (id: string) => {
    window.localStorage.setItem(TREE_KEY, id);
    setPickedId(id);
  };

  // Someone who came by an invite link joins that tree and is shown it.
  useEffect(() => {
    const token = pendingInvite();
    if (!token) return;
    forgetInvite();
    acceptInvite(token).then(
      async (treeId) => {
        const list = await fetchTrees(userId);
        setTrees(list);
        window.localStorage.setItem(TREE_KEY, treeId);
        setPickedId(treeId);
        const name = list.find((tree) => tree.id === treeId)?.name ?? "";
        toast.success(fill(t.inviteAccepted, { tree: name }));
      },
      () => toast.error(t.inviteFailed),
    );
    // Runs once per sign-in: the invite is used up by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const currentIsOwner = current?.role === "owner";
  const sharingFor = currentIsOwner ? currentId : undefined;
  const share = useMemo(
    () => (sharingFor ? sharingApi(sharingFor) : undefined),
    [sharingFor],
  );

  const create = async (name: string) => {
    try {
      const tree = await createTree(name);
      setTrees((list) => [...(list ?? []), tree]);
      pick(tree.id);
    } catch (error) {
      toast.error(t.somethingWrong, { description: (error as Error).message });
    }
  };

  const editor = useMemo<TreeEditor | undefined>(() => {
    if (!current || current.role === "viewer") return undefined;
    const treeId = current.id;
    // Runs a change, reloads the tree, and reports a failure as a toast.
    const run = async <T,>(
      change: () => Promise<T>,
      done?: string,
    ): Promise<T | null> => {
      try {
        const result = await change();
        await reload();
        if (done) toast.success(done);
        return result;
      } catch (error) {
        toast.error(t.somethingWrong, {
          description: (error as Error).message,
        });
        return null;
      }
    };
    return {
      savePerson: (id, draft) =>
        run(async () => {
          if (!id) return createPerson(treeId, draft);
          await updatePerson(id, draft);
          return id;
        }, t.saved),
      saveRelative: (of, relation, choice) =>
        run(async () => {
          const otherId =
            choice.existingId ?? (await createPerson(treeId, choice.draft!));
          if (relation === "parent") {
            await addParentLink(treeId, of.id, otherId);
          } else if (relation === "child") {
            await addParentLink(treeId, otherId, of.id);
            if (choice.otherParentId) {
              await addParentLink(treeId, otherId, choice.otherParentId);
            }
          } else if (relation === "partner") {
            await addPartnership(
              treeId,
              of.id,
              otherId,
              choice.partnershipStart,
            );
          } else {
            const parents = (loaded?.data.parentLinks ?? [])
              .filter((link) => link.childId === of.id)
              .map((link) => link.parentId);
            for (const parentId of parents) {
              await addParentLink(treeId, otherId, parentId);
            }
          }
          return otherId;
        }, t.saved),
      deletePerson: async (id) =>
        (await run(async () => {
          // Their pictures first: once the person is gone, nothing points at them.
          await removePersonFiles(treeId, id).catch(() => {});
          await deletePerson(id);
          return true;
        }, t.personDeleted)) ?? false,
      unlinkParent: async (childId, parentId) =>
        (await run(async () => {
          await removeParentLink(childId, parentId);
          return true;
        }, t.linkRemoved)) ?? false,
      setFamilyColor: async (family, color) =>
        (await run(async () => {
          await saveFamilyColors(treeId, { [family]: color });
          return true;
        })) ?? false,
      endPartnership: async (id, ended, end) =>
        (await run(async () => {
          await setPartnershipEnded(id, ended, end);
          return true;
        })) ?? false,
      unlinkPartnership: async (id) =>
        (await run(async () => {
          await removePartnership(id);
          return true;
        }, t.linkRemoved)) ?? false,
    };
  }, [current, loaded, reload, t]);

  // Photos reload the tree when the profile picture changes, to show it.
  const photos = useMemo(() => {
    if (!currentId) return undefined;
    const api = photosApi(currentId);
    return {
      ...api,
      setAvatar: async (personId: string, image: Blob | null) => {
        await api.setAvatar(personId, image);
        await reload();
      },
    };
  }, [currentId, reload]);

  if (failed) {
    return (
      <Centered>
        <Alert variant="destructive" className="max-w-sm">
          <CircleAlertIcon />
          <AlertTitle>{t.loadFailed}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            {failed}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFailed(null);
                setAttempt((n) => n + 1);
              }}
            >
              {t.retry}
            </Button>
          </AlertDescription>
        </Alert>
      </Centered>
    );
  }

  if (trees === null) {
    return (
      <Centered>
        <Spinner aria-label={t.loading} />
      </Centered>
    );
  }

  const exportTree = () => {
    if (!current || loaded?.id !== current.id) return;
    const file = new Blob([exportJson(loaded.data)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `${current.name || t.exportFileName}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const menu = (
    <UserMenu
      email={email}
      trees={{ list: trees, currentId, onPick: pick, onCreate: create }}
      member={
        current && loaded?.id === current.id
          ? {
              name: loaded.data.memberNames?.[userId] ?? "",
              onRename: async (name) => {
                try {
                  await setMemberName(current.id, name);
                  await reload();
                  toast.success(t.memberNameSaved);
                } catch (error) {
                  toast.error(t.somethingWrong, {
                    description: (error as Error).message,
                  });
                }
              },
            }
          : undefined
      }
      onShare={share ? () => setSharing(true) : undefined}
      onImport={current && editor ? () => setImporting(true) : undefined}
      onImportHistory={
        current && editor ? () => setImportHistory(true) : undefined
      }
      onExport={
        current && loaded?.id === current.id && loaded.data.people.length > 0
          ? exportTree
          : undefined
      }
      onSignOut={() => void supabase().auth.signOut()}
    />
  );

  if (!current) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-2">
          <span className="font-heading text-lg font-semibold tracking-tight">
            {t.appName}
          </span>
          {menu}
        </div>
        <main className="flex flex-1 items-center justify-center p-4">
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>
                <h1>{t.firstTreeTitle}</h1>
              </CardTitle>
              <CardDescription>{t.firstTreeIntro}</CardDescription>
            </CardHeader>
            <CardContent>
              <TreeNameForm onCreate={create} />
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (loaded?.id !== current.id) {
    return (
      <Centered>
        <Spinner aria-label={t.loading} />
      </Centered>
    );
  }

  return (
    <>
      <TreeWorkspace
        // A different tree starts with nothing selected and no form open.
        key={current.id}
        tree={loaded.data}
        treeId={current.id}
        editor={editor}
        photos={photos}
        actions={menu}
        emptyActions={
          editor && (
            <Button variant="outline" onClick={() => setImporting(true)}>
              <DownloadIcon data-icon="inline-start" />
              {t.importFromFile}
            </Button>
          )
        }
        notice={current.role === "viewer" ? t.viewerNote : undefined}
      />
      <ImportDialog
        open={importing}
        onOpenChange={setImporting}
        treeId={current.id}
        treeName={current.name}
        tree={loaded.data}
        onApplied={reload}
      />
      {editor && (
        <ImportHistory
          open={importHistory}
          onOpenChange={setImportHistory}
          treeId={current.id}
          tree={loaded.data}
          onChanged={reload}
        />
      )}
      {share && (
        <ShareDialog
          open={sharing}
          onOpenChange={setSharing}
          treeName={current.name}
          api={share}
        />
      )}
    </>
  );
}

function Sample({ onLeave }: { onLeave: () => void }) {
  const t = useT();
  const locale = useLocale();
  const tree = useMemo(() => sampleTree(locale), [locale]);
  return (
    <TreeWorkspace
      tree={tree}
      treeId="sample"
      actions={<UserMenu />}
      notice={
        <>
          {t.sampleBanner}
          <Button
            variant="link"
            size="xs"
            className="h-auto p-0"
            onClick={onLeave}
          >
            {t.leaveSample}
          </Button>
        </>
      }
    />
  );
}

export function App() {
  const hydrated = useHydrated();
  // Everything depends on the browser (sign-in, language, screen size, today's
  // date), so it renders only once the page is live.
  if (!hydrated) return <Centered>Banyan</Centered>;
  return <Live />;
}

function Live() {
  const t = useT();
  const session = useSession();
  const [sample, setSample] = useState(false);
  // An invite in the address is set aside before anything else happens.
  const [invited] = useState(() => {
    keepInviteFromAddress();
    return pendingInvite() !== null;
  });
  if (session === undefined) {
    return (
      <Centered>
        <Spinner aria-label={t.loading} />
      </Centered>
    );
  }
  if (session) return <SignedIn key={session.user.id} session={session} />;
  if (sample) return <Sample onLeave={() => setSample(false)} />;
  return (
    <SignIn
      onViewSample={() => setSample(true)}
      notice={invited ? t.inviteSignIn : undefined}
    />
  );
}
