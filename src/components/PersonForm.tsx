"use client";

import { CalendarIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { DropdownProps } from "react-day-picker";
import { enUS, ru } from "react-day-picker/locale";
import { CityField } from "./CityField";
import {
  EMPTY_DRAFT,
  FactBlock,
  type FactDraft,
  effectiveConfidence,
  effectiveRationale,
  effectiveStatus,
  isTouched,
} from "./FactFields";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Textarea } from "@/components/ui/textarea";
import { withOriginal } from "@/lib/dates";
import {
  type Dict,
  displayName,
  fill,
  formatDate,
  lifespan,
  useLocale,
  useT,
} from "@/lib/i18n";
import {
  type FactChange,
  citationOf,
  factValueKey,
  hasAssessment,
  linkCitation,
  statusProblem,
} from "@/lib/facts";
import { suggestRelative } from "@/lib/names";
import { acceptedAssertion } from "@/lib/reliability";
import type { PersonDraft } from "@/lib/supabase/data";
import type {
  AssertionField,
  AssertionValue,
  FuzzyDate,
  Gender,
  Person,
  Place,
  TreeData,
} from "@/lib/types";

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
  /** Statuses and sources entered for the new person's facts. */
  facts?: FactChange[];
};

export type DateText = { text: string; approx: boolean };

/** The facts of a person that carry a status and have a place in the form. */
const FACT_FIELDS = [
  "givenName",
  "patronymic",
  "surname",
  "maidenName",
  "birth",
  "birthPlace",
  "death",
  "deathPlace",
  "residence",
] as const satisfies readonly AssertionField[];
type FactField = (typeof FACT_FIELDS)[number];

const NEW = "new";
const NONE = "none";
const OLDEST_LIVING_AGE = 110;
/** The calendar goes back this far; older dates are typed. */
const FIRST_YEAR = 1800;

const pad = (n: number) => String(n).padStart(2, "0");

/** 16.04.1962, 04.1962 or 1962: as much of the date as is known. */
export function dateText(d: FuzzyDate | undefined): DateText {
  const parts = d
    ? [d.month && d.day && pad(d.day), d.month && pad(d.month), d.year]
    : [];
  return { text: parts.filter(Boolean).join("."), approx: Boolean(d?.approx) };
}

/**
 * The mask of the date field: digits only, with the dots put in as
 * day.month.year while typing.
 */
function maskDate(input: string): string {
  // A pasted 1962-04-16 is turned round first.
  const iso = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(input);
  const digits = (iso ? iso[3] + iso[2] + iso[1] : input)
    .replace(/\D/g, "")
    .slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join(".");
}

/**
 * Splits the digits typed into day, month and year, or nothing if they are
 * not a date. Four digits are a year alone and six are a month and a year,
 * wherever the mask put its dots.
 */
function dateParts(
  text: string,
): { day: string; month: string; year: string } | null {
  if (/[^\d.\s]/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  const cut = { 0: 0, 4: 0, 6: 2, 8: 4 }[digits.length];
  if (cut === undefined) return null;
  const head = digits.slice(0, cut);
  // Six digits that are not a month and a year are a date left unfinished.
  if (digits.length === 6 && (Number(head) < 1 || Number(head) > 12)) {
    return null;
  }
  return {
    day: head.slice(0, -2),
    month: head.slice(-2),
    year: digits.slice(cut),
  };
}

/**
 * The calendar's frame. The one `Calendar` defines is made anew on every
 * render, which would rebuild the calendar, and close an open list, each
 * time the form around it changes.
 */
function CalendarRoot({
  rootRef,
  ...props
}: React.ComponentProps<"div"> & { rootRef?: React.Ref<HTMLDivElement> }) {
  return <div data-slot="calendar" ref={rootRef} {...props} />;
}

/** A year alone, or a month and year, shown as such once typing stops. */
function tidyDate(text: string): string {
  const parts = dateParts(text);
  // A date still being typed, such as 16.04.19, is left as it is.
  if (!parts || parts.day || Number(parts.year) < 1000) return text;
  if (parts.month && (Number(parts.month) < 1 || Number(parts.month) > 12)) {
    return text;
  }
  return [parts.month, parts.year].filter(Boolean).join(".");
}

/**
 * The month and year lists of the calendar, drawn with the design system's
 * select in place of the browser's own.
 */
function CalendarDropdown({
  options,
  value,
  onChange,
  "aria-label": label,
}: DropdownProps) {
  const items = (options ?? []).map((option) => ({
    value: String(option.value),
    label: option.label,
    disabled: option.disabled,
  }));
  return (
    <Select
      items={items}
      value={String(value)}
      onValueChange={(next) =>
        // The calendar listens for the change event of a native select.
        onChange?.({
          target: { value: next },
        } as React.ChangeEvent<HTMLSelectElement>)
      }
    >
      {/* Raised above the calendar's arrow bar, which spans the caption. */}
      <SelectTrigger
        size="sm"
        aria-label={label}
        className="relative z-10 bg-popover"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        className="max-h-64 min-w-24"
        align="start"
        alignItemWithTrigger={false}
      >
        <SelectGroup>
          {items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
              disabled={item.disabled}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** Reads a typed date. Returns a message when it does not add up. */
export function parseDate(
  text: DateText,
  t: Dict,
): { date?: FuzzyDate; error?: string } {
  const parts = dateParts(text.text);
  if (!parts) return { error: t.errorDateFormat };
  const { year } = parts;
  // Zeros stand for a part that is not known: 00.00.1950 is the year 1950.
  const known = (part: string) => (/^0+$/.test(part) ? "" : part);
  const day = known(parts.day);
  const month = known(parts.month);
  if (!day && !month && !year) return {};
  if (!year) return { error: t.errorDateNeedsYear };
  const y = Number(year);
  if (!/^\d{4}$/.test(year) || y < 1000 || y > new Date().getFullYear()) {
    return { error: t.errorYear };
  }
  // "Approximate" applies to the date as far as it is given.
  const approx = text.approx ? { approx: true } : {};
  if (!month) {
    return day
      ? { error: t.errorDayNeedsMonth }
      : { date: { year: y, ...approx } };
  }
  const m = Number(month);
  if (!/^\d{1,2}$/.test(month) || m < 1 || m > 12) {
    return { error: t.errorMonth };
  }
  if (!day) return { date: { year: y, month: m, ...approx } };
  const d = Number(day);
  // Day 0 of the next month is the last day of this one.
  const lastDay = new Date(y, m, 0).getDate();
  if (!/^\d{1,2}$/.test(day) || d < 1 || d > lastDay) {
    return { error: t.errorDay };
  }
  return { date: { year: y, month: m, day: d, ...approx } };
}

function isBefore(a: FuzzyDate, b: FuzzyDate): boolean {
  if (a.year !== b.year) return a.year < b.year;
  if (!a.month || !b.month || a.month === b.month) {
    return Boolean(a.month && b.month && a.day && b.day && a.day < b.day);
  }
  return a.month < b.month;
}

export function DateFields({
  label,
  value,
  onChange,
  error,
  source,
}: {
  label: string;
  value: DateText;
  onChange: (next: DateText) => void;
  error?: string;
  /** What the source says about this date, while the date still matches it. */
  source?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const [open, setOpen] = useState(false);

  // The calendar shows the typed date when it is a whole one, and opens on
  // the typed month or year otherwise.
  const today = new Date();
  const typed = parseDate({ text: value.text, approx: false }, t).date;
  const selected =
    typed?.month && typed.day
      ? new Date(typed.year, typed.month - 1, typed.day)
      : undefined;
  const shown = typed ? new Date(typed.year, (typed.month ?? 1) - 1, 1) : today;

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={`${id}-date`}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={`${id}-date`}
          inputMode="numeric"
          autoComplete="off"
          placeholder={t.datePlaceholder}
          aria-invalid={error ? true : undefined}
          value={value.text}
          maxLength={10}
          onChange={(e) =>
            onChange({ ...value, text: maskDate(e.target.value) })
          }
          onBlur={() => {
            const tidy = tidyDate(value.text);
            if (tidy !== value.text) onChange({ ...value, text: tidy });
          }}
        />
        <InputGroupAddon align="inline-end">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <InputGroupButton size="icon-xs" aria-label={t.pickDate} />
              }
            >
              <CalendarIcon />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <Calendar
                mode="single"
                captionLayout="dropdown"
                components={calendarParts}
                locale={locale === "ru" ? ru : enUS}
                startMonth={new Date(FIRST_YEAR, 0)}
                endMonth={today}
                disabled={{ after: today }}
                defaultMonth={shown}
                selected={selected}
                onSelect={(day) => {
                  if (!day) return;
                  onChange({
                    ...value,
                    text: [
                      pad(day.getDate()),
                      pad(day.getMonth() + 1),
                      day.getFullYear(),
                    ].join("."),
                  });
                  setOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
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
        <FieldDescription>
          {source ? fill(t.dateSource, { date: source }) : t.dateHint}
        </FieldDescription>
      )}
    </Field>
  );
}

const calendarParts = { Dropdown: CalendarDropdown, Root: CalendarRoot };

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
  tree,
  me,
  partnerIds,
  otherParentId,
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
  const [deathPlace, setDeathPlace] = useState(editing?.deathPlace ?? "");
  const [residenceChoice, setResidenceChoice] = useState<Place | undefined>(
    editing?.residence,
  );
  const [birth, setBirth] = useState(dateText(editing?.birth));
  // Until the switch is touched, a new person counts as living unless the
  // birth year entered is too long ago for that.
  const [livingChoice, setLiving] = useState<boolean | null>(
    editing ? editing.living : null,
  );
  const typedYear = dateParts(birth.text)?.year ?? "";
  const birthYear = /^\d{4}$/.test(typedYear) ? Number(typedYear) : null;
  const living =
    livingChoice ??
    (birthYear === null ||
      new Date().getFullYear() - birthYear <= OLDEST_LIVING_AGE);
  const [death, setDeath] = useState(dateText(editing?.death));
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [otherParent, setOtherParent] = useState(otherParentId ?? NONE);
  const [startYear, setStartYear] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [facts, setFacts] = useState<Partial<Record<FactField, FactDraft>>>({});
  const refCount = useRef(0);
  const makeRef = () => `new:${++refCount.current}`;

  // A date read from a source keeps the source's record until the date is
  // changed to something the record does not say.
  const fromSource = (typed: DateText, saved: FuzzyDate | undefined) => {
    const date = parseDate(typed, t).date;
    return date && withOriginal(date, saved?.original);
  };
  const sourceOf = (typed: DateText, saved: FuzzyDate | undefined) =>
    fromSource(typed, saved)?.original ? formatDate(saved, t) : undefined;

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
    label: `${displayName(p, t)} · ${lifespan(p)}`,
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
  ];

  // Statuses and sources of the facts. They need the tree's sources, so a
  // form opened without the tree has none.
  const factsOn = tree !== undefined;
  const acceptedOf = (field: FactField) =>
    editing && tree
      ? acceptedAssertion(tree, { person: editing.id }, field)
      : undefined;
  const originalOf = (field: FactField): AssertionValue | undefined => {
    if (!editing) return undefined;
    const text = (s: string | undefined) => s?.trim() || undefined;
    return {
      givenName: text(editing.givenName),
      patronymic: text(editing.patronymic),
      surname: text(editing.surname),
      maidenName: text(editing.maidenName),
      birth: editing.birth,
      birthPlace: text(editing.birthPlace),
      death: editing.living ? undefined : editing.death,
      deathPlace: editing.living ? undefined : text(editing.deathPlace),
      residence: editing.residence,
    }[field];
  };
  const currentOf = (field: FactField): AssertionValue => {
    const text = (s: string) => s.trim() || null;
    switch (field) {
      case "givenName":
        return text(givenName);
      case "patronymic":
        return text(patronymic);
      case "surname":
        return text(surname);
      case "maidenName":
        return text(maidenName);
      case "birth":
        return fromSource(birth, editing?.birth) ?? null;
      case "birthPlace":
        return text(birthPlace);
      case "death":
        return living ? null : (fromSource(death, editing?.death) ?? null);
      case "deathPlace":
        return living ? null : text(deathPlace);
      case "residence":
        return residence ?? null;
    }
  };
  const changedOf = (field: FactField) =>
    Boolean(editing) &&
    factValueKey(currentOf(field)) !== factValueKey(originalOf(field));
  const factBlock = (field: FactField, label: string) => {
    if (!factsOn || existing || currentOf(field) === null) return null;
    return (
      <FactBlock
        label={label}
        accepted={acceptedOf(field)}
        valueChanged={changedOf(field)}
        draft={facts[field] ?? EMPTY_DRAFT}
        onChange={(next) => setFacts((f) => ({ ...f, [field]: next }))}
        sources={tree.sources ?? []}
        members={tree.memberNames ?? {}}
        me={me}
        makeRef={makeRef}
        error={errors[`fact:${field}`]}
      />
    );
  };

  /** The changes to statuses and sources, or the first problem of each. */
  const collectFacts = (found: Record<string, string>): FactChange[] => {
    if (!factsOn) return [];
    const problems = {
      noSource: t.factError_noSource,
      oneChain: t.factError_oneChain,
      noFamilySource: t.factError_noFamilySource,
    };
    const changes: FactChange[] = [];
    for (const field of FACT_FIELDS) {
      const value = currentOf(field);
      if (value === null) continue;
      const draft = facts[field] ?? EMPTY_DRAFT;
      const acc = acceptedOf(field);
      const changed = changedOf(field);
      const status = effectiveStatus(draft, acc, changed);
      const kept = changed ? [] : (acc?.sources ?? []);
      const problem = statusProblem(status, kept, draft.citations, tree.sources);
      if (problem) {
        found[`fact:${field}`] = problems[problem];
        continue;
      }
      const confidence = effectiveConfidence(draft, acc, changed);
      const rationale = effectiveRationale(draft, acc, changed);
      const assessed = hasAssessment({
        status,
        citations: draft.citations.length,
        rationale,
        confidence: confidence ?? undefined,
      });
      const base = {
        field,
        value,
        status,
        confidence,
        rationale: rationale.trim() || null,
      };
      const links = draft.citations.map(citationOf);
      if (!changed) {
        // The same value: change the version it has, if the form touched it.
        if (!isTouched(draft)) continue;
        changes.push(
          acc
            ? { ...base, versionId: acc.id, sources: [...kept.map(linkCitation), ...links] }
            : { ...base, sources: links },
        );
      } else {
        // A new value. The old one stays a version when it had anything to
        // lose; a plain one is rewritten by the database.
        const plain =
          !acc ||
          (acc.sources.length === 0 &&
            acc.status === "unassessed" &&
            !acc.rationale);
        if (!assessed && plain) continue;
        changes.push({ ...base, sources: links });
      }
    }
    return changes;
  };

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
        birth: b.date && fromSource(birth, editing?.birth),
        birthPlace,
        deathPlace: living ? "" : deathPlace,
        residence,
        living,
        death: d.date && fromSource(death, editing?.death),
        notes,
      };
    }
    const changes = existing ? [] : collectFacts(found);

    let partnershipStart: FuzzyDate | undefined;
    if (relative?.relation === "partner" && startYear.trim()) {
      const parsed = parseDate({ text: startYear, approx: false }, t);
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
          facts: changes,
        })
      : await onSave(editing?.id ?? null, draft!, changes);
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
                {factBlock("givenName", t.givenName)}
              </Field>
              {text("patronymic", t.patronymic, patronymic, setPatronymic, {
                autoComplete: "off",
              })}
              {factBlock("patronymic", t.patronymic)}
              {text("surname", t.surname, surname, setSurname, {
                autoComplete: "off",
              })}
              {factBlock("surname", t.surname)}
              {text("maiden", t.maidenName, maidenName, setMaidenName, {
                autoComplete: "off",
              })}
              {factBlock("maidenName", t.maidenName)}
              <Field>
                <FieldTitle id={`${id}-gender-label`}>{t.gender}</FieldTitle>
                <ToggleGroup
                  aria-labelledby={`${id}-gender-label`}
                  variant="outline"
                  spacing={0}
                  className="w-full"
                  value={[gender]}
                  // Pressing the chosen one again leaves the gender unset.
                  onValueChange={(value) =>
                    setGender((value[0] as Gender) ?? "unknown")
                  }
                >
                  {genderItems.map((item) => (
                    <ToggleGroupItem
                      key={item.value}
                      value={item.value}
                      className="flex-1"
                    >
                      {item.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
              <DateFields
                label={t.birthDate}
                value={birth}
                onChange={setBirth}
                error={errors.birth}
                source={sourceOf(birth, editing?.birth)}
              />
              {factBlock("birth", t.birthDate)}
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
                  source={sourceOf(death, editing?.death)}
                />
              )}
              {!living && factBlock("death", t.deathDate)}
              {text("place", t.birthPlace, birthPlace, setBirthPlace)}
              {factBlock("birthPlace", t.birthPlace)}
              {!living &&
                text("death-place", t.deathPlace, deathPlace, setDeathPlace, {
                  autoComplete: "off",
                })}
              {!living && factBlock("deathPlace", t.deathPlace)}
              <CityField value={residence} onChange={setResidence} />
              {factBlock("residence", t.columnCity)}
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
  /** The partner offered as a child's other parent: the one current partner. */
  otherParentId?: string;
  /** People who cannot be picked as the relative, such as the person themself. */
  excludedIds: string[];
  /**
   * The tree, for the versions and sources of the facts. Without it the form
   * has no status controls.
   */
  tree?: TreeData;
  /** The signed-in member: the default of "Who told" in a source. */
  me?: { id: string; name: string };
  /** Each handler resolves to false when saving failed and the form stays open. */
  onSave: (
    id: string | null,
    draft: PersonDraft,
    /** Statuses and sources of the facts; write them before the person. */
    facts: FactChange[],
  ) => Promise<boolean>;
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
