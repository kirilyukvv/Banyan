"use client";

import { useSyncExternalStore } from "react";
import type { FuzzyDate, Locale, Person } from "./types";

const en = {
  appName: "Banyan",
  tagline: "Family tree",
  timeline: "Timeline",
  people: "People",
  sampleNotice: "Sample family. Sign-in and saving are not connected yet.",
  search: "Search by name",
  nothingFound: "No one found",
  born: "Born",
  died: "Died",
  nee: "née",
  parents: "Parents",
  partners: "Partners",
  children: "Children",
  siblings: "Siblings",
  notes: "Notes",
  unknown: "unknown",
  about: "about",
  living: "living",
  livingFemale: "living",
  livingMale: "living",
  estimated: "Position on the timeline is estimated from relatives.",
  close: "Close",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  resetView: "Reset view",
  today: "today",
  selectHint: "Select a person to see details.",
  chartLabel: "Family timeline. Drag to pan, scroll or pinch to zoom.",
  language: "Language",
  view: "View",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  loading: "Loading…",
};

const ru: typeof en = {
  appName: "Banyan",
  tagline: "Семейное древо",
  timeline: "Хронология",
  people: "Люди",
  sampleNotice: "Пример семьи. Вход и сохранение пока не подключены.",
  search: "Поиск по имени",
  nothingFound: "Никого не найдено",
  born: "Рождение",
  died: "Смерть",
  nee: "урожд.",
  parents: "Родители",
  partners: "Супруги",
  children: "Дети",
  siblings: "Братья и сёстры",
  notes: "Заметки",
  unknown: "неизвестно",
  about: "около",
  living: "жив(а)",
  livingFemale: "жива",
  livingMale: "жив",
  estimated: "Положение на шкале времени оценено по родственникам.",
  close: "Закрыть",
  zoomIn: "Приблизить",
  zoomOut: "Отдалить",
  resetView: "Сбросить вид",
  today: "сегодня",
  selectHint: "Выберите человека, чтобы увидеть подробности.",
  chartLabel:
    "Семейная хронология. Перетаскивайте для прокрутки, колесо или щипок для масштаба.",
  language: "Язык",
  view: "Вид",
  theme: "Тема",
  themeLight: "Светлая",
  themeDark: "Тёмная",
  themeSystem: "Как в системе",
  loading: "Загрузка…",
};

export type Dict = typeof en;
const dicts: Record<Locale, Dict> = { en, ru };

const KEY = "banyan.locale";
const EVENT = "banyan:locale";

function readLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "en" || saved === "ru") return saved;
  } catch {
    // Storage can be blocked; fall back to the browser language.
  }
  return window.navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

let sessionLocale: Locale | null = null;

export function setLocale(locale: Locale) {
  try {
    window.localStorage.setItem(KEY, locale);
  } catch {
    // Not persisted, but still applied for this visit via the event below.
    sessionLocale = locale;
  }
  document.documentElement.lang = locale;
  window.dispatchEvent(new Event(EVENT));
}

export function useLocale(): Locale {
  return useSyncExternalStore(
    subscribe,
    () => sessionLocale ?? readLocale(),
    () => "en",
  );
}

export function useT(): Dict {
  return dicts[useLocale()];
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function shortName(p: Person): string {
  return `${p.givenName} ${p.surname}`.trim();
}

export function fullName(p: Person): string {
  return [p.givenName, p.patronymic, p.surname].filter(Boolean).join(" ");
}

export function formatDate(d: FuzzyDate | undefined, t: Dict): string {
  if (!d) return t.unknown;
  const pad = (n: number) => String(n).padStart(2, "0");
  let text = String(d.year);
  if (d.month && d.day) text = `${pad(d.day)}.${pad(d.month)}.${d.year}`;
  else if (d.month) text = `${pad(d.month)}.${d.year}`;
  return d.approx ? `${t.about} ${text}` : text;
}

export function lifespan(p: Person, t: Dict): string {
  const year = (d: FuzzyDate | undefined) =>
    d ? `${d.approx ? "~" : ""}${d.year}` : "?";
  if (p.living) {
    const living =
      p.gender === "female"
        ? t.livingFemale
        : p.gender === "male"
          ? t.livingMale
          : t.living;
    return `${year(p.birth)} – ${living}`;
  }
  return `${year(p.birth)} – ${year(p.death)}`;
}
