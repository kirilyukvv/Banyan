// The single list of interface hints, and the one place where the names and
// short descriptions of the seven reliability statuses live. The hint popover
// (src/components/HelpHint.tsx), the status mark (StatusMark.tsx) and the
// user documentation (docs/user) all read from here.
// Pure data: tests import this file directly, so imports carry ".ts".
import type { Locale, Status } from "./types.ts";

export type Localized = Record<Locale, string>;

/** The pages of the user part of the documentation, as /docs/<page>. */
export const DOC_PAGES = [
  "how-the-tree-works",
  "statuses",
  "sources",
  "authorship",
  "import",
  "export-and-research",
  "data-checks",
  "access-and-privacy",
] as const;
export type DocPage = (typeof DOC_PAGES)[number];

/**
 * Every status: a short name (the label of a mark) and one or two sentences
 * (the hint, and the table on the "statuses" documentation page).
 */
export const STATUS_INFO: Record<
  Status,
  { name: Localized; description: Localized }
> = {
  corroborated: {
    name: { en: "Confirmed", ru: "Подтверждено" },
    description: {
      en: "Two or more independent chains of sources say the same thing.",
      ru: "Две независимые цепочки источников или больше говорят одно и то же.",
    },
  },
  "single-source": {
    name: { en: "One document", ru: "Один документ" },
    description: {
      en: "One chain of sources: a document, a database record, a publication.",
      ru: "Одна цепочка: документ, запись базы данных, публикация.",
    },
  },
  "family-testimony": {
    name: { en: "Family testimony", ru: "Свидетельство семьи" },
    description: {
      en: "Only the family's word: a relative's story, a questionnaire the family filled in.",
      ru: "Только слова семьи: рассказ родственника, анкета, поданная семьёй.",
    },
  },
  unassessed: {
    name: { en: "No source", ru: "Без источника" },
    description: {
      en: "Entered by hand or imported from GEDCOM, CSV or JSON, with no source. The default status.",
      ru: "Внесено вручную или импортом GEDCOM, CSV, JSON; источник не указан. Статус по умолчанию.",
    },
  },
  hypothesis: {
    name: { en: "Hypothesis", ru: "Гипотеза" },
    description: {
      en: "A guess that the sources do not support yet.",
      ru: "Предположение, которое источники пока не подтверждают.",
    },
  },
  unresolved: {
    name: { en: "Unresolved", ru: "Не решено" },
    description: {
      en: "There are several versions and none can be chosen with good reason.",
      ru: "Есть несколько версий, обоснованно выбрать одну нельзя.",
    },
  },
  contradicted: {
    name: { en: "Conflict", ru: "Расхождение" },
    description: {
      en: "A source contradicts this version.",
      ru: "Источник противоречит этой версии.",
    },
  },
};

export type Hint = {
  /** Stable id, used by the component and by tests. */
  key: string;
  page: DocPage;
  /** The slug of a heading on that page. */
  anchor: string;
  title: Localized;
  text: Localized;
};

const statusHints: Hint[] = (Object.keys(STATUS_INFO) as Status[]).map(
  (status) => ({
    key: `status.${status}`,
    page: "statuses",
    anchor: status,
    title: STATUS_INFO[status].name,
    text: STATUS_INFO[status].description,
  }),
);

/** The ten kinds of change in the import preview (see import-merge.ts). */
const importKinds: [string, string, Localized, Localized][] = [
  [
    "match",
    "kind-match",
    { en: "Match", ru: "Совпадение" },
    {
      en: "The person is already in the tree and nothing differs. Nothing changes.",
      ru: "Человек уже есть в древе, отличий нет. Ничего не изменится.",
    },
  ],
  [
    "newPerson",
    "kind-new-person",
    { en: "New person", ru: "Новый человек" },
    {
      en: "No one in the tree matches. The person will be added.",
      ru: "В древе нет подходящего человека. Он будет добавлен.",
    },
  ],
  [
    "newLink",
    "kind-new-link",
    { en: "New link", ru: "Новая связь" },
    {
      en: "A parent or partner link the tree does not have yet. It will be added.",
      ru: "Связи родителя или пары в древе ещё нет. Она будет добавлена.",
    },
  ],
  [
    "newFact",
    "kind-new-fact",
    { en: "New fact", ru: "Новое сведение" },
    {
      en: "A value for a field that is empty in the tree. It will be filled in.",
      ru: "Значение для поля, которое в древе пусто. Поле будет заполнено.",
    },
  ],
  [
    "refinement",
    "kind-refinement",
    { en: "Refinement", ru: "Уточнение" },
    {
      en: "The file gives a more exact value that agrees with the tree. The tree's value is kept as a version.",
      ru: "Файл даёт более точное значение, не противоречащее древу. Прежнее значение останется версией.",
    },
  ],
  [
    "valueConflict",
    "kind-value-conflict",
    { en: "Value conflict", ru: "Расхождение значений" },
    {
      en: "The file and the tree disagree. You choose which value is accepted; the other is kept as a version.",
      ru: "Файл и древо расходятся. Вы выбираете принятое значение; второе останется версией.",
    },
  ],
  [
    "linkConflict",
    "kind-link-conflict",
    { en: "Link conflict", ru: "Расхождение связей" },
    {
      en: "The file links people differently from the tree. You decide which link stays accepted.",
      ru: "Файл связывает людей иначе, чем древо. Вы решаете, какая связь останется принятой.",
    },
  ],
  [
    "livingPerson",
    "kind-living-person",
    { en: "Living person", ru: "Живой человек" },
    {
      en: "The person may be alive. Check before adding: their data will be visible to all members.",
      ru: "Человек может быть жив. Проверьте перед добавлением: его данные увидят все участники.",
    },
  ],
  [
    "deletedPerson",
    "kind-deleted-person",
    { en: "Missing from the file", ru: "Нет в файле" },
    {
      en: "A person the earlier import added is not in the new file. You choose to keep or remove them.",
      ru: "Человека, внесённого прошлым импортом, нет в новом файле. Вы выбираете: оставить или убрать.",
    },
  ],
  [
    "statusOnly",
    "kind-status-only",
    { en: "Status only", ru: "Только статус" },
    {
      en: "Only the status or the sources changed, not the value. The status will be updated.",
      ru: "Изменились только статус или источники, не значение. Статус будет обновлён.",
    },
  ],
];

const other: Hint[] = [
  {
    key: "status.summary",
    page: "statuses",
    anchor: "summary-mark",
    title: { en: "Person's overall mark", ru: "Сводный знак человека" },
    text: {
      en: "One mark for the person, taken from the statuses of their facts: it shows the weakest step, and a conflict or an unresolved fact always shows.",
      ru: "Один знак на человека, он получается из статусов его сведений: показана самая слабая ступень, а расхождение или нерешённое сведение видно всегда.",
    },
  },
  {
    key: "source.fields",
    page: "sources",
    anchor: "source-fields",
    title: { en: "Source fields", ru: "Поля источника" },
    text: {
      en: "The chain groups copies of one record, authenticity tells an original from a copy, and “Reported by” names who gave the family testimony.",
      ru: "Цепочка объединяет копии одной записи, подлинность отличает оригинал от копии, а «Кто сообщил» называет автора свидетельства семьи.",
    },
  },
  {
    key: "authorship.methods",
    page: "authorship",
    anchor: "methods",
    title: { en: "Who entered it", ru: "Кем внесено" },
    text: {
      en: "A value is entered by hand, by a file import, or by a research package import. The author is recorded automatically.",
      ru: "Значение вносят вручную, импортом файла или импортом пакета исследования. Автор записывается сам.",
    },
  },
  {
    key: "import.matching",
    page: "import",
    anchor: "matching",
    title: { en: "Matching people", ru: "Сопоставление людей" },
    text: {
      en: "Each person in the file is matched with someone in the tree before anything is written. Check the pairs you are unsure of.",
      ru: "Каждый человек из файла сопоставляется с человеком в древе до записи. Проверьте пары, в которых не уверены.",
    },
  },
  ...importKinds.map(
    ([kind, anchor, title, text]): Hint => ({
      key: `import.kind.${kind}`,
      page: "import",
      anchor,
      title,
      text,
    }),
  ),
  {
    key: "import.conflicts",
    page: "import",
    anchor: "conflicts",
    title: { en: "Resolving a conflict", ru: "Решение конфликта" },
    text: {
      en: "Keep mine leaves the tree's value accepted; Accept from file makes the file's value accepted. Either way the other value stays as a version.",
      ru: "«Оставить моё» сохраняет принятым значение древа, «Принять из файла» делает принятым значение файла. Второе значение в любом случае остаётся версией.",
    },
  },
  {
    key: "checks.issue",
    page: "data-checks",
    anchor: "what-is-checked",
    title: { en: "Data check", ru: "Проверка данных" },
    text: {
      en: "The People tab shows what the check found for each person: mistakes, gaps and suggestions.",
      ru: "На вкладке «Люди» видно, что проверка нашла у каждого человека: ошибки, пропуски и подсказки.",
    },
  },
];

/** Every hint in the interface, in one list. */
export const HINTS: Hint[] = [...statusHints, ...other];

const byKey = new Map(HINTS.map((h) => [h.key, h]));

export function getHint(key: string): Hint {
  const hint = byKey.get(key);
  if (!hint) throw new Error(`Unknown hint: ${key}`);
  return hint;
}

export function statusName(status: Status, locale: Locale): string {
  return STATUS_INFO[status].name[locale];
}

export function statusDescription(status: Status, locale: Locale): string {
  return STATUS_INFO[status].description[locale];
}

/** The hint of a status mark. */
export function statusHintKey(status: Status): string {
  return `status.${status}`;
}

/** The hint of an import change kind (a ChangeKind from import-merge.ts). */
export function importKindHintKey(kind: string): string {
  return `import.kind.${kind}`;
}

/** The documentation path of a hint; the app opens it in a new tab. */
export function hintHref(hint: Pick<Hint, "page" | "anchor">): string {
  return `/docs/${hint.page}#${hint.anchor}`;
}

/**
 * The URL a plain `<a>` needs to open the hint's page in a new tab: with the
 * site's base path and the trailing slash the static site is served with.
 */
export function hintUrl(hint: Pick<Hint, "page" | "anchor">): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${base}/docs/${hint.page}/#${hint.anchor}`;
}

/** The anchor Markdown renderers (GitHub style) make from a heading. */
export function slugify(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

export const ANCHOR_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
