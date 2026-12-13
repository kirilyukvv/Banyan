"use client";

import { GlobeIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFamilyColors } from "./FamilyColors";
import { HelpHint } from "./HelpHint";
import { STATUS_VISUALS, StatusMark } from "./StatusMark";
import { TimelineSearch } from "./TimelineSearch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { WORLD_EVENTS, placeEvents } from "@/lib/events";
import { FAMILY_COLOR_COUNT } from "@/lib/families";
import { statusHintKey, statusName } from "@/lib/help";
import {
  fill as fillText,
  lifespan,
  maidenOf,
  fullName,
  useLocale,
  useT,
} from "@/lib/i18n";
import type { Layout, Relations } from "@/lib/layout";
import {
  ALL_STATUSES,
  linkKey,
  personSummaries,
  statusOf,
  summaryCounts,
  summaryHasStatus,
} from "@/lib/reliability";
import type { Partnership, Status, TreeData } from "@/lib/types";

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
const fadeId = (part: FadePart, family: number | string | undefined) =>
  `banyan-fade-${part}-${family ?? "none"}`;

/** The token a bar takes its color from in the reliability mode. */
const BAR_TOKEN: Record<Status, string> = {
  corroborated: "var(--reliability-strong)",
  "single-source": "var(--reliability-medium)",
  "family-testimony": "var(--reliability-weak)",
  unassessed: "var(--muted-foreground)",
  hypothesis: "var(--muted-foreground)",
  unresolved: "var(--muted-foreground)",
  contradicted: "var(--muted-foreground)",
};
/** The statuses a person's summary can take: the scale, not the attention marks. */
const BAR_STATUSES: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
  "unassessed",
];
const STATUS_BAR_CLASS = {
  soft: "fill-[color-mix(in_oklab,var(--bar)_22%,var(--background))] stroke-(--bar)",
  strong:
    "fill-[color-mix(in_oklab,var(--bar)_45%,var(--background))] stroke-primary",
};
const statusFadeKey = (status: Status) => `status-${status}`;

const FADES = [
  undefined,
  ...Array.from({ length: FAMILY_COLOR_COUNT }, (_, i) => i),
  ...BAR_STATUSES.map(statusFadeKey),
].flatMap((family) => {
  const colors: Record<FadePart, string> =
    typeof family === "string"
      ? {
          soft: "[stop-color:color-mix(in_oklab,var(--bar)_22%,var(--background))]",
          strong:
            "[stop-color:color-mix(in_oklab,var(--bar)_45%,var(--background))]",
          edge: "[stop-color:var(--bar)]",
          "edge-selected": "[stop-color:var(--primary)]",
        }
      : family === undefined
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
  const bar =
    typeof family === "string"
      ? BAR_TOKEN[family.slice("status-".length) as Status]
      : undefined;
  return (Object.keys(colors) as FadePart[]).map((part) => ({
    id: fadeId(part, family),
    family,
    bar,
    color: colors[part],
  }));
});

type ColorMode = "families" | "reliability";
const MODE_EVENT = "banyan:timeline-color";
const modeKey = (treeId: string) => `banyan.timelineColor.${treeId}`;
// Where the choice lives when storage is blocked.
const sessionModes = new Map<string, ColorMode>();

function readMode(treeId: string): ColorMode {
  try {
    const saved = window.localStorage.getItem(modeKey(treeId));
    if (saved === "families" || saved === "reliability") return saved;
  } catch {
    // Storage can be blocked; fall back to the choice of this visit.
  }
  return sessionModes.get(treeId) ?? "families";
}

function subscribeMode(onChange: () => void) {
  window.addEventListener(MODE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(MODE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The color mode of one tree, remembered between visits. */
function useColorMode(treeId: string): [ColorMode, (mode: ColorMode) => void] {
  const mode = useSyncExternalStore(
    subscribeMode,
    () => readMode(treeId),
    () => "families" as ColorMode,
  );
  const setMode = (next: ColorMode) => {
    sessionModes.set(treeId, next);
    try {
      window.localStorage.setItem(modeKey(treeId), next);
    } catch {
      // Kept for this visit only.
    }
    window.dispatchEvent(new Event(MODE_EVENT));
  };
  return [mode, setMode];
}

/** A hypothesis link is drawn this far right of the child's solid line. */
const HYPOTHESIS_SHIFT = 5;
/** Side of a status mark drawn on the chart. */
const MARK = 14;
const MARK_GAP = 2;
/** Marks on a link or partnership that the plain mode shows too. */
const ALWAYS_MARKED: Status[] = ["hypothesis", "unresolved", "contradicted"];
/** Marks the reliability mode adds to a link or partnership. */
const SCALE_MARKED: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
];

/** A status mark inside the chart; hovering it names the status. */
function SvgMark({
  status,
  x,
  y,
  person,
  halo = false,
  title,
  opacity,
}: {
  status: Status;
  /** Center of the mark. */
  x: number;
  y: number;
  /** Makes a click on the mark select this person, like a click on the bar. */
  person?: string;
  /** A disc under the mark, where it sits over lines. */
  halo?: boolean;
  title: string;
  opacity?: number;
}) {
  const { icon: Icon, className } = STATUS_VISUALS[status];
  return (
    <g
      data-status={status}
      data-person={person}
      opacity={opacity}
      pointerEvents="all"
    >
      <title>{title}</title>
      {halo && (
        <circle
          cx={x}
          cy={y}
          r={MARK / 2 + 2}
          className="fill-background stroke-border"
          strokeWidth="1"
        />
      )}
      <Icon
        x={x - MARK / 2}
        y={y - MARK / 2}
        width={MARK}
        height={MARK}
        className={className}
        aria-hidden="true"
      />
    </g>
  );
}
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
  tree,
  treeId,
  selectedId,
  onSelect,
}: {
  layout: Layout;
  relations: Relations;
  partnerships: Partnership[];
  /** Carries the statuses of facts and links. */
  tree: TreeData;
  /** Keys the remembered color mode. */
  treeId: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useT();
  const [mode, setMode] = useColorMode(treeId);
  const reliability = mode === "reliability";
  const [chosenStatus, setChosenStatus] = useState<Status | null>(null);
  // The filter belongs to the reliability mode, and goes with it.
  const statusFilter = reliability ? chosenStatus : null;
  const summaries = personSummaries(tree);
  const counts = summaryCounts(tree);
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

  // The person chosen in the search field. They stay in the field after the
  // selection moves on, until the field is cleared.
  const [searched, setSearched] = useState<string | null>(null);
  const searchedId = searched && layout.byId.has(searched) ? searched : null;
  const glide = useRef(0);
  const stopGlide = () => cancelAnimationFrame(glide.current);
  useEffect(() => stopGlide, []);

  /**
   * Moves the chart so that a person's bar is in the middle of it, both ways,
   * at the current zoom. The size of the chart is read on every frame,
   * because the person card opening beside it makes it narrower.
   */
  const focusOn = (id: string) => {
    const row = layout.byId.get(id);
    const svg = svgRef.current;
    if (!row || !svg) return;
    stopGlide();
    const from = view;
    const target = () => {
      const { width: w, height: h } = svg.getBoundingClientRect();
      const barW = Math.max((row.end - row.start) * PX_PER_YEAR * from.k, 6);
      // A bar wider than the chart starts near its left edge instead.
      const left = barW < w - 2 * PAD ? (w - barW) / 2 : PAD * 2;
      const tx = left - row.start * PX_PER_YEAR * from.k;
      const mid = top + 12 + row.row * ROW_H + BAR_H / 2;
      const ty = (top + h) / 2 - mid;
      return { k: from.k, tx, ty };
    };
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const start = performance.now();
    const DURATION = reduced ? 0 : 400;
    const frame = (now: number) => {
      const p = DURATION ? Math.min((now - start) / DURATION, 1) : 1;
      const ease = 1 - (1 - p) ** 3;
      const to = target();
      setView({
        k: from.k,
        tx: from.tx + (to.tx - from.tx) * ease,
        ty: from.ty + (to.ty - from.ty) * ease,
      });
      if (p < 1) glide.current = requestAnimationFrame(frame);
    };
    glide.current = requestAnimationFrame(frame);
  };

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
      cancelAnimationFrame(glide.current);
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
    stopGlide();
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
  // With a status chosen in the legend, only the people who have it stay.
  const hasChosen = (id: string) => {
    const summary = summaries.get(id);
    return (
      !!summary && !!statusFilter && summaryHasStatus(summary, statusFilter)
    );
  };
  const filteredOut = (ids: string[]) =>
    !!statusFilter && !ids.every(hasChosen);
  const pale = (...ids: string[]) =>
    (near && !ids.every((id) => near.has(id))) || filteredOut(ids)
      ? PALE
      : undefined;
  // A line stands out only when it leads to the selected person.
  const paleLine = (...ids: string[]) =>
    (selectedId && !ids.includes(selectedId)) || filteredOut(ids)
      ? PALE
      : undefined;

  const names = (statuses: Status[]) =>
    statuses.map((s) => statusName(s, locale)).join(", ");
  /** Statuses drawn before a person's name on the chart. */
  const marksOf = (id: string): Status[] => {
    const summary = summaries.get(id);
    if (!summary) return [];
    return [...(reliability ? [summary.status] : []), ...summary.attention];
  };
  /** The mark a link or partnership gets, if any, for its status. */
  const marked = (status: Status) =>
    ALWAYS_MARKED.includes(status) ||
    (reliability && SCALE_MARKED.includes(status));
  const hypothesisParents = (childId: string) =>
    tree.parentLinks
      .filter(
        (l) =>
          l.childId === childId &&
          relations.hypothesisLinks.has(linkKey(l.childId, l.parentId)),
      )
      .map((l) => l.parentId);
  const linkStatus = (childId: string, parentId: string) =>
    statusOf(tree, { link: { childId, parentId } }, "link");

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
            onClick={() => {
              stopGlide();
              onClick();
            }}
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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-3 py-2">
        <TimelineSearch
          people={tree.people}
          value={searchedId}
          onChoose={(id) => {
            setSearched(id);
            onSelect(id);
            focusOn(id);
          }}
          onClear={() => {
            if (searchedId && selectedId === searchedId) onSelect(null);
            setSearched(null);
          }}
        />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t.colorBy}</span>
          <ToggleGroup
            aria-label={t.colorBy}
            variant="outline"
            size="sm"
            value={[mode]}
            onValueChange={(value) => {
              if (value[0]) setMode(value[0] as ColorMode);
            }}
          >
            <ToggleGroupItem value="families">
              {t.colorFamilies}
            </ToggleGroupItem>
            <ToggleGroupItem value="reliability">
              {t.colorReliability}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        {reliability && (
          <div
            role="group"
            aria-label={t.statusLegend}
            className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible"
          >
            {ALL_STATUSES.map((status) => {
              const active = statusFilter === status;
              const name = statusName(status, locale);
              return (
                <span
                  key={status}
                  className="inline-flex shrink-0 items-center"
                >
                  <Toggle
                    size="sm"
                    variant="outline"
                    pressed={active}
                    disabled={counts[status] === 0 && !active}
                    onPressedChange={(pressed) =>
                      setChosenStatus(pressed ? status : null)
                    }
                    aria-label={fillText(t.statusLegendItem, {
                      name,
                      n: String(counts[status]),
                    })}
                    data-legend={status}
                  >
                    <StatusMark status={status} size="sm" showLabel />
                    <Badge variant="secondary">{counts[status]}</Badge>
                  </Toggle>
                  <HelpHint hintKey={statusHintKey(status)} />
                </span>
              );
            })}
          </div>
        )}
      </div>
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
            {FADES.map(({ id, family, bar, color }) => (
              <linearGradient
                key={id}
                id={id}
                data-family={typeof family === "number" ? family : undefined}
                style={
                  bar ? ({ "--bar": bar } as React.CSSProperties) : undefined
                }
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
              // Parents who are only a hypothesis: a dotted line of their own.
              const guesses = hypothesisParents(child.person.id)
                .map((id) => layout.byId.get(id))
                .filter((r) => r !== undefined);
              if (parents.length === 0 && guesses.length === 0) return null;
              const cx = x(child.start);
              const rows = [...parents.map((p) => p.row), child.row];
              const active =
                selectedId === child.person.id ||
                parents.some((p) => p.person.id === selectedId);
              return (
                <g
                  key={child.person.id}
                  opacity={active ? undefined : paleLine(child.person.id)}
                >
                  {parents.length > 0 && (
                    <line
                      x1={cx}
                      x2={cx}
                      y1={rowMid(Math.min(...rows))}
                      y2={rowMid(Math.max(...rows))}
                      className={
                        active ? "stroke-primary" : "stroke-timeline-link"
                      }
                      strokeWidth={active ? 2.5 : 1.5}
                    />
                  )}
                  {/* A link the sources contradict, over the shared line */}
                  {parents
                    .filter(
                      (p) =>
                        linkStatus(child.person.id, p.person.id) ===
                        "contradicted",
                    )
                    .map((p) => (
                      <line
                        key={p.person.id}
                        data-link-status="contradicted"
                        x1={cx}
                        x2={cx}
                        y1={rowMid(p.row)}
                        y2={rowMid(child.row)}
                        className="stroke-destructive"
                        strokeWidth={active ? 2.5 : 1.5}
                      />
                    ))}
                  {guesses.map((p) => {
                    const lineActive =
                      selectedId === child.person.id ||
                      selectedId === p.person.id;
                    return (
                      <line
                        key={p.person.id}
                        data-link-status="hypothesis"
                        x1={cx + HYPOTHESIS_SHIFT}
                        x2={cx + HYPOTHESIS_SHIFT}
                        y1={rowMid(p.row)}
                        y2={rowMid(child.row)}
                        opacity={
                          lineActive ? undefined : paleLine(child.person.id)
                        }
                        className={
                          lineActive ? "stroke-primary" : "stroke-timeline-link"
                        }
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray="0.1 5"
                      />
                    );
                  })}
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
              const summary = summaries.get(r.person.id);
              const family = reliability ? undefined : familyOf(r.person);
              // In the reliability mode the bar is filled by the person's status.
              const barStatus = reliability
                ? (summary?.status ?? "unassessed")
                : undefined;
              const paint =
                barStatus !== undefined
                  ? statusFadeKey(
                      BAR_STATUSES.includes(barStatus)
                        ? barStatus
                        : "unassessed",
                    )
                  : family;
              const fades = r.person.living && w > FADE_W * 1.5;
              const marks = marksOf(r.person.id);
              return (
                <g
                  key={r.person.id}
                  data-person={r.person.id}
                  opacity={pale(r.person.id)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${[fullName(r.person), maidenOf(r.person) && `(${maidenOf(r.person)})`].filter(Boolean).join(" ")}, ${lifespan(r.person)}${marks.length > 0 ? `, ${fillText(t.personMarksLabel, { names: names(marks) })}` : ""}`}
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
                    data-status={barStatus}
                    style={
                      barStatus
                        ? ({
                            "--bar": BAR_TOKEN[barStatus],
                          } as React.CSSProperties)
                        : undefined
                    }
                    {...(fades
                      ? {
                          fill: `url(#${fadeId(selected ? "strong" : "soft", paint)})`,
                          stroke: `url(#${fadeId(selected ? "edge-selected" : "edge", paint)})`,
                        }
                      : {
                          className:
                            barStatus !== undefined
                              ? STATUS_BAR_CLASS[selected ? "strong" : "soft"]
                              : family === undefined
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
            {layout.rows.flatMap((child) => {
              const solid = relations.parents.get(child.person.id) ?? [];
              const guesses = hypothesisParents(child.person.id);
              return [...solid, ...guesses].flatMap((id) => {
                const parent = layout.byId.get(id);
                if (!parent) return [];
                const guess = guesses.includes(id);
                return (
                  <circle
                    key={`${id}-${child.person.id}`}
                    opacity={paleLine(id, child.person.id)}
                    cx={x(child.start) + (guess ? HYPOTHESIS_SHIFT : 0)}
                    cy={rowMid(parent.row)}
                    r="3.5"
                    className={
                      guess
                        ? "fill-background stroke-timeline-link"
                        : "fill-timeline-link stroke-background"
                    }
                    strokeWidth="1"
                    pointerEvents="none"
                  />
                );
              });
            })}

            {/* Statuses of the links, at the child's bar */}
            {layout.rows.flatMap((child) => {
              const links = [
                ...(relations.parents.get(child.person.id) ?? []),
                ...hypothesisParents(child.person.id),
              ].filter((id) => layout.byId.has(id));
              const byStatus = new Map<Status, string[]>();
              for (const id of links) {
                const status = linkStatus(child.person.id, id);
                if (!marked(status)) continue;
                byStatus.set(status, [...(byStatus.get(status) ?? []), id]);
              }
              return [...byStatus].map(([status, ids], i) => (
                <SvgMark
                  key={`${child.person.id}-${status}`}
                  status={status}
                  halo
                  x={x(child.start) - MARK - 4 - i * (MARK + MARK_GAP + 4)}
                  y={rowMid(child.row)}
                  opacity={paleLine(child.person.id, ...ids)}
                  title={fillText(t.linkStatusLabel, {
                    name: statusName(status, locale),
                  })}
                />
              ));
            })}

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
              const status = statusOf(tree, { partnership: p.id }, "link");
              // A hypothesis is dotted; an ended one stays dashed.
              const dash = p.ended
                ? "3 3"
                : status === "hypothesis"
                  ? "0.1 4"
                  : undefined;
              const lineClass =
                status === "contradicted"
                  ? "stroke-destructive"
                  : "stroke-timeline-partner";
              return (
                <g
                  key={p.id}
                  data-partnership-status={status}
                  pointerEvents="none"
                  opacity={paleLine(p.a, p.b)}
                >
                  <line
                    x1={px - 2}
                    x2={px - 2}
                    y1={y1}
                    y2={y2}
                    className={lineClass}
                    strokeLinecap={
                      status === "hypothesis" ? "round" : undefined
                    }
                    strokeWidth="1.5"
                    strokeDasharray={dash}
                  />
                  <line
                    x1={px + 2}
                    x2={px + 2}
                    y1={y1}
                    y2={y2}
                    className={lineClass}
                    strokeLinecap={
                      status === "hypothesis" ? "round" : undefined
                    }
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
                  {marked(status) && (
                    <SvgMark
                      status={status}
                      halo
                      x={px}
                      y={(y1 + y2) / 2}
                      title={fillText(t.partnershipStatusLabel, {
                        name: statusName(status, locale),
                      })}
                    />
                  )}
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
              // Status marks come first, before the picture and the name.
              const marks = marksOf(r.person.id);
              const marksW = marks.length * (MARK + MARK_GAP);
              return (
                <g key={r.person.id} opacity={pale(r.person.id)}>
                  {marks.map((status, i) => (
                    <SvgMark
                      key={status}
                      status={status}
                      person={r.person.id}
                      x={labelX - 4 + MARK / 2 + i * (MARK + MARK_GAP)}
                      y={y + BAR_H / 2}
                      title={statusName(status, locale)}
                    />
                  ))}
                  {r.person.avatarUrl && (
                    <image
                      data-person={r.person.id}
                      href={r.person.avatarUrl}
                      x={labelX - 4 + marksW}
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
                    x={
                      labelX +
                      (marksW > 0 ? marksW - 2 : 0) +
                      (r.person.avatarUrl ? AVATAR + 2 : 0)
                    }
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
    </div>
  );
}
