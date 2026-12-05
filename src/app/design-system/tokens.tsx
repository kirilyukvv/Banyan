import { Eyebrow, Section } from "./section";
import { cn } from "@/lib/utils";

// Tailwind only generates classes it can read as whole strings, so every
// swatch names its utilities in full.
const surfaces = [
  {
    name: "background",
    on: "foreground",
    className: "bg-background text-foreground",
    use: "The page and the timeline canvas.",
  },
  {
    name: "card",
    on: "card-foreground",
    className: "bg-card text-card-foreground",
    use: "Panels: the app bar, the person card, list rows.",
  },
  {
    name: "popover",
    on: "popover-foreground",
    className: "bg-popover text-popover-foreground",
    use: "Menus, popovers, dialogs and toasts.",
  },
  {
    name: "primary",
    on: "primary-foreground",
    className: "bg-primary text-primary-foreground",
    use: "The one main action on a screen.",
  },
  {
    name: "secondary",
    on: "secondary-foreground",
    className: "bg-secondary text-secondary-foreground",
    use: "A second filled action beside the main one.",
  },
  {
    name: "muted",
    on: "muted-foreground",
    className: "bg-muted text-muted-foreground",
    use: "Quiet fills, and secondary text such as dates.",
  },
  {
    name: "accent",
    on: "accent-foreground",
    className: "bg-accent text-accent-foreground",
    use: "The hovered or focused row in a menu.",
  },
  {
    name: "destructive",
    on: "destructive",
    className: "bg-destructive/10 text-destructive",
    use: "Delete and remove, and error text.",
  },
];

const lines = [
  {
    name: "border",
    className: "border-border",
    use: "Dividers and outlines.",
  },
  {
    name: "input",
    className: "border-input",
    use: "The outline of a form control.",
  },
  {
    name: "ring",
    className: "border-ring",
    use: "The focus ring.",
  },
];

const charts = [
  { name: "chart-1", className: "bg-chart-1" },
  { name: "chart-2", className: "bg-chart-2" },
  { name: "chart-3", className: "bg-chart-3" },
  { name: "chart-4", className: "bg-chart-4" },
  { name: "chart-5", className: "bg-chart-5" },
];

function Swatch({
  name,
  detail,
  use,
  className,
}: {
  name: string;
  detail?: string;
  use?: string;
  className: string;
}) {
  return (
    <li className="flex flex-col gap-1.5">
      <div
        className={cn(
          "flex h-20 flex-col justify-between rounded-lg border p-3",
          className,
        )}
      >
        <span className="text-sm font-medium">{name}</span>
        {detail && <span className="text-xs">{detail}</span>}
      </div>
      {use && <p className="text-xs text-muted-foreground">{use}</p>}
    </li>
  );
}

export function Colors() {
  return (
    <Section
      id="colors"
      title="Colors"
      description={
        <>
          Colors are named for what they do, never for how they look. Each
          surface comes with the text color that goes on it. Use them as
          Tailwind utilities, such as <code>bg-card</code> or{" "}
          <code>text-muted-foreground</code>, and never write a hex value in a
          component.
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Eyebrow>Surfaces and their text</Eyebrow>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
          {surfaces.map((s) => (
            <Swatch
              key={s.name}
              name={s.name}
              detail={`Aa ${s.on}`}
              use={s.use}
              className={s.className}
            />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-3">
        <Eyebrow>Lines</Eyebrow>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
          {lines.map((l) => (
            <Swatch
              key={l.name}
              name={l.name}
              use={l.use}
              className={cn("border-2 bg-background", l.className)}
            />
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-3">
        <Eyebrow>Data series</Eyebrow>
        <ul className="grid grid-cols-5 gap-3">
          {charts.map((c) => (
            <li key={c.name} className="flex flex-col gap-1.5">
              <div className={cn("h-12 rounded-lg", c.className)} />
              <span className="text-xs text-muted-foreground">{c.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

const typeScale = [
  {
    role: "Page title",
    classes: "font-heading text-2xl font-semibold tracking-tight",
    sample: "Family timeline · Семейная хронология",
  },
  {
    role: "Panel title",
    classes: "font-heading text-lg font-semibold leading-snug",
    sample: "Elena Mikhailovna Orlova · Елена Михайловна Орлова",
  },
  {
    role: "Body",
    classes: "text-sm",
    sample: "Born in 1926 in Saratov. Taught mathematics for forty years.",
  },
  {
    role: "Row title",
    classes: "text-sm font-medium",
    sample: "Nikolai Ivanovich Orlov",
  },
  {
    role: "Secondary",
    classes: "text-sm text-muted-foreground",
    sample: "née Kuznetsova · урожд. Кузнецова",
  },
  {
    role: "Group label",
    classes: "text-xs font-medium tracking-wide text-muted-foreground uppercase",
    sample: "Parents · Родители",
  },
  {
    role: "Dates",
    classes: "text-xs text-muted-foreground tabular-nums",
    sample: "1926 – 2001 · ~1895 – 1943",
  },
];

export function Typography() {
  return (
    <Section
      id="typography"
      title="Typography"
      description={
        <>
          One family, Montserrat, in Latin and Cyrillic, for headings and text
          alike. Sizes stay small and steady: <code>text-sm</code> is the
          default, weight 500 marks a title in a row and 600 a heading. Years
          use <code>tabular-nums</code> so columns of dates line up.
        </>
      }
    >
      <dl className="flex flex-col divide-y rounded-xl border bg-card text-card-foreground">
        {typeScale.map((t) => (
          <div
            key={t.role}
            className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-6"
          >
            <dt className="w-28 shrink-0 text-sm text-muted-foreground">
              {t.role}
            </dt>
            <dd className="flex min-w-0 flex-col gap-1">
              <span className={t.classes}>{t.sample}</span>
              <code className="text-xs text-muted-foreground">{t.classes}</code>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

const radii = [
  { name: "rounded-sm", className: "rounded-sm", use: "Key caps" },
  { name: "rounded-md", className: "rounded-md", use: "Menu rows, tooltips" },
  { name: "rounded-lg", className: "rounded-lg", use: "Buttons, inputs, rows" },
  { name: "rounded-xl", className: "rounded-xl", use: "Cards, dialogs" },
  { name: "rounded-4xl", className: "rounded-4xl", use: "Badges" },
  { name: "rounded-full", className: "rounded-full", use: "Avatars" },
];

export function Radius() {
  return (
    <Section
      id="radius"
      title="Radius"
      description={
        <>
          Corners are small. Every step is worked out from one value,{" "}
          <code>--radius</code> (0.45rem), so changing it reshapes the whole
          interface at once.
        </>
      }
    >
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {radii.map((r) => (
          <li key={r.name} className="flex flex-col gap-1.5">
            <div
              className={cn("h-16 border-2 border-ring bg-muted", r.className)}
            />
            <code className="text-xs">{r.name}</code>
            <span className="text-xs text-muted-foreground">{r.use}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const marks = [
  {
    token: "timeline-bar",
    className: "bg-timeline-bar",
    use: "A person's life, with timeline-bar-border around it.",
  },
  {
    token: "timeline-bar-selected",
    className: "bg-timeline-bar-selected",
    use: "The person whose card is open.",
  },
  {
    token: "timeline-bar-border",
    className: "bg-timeline-bar-border",
    use: "A bar's outline. Dashed when the dates are estimated.",
  },
  {
    token: "primary",
    className: "bg-primary",
    use: "Selection, a selected person's links, and today.",
  },
  {
    token: "timeline-link",
    className: "bg-timeline-link",
    use: "The line from parents down to a child.",
  },
  {
    token: "timeline-partner",
    className: "bg-timeline-partner",
    use: "The double line that joins two partners.",
  },
];

export function TimelineMarks() {
  return (
    <Section
      id="timeline"
      title="Timeline"
      description={
        <>
          The chart adds five colors to the shared ones. They are mixed from{" "}
          <code>primary</code>, <code>background</code> and{" "}
          <code>muted-foreground</code>, so they follow the theme. In SVG use
          them as <code>fill-timeline-bar</code> or{" "}
          <code>stroke-timeline-link</code>.
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <svg
          viewBox="0 0 440 188"
          role="img"
          aria-label="A sample of the timeline: three people as bars, a parent link, a partnership and the line for today."
          className="w-full rounded-xl border bg-background"
        >
          {[80, 200, 320].map((x) => (
            <line
              key={x}
              x1={x}
              x2={x}
              y1="0"
              y2="188"
              className="stroke-border"
            />
          ))}
          <line
            x1="392"
            x2="392"
            y1="0"
            y2="188"
            className="stroke-primary"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          {/* Parent link, drawn under the bars */}
          <line
            x1="226"
            x2="226"
            y1="37"
            y2="151"
            className="stroke-timeline-link"
            strokeWidth="1.5"
          />
          <rect
            x="24"
            y="24"
            width="250"
            height="26"
            rx="6"
            className="fill-timeline-bar stroke-timeline-bar-border"
          />
          <rect
            x="56"
            y="81"
            width="300"
            height="26"
            rx="6"
            className="fill-timeline-bar-selected stroke-primary"
            strokeWidth="2"
          />
          <rect
            x="226"
            y="138"
            width="166"
            height="26"
            rx="6"
            className="fill-timeline-bar stroke-timeline-bar-border"
            strokeDasharray="5 4"
          />
          {[37, 94].map((y) => (
            <circle
              key={y}
              cx="226"
              cy={y}
              r="3.5"
              className="fill-timeline-link stroke-background"
            />
          ))}
          {/* Partnership */}
          {[118, 122].map((x) => (
            <line
              key={x}
              x1={x}
              x2={x}
              y1="50"
              y2="81"
              className="stroke-timeline-partner"
              strokeWidth="1.5"
            />
          ))}
          {[50, 81].map((y) => (
            <circle
              key={y}
              cx="120"
              cy={y}
              r="4"
              className="fill-background stroke-timeline-partner"
              strokeWidth="1.5"
            />
          ))}
          {[
            { x: 34, y: 37, name: "A person", years: "1899 – 1978" },
            { x: 66, y: 94, name: "Selected", years: "1903 – 1990" },
            { x: 236, y: 151, name: "Estimated", years: "~1925 – living" },
          ].map((l) => (
            <text
              key={l.name}
              x={l.x}
              y={l.y}
              dominantBaseline="central"
              fontSize="13"
              strokeWidth="3"
              className="fill-foreground stroke-background/70 [paint-order:stroke]"
            >
              <tspan fontWeight="600">{l.name}</tspan>
              <tspan
                dx="8"
                fontSize="11"
                className={
                  l.name === "Selected" ? undefined : "fill-muted-foreground"
                }
              >
                {l.years}
              </tspan>
            </text>
          ))}
        </svg>
        <dl className="flex flex-col gap-3">
          {marks.map((m) => (
            <div key={m.token} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 size-4 shrink-0 rounded-sm border",
                  m.className,
                )}
              />
              <div className="text-sm">
                <dt>
                  <code>{m.token}</code>
                </dt>
                <dd className="text-muted-foreground">{m.use}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
