"use client";

import {
  CheckIcon,
  DownloadIcon,
  LogOutIcon,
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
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

type TreeChoice = { id: string; name: string };

/**
 * The one menu of the app, under the person icon: the account, its trees,
 * import and export, the language and the theme. Signed out, only the
 * language and the theme are in it.
 */
export function UserMenu({
  email,
  trees,
  onShare,
  onImport,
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
  /** Left out when the person may not change the current tree. */
  /** Opens the share dialog; only for the owner of the tree. */
  onShare?: () => void;
  onImport?: () => void;
  onExport?: () => void;
  onSignOut?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const [creating, setCreating] = useState(false);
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
          {(onShare || onImport || onExport) && (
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
                    <UploadIcon />
                    {t.importData}
                  </DropdownMenuItem>
                )}
                {onExport && (
                  <DropdownMenuItem onClick={onExport}>
                    <DownloadIcon />
                    {t.exportData}
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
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
