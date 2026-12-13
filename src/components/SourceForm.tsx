"use client";

import { useId, useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { SourceSummary } from "@/components/Rationale";
import { Button } from "@/components/ui/button";
import {
  Dialog,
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
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { checkSourceForm, type CitationDraft } from "@/lib/facts";
import { useT } from "@/lib/i18n";
import type { SourceInput } from "@/lib/supabase/data";
import type {
  Originality,
  Source,
  SourceKind,
  SourceRole,
} from "@/lib/types";

const NEW = "new";
const NONE = "none";
const AUTHOR = "author";
const OTHER_PERSON = "other";

const KINDS: SourceKind[] = [
  "archive",
  "database",
  "publication",
  "reference",
  "family",
];
const ORIGINALITIES: Originality[] = [
  "original",
  "image",
  "extract",
  "index",
  "transcript",
  "retelling",
];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sources the tree already has, to cite again. */
  sources: Source[];
  /** Members of the tree by id, for "Who told". */
  members: Record<string, string>;
  /** The signed-in member; the default of "Who told". */
  me?: { id: string; name: string };
  /** The id the new source gets until it is saved: "new:<n>". */
  nextRef: string;
  /** Opens with this kind chosen, for example "family" for a testimony. */
  defaultKind?: SourceKind;
  onAdd: (citation: CitationDraft) => void;
};

/**
 * A dialog that adds a source to a fact: a source already in the tree, or a
 * new one with all its fields, and how this fact relates to it: the role,
 * direct or indirect evidence, and the quote. Nothing is saved here; the
 * person form saves it together with the fact.
 */
export function SourceForm({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        {open && <Body onClose={() => onOpenChange(false)} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  sources,
  members,
  me,
  nextRef,
  defaultKind,
  onAdd,
  onClose,
}: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void }) {
  const t = useT();
  const id = useId();
  const [pick, setPick] = useState(NEW);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<SourceKind>(defaultKind ?? "archive");
  const [citation, setCitation] = useState("");
  const [url, setUrl] = useState("");
  const [accessedOn, setAccessedOn] = useState("");
  const [originality, setOriginality] = useState<string>(NONE);
  const [chain, setChain] = useState("");
  const [note, setNote] = useState("");
  const [teller, setTeller] = useState(AUTHOR);
  const [tellerName, setTellerName] = useState("");
  const [role, setRole] = useState<SourceRole>("supports");
  const [directness, setDirectness] = useState<string>(NONE);
  const [quote, setQuote] = useState("");
  const [errors, setErrors] = useState<ReturnType<typeof checkSourceForm>>({});

  const existing = pick !== NEW ? sources.find((s) => s.id === pick) : undefined;
  const kindItems = KINDS.map((k) => ({
    value: k,
    label: t[`sourceKind_${k}`],
  }));
  const originalityItems = [
    { value: NONE, label: t.sourceNotStated },
    ...ORIGINALITIES.map((o) => ({ value: o, label: t[`sourceOrig_${o}`] })),
  ];
  const directnessItems = [
    { value: NONE, label: t.sourceNotStated },
    { value: "direct", label: t.sourceDirect },
    { value: "indirect", label: t.sourceIndirect },
  ];
  const pickItems = [
    { value: NEW, label: t.sourceNew },
    ...sources.map((s) => ({ value: s.id, label: s.title })),
  ];
  const tellerItems = [
    {
      value: AUTHOR,
      label: me ? `${me.name} (${t.sourceTellerMe})` : t.sourceTellerAuthor,
    },
    ...Object.entries(members)
      .filter(([uid]) => uid !== me?.id)
      .map(([uid, name]) => ({ value: uid, label: name })),
    { value: OTHER_PERSON, label: t.sourceTellerOther },
  ];

  const select = (
    key: string,
    label: string,
    items: { value: string; label: string }[],
    value: string,
    set: (v: string) => void,
    hint?: React.ReactNode,
  ) => (
    <Field>
      <FieldLabel htmlFor={`${id}-${key}`}>
        {label}
        {hint}
      </FieldLabel>
      <Select items={items} value={value} onValueChange={(v) => set(v ?? value)}>
        <SelectTrigger id={`${id}-${key}`} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );

  const submit = (event: React.FormEvent) => {
    // The dialog sits inside the person form; its submit must stop here.
    event.preventDefault();
    event.stopPropagation();
    const link = {
      role,
      ...(directness !== NONE
        ? { directness: directness as "direct" | "indirect" }
        : {}),
      ...(quote.trim() ? { quote: quote.trim() } : {}),
    };
    if (existing) {
      onAdd({
        ref: existing.id,
        title: existing.title,
        kind: existing.kind,
        ...link,
      });
      return onClose();
    }
    const found = checkSourceForm({
      title,
      kind,
      url,
      accessedOn,
      informantName: tellerName,
      informantIsName: teller === OTHER_PERSON,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const text = (s: string) => s.trim() || undefined;
    const source: SourceInput = {
      title: title.trim(),
      kind,
      citation: text(citation),
      url: text(url),
      accessedOn: text(accessedOn),
      originality: originality === NONE ? undefined : (originality as Originality),
      chain: text(chain),
      note: text(note),
      // Left empty, a family testimony is told by its author: the database
      // fills that in.
      ...(kind === "family" && teller === OTHER_PERSON
        ? { informantName: tellerName.trim() }
        : kind === "family" && teller !== AUTHOR
          ? { informantUser: teller }
          : kind === "family" && me
            ? { informantUser: me.id }
            : {}),
    };
    onAdd({ ref: nextRef, source, title: source.title, kind, ...link });
    onClose();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{t.sourceAddTitle}</DialogTitle>
        <DialogDescription>{t.sourceAddIntro}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        {sources.length > 0 &&
          select("pick", t.sourcePick, pickItems, pick, setPick)}
        {existing ? (
          <div className="rounded-md border p-2">
            <SourceSummary source={existing} names={members} />
          </div>
        ) : (
          <>
            <Field data-invalid={errors.title ? true : undefined}>
              <FieldLabel htmlFor={`${id}-title`}>{t.sourceTitle}</FieldLabel>
              <Input
                id={`${id}-title`}
                value={title}
                autoComplete="off"
                aria-invalid={errors.title ? true : undefined}
                onChange={(e) => setTitle(e.target.value)}
              />
              {errors.title ? (
                <FieldError>{t.sourceErrorTitle}</FieldError>
              ) : (
                <FieldDescription>{t.sourceTitleHint}</FieldDescription>
              )}
            </Field>
            {select("kind", t.sourceKind, kindItems, kind, (v) =>
              setKind(v as SourceKind),
            )}
            {kind === "family" && (
              <>
                {select("teller", t.sourceTeller, tellerItems, teller, setTeller)}
                {teller === OTHER_PERSON && (
                  <Field data-invalid={errors.informantName ? true : undefined}>
                    <FieldLabel htmlFor={`${id}-teller-name`}>
                      {t.sourceTellerName}
                    </FieldLabel>
                    <Input
                      id={`${id}-teller-name`}
                      value={tellerName}
                      autoComplete="off"
                      aria-invalid={errors.informantName ? true : undefined}
                      onChange={(e) => setTellerName(e.target.value)}
                    />
                    {errors.informantName && (
                      <FieldError>{t.sourceErrorTeller}</FieldError>
                    )}
                  </Field>
                )}
              </>
            )}
            <Field>
              <FieldLabel htmlFor={`${id}-citation`}>
                {t.sourceCitation}
              </FieldLabel>
              <Input
                id={`${id}-citation`}
                value={citation}
                autoComplete="off"
                onChange={(e) => setCitation(e.target.value)}
              />
              <FieldDescription>{t.sourceCitationHint}</FieldDescription>
            </Field>
            <Field data-invalid={errors.url ? true : undefined}>
              <FieldLabel htmlFor={`${id}-url`}>{t.sourceUrl}</FieldLabel>
              <Input
                id={`${id}-url`}
                type="url"
                inputMode="url"
                value={url}
                autoComplete="off"
                placeholder="https://"
                aria-invalid={errors.url ? true : undefined}
                onChange={(e) => setUrl(e.target.value)}
              />
              {errors.url && <FieldError>{t.sourceErrorUrl}</FieldError>}
            </Field>
            <Field data-invalid={errors.accessedOn ? true : undefined}>
              <FieldLabel htmlFor={`${id}-accessed`}>
                {t.sourceAccessedOn}
              </FieldLabel>
              <Input
                id={`${id}-accessed`}
                type="date"
                value={accessedOn}
                max={new Date().toISOString().slice(0, 10)}
                aria-invalid={errors.accessedOn ? true : undefined}
                onChange={(e) => setAccessedOn(e.target.value)}
              />
              {errors.accessedOn && (
                <FieldError>
                  {errors.accessedOn === "future"
                    ? t.sourceErrorFuture
                    : t.sourceErrorDate}
                </FieldError>
              )}
            </Field>
            {select(
              "orig",
              t.sourceOriginality,
              originalityItems,
              originality,
              setOriginality,
              <HelpHint hintKey="source.fields" />,
            )}
            <Field>
              <FieldLabel htmlFor={`${id}-chain`}>{t.sourceChain}</FieldLabel>
              <Input
                id={`${id}-chain`}
                value={chain}
                autoComplete="off"
                onChange={(e) => setChain(e.target.value)}
              />
              <FieldDescription>{t.sourceChainHint}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-note`}>{t.sourceNote}</FieldLabel>
              <Textarea
                id={`${id}-note`}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <FieldDescription>{t.sourceNoteHint}</FieldDescription>
            </Field>
          </>
        )}

        <Field>
          <FieldTitle id={`${id}-role`}>{t.sourceRole}</FieldTitle>
          <ToggleGroup
            aria-labelledby={`${id}-role`}
            variant="outline"
            spacing={0}
            className="w-full"
            value={[role]}
            onValueChange={(v) => setRole((v[0] as SourceRole) ?? role)}
          >
            <ToggleGroupItem value="supports" className="flex-1">
              {t.sourceRoleSupports}
            </ToggleGroupItem>
            <ToggleGroupItem value="contradicts" className="flex-1">
              {t.sourceRoleContradicts}
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
        {select(
          "directness",
          t.sourceDirectness,
          directnessItems,
          directness,
          setDirectness,
        )}
        <Field>
          <FieldLabel htmlFor={`${id}-quote`}>{t.sourceQuote}</FieldLabel>
          <Textarea
            id={`${id}-quote`}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
          />
          <FieldDescription>{t.sourceQuoteHint}</FieldDescription>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button type="submit">{t.sourceAddAction}</Button>
      </DialogFooter>
    </form>
  );
}
