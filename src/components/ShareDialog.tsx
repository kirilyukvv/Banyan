"use client";

import {
  CheckIcon,
  CopyIcon,
  LinkIcon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fill, useLocale, useT } from "@/lib/i18n";
import { inviteLink } from "@/lib/invite";
import type {
  Invite,
  Member,
  ShareRole,
  SharingApi,
} from "@/lib/supabase/data";

function SectionTitle({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <h3 id={id} className="text-sm font-medium">
      {children}
    </h3>
  );
}

/** Mounted afresh each time the dialog opens, so it always shows current access. */
function ShareBody({ treeName, api }: { treeName: string; api: SharingApi }) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const [role, setRole] = useState<ShareRole>("editor");
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const roleName = {
    viewer: t.roleViewer,
    editor: t.roleEditor,
    owner: t.roleOwner,
  };
  const roleItems = (["editor", "viewer"] as const).map((value) => ({
    value,
    label: roleName[value],
  }));

  // Runs a change and reports a failure as a toast.
  const attempt = async (change: () => Promise<void>) => {
    try {
      await change();
    } catch (error) {
      toast.error(t.somethingWrong, { description: (error as Error).message });
    }
  };

  useEffect(() => {
    let stale = false;
    Promise.all([api.invites(), api.members()]).then(
      ([i, m]) => {
        if (stale) return;
        setInvites(i);
        setMembers(m);
      },
      (error: Error) => {
        if (stale) return;
        setInvites([]);
        setMembers([]);
        toast.error(t.somethingWrong, { description: error.message });
      },
    );
    return () => {
      stale = true;
    };
  }, [api, t]);

  const copy = (invite: Invite) =>
    attempt(async () => {
      await navigator.clipboard.writeText(inviteLink(invite.token));
      setCopied(invite.id);
      toast.success(t.shareCopied);
    });

  const create = async () => {
    setBusy(true);
    await attempt(async () => {
      const invite = await api.createInvite(role);
      setInvites((list) => [...(list ?? []), invite]);
    });
    setBusy(false);
  };

  const until = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(
      new Date(iso),
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{fill(t.shareTitle, { tree: treeName })}</DialogTitle>
        <DialogDescription>{t.shareIntro}</DialogDescription>
      </DialogHeader>

      <section className="flex flex-col gap-2">
        <SectionTitle id={`${id}-new`}>{t.shareNewLink}</SectionTitle>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            aria-labelledby={`${id}-new`}
            variant="outline"
            size="sm"
            spacing={0}
            value={[role]}
            onValueChange={(value) => {
              if (value[0]) setRole(value[0] as ShareRole);
            }}
          >
            {roleItems.map((item) => (
              <ToggleGroupItem key={item.value} value={item.value}>
                {item.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button size="sm" onClick={create} disabled={busy}>
            {busy ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <LinkIcon data-icon="inline-start" />
            )}
            {t.shareCreate}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {role === "editor" ? t.shareEditorHint : t.shareViewerHint}
        </p>
      </section>

      {invites === null || members === null ? (
        <Spinner aria-label={t.loading} className="self-center" />
      ) : (
        <>
          {invites.length > 0 && (
            <section className="flex flex-col gap-2">
              <SectionTitle>{t.shareLinks}</SectionTitle>
              <ul className="flex flex-col gap-3">
                {invites.map((invite) => (
                  <li key={invite.id} className="flex flex-col gap-1">
                    <div className="flex items-center gap-1">
                      <InputGroup className="min-w-0 flex-1">
                        <InputGroupInput
                          readOnly
                          value={inviteLink(invite.token)}
                          aria-label={t.shareLink}
                          onFocus={(e) => e.target.select()}
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupButton onClick={() => copy(invite)}>
                            {copied === invite.id ? (
                              <CheckIcon />
                            ) : (
                              <CopyIcon />
                            )}
                            {t.shareCopy}
                          </InputGroupButton>
                        </InputGroupAddon>
                      </InputGroup>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t.shareDeleteLink}
                        onClick={() =>
                          attempt(async () => {
                            await api.deleteInvite(invite.id);
                            setInvites((list) =>
                              (list ?? []).filter((i) => i.id !== invite.id),
                            );
                          })
                        }
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {fill(t.shareLinkNote, {
                        role: roleName[invite.role],
                        date: until(invite.expires),
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <SectionTitle>{t.sharePeople}</SectionTitle>
            <ul className="flex flex-col gap-1.5">
              {members.map((member) => (
                <li
                  key={member.userId}
                  data-member={member.email}
                  className="flex items-center gap-2"
                >
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {member.email}
                  </span>
                  {member.role === "owner" ? (
                    <span className="px-2 text-sm text-muted-foreground">
                      {t.roleOwner}
                    </span>
                  ) : (
                    <>
                      <Select
                        items={roleItems}
                        value={member.role}
                        onValueChange={(value) => {
                          const next = value as ShareRole | null;
                          if (!next || next === member.role) return;
                          void attempt(async () => {
                            await api.setRole(member.userId, next);
                            setMembers((list) =>
                              (list ?? []).map((m) =>
                                m.userId === member.userId
                                  ? { ...m, role: next }
                                  : m,
                              ),
                            );
                          });
                        }}
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={fill(t.shareRoleOf, {
                            email: member.email,
                          })}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                          <SelectGroup>
                            {roleItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={fill(t.shareRemove, {
                          email: member.email,
                        })}
                        onClick={() =>
                          attempt(async () => {
                            await api.remove(member.userId);
                            setMembers((list) =>
                              (list ?? []).filter(
                                (m) => m.userId !== member.userId,
                              ),
                            );
                          })
                        }
                      >
                        <UserXIcon />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {members.length <= 1 && (
              <p className="text-sm text-muted-foreground">{t.shareNobody}</p>
            )}
          </section>
        </>
      )}
    </>
  );
}

export function ShareDialog({
  open,
  onOpenChange,
  treeName,
  api,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treeName: string;
  api: SharingApi;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-lg">
        {open && <ShareBody treeName={treeName} api={api} />}
      </DialogContent>
    </Dialog>
  );
}
