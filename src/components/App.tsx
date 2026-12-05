"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  LogOutIcon,
  PlusIcon,
  UploadIcon,
  UserIcon,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImportDialog } from "./ImportDialog";
import { Preferences } from "./Preferences";
import { SignIn } from "./SignIn";
import { type TreeEditor, TreeWorkspace } from "./TreeWorkspace";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { fill, useHydrated, useLocale, useT } from "@/lib/i18n";
import type { ImportData } from "@/lib/import";
import { sampleTree } from "@/lib/sample-data";
import {
  addParentLink,
  addPartnership,
  createPerson,
  createTree,
  deletePerson,
  fetchTree,
  fetchTrees,
  importTree,
  removeParentLink,
  removePartnership,
  supabase,
  type TreeSummary,
  updatePerson,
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

function AccountMenu({ email }: { email: string }) {
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={t.account} />}
      >
        <UserIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{email}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => void supabase().auth.signOut()}>
            <LogOutIcon />
            {t.signOut}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The name field and button used to create a tree. */
function TreeNameForm({
  onCreate,
}: {
  onCreate: (name: string) => Promise<void>;
}) {
  const t = useT();
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim()) {
          setError(true);
          return;
        }
        setBusy(true);
        await onCreate(name.trim());
        setBusy(false);
      }}
    >
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>{t.treeName}</FieldLabel>
        <Input
          id={id}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(false);
          }}
          placeholder={t.treeNamePlaceholder}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
        />
        {error && <FieldError>{t.errorTreeName}</FieldError>}
      </Field>
      <Button type="submit" disabled={busy} className="self-start">
        {busy && <Spinner data-icon="inline-start" />}
        {t.createTree}
      </Button>
    </form>
  );
}

function TreeMenu({
  trees,
  current,
  onPick,
  onCreate,
  onImport,
}: {
  trees: TreeSummary[];
  current: TreeSummary;
  onPick: (id: string) => void;
  onCreate: (name: string) => Promise<void>;
  /** Left out when the person may not change the current tree. */
  onImport?: () => void;
}) {
  const t = useT();
  const [creating, setCreating] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" className="max-w-56 min-w-0 shrink px-2" />
          }
        >
          <span className="truncate">{current.name}</span>
          <ChevronDownIcon data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-auto max-w-72 min-w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t.trees}</DropdownMenuLabel>
            {trees.map((tree) => (
              <DropdownMenuItem
                key={tree.id}
                onClick={() => onPick(tree.id)}
                aria-current={tree.id === current.id || undefined}
              >
                <span className="flex-1">{tree.name}</span>
                {tree.id === current.id && <CheckIcon />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {onImport && (
            <DropdownMenuItem onClick={onImport}>
              <UploadIcon />
              {t.importData}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setCreating(true)}>
            <PlusIcon />
            {t.newTree}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.newTree}</DialogTitle>
          </DialogHeader>
          <TreeNameForm
            onCreate={async (name) => {
              await onCreate(name);
              setCreating(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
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

  const reload = useCallback(async () => {
    if (!currentId) return;
    const data = await fetchTree(currentId);
    setLoaded({ id: currentId, data });
  }, [currentId]);

  useEffect(() => {
    let stale = false;
    if (!currentId) return;
    fetchTree(currentId).then(
      (data) => !stale && setLoaded({ id: currentId, data }),
      (error: Error) => !stale && setFailed(error.message),
    );
    return () => {
      stale = true;
    };
  }, [currentId, attempt]);

  const pick = (id: string) => {
    window.localStorage.setItem(TREE_KEY, id);
    setPickedId(id);
  };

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
          await deletePerson(id);
          return true;
        }, t.personDeleted)) ?? false,
      unlinkParent: async (childId, parentId) =>
        (await run(async () => {
          await removeParentLink(childId, parentId);
          return true;
        }, t.linkRemoved)) ?? false,
      unlinkPartnership: async (id) =>
        (await run(async () => {
          await removePartnership(id);
          return true;
        }, t.linkRemoved)) ?? false,
    };
  }, [current, loaded, reload, t]);

  const runImport = async (data: ImportData) => {
    if (!current) return false;
    try {
      await importTree(current.id, data);
      await reload();
      toast.success(fill(t.importDone, { n: String(data.people.length) }));
      return true;
    } catch (error) {
      toast.error(t.somethingWrong, { description: (error as Error).message });
      return false;
    }
  };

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

  if (!current) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-2">
          <span className="font-heading text-lg font-semibold tracking-tight">
            {t.appName}
          </span>
          <div className="flex items-center gap-1">
            <AccountMenu email={email} />
            <Preferences />
          </div>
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
        editor={editor}
        title={
          <TreeMenu
            trees={trees}
            current={current}
            onPick={pick}
            onCreate={create}
            onImport={editor && (() => setImporting(true))}
          />
        }
        actions={<AccountMenu email={email} />}
        emptyActions={
          editor && (
            <Button variant="outline" onClick={() => setImporting(true)}>
              <UploadIcon data-icon="inline-start" />
              {t.importFromFile}
            </Button>
          )
        }
        notice={current.role === "viewer" ? t.viewerNote : undefined}
      />
      <ImportDialog
        open={importing}
        onOpenChange={setImporting}
        treeName={current.name}
        onImport={runImport}
      />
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
  if (session === undefined) {
    return (
      <Centered>
        <Spinner aria-label={t.loading} />
      </Centered>
    );
  }
  if (session) return <SignedIn key={session.user.id} session={session} />;
  if (sample) return <Sample onLeave={() => setSample(false)} />;
  return <SignIn onViewSample={() => setSample(true)} />;
}
