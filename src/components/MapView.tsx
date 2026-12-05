"use client";

import { geoContains, geoMercator, geoPath } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { MapPinIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import topology from "world-atlas/countries-110m.json";
import { useFamilyColors } from "./FamilyColors";
import { PersonItem } from "./PersonItem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { fill, useT } from "@/lib/i18n";
import type { Person } from "@/lib/types";

/** Everyone whose city sits at the same spot on the map. */
type City = {
  key: string;
  name: string;
  lat: number;
  lng: number;
  people: Person[];
};

/** One dot on the map: a city, or several too close to draw apart. */
type Spot = {
  key: string;
  x: number;
  y: number;
  name: string;
  names: string[];
  people: Person[];
};

type View = { k: number; tx: number; ty: number };

// Country outlines from Natural Earth at 1:110m: enough to tell countries
// apart, with no roads or streets. The smallest states are not drawn.
const world = topology as unknown as Topology<{
  countries: GeometryCollection;
}>;
const countries = feature(world, world.objects.countries)
  .features as Feature<Geometry>[];

const MAX_K = 6;
const MARKER_R = 12;
/** The width of the family-colored ring around a city's number. */
const RING = 4;

function groupByCity(people: Person[]): City[] {
  const cities = new Map<string, City>();
  for (const person of people) {
    const place = person.residence;
    if (!place) continue;
    // Two decimals is about a kilometre: the same city, however it was found.
    const key = `${place.lat.toFixed(2)},${place.lng.toFixed(2)}`;
    const city = cities.get(key);
    if (city) city.people.push(person);
    else cities.set(key, { key, ...place, people: [person] });
  }
  return [...cities.values()];
}

/** "Saratov, Saratov Oblast, Russia" is shown on the map as "Saratov". */
const cityLabel = (name: string) => name.split(",")[0].trim();
const countryLabel = (name: string) => name.split(",").pop()!.trim();

export function MapView({
  people,
  canEdit,
  selectedId,
  onSelect,
}: {
  people: Person[];
  canEdit: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const familyOf = useFamilyColors();
  const svgRef = useRef<SVGSVGElement>(null);
  const card = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 960, h: 540 });
  const [openKey, setOpenKey] = useState<string | null>(null);
  const cities = useMemo(() => groupByCity(people), [people]);
  const hasCities = cities.length > 0;
  const withoutCity = people.length - people.filter((p) => p.residence).length;

  // Which countries have relatives in them: found once per set of cities,
  // not on every resize.
  const homes = useMemo(
    () =>
      countries.map((country) => {
        const home = cities.find((c) => geoContains(country, [c.lng, c.lat]));
        return home ? countryLabel(home.name) : null;
      }),
    [cities],
  );

  const { w, h } = size;
  const drawn = useMemo(() => {
    // Mercator, the projection of the familiar web maps: north is up
    // everywhere and countries keep their shape. The map is turned so the
    // cities sit in the middle and never straddle its edge.
    const lngs = cities.map((c) => c.lng);
    const middle = lngs.length
      ? (Math.min(...lngs) + Math.max(...lngs)) / 2
      : 0;
    const projection = geoMercator()
      .rotate([-middle, 0])
      .fitExtent(
        [
          [0, 0],
          [w, h],
        ],
        // The inhabited band; Mercator stretches without end at the poles.
        {
          type: "MultiPoint",
          coordinates: [
            [middle - 179.9, -56],
            [middle + 179.9, 78],
          ],
        },
      );
    const path = geoPath(projection);
    const points = cities.map((city) => {
      const [x, y] = projection([city.lng, city.lat]) ?? [0, 0];
      return { city, x, y };
    });
    const lands = countries.map((country, index) => {
      // A country with relatives in it is tinted and named.
      const label = homes[index];
      const [cx, cy] = label ? path.centroid(country) : [0, 0];
      return {
        id: String(country.id ?? index),
        d: path(country) ?? "",
        label,
        cx,
        cy,
      };
    });

    // The map is framed on the cities, with room around them.
    let fit: View = { k: 1, tx: 0, ty: 0 };
    if (points.length > 0) {
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
      const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
      const k = Math.max(
        1,
        Math.min(w / (x1 - x0 + w * 0.25), h / (y1 - y0 + h * 0.3), MAX_K),
      );
      fit = {
        k,
        tx: w / 2 - ((x0 + x1) / 2) * k,
        ty: h / 2 - ((y0 + y1) / 2) * k,
      };
    }

    // The map does not zoom, so cities whose dots would overlap share one.
    const spots: Spot[] = [];
    for (const { city, x, y } of [...points].sort(
      (a, b) => b.city.people.length - a.city.people.length,
    )) {
      const sx = x * fit.k + fit.tx;
      const sy = y * fit.k + fit.ty;
      const near = spots.find(
        (s) => Math.hypot(s.x - sx, s.y - sy) < MARKER_R * 2 + 2,
      );
      if (near) {
        near.names.push(cityLabel(city.name));
        near.people.push(...city.people);
      } else {
        spots.push({
          key: city.key,
          x: sx,
          y: sy,
          name: city.name,
          names: [cityLabel(city.name)],
          people: [...city.people],
        });
      }
    }

    // How far the map may be dragged: its edges never come inside the frame.
    const [bx0, by0] = projection([middle - 179.9, 84]) ?? [0, 0];
    const [bx1, by1] = projection([middle + 179.9, -60]) ?? [w, h];
    const limits = {
      minX: Math.min(0, w - (bx1 * fit.k + fit.tx)),
      maxX: Math.max(0, -(bx0 * fit.k + fit.tx)),
      minY: Math.min(0, h - (by1 * fit.k + fit.ty)),
      maxY: Math.max(0, -(by0 * fit.k + fit.ty)),
    };
    return { spots, lands, fit, limits };
  }, [cities, homes, w, h]);

  const view = drawn.fit;

  // Dragging slides the whole drawing. The offset is written straight to
  // the SVG group, so a drag costs no re-render.
  const layer = useRef<SVGGElement>(null);
  const drag = useRef({ id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: false });
  useEffect(() => {
    // A new drawing (other cities, another size) starts centred again.
    drag.current.dx = 0;
    drag.current.dy = 0;
    layer.current?.removeAttribute("transform");
  }, [drawn]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.current.id !== -1 || e.button !== 0) return;
    Object.assign(drag.current, {
      id: e.pointerId,
      x: e.clientX - drag.current.dx,
      y: e.clientY - drag.current.dy,
      moved: false,
    });
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    const { minX, maxX, minY, maxY } = drawn.limits;
    const dx = Math.min(maxX, Math.max(minX, e.clientX - d.x));
    const dy = Math.min(maxY, Math.max(minY, e.clientY - d.y));
    if (!d.moved) {
      // A press that barely moves is still a click on a city.
      if (Math.hypot(dx - d.dx, dy - d.dy) < 5) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = dx;
    d.dy = dy;
    layer.current?.setAttribute("transform", `translate(${dx} ${dy})`);
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerId === drag.current.id) drag.current.id = -1;
  };
  const open = drawn.spots.find((s) => s.key === openKey);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, [hasCities]);

  // Opening a city moves focus to its card, so the list can be read and
  // closed from the keyboard.
  useEffect(() => {
    if (openKey) card.current?.focus();
  }, [openKey]);

  if (!hasCities) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapPinIcon />
          </EmptyMedia>
          <EmptyTitle>{t.mapEmptyTitle}</EmptyTitle>
          <EmptyDescription>
            {canEdit ? t.mapEmptyIntro : t.mapEmptyViewer}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const openTitle =
    open && (open.names.length > 1 ? open.names.join(", ") : open.name);

  const at = (x: number, y: number) =>
    `translate(${x * view.k + view.tx} ${y * view.k + view.ty})`;

  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <svg
        ref={svgRef}
        role="group"
        aria-label={t.mapLabel}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        // The click that ends a drag must not open the city under it.
        onClickCapture={(e) => {
          if (drag.current.moved) {
            drag.current.moved = false;
            e.stopPropagation();
          }
        }}
      >
        <g ref={layer}>
          <g
            transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}
            strokeLinejoin="round"
          >
            {drawn.lands.map((land) => (
              <path
                key={land.id}
                d={land.d}
                vectorEffect="non-scaling-stroke"
                className={
                  land.label
                    ? "fill-timeline-bar stroke-timeline-bar-border"
                    : "fill-muted stroke-border"
                }
              />
            ))}
          </g>

          {/* Names of the countries that have relatives in them */}
          {drawn.lands.map(
            (land) =>
              land.label &&
              // A small country's name would sit under its own city: the city
              // card names the country instead.
              !drawn.spots.some(
                (spot) =>
                  Math.abs(spot.x - (land.cx * view.k + view.tx)) < 90 &&
                  Math.abs(spot.y - (land.cy * view.k + view.ty)) < 20,
              ) && (
                <text
                  key={land.id}
                  transform={at(land.cx, land.cy)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="pointer-events-none fill-muted-foreground stroke-background text-[11px] font-medium tracking-wide uppercase [paint-order:stroke] [stroke-opacity:0.7] [stroke-width:3px]"
                >
                  {land.label}
                </text>
              ),
          )}

          {drawn.spots.map((city) => {
            const title =
              city.names.length > 1 ? city.names.join(", ") : city.name;
            const active =
              city.key === openKey ||
              city.people.some((p) => p.id === selectedId);
            const count = fill(t.mapPeopleHere, {
              n: String(city.people.length),
            });
            // How many of the people here belong to each family.
            const byFamily = new Map<number | undefined, number>();
            for (const person of city.people) {
              const family = familyOf(person);
              byFamily.set(family, (byFamily.get(family) ?? 0) + 1);
            }
            let start = 0;
            const shares = [...byFamily]
              .sort((a, b) => b[1] - a[1])
              .map(([family, people]) => {
                const length = (people / city.people.length) * 100;
                const share = { family, start, length };
                start += length;
                return share;
              });
            return (
              <g
                key={city.key}
                transform={`translate(${city.x} ${city.y})`}
                tabIndex={0}
                role="button"
                aria-label={`${title}. ${count}`}
                aria-pressed={city.key === openKey}
                onClick={() => setOpenKey(city.key)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenKey(city.key);
                  }
                }}
                className="group cursor-pointer outline-none"
              >
                {/* Shown while the city is open or holds keyboard focus */}
                <circle
                  r={MARKER_R + 2.5}
                  className={
                    active
                      ? "fill-none stroke-ring stroke-[3px]"
                      : "fill-none stroke-transparent stroke-[3px] group-focus-visible:stroke-ring"
                  }
                />
                <circle
                  r={MARKER_R}
                  className="fill-card stroke-background stroke-2"
                />
                {/* A ring in the colors of the families who live here, each
                    arc as long as that family's share of the people. */}
                {shares.map((share) => (
                  <circle
                    key={share.family ?? "none"}
                    r={MARKER_R - RING / 2}
                    pathLength={100}
                    strokeDasharray={`${share.length} ${100 - share.length}`}
                    strokeDashoffset={-share.start}
                    strokeWidth={RING}
                    transform="rotate(-90)"
                    data-family={share.family}
                    className={
                      share.family === undefined
                        ? "fill-none stroke-muted-foreground"
                        : "fill-none stroke-family"
                    }
                  />
                ))}
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-card-foreground text-xs font-medium tabular-nums"
                >
                  {city.people.length}
                </text>
                <text
                  x={MARKER_R + 5}
                  dominantBaseline="central"
                  className="pointer-events-none fill-foreground stroke-background text-[13px] font-medium [paint-order:stroke] [stroke-opacity:0.8] [stroke-width:3px]"
                >
                  {city.names.length > 1
                    ? `${city.names[0]} +${city.names.length - 1}`
                    : city.names[0]}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {open && (
        <section
          ref={card}
          tabIndex={-1}
          aria-label={openTitle}
          className="absolute top-3 left-3 flex max-h-[calc(100%-1.5rem)] w-72 max-w-[calc(100%-1.5rem)] flex-col gap-2 overflow-y-auto rounded-xl border bg-card p-3 text-card-foreground shadow-sm outline-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm leading-snug font-medium">{openTitle}</h3>
              <p className="text-xs text-muted-foreground tabular-nums">
                {fill(t.mapPeopleHere, { n: String(open.people.length) })}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t.close}
              onClick={() => setOpenKey(null)}
              className="-mt-1 -mr-1"
            >
              <XIcon />
            </Button>
          </div>
          <ul className="flex flex-col gap-1.5">
            {open.people.map((person) => (
              <li key={person.id}>
                <PersonItem
                  person={person}
                  current={person.id === selectedId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {withoutCity > 0 && (
        <Badge
          variant="outline"
          className="absolute bottom-4 left-4 bg-card tabular-nums"
        >
          {fill(t.mapWithoutCity, { n: String(withoutCity) })}
        </Badge>
      )}
    </div>
  );
}
