---
version: alpha
name: Banyan
description: >-
  A calm, compact interface for a family tree on a timeline: leaf green on
  olive-tinted grays, one typeface, small corners, borders instead of shadows.
  Built on shadcn components with the "Nature" preset from shadcn.io.

# Hex values are the sRGB equivalents of the OKLCH tokens in
# src/app/globals.css, which is the source of truth. Names ending in -dark are
# the same token in the dark theme.
colors:
  background: "#ffffff"
  foreground: "#0c0c09"
  card: "#ffffff"
  card-foreground: "#0c0c09"
  popover: "#ffffff"
  popover-foreground: "#0c0c09"
  primary: "#008236"
  primary-foreground: "#f0fdf4"
  secondary: "#f4f4f5"
  secondary-foreground: "#18181b"
  muted: "#f4f4f0"
  muted-foreground: "#656550"
  accent: "#f4f4f0"
  accent-foreground: "#1d1d16"
  destructive: "#c10007"
  border: "#e8e8e3"
  input: "#e8e8e3"
  ring: "#91917e"
  chart-1: "#7bf1a8"
  chart-2: "#00c950"
  chart-3: "#00a63e"
  chart-4: "#008236"
  chart-5: "#016630"
  timeline-bar: "#dbebde"
  timeline-bar-selected: "#bcd9c1"
  timeline-bar-border: "#55a167"
  timeline-link: "#7a7a68"
  timeline-partner: "#ad5b33"
  reliability-strong: "#005e26"
  reliability-medium: "#137738"
  reliability-weak: "#448c56"
  background-dark: "#0c0c09"
  foreground-dark: "#fbfbf9"
  card-dark: "#1d1d16"
  card-foreground-dark: "#fbfbf9"
  popover-dark: "#1d1d16"
  popover-foreground-dark: "#fbfbf9"
  primary-dark: "#00c950"
  primary-foreground-dark: "#032e15"
  secondary-dark: "#27272a"
  secondary-foreground-dark: "#fafafa"
  muted-dark: "#2b2b22"
  muted-foreground-dark: "#abab9c"
  accent-dark: "#2b2b22"
  accent-foreground-dark: "#fbfbf9"
  destructive-dark: "#ff8081"
  border-dark: "#ffffff1a"
  input-dark: "#ffffff26"
  ring-dark: "#7c7c67"
  timeline-bar-dark: "#17341b"
  timeline-bar-selected-dark: "#194f25"
  timeline-bar-border-dark: "#117633"
  timeline-link-dark: "#909083"
  timeline-partner-dark: "#dc9064"
  reliability-strong-dark: "#73f094"
  reliability-medium-dark: "#5fd37f"
  reliability-weak-dark: "#5cb572"

typography:
  page-title:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: -0.025em
  panel-title:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
  row-title:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.375
  group-label:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: 0.025em
  caption:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33

rounded:
  sm: 4.3px
  md: 5.8px
  lg: 7.2px
  xl: 10px
  2xl: 13px
  4xl: 18.7px
  full: 9999px

spacing:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  2xl: 24px
  3xl: 48px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.row-title}"
    rounded: "{rounded.lg}"
    height: 32px
    padding: 0 10px
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.row-title}"
    rounded: "{rounded.lg}"
    height: 32px
    padding: 0 10px
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: 32px
    padding: 4px 10px
  person-row:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-foreground}"
    typography: "{typography.row-title}"
    rounded: "{rounded.lg}"
    padding: 10px 12px
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: 16px
  badge:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.caption}"
    rounded: "{rounded.4xl}"
    height: 20px
    padding: 2px 8px
  timeline-bar:
    backgroundColor: "{colors.timeline-bar}"
    textColor: "{colors.foreground}"
    rounded: 6px
    height: 26px
  timeline-bar-selected:
    backgroundColor: "{colors.timeline-bar-selected}"
    textColor: "{colors.foreground}"
    rounded: 6px
    height: 26px
---

# Banyan design system

This file holds the rules. The live reference at `/design-system` (run the app
and open it) shows every token and component drawn with the real code, in
light and dark. Read this before writing or changing interface code.

## Overview

Banyan shows a family on a timeline, so the interface stays out of the way of
the data. It is compact and quiet: white and near-black with olive-tinted
grays, and one leaf green that marks the main action and the current
selection. Corners are small. Panels are separated by one-pixel borders, not
shadows. There is one typeface.

The interface works in English and Russian, on a desktop and on a phone, in
light and dark. Every rule below has to hold in all of those.

## Where it comes from

The system follows [shadcn.io](https://www.shadcn.io/ui) and its open
documentation:

- **Theme.** The "Nature" preset from shadcn.io's themes (preset code
  `b2oF06lUG`: the Nova style, green on olive, Montserrat). It was installed
  with `npx shadcn@latest init --preset b2oF06lUG --base base`.
- **Components.** shadcn components built on [Base UI](https://base-ui.com),
  which is shadcn.io's default library. They are plain files in
  `src/components/ui` that this project owns and may edit. They were installed
  from the open shadcn/ui registry, because shadcn.io's own registry needs an
  account token. Both use the same CLI and the same tokens, so a component from
  shadcn.io can replace one of these later: its
  [installation guide](https://www.shadcn.io/ui/installation) shows how to
  register it with a `SHADCNIO_TOKEN`.
- **This file.** It uses the DESIGN.md format that shadcn.io publishes design
  systems in: tokens in the front matter, rules in the text.

Four values differ from the preset, each to reach a contrast level the preset
misses. They are commented in `src/app/globals.css`:

| Token | Theme | Change | Reason |
| --- | --- | --- | --- |
| `muted-foreground` | light | darker | Small secondary text now reaches 4.5:1 on white, on `muted` and on a timeline bar. |
| `primary`, `primary-foreground` | dark | the preset's brighter green, with dark text on it | The preset's deep green is too dim for links, outlines and chart lines on a dark surface. |
| `destructive` | both | darker in light, lighter in dark | Destructive buttons put this color on its own tint, which needs the extra contrast. |
| `ring` | light | darker | A focus outline now reaches 3:1 against the page. |

## Colors

Colors are named for what they do. Use them as Tailwind utilities
(`bg-card`, `text-muted-foreground`, `border-border`, `fill-timeline-bar`).
Never write a hex, `rgb()` or `oklch()` value in a component, and never use
Tailwind's palette classes such as `bg-green-600`: they ignore the theme.

Each surface has a matching text color. Use them as a pair.

| Surface | Text on it | Use |
| --- | --- | --- |
| `background` | `foreground` | The page and the timeline canvas. |
| `card` | `card-foreground` | Panels: the app bar, the person card, list rows. |
| `popover` | `popover-foreground` | Menus, popovers, dialogs, toasts. |
| `primary` | `primary-foreground` | The one main action on a screen. |
| `secondary` | `secondary-foreground` | A second filled action beside the main one. |
| `muted` | `muted-foreground` | Quiet fills such as a notice strip or a pressed toggle. |
| `accent` | `accent-foreground` | The hovered or focused row in a menu. |

Other tokens:

- `muted-foreground` is also the color of secondary text on `background` and
  `card`: dates, hints, group labels, placeholders.
- `primary` as text or a line marks selection: the open person's row, the
  selected bar, a link.
- `destructive` is for delete and remove, and for error text. Put it on the
  button that confirms a deletion, not on the one that opens the dialog.
- `border` draws dividers and outlines, `input` the outline of a form control,
  and `ring` the focus ring.
- `chart-1` to `chart-5` are a light-to-dark green scale for data series.
- `sidebar-*` tokens are there for the shadcn sidebar component, which is not
  installed yet.

Green is rare on purpose. If two things on a screen are green, check that both
are either the main action or the selection.

## Dark mode

Light values sit on `:root` and dark values on `.dark`, a class that
`next-themes` puts on `<html>`. The app follows the device until the person
picks Light or Dark in the theme menu (`src/components/ThemeMenu.tsx`).

Write components once: a token already has the right value in each theme. Reach
for a `dark:` class only when a component needs a different structure in dark,
not a different color. Check every screen in both themes.

## Typography

One family, Montserrat, loaded with `next/font` in `src/app/layout.tsx` with
Latin and Cyrillic. `font-sans` and `font-heading` both point to it.

| Role | Classes |
| --- | --- |
| Page title | `font-heading text-2xl font-semibold tracking-tight` |
| Panel title | `font-heading text-lg font-semibold leading-snug` |
| Body | `text-sm` |
| Row title | `text-sm font-medium` |
| Secondary | `text-sm text-muted-foreground` |
| Group label | `text-xs font-medium tracking-wide text-muted-foreground uppercase` |
| Dates and counts | `text-xs text-muted-foreground tabular-nums` |

- `text-sm` (14px) is the default size. `text-xs` (12px) is the smallest.
- Weights are 400 for text, 500 for a title inside a row or a button, and 600
  for a heading. Nothing is bold beyond 600.
- Use `tabular-nums` wherever years or numbers stack in a column.
- Russian strings run longer than English ones. Let text wrap; do not truncate
  a person's name.
- Text inputs are 16px on a phone and 14px from `md` up, which stops iOS from
  zooming in on focus. The `Input` component already does this.

## Layout and spacing

- Spacing uses Tailwind's 4px scale. Common steps: `gap-1.5` between rows in a
  list, `gap-3` between related controls, `gap-4` between groups in a panel,
  `p-4` inside a panel.
- Controls are compact: 32px high by default (`h-8`), 28px for `sm`, 24px for
  `xs`, 36px for `lg`. On the timeline, where a control floats over the chart
  and is pressed by thumb, it is 40px.
- The app is a workspace that fills the screen (`h-dvh`) and never scrolls as
  a whole. Each region scrolls on its own. A page that should scroll, such as
  `/design-system`, wraps its content in `min-h-0 flex-1 overflow-y-auto`.
- Desktop comes first. Below `md` (768px) the person card moves from the side
  to the bottom, and below `sm` (640px) the view tabs take a row of their own.

## Shape and depth

- Every radius is worked out from `--radius` (0.45rem). Buttons, inputs and
  rows use `rounded-lg`, cards and dialogs `rounded-xl`, badges `rounded-4xl`,
  avatars `rounded-full`.
- Depth comes from borders. Only layers that float over the page cast a
  shadow: menus, popovers, dialogs, toasts and the zoom control.

## Components

Thirty-one components are installed in `src/components/ui`. Build screens from
them before writing new markup.

| Need | Use |
| --- | --- |
| An action | `Button`. Variants: `default` for the main action, `outline` for the one beside it, `ghost` in toolbars and rows, `secondary`, `destructive`, `link`. |
| Joined actions | `ButtonGroup` |
| An on/off control | `Toggle`, `ToggleGroup`, `Switch`, `Checkbox` |
| Switching views | `Tabs` |
| A text field | `Field` with `FieldLabel`, then `Input` or `Textarea`. Add `InputGroup` for an icon or a unit inside the field. |
| A choice from a list | `Select` |
| A choice from a long list, found by typing | `Combobox`, with `showClear` and a `clearLabel` when the choice can be taken back |
| A row in a list | `Item` |
| A group of content | `Card` |
| A status or a role | `Badge` |
| A person's profile photo | `Avatar`: the photo, or initials without one |
| A value on a scale, such as zoom | `Slider` |
| A message in the page | `Alert` |
| A message after an action | `toast()` from `sonner`. The `Toaster` is already mounted in the root layout. |
| Nothing to show | `Empty` |
| Waiting | `Spinner` for an action, `Skeleton` for content |
| A list of actions | `DropdownMenu` |
| A label for an icon button | `Tooltip`. Only a label: it holds no links. |
| A short note beside a control | `Popover` |
| An explanation with a link to the docs | `HelpHint` (see Hints) |
| The status of a fact | `StatusMark` (see Reliability) |
| Picking a day | `Calendar` in a `Popover`, opened from a button inside the date field; the date can always be typed too |
| A question that blocks the page | `Dialog` |
| A form or details beside the page | `Sheet` |
| Also there | `Label`, `Separator`, `ScrollArea`, `Kbd` |

App components built from them live in `src/components`:

- `PersonItem`: one person as a pressable row, the name and the years. Use it
  anywhere a person is listed.
- `ThemeMenu`: the light, dark and system menu.
- `StatusMark` and `HelpHint`: see Reliability and Hints.

Rules:

- To compose with another element, pass it as `render`, the Base UI way:
  `<TooltipTrigger render={<Button variant="outline" />}>`. There is no
  `asChild`.
- For navigation, style a real link with `buttonVariants()`:
  `<Link className={buttonVariants({ variant: "ghost" })}>`. A `Button`
  rendered as a link is announced as a button.
- Icons come from `lucide-react`. An icon inside a button takes the button's
  size; mark it `data-icon="inline-start"` or `"inline-end"` beside text.
- Merge class names with `cn` from `@/lib/utils`.
- Files in `src/components/ui` keep the formatting the shadcn CLI writes, so
  that a later update shows a small diff. Do not reformat them.

To add a component, run the shadcn CLI and then add an example of it to
`src/app/design-system/components.tsx`:

```bash
npx shadcn@latest add table
```

## Family colors

Each surname in a tree is a family with a color of its own, so that families
are told apart at a glance. There are eight, `--family-0` to `--family-7` in
`globals.css`, with lighter values for the dark theme.

An element marked `data-family="3"` gets three colors to use as utilities:
`family` (the color itself: outlines and dots), `family-soft` (a bar's fill)
and `family-strong` (the selected bar's fill). Get the number from
`useFamilyColor(person)` in `src/components/FamilyColors.tsx`; never pick a
family color by hand.

| Mark | Classes |
| --- | --- |
| A person's bar on the timeline | `fill-family-soft stroke-family` |
| The selected bar | `fill-family-strong stroke-family`, with a thicker outline |
| Everyone else while a person is selected | 25% opacity, except the selected person's parents, partners and children; lines stay full only where they lead to the selected person |
| The dot before a name in a list | `size-2.5 rounded-full bg-family` |
| A city on the map | a ring of `stroke-family` arcs, one per family living there, each as long as its share of the people; `stroke-muted-foreground` for people with no surname |

A person with no surname has no family: their bar keeps the `timeline-bar`
tokens and their row has no dot. Color never stands alone: the surname is
always beside it.

## Reliability

Every fact and link has one of seven statuses. They are named in
`src/lib/help.ts` (one place for the names and short descriptions, in both
languages, shared by the hint and the documentation) and drawn only with
`StatusMark` in `src/components/StatusMark.tsx`. Never draw a status with a
bare icon or a color.

| Status | Icon | Color |
| --- | --- | --- |
| Confirmed (`corroborated`) | `CheckCheckIcon`, a double check | `reliability-strong` |
| One document (`single-source`) | `FileTextIcon`, a sheet | `reliability-medium` |
| Family testimony (`family-testimony`) | `MessageSquareQuoteIcon`, a quote | `reliability-weak` |
| No source (`unassessed`) | `CircleIcon`, an empty circle | `muted-foreground` |
| Hypothesis (`hypothesis`) | `CircleQuestionMarkIcon`, a question mark | `muted-foreground` |
| Unresolved (`unresolved`) | `ScaleIcon`, scales | `muted-foreground` |
| Conflict (`contradicted`) | `TriangleAlertIcon`, a warning triangle | `destructive` |

- The three `reliability-*` tokens are a green scale, strongest first: the
  darkest in light, the brightest in dark. Each reaches 3:1 on the page.
  Green `primary` stays for the main action and the selection.
- Color is never the only sign: each status has its own shape, a label (with
  `showLabel`) and a text for screen readers (always).
- The mark is not interactive. Put it in a button when it opens the reasoning.
- The dashed outline of a bar means "years estimated from relatives" and the
  dashed double line "partnership ended". Statuses do not use them.
- On the timeline, a mark shows only the status name on hover (a `Tooltip`);
  the card and the legend use `HelpHint`.
- Dimming the other people when a status is chosen in the legend is the same
  25% as when a person is selected.

## Hints

A hint is a short explanation beside an element with a "Learn more" link into
the user documentation. It is a separate pattern from `Tooltip`: a tooltip
labels an icon button and holds no links.

- Build it with `HelpHint` (a `Popover`). It opens on hover, on keyboard focus
  and on touch, closes on Esc and on a click outside, and the link inside is
  reachable by keyboard.
- Content: a title, one or two sentences, and the link. No long text.
- The link opens `/docs/<page>#<anchor>` in a new tab.
- Hints are not written in components. Add one to `HINTS` in `src/lib/help.ts`
  (key, page, anchor, texts in both languages) and use `<HelpHint hintKey>`.
  A test checks that every hint has a page and an anchor.

## Logo

`Logo` in `src/components/Logo.tsx` is the mark, a tree with spreading
branches, drawn by the owner. Do not redraw or restyle it. It takes the text color; beside the
name it is `size-6 text-primary`. `src/app/icon.svg` is the same mark in white
on the primary green, for the browser tab.

`GoogleIcon` in `src/components/GoogleIcon.tsx` is Google's "G" for the
sign-in button. It keeps Google's four colors in both themes: the one
exception to "never a raw color in a component", because a brand mark is not
ours to recolor.

## Timeline

The chart in `src/components/TimelineChart.tsx` is SVG. It uses the shared
tokens plus five of its own, as `fill-*` and `stroke-*` utilities.

| Mark | Token |
| --- | --- |
| A person's bar | the family color (see Family colors); `timeline-bar`, outlined with `timeline-bar-border`, for a person with no surname |
| The selected bar | a stronger fill and a thicker outline; `timeline-bar-selected`, outlined with `primary`, with no surname |
| Dates estimated from relatives | the same bar with a dashed outline |
| A living person | the bar fades out towards today: it has no end yet. Painted with a gradient, not a mask: a mask per bar made dragging slow |
| A profile photo | a round picture before the name, on bars of people who have one |
| An uncertain date (estimated or marked approximate) | a `destructive` dot on that end of the bar |
| The line from parents to a child | `timeline-link`; `primary` when either end is selected |
| A partnership | a double line in `timeline-partner` |
| A partnership that ended | the same double line, dashed |
| Today | a dashed line in `primary` |
| A world event: a war or other hardship | a dotted `destructive` line where it begins; the name in `destructive` under the years, underlined for as long as it lasted. No fill: bands hid the bars |
| A world event: a step forward | the same in `primary` |
| Year grid and ruler | `border`, with years in `muted-foreground` |

The chart's tokens are mixed from `primary`, `background` and
`muted-foreground` with `color-mix()`, so a change of theme carries over to
the chart. `timeline-partner` is the one color outside the green and olive
palette: a terracotta, so that partnerships stand apart from parent links.

The search field in the chart's toolbar (`TimelineSearch`, a `Combobox`) finds
a person by any word of their name, in Cyrillic or Latin letters
(`src/lib/search.ts`). Choosing someone selects them, as a click on their bar
does, and glides the chart until their bar is in the middle, across and down.
The name stays in the field after the selection moves on; its clear button
empties it.

The "Who" field of a new relative (`RelativePicker`) is the same `Combobox`
with the same search: "A new person" leads the list until a name is typed,
then follows the matches, so Enter takes the best one. Both lists show a
person as `PersonOption`: the family's color, the full name with the
patronymic, the maiden name and the years.

On a bar, the name is `foreground` and the years are `muted-foreground`. On
the selected bar the years are `foreground` too, because its fill is too
strong for the muted color.

## Photos

A person's photos sit at the end of their card as a grid of square
thumbnails; a click opens one in a `Dialog` with its actions. The profile
photo is chosen in `AvatarCropper`: a `Dialog` where the picture is dragged
under a round frame and zoomed with a `Slider` (the wheel and the arrow, plus
and minus keys work too). The first photo added to someone without a profile
photo opens the cropper by itself.

## Data checks

The People tab lists what `src/lib/checks.ts` finds under each person, in
three levels. Each has its own icon and color, and its name is read out to
screen readers, so color is never the only sign.

| Level | Icon | Color |
| --- | --- | --- |
| A mistake, such as a death before the birth | `CircleAlertIcon` | `destructive` |
| Something not filled in | `CircleDashedIcon` | `muted-foreground` |
| A suggestion | `LightbulbIcon` | `primary` |

## Accessibility

- Text meets 4.5:1 against its surface in both themes, for every pair in the
  tables above. Bar outlines, links, selection and focus rings meet 3:1.
- Never signal with color alone. Selection also thickens the outline, an
  estimate dashes it, an error adds a message.
- Every control works from the keyboard and shows the focus ring. The
  components do this already; keep it when you customize one.
- An icon-only button needs an `aria-label`, and a `Tooltip` when its meaning
  is not obvious.
- `Alert` announces itself as soon as it appears. For a standing note, pass
  `role="note"`, as the person card does.
- Interface text goes through `src/lib/i18n.tsx` in English and Russian.

## Do and don't

- Do use a token for every color. Don't write a color value or a palette class.
- Do keep one `default` button per screen. Don't use green for decoration.
- Do build from `src/components/ui`. Don't restyle a native `<button>` or
  `<input>` by hand.
- Do separate regions with a border. Don't add a shadow to a panel.
- Do check light, dark, Russian and a phone width. Don't ship a screen seen
  in one of them only.

## Known gaps

- `border` and `input` are about 1.2:1 against the page, as in every shadcn
  theme. Fields are still recognizable by their label and placeholder, but the
  outline alone does not meet the 3:1 that WCAG asks of a control's boundary.
- Montserrat is wide. A long name on a short timeline bar runs past the bar's
  end; a halo behind the text keeps it readable.
- There is no data table yet. Add it with the CLI when a screen needs one.
