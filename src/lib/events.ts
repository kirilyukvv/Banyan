import type { Locale } from "./types.ts";

/** A war or other hardship, or a step forward. */
export type EventKind = "hardship" | "progress";

export type WorldEvent = {
  id: string;
  kind: EventKind;
  /** The first year, and the last one for an event that lasted. */
  from: number;
  to?: number;
  /** Still going on: the event runs to the current year. */
  ongoing?: boolean;
  name: Record<Locale, string>;
};

/**
 * World events shown behind the timeline, the best known first: where labels
 * would overlap, the earlier entries of this list keep theirs.
 */
export const WORLD_EVENTS: WorldEvent[] = [
  {
    id: "ww2",
    kind: "hardship",
    from: 1939,
    to: 1945,
    name: { en: "World War II", ru: "Вторая мировая война" },
  },
  {
    id: "ww1",
    kind: "hardship",
    from: 1914,
    to: 1918,
    name: { en: "World War I", ru: "Первая мировая война" },
  },
  {
    id: "covid",
    kind: "hardship",
    from: 2020,
    to: 2023,
    name: { en: "COVID-19", ru: "COVID-19" },
  },
  {
    id: "web",
    kind: "progress",
    from: 1991,
    name: { en: "World Wide Web", ru: "Интернет (WWW)" },
  },
  {
    id: "space",
    kind: "progress",
    from: 1961,
    name: { en: "First human in space", ru: "Первый человек в космосе" },
  },
  {
    id: "smartphone",
    kind: "progress",
    from: 2007,
    name: { en: "Smartphones", ru: "Смартфоны" },
  },
  {
    id: "ai",
    kind: "progress",
    from: 2022,
    name: { en: "AI assistants", ru: "ИИ-ассистенты" },
  },
  {
    id: "revolution",
    kind: "hardship",
    from: 1917,
    name: { en: "Russian Revolution", ru: "Революция 1917 года" },
  },
  {
    id: "ussr-end",
    kind: "hardship",
    from: 1991,
    name: { en: "End of the USSR", ru: "Распад СССР" },
  },
  {
    id: "civil-war",
    kind: "hardship",
    from: 1918,
    to: 1922,
    name: { en: "Russian Civil War", ru: "Гражданская война" },
  },
  {
    id: "moon",
    kind: "progress",
    from: 1969,
    name: { en: "Moon landing", ru: "Высадка на Луну" },
  },
  {
    id: "mobile",
    kind: "progress",
    from: 1983,
    name: { en: "Mobile phones", ru: "Мобильные телефоны" },
  },
  {
    id: "tv",
    kind: "progress",
    from: 1936,
    name: { en: "Television", ru: "Телевидение" },
  },
  {
    id: "penicillin",
    kind: "progress",
    from: 1928,
    name: { en: "Penicillin", ru: "Пенициллин" },
  },
  {
    id: "flu",
    kind: "hardship",
    from: 1918,
    to: 1920,
    name: { en: "Spanish flu", ru: "Испанский грипп" },
  },
  {
    id: "famine",
    kind: "hardship",
    from: 1932,
    to: 1933,
    name: { en: "Soviet famine", ru: "Голод 1932–1933" },
  },
  {
    id: "terror",
    kind: "hardship",
    from: 1937,
    to: 1938,
    name: { en: "Great Terror", ru: "Большой террор" },
  },
  {
    id: "afghan",
    kind: "hardship",
    from: 1979,
    to: 1989,
    name: { en: "Soviet–Afghan War", ru: "Афганская война" },
  },
  {
    id: "chernobyl",
    kind: "hardship",
    from: 1986,
    name: { en: "Chernobyl", ru: "Чернобыль" },
  },
  {
    id: "ukraine",
    kind: "hardship",
    from: 2022,
    ongoing: true,
    name: { en: "War in Ukraine", ru: "Война в Украине" },
  },
  {
    id: "sputnik",
    kind: "progress",
    from: 1957,
    name: { en: "First satellite", ru: "Первый спутник" },
  },
  {
    id: "pc",
    kind: "progress",
    from: 1981,
    name: { en: "Personal computers", ru: "Персональные компьютеры" },
  },
  {
    id: "flight",
    kind: "progress",
    from: 1903,
    name: { en: "First airplane flight", ru: "Первый полёт самолёта" },
  },
  {
    id: "radio",
    kind: "progress",
    from: 1895,
    name: { en: "Radio", ru: "Радио" },
  },
  {
    id: "japan-war",
    kind: "hardship",
    from: 1904,
    to: 1905,
    name: { en: "Russo-Japanese War", ru: "Русско-японская война" },
  },
  {
    id: "berlin-wall",
    kind: "progress",
    from: 1989,
    name: { en: "Fall of the Berlin Wall", ru: "Падение Берлинской стены" },
  },
  {
    id: "telephone",
    kind: "progress",
    from: 1876,
    name: { en: "Telephone", ru: "Телефон" },
  },
  {
    id: "serfdom",
    kind: "progress",
    from: 1861,
    name: { en: "End of serfdom in Russia", ru: "Отмена крепостного права" },
  },
  {
    id: "crimean",
    kind: "hardship",
    from: 1853,
    to: 1856,
    name: { en: "Crimean War", ru: "Крымская война" },
  },
  {
    id: "napoleon",
    kind: "hardship",
    from: 1812,
    name: {
      en: "Napoleon's invasion of Russia",
      ru: "Отечественная война 1812 года",
    },
  },
];

export type PlacedEvent = {
  event: WorldEvent;
  /** Where the event starts and ends on screen. */
  x1: number;
  x2: number;
  /** The label's row and left edge; absent when there is no room for it. */
  lane?: number;
  labelX?: number;
};

const LABEL_CHAR = 7.2;
const LABEL_GAP = 12;

/**
 * Places the events on screen and gives each label a row where it overlaps
 * no other. `x` turns a year into pixels; labels that fit in none of the
 * `lanes` rows are left out, and come back when the chart is zoomed in.
 */
export function placeEvents(
  events: WorldEvent[],
  x: (year: number) => number,
  locale: Locale,
  currentYear: number,
  width: number,
  lanes: number,
): PlacedEvent[] {
  const taken: [number, number][][] = Array.from({ length: lanes }, () => []);
  return events.flatMap((event) => {
    const x1 = x(event.from);
    // A year is a whole year wide: 1939 to 1945 ends where 1946 begins.
    const x2 =
      event.to !== undefined || event.ongoing
        ? x(event.ongoing ? currentYear + 1 : event.to! + 1)
        : x1;
    if (x2 < 0 || x1 > width) return [];
    const w = event.name[locale].length * LABEL_CHAR;
    // Keep the label of a long event on screen while its start is scrolled off.
    const labelX = Math.max(x1 + 5, Math.min(5, x2 - w - 5));
    const lane = taken.findIndex((spans) =>
      spans.every(([a, b]) => labelX + w + LABEL_GAP <= a || labelX >= b),
    );
    if (lane < 0) return [{ event, x1, x2 }];
    taken[lane].push([labelX, labelX + w + LABEL_GAP]);
    return [{ event, x1, x2, lane, labelX }];
  });
}
