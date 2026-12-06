"use client";

import { GlobeIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFamilyColors } from "./FamilyColors";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { WORLD_EVENTS, placeEvents } from "@/lib/events";
import { FAMILY_COLOR_COUNT } from "@/lib/families";
import { lifespan, maidenOf, fullName, useLocale, useT } from "@/lib/i18n";
import type { Layout, Relations } from "@/lib/layout";
import type { Partnership } from "@/lib/types";

const PX_PER_YEAR = 6;
const ROW_H = 40;
const BAR_H = 26;
const AXIS_H = 34;
const PAD = 24;
const MIN_K = 0.25;
const MAX_K = 12;
/** Rows of world event names under the year ruler, and the height of one. */
const EVENT_LANES = 3;
const EVENT_LANE_H = 16;
/** How much of a living person's bar fades out before today. */
const FADE_W = 36;
/** The side of a profile picture on a bar. */
const AVATAR = 20;
/** How faint people become who are not close to the selected person. */
const PALE = 0.25;

/** The paints of a fading bar: its fill, its fill when selected, its outline. */
type FadePart = "soft" | "strong" | "edge" | "edge-selected";
const fadeId = (part: FadePart, family: number | undefined) =>
  `banyan-fade-${part}-${family ?? "none"}`;
const FADES = [
  undefined,
  ...Array.from({ length: FAMILY_COLOR_COUNT }, (_, i) => i),
].flatMap((family) => {
  const colors: Record<FadePart, string> =
    family === undefined
      ? {
          soft: "[stop-color:var(--timeline-bar)]",
          strong: "[stop-color:var(--timeline-bar-selected)]",
          edge: "[stop-color:var(--timeline-bar-border)]",
          "edge-selected": "[stop-color:var(--primary)]",
        }
      : {
          soft: "[stop-color:var(--family-soft)]",
          strong: "[stop-color:var(--family-strong)]",
          edge: "[stop-color:var(--family)]",
          "edge-selected": "[stop-color:var(--family)]",
        };
  return (Object.keys(colors) as FadePart[]).map((part) => ({
    id: fadeId(part, family),
    family,
    color: colors[part],
  }));
});
const TICK_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200];

type View = { k: number; tx: number; ty: number };

const clampK = (k: number) => Math.min(MAX_K, Math.max(MIN_K, k));

/** Zoom horizontally by `factor`, keeping the year under `px` fixed. */
function zoomAt(v: View, factor: number, px: number): View {
  const k = clampK(v.k * factor);
  return { ...v, k, tx: px - (px - v.tx) * (k / v.k) };
}

export function TimelineChart({
  layout,
  relations,
  partnerships,
  selectedId,
  onSelect,
}: {
  layout: Layout;
  relations: Relations;
  partnerships: Partnership[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useT();
  const familyOf = useFamilyColors();
  const svgRef = useRef<SVGSVGElement>(null);
  const initial: View = {
    k: 1,
    tx: PAD - layout.minYear * PX_PER_YEAR,
    ty: 0,
  };
  const [view, setView] = useState<View>(initial);
  const [width, setWidth] = useState(1200);
  const locale = useLocale();
  // World events start hidden every time; the globe button shows them.
  const [showEvents, setShowEvents] = useState(false);
  const toggleEvents = () => setShowEvents(!showEvents);
  // Where the ruler ends and the bars begin.
  const top = AXIS_H + (showEvents ? EVENT_LANES * EVENT_LANE_H + 6 : 0);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, target: null as string | null, pinch: 0 });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(svg);
    // Registered by hand because React's wheel listener is passive and cannot
    // stop the page from scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const px = e.clientX - svg.getBoundingClientRect().left;
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const dx = e.shiftKey ? e.deltaY : e.deltaX;
        setView((v) => ({ ...v, tx: v.tx - dx }));
      } else {
        setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0015), px));
      }
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      svg.removeEventListener("wheel", onWheel);
    };
  }, []);

  const x = (year: number) => year * PX_PER_YEAR * view.k + view.tx;
  const rowTop = (row: number) => top + 12 + row * ROW_H + view.ty;
  const rowMid = (row: number) => rowTop(row) + BAR_H / 2;

  const pinchDistance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      const el = (e.target as Element).closest("[data-person]");
      gesture.current = {
        moved: 0,
        target: el?.getAttribute("data-person") ?? null,
        pinch: 0,
      };
    } else if (pointers.current.size === 2) {
      gesture.current.pinch = pinchDistance();
      gesture.current.moved = Infinity;
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current.moved += Math.abs(dx) + Math.abs(dy);
      setView((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }));
    } else if (pointers.current.size === 2) {
      const distance = pinchDistance();
      const factor = distance / (gesture.current.pinch || distance);
      gesture.current.pinch = distance;
      const [a, b] = [...pointers.current.values()];
      const left = e.currentTarget.getBoundingClientRect().left;
      setView((v) => zoomAt(v, factor, (a.x + b.x) / 2 - left));
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasOnly = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (wasOnly && e.type === "pointerup" && gesture.current.moved < 6) {
      onSelect(gesture.current.target);
    }
  };

  const step =
    TICK_STEPS.find((s) => s * PX_PER_YEAR * view.k >= 64) ??
    TICK_STEPS[TICK_STEPS.length - 1];
  const firstTick = Math.ceil(-view.tx / (PX_PER_YEAR * view.k) / step) * step;
  const lastYear = (width - view.tx) / (PX_PER_YEAR * view.k);
  const ticks: number[] = [];
  for (let y = firstTick; y <= lastYear && ticks.length < 200; y += step) {
    ticks.push(y);
  }

  const placed = showEvents
    ? placeEvents(
        WORLD_EVENTS,
        x,
        locale,
        // An event still going on ends at the line for today.
        layout.maxYear - 1,
        width,
        EVENT_LANES,
      )
    : [];

  // With someone selected, everyone but them and their closest relatives
  // (parents, partners, children) steps back.
  const near = selectedId
    ? new Set([
        selectedId,
        ...(relations.parents.get(selectedId) ?? []),
        ...(relations.partners.get(selectedId) ?? []),
        ...(relations.children.get(selectedId) ?? []),
      ])
    : null;
  const pale = (...ids: string[]) =>
    near && !ids.every((id) => near.has(id)) ? PALE : undefined;
  // A line stands out only when it leads to the selected person.
  const paleLine = (...ids: string[]) =>
    selectedId && !ids.includes(selectedId) ? PALE : undefined;

  const zoomButton = (
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
  ) => (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            aria-label={label}
            onClick={onClick}
            className="size-10"
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <svg
        ref={svgRef}
        role="group"
        aria-label={t.chartLabel}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <defs>
          {/*
            A living person's bar fades out before today: it has no end yet.
            The bar is painted with a gradient rather than masked, because a
            mask per bar made dragging slow. Every living bar ends at today,
            so one gradient per color serves them all.
          */}
          {FADES.map(({ id, family, color }) => (
            <linearGradient
              key={id}
              id={id}
              data-family={family}
              gradientUnits="userSpaceOnUse"
              x1={x(layout.maxYear) - FADE_W}
              x2={x(layout.maxYear)}
            >
              <stop offset="0" className={color} />
              <stop offset="1" className={color} stopOpacity="0" />
            </linearGradient>
          ))}
          {/* Rounds a profile picture, whatever its size. */}
          <clipPath id="banyan-round" clipPathUnits="objectBoundingBox">
            <circle cx="0.5" cy="0.5" r="0.5" />
          </clipPath>
          <clipPath id="banyan-body">
            <rect x="0" y={top} width="100%" height="100%" />
          </clipPath>
        </defs>

        {/* Year grid */}
        {ticks.map((year) => (
          <line
            key={year}
            x1={x(year)}
            x2={x(year)}
            y1={top}
            y2="100%"
            className="stroke-border"
            strokeWidth="1"
          />
        ))}

        <g clipPath="url(#banyan-body)">
          {/* World events: a dotted line where each one begins */}
          {placed.map(({ event, x1 }) => (
            <line
              key={event.id}
              data-event={event.id}
              x1={x1}
              x2={x1}
              y1={top}
              y2="100%"
              className={
                event.kind === "hardship"
                  ? "stroke-destructive/50"
                  : "stroke-primary/50"
              }
              strokeWidth="1.5"
              strokeDasharray="2 4"
            />
          ))}
          {/* Today */}
          <line
            x1={x(layout.maxYear)}
            x2={x(layout.maxYear)}
            y1={top}
            y2="100%"
            className="stroke-primary"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Parent to child connectors, drawn under the bars */}
          {layout.rows.map((child) => {
            const parents = (relations.parents.get(child.person.id) ?? [])
              .map((id) => layout.byId.get(id))
              .filter((r) => r !== undefined);
            if (parents.length === 0) return null;
            const cx = x(child.start);
            const rows = [...parents.map((p) => p.row), child.row];
            const active =
              selectedId === child.person.id ||
              parents.some((p) => p.person.id === selectedId);
            return (
              <g
                key={child.person.id}
                opacity={active ? undefined : paleLine()}
              >
                <line
                  x1={cx}
                  x2={cx}
                  y1={rowMid(Math.min(...rows))}
                  y2={rowMid(Math.max(...rows))}
                  className={active ? "stroke-primary" : "stroke-timeline-link"}
                  strokeWidth={active ? 2.5 : 1.5}
                />
              </g>
            );
          })}

          {/* Bars */}
          {layout.rows.map((r) => {
            const x0 = x(r.start);
            const w = Math.max(x(r.end) - x0, 6);
            const y = rowTop(r.row);
            const selected = selectedId === r.person.id;
            const estimated = r.startEstimated || r.endEstimated;
            const family = familyOf(r.person);
            const fades = r.person.living && w > FADE_W * 1.5;
            return (
              <g
                key={r.person.id}
                data-person={r.person.id}
                opacity={pale(r.person.id)}
                tabIndex={0}
                role="button"
                aria-label={`${[fullName(r.person), maidenOf(r.person) && `(${maidenOf(r.person)})`].filter(Boolean).join(" ")}, ${lifespan(r.person)}`}
                aria-pressed={selected}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(r.person.id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-foreground [&:focus-visible>rect]:stroke-2"
              >
                <rect
                  x={x0}
                  y={y}
                  width={w}
                  height={BAR_H}
                  rx="6"
                  data-family={family}
                  {...(fades
                    ? {
                        fill: `url(#${fadeId(selected ? "strong" : "soft", family)})`,
                        stroke: `url(#${fadeId(selected ? "edge-selected" : "edge", family)})`,
                      }
                    : {
                        className:
                          family === undefined
                            ? selected
                              ? "fill-timeline-bar-selected stroke-primary"
                              : "fill-timeline-bar stroke-timeline-bar-border"
                            : selected
                              ? "fill-family-strong stroke-family"
                              : "fill-family-soft stroke-family",
                      })}
                  strokeWidth={selected ? 2 : 1}
                  strokeDasharray={estimated ? "5 4" : undefined}
                />
              </g>
            );
          })}

          {/* A red dot on each end of a bar whose date is uncertain */}
          {layout.rows.flatMap((r) => {
            const x0 = x(r.start);
            const w = Math.max(x(r.end) - x0, 6);
            const ends = [
              (r.startEstimated || r.person.birth?.approx) && x0,
              (r.endEstimated || r.person.death?.approx) && x0 + w,
            ];
            return ends.map((cx, i) =>
              typeof cx === "number" ? (
                <circle
                  key={`${r.person.id}-${i}`}
                  opacity={pale(r.person.id)}
                  data-unsure={i === 0 ? "start" : "end"}
                  cx={cx}
                  cy={rowMid(r.row)}
                  r="4"
                  className="fill-destructive stroke-background"
                  strokeWidth="1.5"
                  pointerEvents="none"
                />
              ) : null,
            );
          })}

          {/* Dots where a child's line meets each parent and the child */}
          {layout.rows.flatMap((child) =>
            (relations.parents.get(child.person.id) ?? []).flatMap((id) => {
              const parent = layout.byId.get(id);
              if (!parent) return [];
              return (
                <circle
                  key={`${id}-${child.person.id}`}
                  opacity={paleLine(id, child.person.id)}
                  cx={x(child.start)}
                  cy={rowMid(parent.row)}
                  r="3.5"
                  className="fill-timeline-link stroke-background"
                  strokeWidth="1"
                  pointerEvents="none"
                />
              );
            }),
          )}

          {/* Partnerships: a double line between the two bars at the start year */}
          {partnerships.map((p) => {
            const a = layout.byId.get(p.a);
            const b = layout.byId.get(p.b);
            if (!a || !b) return null;
            const year = p.start?.year ?? Math.max(a.start, b.start) + 20;
            const px = x(year);
            const [top, bottom] = a.row < b.row ? [a, b] : [b, a];
            const y1 = rowTop(top.row) + BAR_H;
            const y2 = rowTop(bottom.row);
            // A partnership that is over is drawn dashed.
            const dash = p.ended ? "3 3" : undefined;
            return (
              <g key={p.id} pointerEvents="none" opacity={paleLine(p.a, p.b)}>
                <line
                  x1={px - 2}
                  x2={px - 2}
                  y1={y1}
                  y2={y2}
                  className="stroke-timeline-partner"
                  strokeWidth="1.5"
                  strokeDasharray={dash}
                />
                <line
                  x1={px + 2}
                  x2={px + 2}
                  y1={y1}
                  y2={y2}
                  className="stroke-timeline-partner"
                  strokeWidth="1.5"
                  strokeDasharray={dash}
                />
                <circle
                  cx={px}
                  cy={y1}
                  r="4"
                  className="fill-background stroke-timeline-partner"
                  strokeWidth="1.5"
                />
                <circle
                  cx={px}
                  cy={y2}
                  r="4"
                  className="fill-background stroke-timeline-partner"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {/* Names, drawn last so connectors never cover them */}
          {layout.rows.map((r) => {
            const x0 = x(r.start);
            const w = Math.max(x(r.end) - x0, 6);
            const y = rowTop(r.row);
            // Keep the name on screen while its bar is partly scrolled off.
            const labelX = Math.max(x0 + 10, Math.min(10, x0 + w - 60));
            // The selected bar's fill is too strong for the muted years.
            const selected = selectedId === r.person.id;
            const maiden = maidenOf(r.person);
            return (
              <g key={r.person.id} opacity={pale(r.person.id)}>
                {r.person.avatarUrl && (
                  <image
                    data-person={r.person.id}
                    href={r.person.avatarUrl}
                    x={labelX - 4}
                    y={y + (BAR_H - AVATAR) / 2}
                    width={AVATAR}
                    height={AVATAR}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath="url(#banyan-round)"
                    className="cursor-pointer"
                  />
                )}
                <text
                  data-person={r.person.id}
                  className="cursor-pointer fill-foreground stroke-background/70 [paint-order:stroke]"
                  x={labelX + (r.person.avatarUrl ? AVATAR + 2 : 0)}
                  y={y + BAR_H / 2}
                  dominantBaseline="central"
                  fontSize="13"
                  strokeWidth="3"
                >
                  <tspan fontWeight="600">{fullName(r.person)}</tspan>
                  {maiden && <tspan dx="4">({maiden})</tspan>}
                  <tspan
                    dx="8"
                    fontSize="11"
                    className={selected ? undefined : "fill-muted-foreground"}
                  >
                    {lifespan(r.person)}
                  </tspan>
                </text>
              </g>
            );
          })}
        </g>

        {/* Year ruler, fixed to the top */}
        <rect x="0" y="0" width="100%" height={top} className="fill-card" />
        <line x1="0" x2="100%" y1={top} y2={top} className="stroke-border" />
        {ticks.map((year) => (
          <text
            key={year}
            x={x(year) + 5}
            y={AXIS_H / 2}
            dominantBaseline="central"
            fontSize="12"
            className="fill-muted-foreground"
          >
            {year}
          </text>
        ))}
        {/* World event names, under the years */}
        {placed.map(({ event, x1, x2, lane, labelX }) =>
          lane === undefined ? null : (
            <g key={event.id} data-event-label={event.id}>
              <line
                x1={x1}
                x2={x1}
                y1={AXIS_H + lane * EVENT_LANE_H + 2}
                y2={top}
                className={
                  event.kind === "hardship"
                    ? "stroke-destructive/50"
                    : "stroke-primary/50"
                }
                strokeWidth="1.5"
              />
              {x2 > x1 && (
                // How long the event lasted, as a line under its name.
                <line
                  x1={x1}
                  x2={x2}
                  y1={AXIS_H + (lane + 1) * EVENT_LANE_H}
                  y2={AXIS_H + (lane + 1) * EVENT_LANE_H}
                  className={
                    event.kind === "hardship"
                      ? "stroke-destructive/50"
                      : "stroke-primary/50"
                  }
                  strokeWidth="1.5"
                />
              )}
              <text
                x={labelX}
                y={AXIS_H + lane * EVENT_LANE_H + EVENT_LANE_H / 2}
                dominantBaseline="central"
                fontSize="11"
                className={
                  event.kind === "hardship"
                    ? "fill-destructive"
                    : "fill-primary"
                }
              >
                {event.name[locale]}
                <title>
                  {event.to !== undefined
                    ? `${event.from}–${event.to}`
                    : event.ongoing
                      ? `${event.from}–`
                      : event.from}
                </title>
              </text>
            </g>
          ),
        )}
      </svg>

      <div className="absolute right-4 bottom-4 flex flex-col gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant={showEvents ? "secondary" : "outline"}
                size="icon-lg"
                aria-label={t.worldEvents}
                aria-pressed={showEvents}
                onClick={toggleEvents}
                className="size-10 shadow-sm"
              />
            }
          >
            <GlobeIcon />
          </TooltipTrigger>
          <TooltipContent side="left">
            {showEvents ? t.worldEventsHide : t.worldEventsShow}
          </TooltipContent>
        </Tooltip>
        <ButtonGroup
          orientation="vertical"
          className="rounded-lg bg-card shadow-sm"
        >
          {zoomButton(t.zoomIn, <PlusIcon />, () =>
            setView((v) => zoomAt(v, 1.4, width / 2)),
          )}
          {zoomButton(t.zoomOut, <MinusIcon />, () =>
            setView((v) => zoomAt(v, 1 / 1.4, width / 2)),
          )}
          {zoomButton(t.resetView, <RotateCcwIcon />, () => setView(initial))}
        </ButtonGroup>
      </div>
    </div>
  );
}
