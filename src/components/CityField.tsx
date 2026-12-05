"use client";

import { MapPinIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { searchCities } from "@/lib/geocode";
import { useLocale, useT } from "@/lib/i18n";
import type { Place } from "@/lib/types";

/** Search results, kept with the text they answer so stale ones are ignored. */
type Found = { query: string; places: Place[]; failed: boolean };

/** Picks a city by searching for its name; the choice carries its position. */
export function CityField({
  value,
  onChange,
}: {
  value: Place | undefined;
  onChange: (place: Place | undefined) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const query = text.trim();
  const searching = query.length >= 2;
  const current = searching && found?.query === query ? found : null;

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    // Wait for a pause in typing before asking.
    const timer = setTimeout(() => {
      searchCities(query, locale, controller.signal).then(
        (places) => setFound({ query, places, failed: false }),
        () => {
          if (!controller.signal.aborted) {
            setFound({ query, places: [], failed: true });
          }
        },
      );
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searching, locale]);

  if (value) {
    return (
      <Field>
        <FieldTitle>{t.residence}</FieldTitle>
        <Item variant="outline" size="sm">
          <ItemMedia>
            <MapPinIcon className="size-4 text-muted-foreground" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="block w-auto">{value.name}</ItemTitle>
          </ItemContent>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t.residenceClear}
            onClick={() => {
              onChange(undefined);
              setText("");
            }}
          >
            <XIcon />
          </Button>
        </Item>
      </Field>
    );
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t.residence}</FieldLabel>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.residenceSearch}
          autoComplete="off"
          // Enter picks nothing here; it must not save the whole form.
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
        {searching && !current && (
          <InputGroupAddon align="inline-end">
            <Spinner />
          </InputGroupAddon>
        )}
      </InputGroup>
      {current && current.places.length > 0 && (
        <ul className="flex flex-col gap-1">
          {current.places.map((place) => (
            <li key={`${place.name}:${place.lat}:${place.lng}`}>
              <Item
                variant="outline"
                size="sm"
                render={<button type="button" />}
                onClick={() => onChange(place)}
                className="cursor-pointer bg-card text-left hover:bg-muted"
              >
                <ItemContent>
                  <ItemTitle className="block w-auto font-normal">
                    {place.name}
                  </ItemTitle>
                </ItemContent>
              </Item>
            </li>
          ))}
        </ul>
      )}
      {current?.failed ? (
        <FieldError>{t.residenceFailed}</FieldError>
      ) : current && current.places.length === 0 ? (
        <FieldDescription role="status">{t.residenceNone}</FieldDescription>
      ) : (
        !current && <FieldDescription>{t.residenceHint}</FieldDescription>
      )}
    </Field>
  );
}
