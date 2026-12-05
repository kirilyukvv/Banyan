"use client";

import { createContext, useContext } from "react";
import { familyKey } from "@/lib/families";
import type { Person } from "@/lib/types";

/** The color of each family of the tree on screen, by family key. */
const FamilyColors = createContext<Record<string, number>>({});

export const FamilyColorsProvider = FamilyColors.Provider;

/**
 * The number of a person's family color, for a `data-family` attribute.
 * Nothing for a person with no surname.
 */
export function useFamilyColor(person: Person): number | undefined {
  const colors = useContext(FamilyColors);
  const key = familyKey(person.surname);
  return key === null ? undefined : colors[key];
}

/** The same lookup for many people at once, as the timeline needs it. */
export function useFamilyColors(): (person: Person) => number | undefined {
  const colors = useContext(FamilyColors);
  return (person) => {
    const key = familyKey(person.surname);
    return key === null ? undefined : colors[key];
  };
}
