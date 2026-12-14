"use client";

import {
  CheckIcon,
  BookOpenIcon,
  DownloadIcon,
  HistoryIcon,
  LogOutIcon,
  PencilIcon,
  PlusIcon,
  Share2Icon,
  UploadIcon,
  UserIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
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
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { setLocale, useLocale, useT } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

/** The name field and button used to create a tree. */
export function TreeNameForm({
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

/** The name field used to change the member's own name in the open tree. */
function MemberNameForm({
  name: current,
  onRename,
}: {
  name: string;
  onRename: (name: string) => Promise<void>;
}) {
  const t = useT();
  const id = useId();
  const [name, setName] = useState(current);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const value = name.trim();
        // The database accepts 1 to 80 characters.
        if (!value || value.length > 80) {
          setError(true);
          return;
        }
        setBusy(true);
        await onRename(value);
        setBusy(false);
      }}
    >
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>{t.memberName}</FieldLabel>
        <Input
          id={id}
          value={name}
          maxLength={80}
          onChange={(e) => {
            setName(e.target.value);
            setError(false);
          }}
          aria-invalid={error ? true : undefined}
          autoComplete="nickname"
        />
        {error ? (
          <FieldError>{t.errorNameRequired}</FieldError>
        ) : (
          <FieldDescription>{t.memberNameHelp}</FieldDescription>
        )}
      </Field>
      <Button type="submit" disabled={busy} className="self-start">
        {busy && <Spinner data-icon="inline-start" />}
        {t.save}
      </Button>
    </form>
  );
}

type TreeChoice = { id: string; name: string };

/**
 * The one menu of the app, under the person icon: the account, its trees,
 * import and export, the language and the theme. Signed out, only the
 * language and the theme are in it.
 */
export function UserMenu({
  email,
  trees,
  member,
  onShare,
  onImport,
  onImportHistory,
  onExport,
  onSignOut,
}: {
  email?: string;
  trees?: {
    list: TreeChoice[];
    currentId?: string;
    onPick: (id: string) => void;
    onCreate: (name: string) => Promise<void>;
  };
  /**
   * The member's own name in the open tree, which they may change; the name
   * is the author's signature on what they enter, visible to every member.
   */
  member?: { name: string; onRename: (name: string) => Promise<void> };
  /** Opens the share dialog; only for the owner of the tree. */
  onShare?: () => void;
  onImport?: () => void;
  /** Opens the import history; editors and owners only. */
  onImportHistory?: () => void;
  onExport?: () => void;
  onSignOut?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={email ? t.account : t.menu}
            />
          }
        >
          <UserIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto max-w-72 min-w-52">
          {email && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel className="truncate">
                  {email}
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          {trees && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t.trees}</DropdownMenuLabel>
                {trees.list.map((tree) => (
                  <DropdownMenuItem
                    key={tree.id}
                    onClick={() => trees.onPick(tree.id)}
                    aria-current={tree.id === trees.currentId || undefined}
                  >
                    <span className="flex-1 truncate">{tree.name}</span>
                    {tree.id === trees.currentId && <CheckIcon />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem onClick={() => setCreating(true)}>
                  <PlusIcon />
                  {t.newTree}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          {member && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setRenaming(true)}>
                  <PencilIcon />
                  <span className="flex-1 truncate">{member.name}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          {(onShare || onImport || onImportHistory || onExport) && (
            <>
              <DropdownMenuGroup>
                {onShare && (
                  <DropdownMenuItem onClick={onShare}>
                    <Share2Icon />
                    {t.share}
                  </DropdownMenuItem>
                )}
                {onImport && (
                  <DropdownMenuItem onClick={onImport}>
                    <DownloadIcon />
                    {t.importData}
                  </DropdownMenuItem>
                )}
                {onImportHistory && (
                  <DropdownMenuItem onClick={onImportHistory}>
                    <HistoryIcon />
                    {t.impHistoryTitle}
                  </DropdownMenuItem>
                )}
                {onExport && (
                  <DropdownMenuItem onClick={onExport}>
                    <UploadIcon />
                    {t.exportData}
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuGroup>
            <DropdownMenuItem
              render={
                // The documentation opens in a new tab, so that an open tree,
                // a form or an import is not lost. It needs no account.
                <a
                  href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/docs/`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              <BookOpenIcon />
              {t.documentation}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t.language}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(value) => setLocale(value as Locale)}
            >
              <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="ru">Русский</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t.theme}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value="light">
                {t.themeLight}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">
                {t.themeDark}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">
                {t.themeSystem}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          {onSignOut && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onSignOut}>
                <LogOutIcon />
                {t.signOut}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {member && (
        <Dialog open={renaming} onOpenChange={setRenaming}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.memberName}</DialogTitle>
            </DialogHeader>
            <MemberNameForm
              name={member.name}
              onRename={async (name) => {
                await member.onRename(name);
                setRenaming(false);
              }}
            />
          </DialogContent>
        </Dialog>
      )}
      {trees && (
        <Dialog open={creating} onOpenChange={setCreating}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.newTree}</DialogTitle>
            </DialogHeader>
            <TreeNameForm
              onCreate={async (name) => {
                await trees.onCreate(name);
                setCreating(false);
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
