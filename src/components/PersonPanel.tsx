"use client";

import { PersonPhotos } from "./PersonPhotos";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import {
  HeartCrackIcon,
  InfoIcon,
  PencilIcon,
  Undo2Icon,
  UnlinkIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react";
import { Fragment, useId, useState } from "react";
import { useFamilyColor } from "./FamilyColors";
import { PersonItem } from "./PersonItem";
import type { Relation } from "./PersonForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FAMILY_COLOR_COUNT, familyKey, familyName } from "@/lib/families";
import {
  displayName,
  fill,
  formatDateInFull,
  fullName,
  useT,
} from "@/lib/i18n";
import type { Relations, Row } from "@/lib/layout";
import type { PhotosApi } from "@/lib/supabase/data";
import type { FuzzyDate, Partnership, Person } from "@/lib/types";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

/** What a person who may change the tree can do from the card. */
export type PanelEditor = {
  onEdit: () => void;
  onAddRelative: (relation: Relation) => void;
  /** Left out where family colors cannot be stored. */
  onFamilyColor?: (family: string, color: number) => void;
  onUnlinkParent: (childId: string, parentId: string) => void;
  onUnlinkPartner: (otherId: string) => void;
  /** Left out where a partnership's end cannot be stored. */
  onEndPartnership?: (
    partnershipId: string,
    ended: boolean,
    end?: FuzzyDate,
  ) => void;
};

export function PersonPanel({
  row,
  people,
  relations,
  partnerships,
  editor,
  photos,
  onSelect,
  onClose,
}: {
  row: Row;
  people: Map<string, Person>;
  relations: Relations;
  partnerships: Partnership[];
  /** Left out when the tree is read-only. */
  editor?: PanelEditor;
  /** The person's photos; left out where there is nowhere to keep them. */
  photos?: PhotosApi;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const colorLabel = useId();
  const endField = useId();
  const p = row.person;
  const family = familyKey(p.surname);
  const familyColor = useFamilyColor(p);
  const parents = relations.parents.get(p.id) ?? [];
  const siblings = new Set<string>();
  for (const parent of parents) {
    for (const kid of relations.children.get(parent) ?? []) {
      if (kid !== p.id) siblings.add(kid);
    }
  }

  // The person's partnerships, by the other person in each.
  const withPartner = new Map<string, Partnership>();
  for (const partnership of partnerships) {
    if (partnership.a === p.id) withPartner.set(partnership.b, partnership);
    if (partnership.b === p.id) withPartner.set(partnership.a, partnership);
  }
  const allPartners = relations.partners.get(p.id) ?? [];
  const current = allPartners.filter((id) => !withPartner.get(id)?.ended);
  const former = allPartners.filter((id) => withPartner.get(id)?.ended);

  // Children, grouped by their other parent when there is more than one.
  const kids = relations.children.get(p.id) ?? [];
  const byOtherParent = new Map<string, string[]>();
  for (const kid of kids) {
    const other =
      (relations.parents.get(kid) ?? []).find((id) => id !== p.id) ?? "";
    byOtherParent.set(other, [...(byOtherParent.get(other) ?? []), kid]);
  }

  const [ending, setEnding] = useState<string | null>(null);
  const [endYear, setEndYear] = useState("");
  const [endError, setEndError] = useState(false);
  const endingWith = ending ? people.get(ending) : undefined;

  /** A small button beside a relative's row. */
  const rowButton = (label: string, icon: React.ReactNode, act: () => void) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={act}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );

  const group = (
    title: string,
    ids: string[],
    onUnlink?: (otherId: string) => void,
    extra?: (other: Person) => React.ReactNode,
  ) =>
    ids.length > 0 && (
      <section>
        <SectionTitle>{title}</SectionTitle>
        <ul className="flex flex-col gap-1.5">
          {ids.map((id) => {
            const other = people.get(id);
            if (!other) return null;
            const label = fill(t.removeLink, { name: displayName(other, t) });
            return (
              <li key={id} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <PersonItem person={other} onSelect={onSelect} />
                </div>
                {extra?.(other)}
                {onUnlink &&
                  rowButton(label, <UnlinkIcon />, () => onUnlink(id))}
              </li>
            );
          })}
        </ul>
      </section>
    );

  const name = fullName(p) || t.unnamed;

  return (
    <aside
      aria-label={name}
      className="flex max-h-[60dvh] w-full shrink-0 flex-col gap-4 overflow-y-auto border-t bg-card p-4 text-card-foreground md:max-h-none md:w-80 md:border-t-0 md:border-l"
    >
      <div className="flex items-start justify-between gap-3">
        {p.avatarUrl && (
          <Avatar className="size-14">
            <AvatarImage src={p.avatarUrl} alt="" />
          </Avatar>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg leading-snug font-semibold">
            {name}
          </h2>
          {p.maidenName && (
            <p className="text-sm text-muted-foreground">
              {t.nee} {p.maidenName}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t.close}
          className="-mt-1 -mr-1"
        >
          <XIcon />
        </Button>
      </div>

      {editor && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={editor.onEdit}>
            <PencilIcon data-icon="inline-start" />
            {t.editPerson}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="outline" size="sm" />}
            >
              <UserPlusIcon data-icon="inline-start" />
              {t.addRelative}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-44">
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => editor.onAddRelative("parent")}
                >
                  {t.addParent}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => editor.onAddRelative("partner")}
                >
                  {t.addPartner}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => editor.onAddRelative("child")}>
                  {t.addChild}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={parents.length === 0}
                  onClick={() => editor.onAddRelative("sibling")}
                >
                  <span className="flex flex-col">
                    {t.addSibling}
                    {parents.length === 0 && (
                      <span className="text-xs">{t.siblingNeedsParent}</span>
                    )}
                  </span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t.born}</dt>
        <dd>
          {formatDateInFull(p.birth, t)}
          {p.birthPlace ? `, ${p.birthPlace}` : ""}
        </dd>
        {!p.living && (
          <>
            <dt className="text-muted-foreground">{t.died}</dt>
            <dd>{formatDateInFull(p.death, t)}</dd>
          </>
        )}
        {p.residence && (
          <>
            <dt className="text-muted-foreground">
              {p.living ? t.livesIn : t.livedIn}
            </dt>
            <dd>{p.residence.name}</dd>
          </>
        )}
        {family !== null && familyColor !== undefined && (
          <>
            <dt className="text-muted-foreground">{t.family}</dt>
            <dd className="flex items-center gap-1.5">
              <span
                data-family={familyColor}
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full bg-family"
              />
              {familyName(p.surname)}
            </dd>
          </>
        )}
      </dl>

      {family !== null &&
        familyColor !== undefined &&
        editor?.onFamilyColor && (
          <div className="flex flex-col gap-1.5">
            <span id={colorLabel} className="text-xs text-muted-foreground">
              {fill(t.familyColor, { name: familyName(p.surname) })}
            </span>
            <ToggleGroup
              aria-labelledby={colorLabel}
              variant="outline"
              size="sm"
              spacing={0}
              value={[String(familyColor)]}
              onValueChange={(value) => {
                // Pressing the current color again changes nothing.
                if (value[0] !== undefined) {
                  editor.onFamilyColor?.(family, Number(value[0]));
                }
              }}
            >
              {Array.from({ length: FAMILY_COLOR_COUNT }, (_, color) => (
                <ToggleGroupItem
                  key={color}
                  value={String(color)}
                  aria-label={fill(t.colorNumber, { n: String(color + 1) })}
                  className="flex-1"
                >
                  <span
                    data-family={color}
                    className="size-3.5 rounded-full bg-family"
                  />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        )}

      {(row.startEstimated || row.endEstimated) && (
        // A standing note, not a live announcement, so not role="alert".
        <Alert role="note" className="bg-muted/50">
          <InfoIcon />
          <AlertDescription>{t.estimated}</AlertDescription>
        </Alert>
      )}

      {group(
        t.parents,
        parents,
        editor && ((id) => editor.onUnlinkParent(p.id, id)),
      )}
      {group(
        t.partners,
        current,
        editor?.onUnlinkPartner,
        editor?.onEndPartnership &&
          ((other) =>
            rowButton(
              fill(t.markSeparated, { name: displayName(other, t) }),
              <HeartCrackIcon />,
              () => {
                setEndYear("");
                setEndError(false);
                setEnding(other.id);
              },
            )),
      )}
      {group(
        t.formerPartners,
        former,
        editor?.onUnlinkPartner,
        editor?.onEndPartnership &&
          ((other) =>
            rowButton(
              fill(t.undoSeparated, { name: displayName(other, t) }),
              <Undo2Icon />,
              () =>
                editor.onEndPartnership?.(withPartner.get(other.id)!.id, false),
            )),
      )}
      {[...byOtherParent].map(([otherId, ids]) => {
        const other = people.get(otherId);
        const title =
          byOtherParent.size === 1
            ? t.children
            : other
              ? fill(t.childrenWith, { name: displayName(other, t) })
              : t.childrenOther;
        return (
          <Fragment key={otherId}>
            {group(
              title,
              ids,
              editor && ((id) => editor.onUnlinkParent(id, p.id)),
            )}
          </Fragment>
        );
      })}
      {group(t.siblings, [...siblings])}

      {p.notes && (
        <section>
          <SectionTitle>{t.notes}</SectionTitle>
          <p className="text-sm whitespace-pre-wrap">{p.notes}</p>
        </section>
      )}

      <Dialog
        open={endingWith !== undefined}
        onOpenChange={(open) => !open && setEnding(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.separationTitle}</DialogTitle>
            <DialogDescription>
              {endingWith &&
                fill(t.separationIntro, {
                  a: displayName(p, t),
                  b: displayName(endingWith, t),
                })}
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const year = endYear.trim();
              const valid =
                !year ||
                (/^\d{4}$/.test(year) &&
                  Number(year) >= 1000 &&
                  Number(year) <= new Date().getFullYear());
              if (!valid || !ending) return setEndError(!valid);
              editor?.onEndPartnership?.(
                withPartner.get(ending)!.id,
                true,
                year ? { year: Number(year) } : undefined,
              );
              setEnding(null);
            }}
          >
            <Field data-invalid={endError ? true : undefined}>
              <FieldLabel htmlFor={endField}>{t.separationYear}</FieldLabel>
              <Input
                id={endField}
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                value={endYear}
                aria-invalid={endError ? true : undefined}
                onChange={(e) => {
                  setEndYear(e.target.value);
                  setEndError(false);
                }}
              />
              {endError ? (
                <FieldError>{t.errorYear}</FieldError>
              ) : (
                <FieldDescription>{t.separationYearHint}</FieldDescription>
              )}
            </Field>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                {t.cancel}
              </DialogClose>
              <Button type="submit">{t.save}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {photos && (
        <PersonPhotos
          // Another person starts with their own photos.
          key={p.id}
          personId={p.id}
          name={name}
          hasAvatar={Boolean(p.avatar)}
          api={photos}
          canEdit={Boolean(editor)}
        />
      )}
    </aside>
  );
}
