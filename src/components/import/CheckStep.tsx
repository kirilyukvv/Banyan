"use client";

import {
  CircleAlertIcon,
  DownloadIcon,
  LockIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useId } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fill, useT } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n";
import { MAX_IMPORT_PEOPLE } from "@/lib/import";
import type { ImportPackage, PackageError } from "@/lib/research-import";

const CSV_COLUMNS =
  "id, given_name, patronymic, surname, maiden_name, gender, birth, birth_place, death, death_place, living, notes, father_id, mother_id, partner_ids";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const SAMPLES = {
  ged: `${base}/samples/banyan-sample.ged`,
  csv: `${base}/samples/banyan-sample.csv`,
  json: `${base}/samples/banyan-sample.json`,
  research: `${base}/samples/banyan-research-sample.json`,
} as const;

function SampleLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      download
      className={buttonVariants({
        variant: "link",
        size: "sm",
        className: "h-auto self-start p-0",
      })}
    >
      <DownloadIcon data-icon="inline-start" />
      {label}
    </a>
  );
}

/** What each way a file can be refused is called. */
export function errorText(error: PackageError, t: Dict): string {
  switch (error) {
    case "empty":
      return t.importErrorEmpty;
    case "unreadable":
      return t.importErrorUnreadable;
    case "noHeader":
      return t.importErrorNoHeader;
    case "noPeople":
      return t.importErrorNoPeople;
    case "tooMany":
      return fill(t.importErrorTooMany, { n: String(MAX_IMPORT_PEOPLE) });
    case "wrongFormat":
      return t.impErrorWrongFormat;
    case "wrongVersion":
      return t.impErrorWrongVersion;
    case "noCase":
      return t.impErrorNoCase;
  }
}

const WARNING_TEXT = (t: Dict): Record<string, string> => ({
  corroboratedOneChain: t.impWarnOneChain,
  statusWithoutSources: t.impWarnNoSources,
  baseTreeMismatch: t.impWarnOtherTree,
  livingPerson: t.impWarnLiving,
  existingWithoutId: t.impWarnNoId,
});

/** Step 1: the file, and what was found in it. */
export function CheckStep({
  treeName,
  reading,
  fileName,
  error,
  pkg,
  onFile,
}: {
  treeName: string;
  reading: boolean;
  fileName?: string;
  error?: PackageError;
  pkg?: ImportPackage;
  onFile: (file: File | undefined) => void;
}) {
  const t = useT();
  const id = useId();
  const counters = pkg?.findings.counters;
  const skips: [string, number][] = counters
    ? [
        [t.importWarnBadDates, counters.badDates],
        [t.impFindUnknownPerson, counters.unknownPersonRefs],
        [t.impFindUnknownSource, counters.unknownSourceRefs],
        [t.impFindDuplicateRefs, counters.duplicateRefs],
        [t.impFindInvalid, counters.invalidRecords],
        [t.impFindBadStatus, counters.badStatus],
      ]
    : [];
  const findings = skips.filter(([, n]) => n > 0);
  const warnings = pkg
    ? pkg.findings.warnings.map((w) => ({
        code: w.code,
        n: "refs" in w ? w.refs.length : 1,
      }))
    : [];
  const warnText = WARNING_TEXT(t);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {fill(t.impIntro, { tree: treeName })}
      </p>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <LockIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {t.impPrivacy}
      </p>

      <Field>
        <FieldLabel htmlFor={id}>{t.importChoose}</FieldLabel>
        <Input
          id={id}
          type="file"
          accept=".ged,.gedcom,.csv,.json,.txt"
          disabled={reading}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </Field>

      {reading && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner /> {t.impReading}
        </p>
      )}

      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{t.importFailed}</AlertTitle>
          <AlertDescription>{errorText(error, t)}</AlertDescription>
        </Alert>
      )}

      {pkg && (
        <div className="flex flex-col gap-3">
          <section>
            <h3 className="mb-1.5 flex items-center gap-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t.importFound}
              {fileName && (
                <span className="font-normal normal-case"> — {fileName}</span>
              )}
            </h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg border p-3 tabular-nums">
              <dt>{t.importPeople}</dt>
              <dd>{pkg.people.length}</dd>
              <dt>{t.importParentLinks}</dt>
              <dd>{pkg.links.filter((l) => l.type === "parent").length}</dd>
              <dt>{t.importPartnerships}</dt>
              <dd>
                {pkg.links.filter((l) => l.type === "partnership").length}
              </dd>
              {(pkg.facts.length > 0 || pkg.format === "research") && (
                <>
                  <dt>{t.impFacts}</dt>
                  <dd>{pkg.facts.length}</dd>
                </>
              )}
              {pkg.sources.length > 0 && (
                <>
                  <dt>{t.impSources}</dt>
                  <dd>{pkg.sources.length}</dd>
                </>
              )}
            </dl>
            {pkg.case && (
              <p className="mt-1.5 text-sm text-muted-foreground">
                {fill(t.impCase, { title: pkg.case.title })}
              </p>
            )}
          </section>

          {findings.length === 0 && warnings.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.impNoFindings}</p>
          ) : (
            <>
              {findings.length > 0 && (
                <Alert role="note">
                  <TriangleAlertIcon />
                  <AlertTitle>{t.impFindingsTitle}</AlertTitle>
                  <AlertDescription>
                    <ul className="flex flex-col gap-1">
                      {findings.map(([text, n]) => (
                        <li key={text}>{fill(text, { n: String(n) })}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              {warnings.length > 0 && (
                <Alert role="note">
                  <TriangleAlertIcon />
                  <AlertTitle>{t.impWarningsTitle}</AlertTitle>
                  <AlertDescription>
                    <ul className="flex flex-col gap-1">
                      {warnings.map((w) => (
                        <li key={w.code}>
                          {fill(warnText[w.code] ?? w.code, {
                            n: String(w.n),
                          })}
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
        </div>
      )}

      {!pkg && (
        <section>
          <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t.importFormats}
          </h3>
          <Tabs defaultValue="gedcom">
            <TabsList>
              <TabsTrigger value="gedcom">GEDCOM</TabsTrigger>
              <TabsTrigger value="csv">CSV</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
              <TabsTrigger value="research">{t.impResearchTab}</TabsTrigger>
            </TabsList>
            <TabsContent value="gedcom" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importGedcom}</p>
              <SampleLink
                href={SAMPLES.ged}
                label={`${t.importSample} (.ged)`}
              />
            </TabsContent>
            <TabsContent value="csv" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importCsv}</p>
              <p>
                <span className="font-medium">{t.importColumns}: </span>
                <span className="font-mono text-xs break-words">
                  {CSV_COLUMNS}
                </span>
              </p>
              <SampleLink
                href={SAMPLES.csv}
                label={`${t.importSample} (.csv)`}
              />
            </TabsContent>
            <TabsContent value="json" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.importJson}</p>
              <SampleLink
                href={SAMPLES.json}
                label={`${t.importSample} (.json)`}
              />
            </TabsContent>
            <TabsContent value="research" className="flex flex-col gap-2">
              <p className="text-muted-foreground">{t.impResearchDesc}</p>
              <SampleLink
                href={SAMPLES.research}
                label={`${t.impResearchSample} (.json)`}
              />
            </TabsContent>
          </Tabs>
        </section>
      )}
    </div>
  );
}
