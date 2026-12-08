import type { Locale, Person, TreeData } from "./types";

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
