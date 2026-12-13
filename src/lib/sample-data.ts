import type { Assertion, Locale, Person, Source, TreeData } from "./types";

type L = Record<Locale, string>;
type Seed = Omit<
  Person,
  | "givenName"
  | "patronymic"
  | "surname"
  | "maidenName"
  | "birthPlace"
  | "residence"
> & {
  /** A key of `cities` below. */
  city?: keyof typeof cities;
  givenName: L;
  patronymic?: L;
  surname: L;
  maidenName?: L;
  birthPlace?: L;
};

const l = (en: string, ru: string): L => ({ en, ru });

const cities = {
  tver: {
    name: l("Tver, Russia", "Тверь, Россия"),
    lat: 56.8584,
    lng: 35.9006,
  },
  saratov: {
    name: l("Saratov, Russia", "Саратов, Россия"),
    lat: 51.5405,
    lng: 45.9901,
  },
  moscow: {
    name: l("Moscow, Russia", "Москва, Россия"),
    lat: 55.7522,
    lng: 37.6156,
  },
  riga: { name: l("Riga, Latvia", "Рига, Латвия"), lat: 56.946, lng: 24.1059 },
  berlin: {
    name: l("Berlin, Germany", "Берлин, Германия"),
    lat: 52.5244,
    lng: 13.4105,
  },
  toronto: {
    name: l("Toronto, Canada", "Торонто, Канада"),
    lat: 43.7001,
    lng: -79.4163,
  },
};

/** A fictional family used until real data is connected. */
const seeds: Seed[] = [
  {
    id: "ivan",
    city: "tver",
    givenName: l("Ivan", "Иван"),
    patronymic: l("Petrovich", "Петрович"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1895, approx: true },
    death: { year: 1943 },
    birthPlace: l("Tver Governorate", "Тверская губерния"),
    living: false,
  },
  {
    id: "maria",
    city: "tver",
    givenName: l("Maria", "Мария"),
    patronymic: l("Stepanovna", "Степановна"),
    surname: l("Orlova", "Орлова"),
    maidenName: l("Belova", "Белова"),
    gender: "female",
    // Recorded in the Julian calendar, as a parish register of 1899 would.
    birth: { year: 1899, month: 4, day: 3, original: "@#DJULIAN@ 3 APR 1899" },
    death: { year: 1978 },
    living: false,
  },
  {
    id: "nikolai",
    city: "saratov",
    givenName: l("Nikolai", "Николай"),
    patronymic: l("Ivanovich", "Иванович"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1922, month: 3, day: 14 },
    death: { year: 1995 },
    living: false,
  },
  {
    id: "elena",
    city: "saratov",
    givenName: l("Elena", "Елена"),
    patronymic: l("Mikhailovna", "Михайловна"),
    surname: l("Orlova", "Орлова"),
    maidenName: l("Kuznetsova", "Кузнецова"),
    gender: "female",
    birth: { year: 1926 },
    death: { year: 2001 },
    living: false,
  },
  {
    id: "anna",
    city: "riga",
    givenName: l("Anna", "Анна"),
    patronymic: l("Ivanovna", "Ивановна"),
    surname: l("Sokolova", "Соколова"),
    maidenName: l("Orlova", "Орлова"),
    gender: "female",
    birth: { year: 1925 },
    death: { year: 2010 },
    living: false,
  },
  {
    id: "viktor",
    city: "riga",
    givenName: l("Viktor", "Виктор"),
    patronymic: l("Andreevich", "Андреевич"),
    surname: l("Sokolov", "Соколов"),
    gender: "male",
    birth: { year: 1921 },
    death: { year: 1980 },
    living: false,
  },
  {
    id: "pyotr",
    givenName: l("Pyotr", "Пётр"),
    patronymic: l("Ivanovich", "Иванович"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    death: { year: 1944 },
    living: false,
    notes: "Birth year unknown.",
  },
  {
    id: "sergei",
    city: "moscow",
    givenName: l("Sergei", "Сергей"),
    patronymic: l("Nikolaevich", "Николаевич"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1950 },
    living: true,
  },
  {
    id: "irina",
    city: "moscow",
    givenName: l("Irina", "Ирина"),
    patronymic: l("Pavlovna", "Павловна"),
    surname: l("Orlova", "Орлова"),
    maidenName: l("Pavlova", "Павлова"),
    gender: "female",
    birth: { year: 1953 },
    living: true,
  },
  {
    id: "tatiana",
    city: "saratov",
    givenName: l("Tatiana", "Татьяна"),
    patronymic: l("Nikolaevna", "Николаевна"),
    surname: l("Orlova", "Орлова"),
    gender: "female",
    birth: { year: 1954 },
    death: { year: 2019 },
    living: false,
  },
  {
    id: "olga",
    city: "riga",
    givenName: l("Olga", "Ольга"),
    patronymic: l("Viktorovna", "Викторовна"),
    surname: l("Sokolova", "Соколова"),
    gender: "female",
    birth: { year: 1949 },
    living: true,
  },
  {
    id: "dmitri",
    city: "berlin",
    givenName: l("Dmitri", "Дмитрий"),
    patronymic: l("Sergeevich", "Сергеевич"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1977 },
    living: true,
  },
  {
    id: "alina",
    city: "berlin",
    givenName: l("Alina", "Алина"),
    patronymic: l("Olegovna", "Олеговна"),
    surname: l("Orlova", "Орлова"),
    maidenName: l("Morozova", "Морозова"),
    gender: "female",
    birth: { year: 1980 },
    living: true,
  },
  {
    id: "ekaterina",
    city: "toronto",
    givenName: l("Ekaterina", "Екатерина"),
    patronymic: l("Sergeevna", "Сергеевна"),
    surname: l("Orlova", "Орлова"),
    gender: "female",
    birth: { year: 1981 },
    living: true,
  },
  {
    id: "maxim",
    city: "berlin",
    givenName: l("Maxim", "Максим"),
    patronymic: l("Dmitrievich", "Дмитриевич"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 2008 },
    living: true,
  },
];

const children: Record<string, [string, string]> = {
  nikolai: ["ivan", "maria"],
  anna: ["ivan", "maria"],
  pyotr: ["ivan", "maria"],
  sergei: ["nikolai", "elena"],
  tatiana: ["nikolai", "elena"],
  olga: ["viktor", "anna"],
  dmitri: ["sergei", "irina"],
  ekaterina: ["sergei", "irina"],
  maxim: ["dmitri", "alina"],
};

const MARIA = "member-maria";
const IVAN = "member-ivan";

/** Sources of the sample family; all of them are made up. */
const sourceSeeds = (locale: Locale): Source[] => {
  const t = (en: string, ru: string) => (locale === "ru" ? ru : en);
  return [
    {
      id: "src-metric-tver",
      title: t(
        "Parish register of Tver, 1899, birth of Maria Belova",
        "Метрическая книга Твери, 1899, рождение Марии Беловой",
      ),
      kind: "archive",
      citation: t(
        "Fonds 12, inventory 3, file 45, sheet 8",
        "Ф. 12, оп. 3, д. 45, л. 8",
      ),
      originality: "original",
      chain: "metric-tver-1899",
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T10:00:00Z",
    },
    {
      id: "src-memorial",
      title: t(
        "Memorial database: Ivan Orlov, died 1943",
        "База «Память»: Иван Орлов, умер в 1943",
      ),
      kind: "database",
      citation: t("Record 4481", "Запись 4481"),
      url: "https://example.org/memorial/4481",
      accessedOn: "2027-03-14",
      originality: "index",
      chain: "memorial-ivan",
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-14T09:30:00Z",
    },
    {
      id: "src-death-act",
      title: t(
        "Civil death record of Ivan Orlov, 1943",
        "Запись о смерти Ивана Орлова, 1943",
      ),
      kind: "archive",
      citation: t(
        "Fonds 40, inventory 1, file 17, sheet 3",
        "Ф. 40, оп. 1, д. 17, л. 3",
      ),
      originality: "image",
      chain: "death-act-ivan",
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-14T09:40:00Z",
    },
    {
      id: "src-saratov-record",
      title: t(
        "Birth record of Nikolai Orlov, 1922",
        "Запись о рождении Николая Орлова, 1922",
      ),
      kind: "archive",
      citation: t(
        "Fonds 7, inventory 2, file 9, sheet 21",
        "Ф. 7, оп. 2, д. 9, л. 21",
      ),
      originality: "extract",
      chain: "birth-nikolai",
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T11:00:00Z",
    },
    {
      id: "src-family-elena",
      title: t(
        "Told by Tatiana Orlova about her mother",
        "Рассказ Татьяны Орловой о матери",
      ),
      kind: "family",
      informantName: t("Tatiana Orlova", "Татьяна Орлова"),
      note: t(
        "Told in 2015; the year is from memory.",
        "Рассказано в 2015 году; год назван по памяти.",
      ),
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T11:30:00Z",
    },
    {
      id: "src-school-riga",
      title: t(
        "School certificate of Anna Sokolova",
        "Аттестат Анны Соколовой",
      ),
      kind: "archive",
      citation: t(
        "Fonds 91, inventory 1, file 4, sheet 2",
        "Ф. 91, оп. 1, д. 4, л. 2",
      ),
      originality: "original",
      chain: "school-anna",
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-20T08:00:00Z",
    },
  ];
};

const assertionSeeds = (locale: Locale): Assertion[] => {
  const t = (en: string, ru: string) => (locale === "ru" ? ru : en);
  const person = (id: string) => ({ person: id });
  return [
    {
      id: "as-ivan-death",
      subject: person("ivan"),
      field: "death",
      value: { year: 1943 },
      status: "corroborated",
      confidence: "high",
      rationale: t(
        "The death record and the memorial database agree.",
        "Запись о смерти и база «Память» совпадают.",
      ),
      accepted: true,
      sources: [
        { sourceId: "src-death-act", role: "supports", directness: "direct" },
        { sourceId: "src-memorial", role: "supports", directness: "indirect" },
      ],
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-14T09:45:00Z",
    },
    {
      id: "as-maria-birth",
      subject: person("maria"),
      field: "birth",
      value: {
        year: 1899,
        month: 4,
        day: 3,
        original: "@#DJULIAN@ 3 APR 1899",
      },
      status: "single-source",
      confidence: "high",
      accepted: true,
      sources: [
        {
          sourceId: "src-metric-tver",
          role: "supports",
          directness: "direct",
          quote: t("born the third of April", "родилась третьего апреля"),
        },
      ],
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T10:05:00Z",
    },
    {
      id: "as-nikolai-birth",
      subject: person("nikolai"),
      field: "birth",
      value: { year: 1922, month: 3, day: 14 },
      status: "single-source",
      accepted: true,
      sources: [
        {
          sourceId: "src-saratov-record",
          role: "supports",
          directness: "direct",
        },
      ],
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T11:05:00Z",
    },
    {
      id: "as-elena-birth",
      subject: person("elena"),
      field: "birth",
      value: { year: 1926 },
      status: "family-testimony",
      confidence: "low",
      accepted: true,
      sources: [
        {
          sourceId: "src-family-elena",
          role: "supports",
          directness: "indirect",
        },
      ],
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T11:35:00Z",
    },
    {
      // The accepted year is contradicted by a school certificate.
      id: "as-anna-birth",
      subject: person("anna"),
      field: "birth",
      value: { year: 1925 },
      status: "contradicted",
      rationale: t(
        "The certificate gives another year; no second source yet.",
        "Аттестат называет другой год; второго источника пока нет.",
      ),
      accepted: true,
      sources: [
        {
          sourceId: "src-school-riga",
          role: "contradicts",
          directness: "direct",
        },
      ],
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-20T08:10:00Z",
    },
    {
      id: "as-anna-birth-1924",
      subject: person("anna"),
      field: "birth",
      value: { year: 1924 },
      status: "single-source",
      accepted: false,
      sources: [
        { sourceId: "src-school-riga", role: "supports", directness: "direct" },
      ],
      createdBy: IVAN,
      authorName: "Ivan O.",
      createdAt: "2027-03-20T08:12:00Z",
    },
    {
      // Pyotr may be Maria's child; nothing confirms it yet.
      id: "as-pyotr-maria",
      subject: { link: { childId: "pyotr", parentId: "maria" } },
      field: "link",
      value: null,
      status: "hypothesis",
      rationale: t(
        "The name and dates fit; no record names his mother.",
        "Имя и даты подходят; ни одна запись не называет его мать.",
      ),
      accepted: true,
      sources: [],
      createdBy: MARIA,
      authorName: "Maria O.",
      createdAt: "2027-03-12T12:00:00Z",
    },
  ];
};

export function sampleTree(locale: Locale): TreeData {
  return {
    people: seeds.map(({ city, ...s }) => ({
      ...s,
      residence: city && {
        name: cities[city].name[locale],
        lat: cities[city].lat,
        lng: cities[city].lng,
      },
      givenName: s.givenName[locale],
      patronymic: s.patronymic?.[locale],
      surname: s.surname[locale],
      maidenName: s.maidenName?.[locale],
      birthPlace: s.birthPlace?.[locale],
    })),
    parentLinks: Object.entries(children).flatMap(([childId, parents]) =>
      parents.map((parentId) => ({
        childId,
        parentId,
        kind: "biological" as const,
      })),
    ),
    assertions: assertionSeeds(locale),
    sources: sourceSeeds(locale),
    memberNames: { [MARIA]: "Maria O.", [IVAN]: "Ivan O." },
    partnerships: [
      {
        id: "p1",
        a: "ivan",
        b: "maria",
        kind: "married",
        start: { year: 1920 },
      },
      {
        id: "p2",
        a: "nikolai",
        b: "elena",
        kind: "married",
        start: { year: 1948 },
      },
      {
        id: "p3",
        a: "viktor",
        b: "anna",
        kind: "married",
        start: { year: 1947 },
      },
      {
        id: "p4",
        a: "sergei",
        b: "irina",
        kind: "married",
        start: { year: 1975 },
      },
      {
        id: "p5",
        a: "dmitri",
        b: "alina",
        kind: "married",
        start: { year: 2005 },
      },
    ],
  };
}
