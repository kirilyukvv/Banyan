"use client";

import { CircleAlertIcon, DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { useId, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fill, useT } from "@/lib/i18n";
import {
  decodeText,
  type ImportData,
  type ImportResult,
  MAX_IMPORT_PEOPLE,
  parseImport,
} from "@/lib/import";

const CSV_COLUMNS =
  "id, given_name, patronymic, surname, maiden_name, gender, birth, birth_place, death, living, notes, father_id, mother_id, partner_ids";

const samples = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/samples/banyan-sample`;

function SampleLink({ extension }: { extension: string }) {
  const t = useT();
  return (
    <a
      href={`${samples}.${extension}`}
      download
      className={buttonVariants({
        variant: "link",
        size: "sm",
        className: "h-auto self-start p-0",
      })}
    >
      <DownloadIcon data-icon="inline-start" />
      {t.importSample} (.{extension})
    </a>
  );
}

/** The body is mounted afresh each time the dialog opens, so it starts clean. */
function ImportBody({
  treeName,
  onImport,
  onClose,
}: {
  treeName: string;
  onImport: (data: ImportData) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const read = async (file: File | undefined) => {
    setResult(null);
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setResult(
        parseImport(file.name, decodeText(bytes), new Date().getFullYear()),
      );
    } catch {
      setResult({ ok: false, error: "unreadable" });
    }
  };

  const errorText = {
    empty: t.importErrorEmpty,
    unreadable: t.importErrorUnreadable,
    noHeader: t.importErrorNoHeader,
    noPeople: t.importErrorNoPeople,
    tooMany: fill(t.importErrorTooMany, { n: String(MAX_IMPORT_PEOPLE) }),
  };
  const warnings = result?.ok
    ? [
        [t.importWarnBadDates, result.warnings.badDates] as const,
        [t.importWarnUnknownRefs, result.warnings.unknownRefs] as const,
        [t.importWarnDuplicateIds, result.warnings.duplicateIds] as const,
      ].filter(([, n]) => n > 0)
    : [];

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t.importData}</DialogTitle>
        <DialogDescription>
          {fill(t.importIntro, { tree: treeName })}
        </DialogDescription>
      </DialogHeader>

      <Field>
        <FieldLabel htmlFor={id}>{t.importChoose}</FieldLabel>
        <Input
          id={id}
          type="file"
          accept=".ged,.gedcom,.csv,.json,.txt"
          onChange={(e) => void read(e.target.files?.[0])}
        />
      </Field>

      {result && !result.ok && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{t.importFailed}</AlertTitle>
          <AlertDescription>{errorText[result.error]}</AlertDescription>
        </Alert>
      )}

      {result?.ok ? (
        <div className="flex flex-col gap-3">
          <section>
            <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t.importFound}
            </h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg border p-3 tabular-nums">
              <dt>{t.importPeople}</dt>
              <dd>{result.data.people.length}</dd>
              <dt>{t.importParentLinks}</dt>
              <dd>{result.data.parentLinks.length}</dd>
              <dt>{t.importPartnerships}</dt>
              <dd>{result.data.partnerships.length}</dd>
            </dl>
          </section>
          {warnings.length > 0 && (
            <Alert role="note">
              <TriangleAlertIcon />
              <AlertDescription>
                <ul className="flex flex-col gap-1">
                  {warnings.map(([text, n]) => (
                    <li key={text}>{fill(text, { n: String(n) })}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </div>
      ) : (
        <section>
          <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t.importFormats}
          </h3>
          <Tabs defaultValue="gedcom">
            <TabsList>
              <TabsTrigger value="gedcom">GEDCOM</TabsTrigger>
              <TabsTrigger value="csv">CSV</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>
            <TabsContent value="gedcom" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importGedcom}</p>
              <SampleLink extension="ged" />
            </TabsContent>
            <TabsContent value="csv" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importCsv}</p>
              <p>
                <span className="font-medium">{t.importColumns}: </span>
                <span className="font-mono text-xs break-words">
                  {CSV_COLUMNS}
                </span>
              </p>
              <SampleLink extension="csv" />
            </TabsContent>
            <TabsContent value="json" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importJson}</p>
              <SampleLink extension="json" />
            </TabsContent>
          </Tabs>
        </section>
      )}

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          {t.cancel}
        </DialogClose>
        <Button
          disabled={!result?.ok || busy}
          onClick={async () => {
            if (!result?.ok) return;
            setBusy(true);
            const ok = await onImport(result.data);
            setBusy(false);
            if (ok) onClose();
          }}
        >
          {busy && <Spinner data-icon="inline-start" />}
          {busy
            ? t.importing
            : result?.ok
              ? fill(t.importRun, { n: String(result.data.people.length) })
              : t.importData}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ImportDialog({
  open,
  onOpenChange,
  treeName,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treeName: string;
  /** Resolves to false when saving failed and the dialog stays open. */
  onImport: (data: ImportData) => Promise<boolean>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && (
          <ImportBody
            treeName={treeName}
            onImport={onImport}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
