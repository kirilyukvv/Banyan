import type { Locale, Person, TreeData } from "./types";

type L = Record<Locale, string>;
type Seed = Omit<
  Person,
  "givenName" | "patronymic" | "surname" | "maidenName" | "birthPlace"
> & {
  givenName: L;
  patronymic?: L;
  surname: L;
  maidenName?: L;
  birthPlace?: L;
};

const l = (en: string, ru: string): L => ({ en, ru });

/** A fictional family used until real data is connected. */
const seeds: Seed[] = [
  {
    id: "ivan",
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
    givenName: l("Maria", "Мария"),
    patronymic: l("Stepanovna", "Степановна"),
    surname: l("Orlova", "Орлова"),
    maidenName: l("Belova", "Белова"),
    gender: "female",
    birth: { year: 1899 },
    death: { year: 1978 },
    living: false,
  },
  {
    id: "nikolai",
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
    givenName: l("Sergei", "Сергей"),
    patronymic: l("Nikolaevich", "Николаевич"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1950 },
    living: true,
  },
  {
    id: "irina",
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
    givenName: l("Olga", "Ольга"),
    patronymic: l("Viktorovna", "Викторовна"),
    surname: l("Sokolova", "Соколова"),
    gender: "female",
    birth: { year: 1949 },
    living: true,
  },
  {
    id: "dmitri",
    givenName: l("Dmitri", "Дмитрий"),
    patronymic: l("Sergeevich", "Сергеевич"),
    surname: l("Orlov", "Орлов"),
    gender: "male",
    birth: { year: 1977 },
    living: true,
  },
  {
    id: "alina",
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
    givenName: l("Ekaterina", "Екатерина"),
    patronymic: l("Sergeevna", "Сергеевна"),
    surname: l("Orlova", "Орлова"),
    gender: "female",
    birth: { year: 1981 },
    living: true,
  },
  {
    id: "maxim",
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

export function sampleTree(locale: Locale): TreeData {
  return {
    people: seeds.map((s) => ({
      ...s,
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
