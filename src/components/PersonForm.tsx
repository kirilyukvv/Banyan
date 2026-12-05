"use client";

import { useId, useState } from "react";
import { CityField } from "./CityField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { type Dict, displayName, fill, lifespan, useT } from "@/lib/i18n";
import { suggestRelative } from "@/lib/names";
import type { PersonDraft } from "@/lib/supabase/data";
import type { FuzzyDate, Gender, Person, Place } from "@/lib/types";

export type Relation = "parent" | "partner" | "child" | "sibling";

/** What the form is for: a new person, an existing one, or a new relative. */
export type FormTarget =
  | { kind: "create" }
  | { kind: "edit"; person: Person }
  | { kind: "relative"; of: Person; relation: Relation };

export type RelativeChoice = {
  /** Set when an existing person was picked instead of entering a new one. */
  existingId?: string;
  draft?: PersonDraft;
  otherParentId?: string;
  partnershipStart?: FuzzyDate;
};

type DateText = { day: string; month: string; year: string; approx: boolean };

const NEW = "new";
const NONE = "none";
const OLDEST_LIVING_AGE = 110;

function dateText(d: FuzzyDate | undefined): DateText {
  return {
    day: d?.day ? String(d.day) : "",
    month: d?.month ? String(d.month) : "",
    year: d ? String(d.year) : "",
    approx: Boolean(d?.approx),
  };
}

/** Reads the three boxes of a date. Returns a message when they don't add up. */
function parseDate(
  text: DateText,
  t: Dict,
): { date?: FuzzyDate; error?: string } {
  const day = text.day.trim();
  const month = text.month.trim();
  const year = text.year.trim();
  if (!day && !month && !year) return {};
  if (!year) return { error: t.errorDateNeedsYear };
  const y = Number(year);
  if (!/^\d{4}$/.test(year) || y < 1000 || y > new Date().getFullYear()) {
    return { error: t.errorYear };
  }
  if (text.approx) return { date: { year: y, approx: true } };
  if (!month) {
    return day ? { error: t.errorDayNeedsMonth } : { date: { year: y } };
  }
  const m = Number(month);
  if (!/^\d{1,2}$/.test(month) || m < 1 || m > 12) {
    return { error: t.errorMonth };
  }
  if (!day) return { date: { year: y, month: m } };
  const d = Number(day);
  // Day 0 of the next month is the last day of this one.
  const lastDay = new Date(y, m, 0).getDate();
  if (!/^\d{1,2}$/.test(day) || d < 1 || d > lastDay) {
    return { error: t.errorDay };
  }
  return { date: { year: y, month: m, day: d } };
}

function isBefore(a: FuzzyDate, b: FuzzyDate): boolean {
  if (a.year !== b.year) return a.year < b.year;
  if (!a.month || !b.month || a.month === b.month) {
    return Boolean(a.month && b.month && a.day && b.day && a.day < b.day);
  }
  return a.month < b.month;
}

function DateFields({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: DateText;
  onChange: (next: DateText) => void;
  error?: string;
}) {
  const t = useT();
  const id = useId();
  const box = (key: "day" | "month" | "year", name: string, length: number) => (
    <Input
      inputMode="numeric"
      maxLength={length}
      placeholder={name}
      aria-label={`${label}: ${name}`}
      aria-invalid={error ? true : undefined}
      disabled={key !== "year" && value.approx}
      value={value[key]}
      onChange={(e) => onChange({ ...value, [key]: e.target.value })}
    />
  );
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldTitle>{label}</FieldTitle>
      <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
        {box("day", t.day, 2)}
        {box("month", t.month, 2)}
        {box("year", t.year, 4)}
      </div>
      <Field orientation="horizontal">
        <Checkbox
          id={id}
          checked={value.approx}
          onCheckedChange={(approx) => onChange({ ...value, approx })}
        />
        <FieldLabel htmlFor={id} className="font-normal">
          {t.approximate}
        </FieldLabel>
      </Field>
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        <FieldDescription>{t.dateHint}</FieldDescription>
      )}
    </Field>
  );
}

function titleFor(target: FormTarget, t: Dict): string {
  if (target.kind === "create") return t.addPerson;
  if (target.kind === "edit") return t.editPersonTitle;
  const name = displayName(target.of, t);
  const text = {
    parent: t.newParentOf,
    partner: t.newPartnerOf,
    child: t.newChildOf,
    sibling: t.newSiblingOf,
  }[target.relation];
  return fill(text, { name });
}

/** The fields. Mounted afresh each time the sheet opens, so state starts clean. */
function FormBody({
  target,
  people,
  partnerIds,
  excludedIds,
  onSave,
  onSaveRelative,
  onDelete,
  onClose,
}: Omit<PersonFormProps, "target" | "onOpenChange"> & {
  target: FormTarget;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const editing = target.kind === "edit" ? target.person : undefined;
  const relative = target.kind === "relative" ? target : undefined;

  const [who, setWho] = useState(NEW);
  const [givenName, setGivenName] = useState(editing?.givenName ?? "");
  const [patronymicText, setPatronymicText] = useState(
    editing?.patronymic ?? "",
  );
  const [surnameText, setSurnameText] = useState(editing?.surname ?? "");
  const [maidenName, setMaidenName] = useState(editing?.maidenName ?? "");
  const [genderChoice, setGenderChoice] = useState<Gender>(
    editing?.gender ?? "unknown",
  );
  const [birthPlace, setBirthPlace] = useState(editing?.birthPlace ?? "");
  const [residenceChoice, setResidenceChoice] = useState<Place | undefined>(
    editing?.residence,
  );
  const [birth, setBirth] = useState(dateText(editing?.birth));
  // Until the switch is touched, a new person counts as living unless the
  // birth year entered is too long ago for that.
  const [livingChoice, setLiving] = useState<boolean | null>(
    editing ? editing.living : null,
  );
  const birthYear = /^\d{4}$/.test(birth.year.trim())
    ? Number(birth.year)
    : null;
  const living =
    livingChoice ??
    (birthYear === null ||
      new Date().getFullYear() - birthYear <= OLDEST_LIVING_AGE);
  const [death, setDeath] = useState(dateText(editing?.death));
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [otherParent, setOtherParent] = useState(
    partnerIds.length === 1 ? partnerIds[0] : NONE,
  );
  const [startYear, setStartYear] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const existing = who !== NEW;
  const byId = new Map(people.map((p) => [p.id, p]));

  // A new relative starts with what the link implies: the family name, a
  // patronymic from the father, a partner's city. Each guess follows the
  // gender and the other parent until that field is edited by hand.
  const [edited, setEdited] = useState<Record<string, boolean>>(
    relative
      ? {}
      : { gender: true, surname: true, patronymic: true, residence: true },
  );
  const mark = (key: string) => setEdited((e) => ({ ...e, [key]: true }));
  const guess = (chosen: Gender) =>
    relative
      ? suggestRelative(
          relative.relation,
          relative.of,
          chosen,
          relative.relation === "child" ? byId.get(otherParent) : undefined,
        )
      : {};
  const gender = edited.gender
    ? genderChoice
    : (guess("unknown").gender ?? genderChoice);
  const guessed = guess(gender);
  const surname = edited.surname ? surnameText : (guessed.surname ?? "");
  const patronymic = edited.patronymic
    ? patronymicText
    : (guessed.patronymic ?? "");
  const residence = edited.residence ? residenceChoice : guessed.residence;
  const setSurname = (v: string) => (mark("surname"), setSurnameText(v));
  const setPatronymic = (v: string) => (
    mark("patronymic"),
    setPatronymicText(v)
  );
  const setGender = (v: Gender) => (mark("gender"), setGenderChoice(v));
  const setResidence = (v: Place | undefined) => (
    mark("residence"),
    setResidenceChoice(v)
  );
  const option = (p: Person) => ({
    value: p.id,
    label: `${displayName(p, t)} · ${lifespan(p, t)}`,
  });
  const whoItems = [
    { value: NEW, label: t.newPersonOption },
    ...people.filter((p) => !excludedIds.includes(p.id)).map(option),
  ];
  const otherParentItems = [
    { value: NONE, label: t.noOtherParent },
    ...partnerIds.flatMap((pid) => {
      const p = byId.get(pid);
      return p ? [option(p)] : [];
    }),
  ];
  const genderItems: { value: Gender; label: string }[] = [
    { value: "female", label: t.genderFemale },
    { value: "male", label: t.genderMale },
    { value: "other", label: t.genderOther },
    { value: "unknown", label: t.genderUnknown },
  ];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    let draft: PersonDraft | undefined;

    if (!existing) {
      if (!givenName.trim() && !surname.trim()) {
        found.name = t.errorNameRequired;
      }
      const b = parseDate(birth, t);
      const d = living ? {} : parseDate(death, t);
      if (b.error) found.birth = b.error;
      if (d.error) found.death = d.error;
      if (b.date && d.date && isBefore(d.date, b.date)) {
        found.death = t.errorDeathBeforeBirth;
      }
      draft = {
        givenName,
        patronymic,
        surname,
        maidenName,
        gender,
        birth: b.date,
        birthPlace,
        residence,
        living,
        death: d.date,
        notes,
      };
    }

    let partnershipStart: FuzzyDate | undefined;
    if (relative?.relation === "partner" && startYear.trim()) {
      const parsed = parseDate(
        { day: "", month: "", year: startYear, approx: false },
        t,
      );
      if (parsed.error) found.startYear = parsed.error;
      partnershipStart = parsed.date;
    }

    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    const ok = relative
      ? await onSaveRelative(relative.of, relative.relation, {
          existingId: existing ? who : undefined,
          draft,
          otherParentId:
            relative.relation === "child" && otherParent !== NONE
              ? otherParent
              : undefined,
          partnershipStart,
        })
      : await onSave(editing?.id ?? null, draft!);
    setBusy(false);
    if (ok) onClose();
  };

  const text = (
    key: string,
    label: string,
    value: string,
    set: (v: string) => void,
    props?: React.ComponentProps<typeof Input>,
  ) => (
    <Field>
      <FieldLabel htmlFor={`${id}-${key}`}>{label}</FieldLabel>
      <Input
        id={`${id}-${key}`}
        value={value}
        onChange={(e) => set(e.target.value)}
        {...props}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b pr-12">
        <SheetTitle>{titleFor(target, t)}</SheetTitle>
        <SheetDescription className="sr-only">
          {titleFor(target, t)}
        </SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <FieldGroup>
          {relative && whoItems.length > 1 && (
            <Field>
              <FieldLabel htmlFor={`${id}-who`}>{t.who}</FieldLabel>
              <Select
                items={whoItems}
                value={who}
                onValueChange={(v) => setWho(v ?? NEW)}
              >
                <SelectTrigger id={`${id}-who`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {whoItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          {!existing && (
            <>
              <Field data-invalid={errors.name ? true : undefined}>
                <FieldLabel htmlFor={`${id}-given`}>{t.givenName}</FieldLabel>
                <Input
                  id={`${id}-given`}
                  value={givenName}
                  onChange={(e) => setGivenName(e.target.value)}
                  aria-invalid={errors.name ? true : undefined}
                  autoComplete="off"
                />
                {errors.name && <FieldError>{errors.name}</FieldError>}
              </Field>
              {text("patronymic", t.patronymic, patronymic, setPatronymic, {
                autoComplete: "off",
              })}
              {text("surname", t.surname, surname, setSurname, {
                autoComplete: "off",
              })}
              {text("maiden", t.maidenName, maidenName, setMaidenName, {
                autoComplete: "off",
              })}
              <Field>
                <FieldLabel htmlFor={`${id}-gender`}>{t.gender}</FieldLabel>
                <Select
                  items={genderItems}
                  value={gender}
                  onValueChange={(v) => setGender((v as Gender) ?? "unknown")}
                >
                  <SelectTrigger id={`${id}-gender`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {genderItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <DateFields
                label={t.birthDate}
                value={birth}
                onChange={setBirth}
                error={errors.birth}
              />
              {text("place", t.birthPlace, birthPlace, setBirthPlace)}
              <CityField value={residence} onChange={setResidence} />
              <Field orientation="horizontal">
                <Switch
                  id={`${id}-living`}
                  checked={living}
                  onCheckedChange={setLiving}
                />
                <FieldLabel htmlFor={`${id}-living`}>{t.isLiving}</FieldLabel>
              </Field>
              {!living && (
                <DateFields
                  label={t.deathDate}
                  value={death}
                  onChange={setDeath}
                  error={errors.death}
                />
              )}
              <Field>
                <FieldLabel htmlFor={`${id}-notes`}>{t.notes}</FieldLabel>
                <Textarea
                  id={`${id}-notes`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.notesPlaceholder}
                />
              </Field>
            </>
          )}

          {relative?.relation === "child" && otherParentItems.length > 1 && (
            <Field>
              <FieldLabel htmlFor={`${id}-other`}>{t.otherParent}</FieldLabel>
              <Select
                items={otherParentItems}
                value={otherParent}
                onValueChange={(v) => setOtherParent(v ?? NONE)}
              >
                <SelectTrigger id={`${id}-other`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {otherParentItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}

          {relative?.relation === "partner" && (
            <Field data-invalid={errors.startYear ? true : undefined}>
              <FieldLabel htmlFor={`${id}-start`}>
                {t.partnershipYear}
              </FieldLabel>
              <Input
                id={`${id}-start`}
                inputMode="numeric"
                maxLength={4}
                value={startYear}
                onChange={(e) => setStartYear(e.target.value)}
                aria-invalid={errors.startYear ? true : undefined}
              />
              {errors.startYear && <FieldError>{errors.startYear}</FieldError>}
            </Field>
          )}
        </FieldGroup>
      </div>

      <SheetFooter className="flex-row flex-wrap border-t">
        <Button type="submit" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? t.saving : t.save}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {t.cancel}
        </Button>
        {editing && (
          <Dialog>
            <DialogTrigger
              render={
                <Button type="button" variant="ghost" className="ml-auto" />
              }
            >
              {t.deletePerson}
            </DialogTrigger>
            <DialogContent showCloseButton={false}>
              <DialogHeader>
                <DialogTitle>
                  {fill(t.deleteTitle, { name: displayName(editing, t) })}
                </DialogTitle>
                <DialogDescription>{t.deleteIntro}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  {t.cancel}
                </DialogClose>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await onDelete(editing.id);
                    setBusy(false);
                    if (ok) onClose();
                  }}
                >
                  {t.delete}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </SheetFooter>
    </form>
  );
}

type PersonFormProps = {
  /** `null` keeps the sheet closed. */
  target: FormTarget | null;
  onOpenChange: (open: boolean) => void;
  people: Person[];
  /** Partners of the person a child is being added to. */
  partnerIds: string[];
  /** People who cannot be picked as the relative, such as the person themself. */
  excludedIds: string[];
  /** Each handler resolves to false when saving failed and the form stays open. */
  onSave: (id: string | null, draft: PersonDraft) => Promise<boolean>;
  onSaveRelative: (
    of: Person,
    relation: Relation,
    choice: RelativeChoice,
  ) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
};

export function PersonForm({ target, onOpenChange, ...rest }: PersonFormProps) {
  return (
    <Sheet open={target !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md data-[side=right]:w-full">
        {target && (
          <FormBody
            target={target}
            onClose={() => onOpenChange(false)}
            {...rest}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
