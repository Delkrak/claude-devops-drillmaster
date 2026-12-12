---
name: Drillmaster
description: The viewer Owner opens to see how Drillmaster runs the work, and where it needed Owner.
colors:
  ground: "#F5F2EB"
  surface: "#FDFCF9"
  surface-band: "#EFECE3"
  surface-hover: "#E7E3D7"
  code-ground: "#ECE8DC"
  line: "#171A18"
  accent: "#1E4D3B"
  safety-orange: "#C2410C"
  rose: "#BE185D"
  violet: "#6D28D9"
  sky: "#0369A1"
  sand: "#B45309"
  helped: "#15803D"
  dim: "#525954"
  not-yet: "#B8B1A1"
  rule: "#DED8C8"
  panel-rule: "#CFC7B4"
  key-ground: "rgb(253 252 249 / 0.95)"
  tip-ground: "#171A18"
  tip-text: "#FDFCF9"
typography:
  brand:
    fontFamily: "Big Shoulders Stencil Display, Barlow, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    letterSpacing: "0.1em"
  headline:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
  title:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
  stage:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
  body:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.08em"
  count:
    fontFamily: "Barlow, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
rounded:
  sm: "6px"
  lg: "10px"
  pill: "15px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  item-box:
    textColor: "{colors.line}"
    typography: "{typography.count}"
    height: "22px"
  measure-pill:
    textColor: "{colors.safety-orange}"
    typography: "{typography.count}"
    height: "28px"
  tip:
    backgroundColor: "{colors.tip-ground}"
    textColor: "{colors.tip-text}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
  key:
    backgroundColor: "{colors.key-ground}"
    textColor: "{colors.dim}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  find-box:
    textColor: "{colors.line}"
    rounded: "{rounded.pill}"
    height: "30px"
    width: "96px"
  deeper-button:
    textColor: "{colors.line}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  list-row:
    textColor: "{colors.line}"
    padding: "12px 16px"
    height: "52px"
---

# Design System: Drillmaster

## Overview

**Creative North Star: "Swiss Briefing / The route card"**

Drillmaster's viewer reads like a daylight archival route card for a disciplined operation: warm
paper ground, crisp elevated cards, one train track that every work item travels, stops where
something happens, and marks where it needed Owner. It is calm, technical, and editorial, with the
stencil reserved strictly for the brand. Owner is easily overloaded, so each screen answers one
question first and lets Owner drill in without losing their place.

Density is calm and scannable. A page opens on its answer and lets Owner inspect detail in place:
by scrolling on the Workflow page, by opening in-place Step and Work Item popups from the pipeline,
or by expanding one step or row at a time on Process, Work Item, Changes, and Complaints. It never
zooms, snaps, or animates for show. Every claim on screen traces back to the events it came from.

Five top-level pages share the persistent left rail (collapsing to a sticky top bar on narrow
screens) and the visual language: **Workflow** (the executive summary, project objective, railway
timetable overview, measure trends, and per-stage cards), **Process** (the workflow specification
with a continuous left train track, branching, floating staged-change bar, Owner questions band,
and step history), **Work items** (and each work item's route), **Changes** (workflow changes with
baseline-vs-after bars and a **Retrospectives** tab), and **Complaints** about Drillmaster itself.

**Key Characteristics:**
- One continuous train track through the work: stages and steps on it, branching symmetrically only
  where steps are alternatives.
- Work items always left of the line, problems always right of it.
- Symbols first for track topology, plain-word micro-tags (not cryptic icons) for step traits, and
  Markdown rendering across all collected prose and instructions.
- Detail opens cleanly in place: one step open at a time on a work item's route, in-place popups
  for steps and work items from the Workflow page.
- The measure colours mean what the workflow measures, and nothing else.

## Colors

Warm archival daylight paper (`#F5F2EB`) with crisp elevated card surfaces (`#FDFCF9`), stone bands
(`#EFECE3`), and deep charcoal-forest ink (`#171A18`). Colour is reserved strictly for meaning.

### Primary
- **Line (`#171A18`)**: the train track, the stops, work-item dots, counts, and primary prose;
  everything Owner reads directly.
- **Accent (`#1E4D3B`)**: editorial forest ink for active navigation and interactive links.

### Secondary
- **The measure colours** (safety orange `#C2410C`, rose `#BE185D`, violet `#6D28D9`, sky
  `#0369A1`): a measure the workflow defines, each in the colour its definition names; old friction,
  judged before workflows defined measures, in dim.

### Tertiary
- **Sand (`#B45309`, soft wash `rgb(180 83 9 / 0.1)`)**: Owner's approvals (the approval diamond),
  work Drillmaster sent back, what waits on Owner (a step waiting for Owner, an Agent question in
  the Asked band, or a staged hand-in waiting for Owner), and a change whose effect is not
  significant or below its target.
- **Helped (`#15803D`, soft wash `rgb(21 128 61 / 0.1)`)**: a change whose effect is statistically
  significant, and the live connection pulse.

### Neutral
- **Ground (`#F5F2EB`)**: the archival paper page canvas and opened-step header tint.
- **Surface (`#FDFCF9`)**: elevated cards, modals, and the inside of hollow stops and rings.
- **Surface band (`#EFECE3`)** and **Surface hover (`#E7E3D7`)**: stage headers, quiet chips, and
  hover surfaces.
- **Code ground (`#ECE8DC`)**: inline code spans and fenced/test-output code blocks.
- **Dim (`#525954`)**: stage names and numbers, labels, delivery bar, after-delivery line, skipped
  step names and reasons, and changes with insufficient data.
- **Not yet (`#B8B1A1`)**: the line where a work item has not been yet, and a branch it did not take.
- **Rule (`#DED8C8`)** and **Panel rule (`#CFC7B4`)**: hairline dividers between rows, steps, and
  inner drawer sections.
- **Key ground (`rgb(253 252 249 / 0.95)`)**, **Tip ground (`#171A18`)**, **Tip text (`#FDFCF9`)**:
  the floating key and high-contrast ink tooltip on hover or focus.

### Named Rules
**The One Alarm Rule.** The measure colours mark what a measure counted and nothing else: not links,
not selection, not the active page. If one appears, something the workflow counts as going wrong
happened there.

**The Meaning-Only Colour Rule.** Sand and helped green carry their defined meanings only. Anything
else uses neutral paper, stone, ink, dim, or editorial forest accent.

## Typography

**Display Font:** Big Shoulders Stencil Display (the brand only)
**Body Font:** Barlow (with ui-sans-serif, system-ui)
**Monospace Font:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (station numbers,
version strings, code spans, test runner output, tool traces)

**Character:** A plain DIN-like sans carries everything; the stencil appears once, in the brand.
Both bundled faces are served locally with the viewer, never loaded from the network.

### Hierarchy
- **Brand** (800, 22px, 0.1em): DRILLMASTER in the left rail / header.
- **Headline** (700, 30px): a work item's number above its route.
- **Title** (700, 17px): step names on the line; numbers in the lists.
- **Stage** (500, 15px): stage names, in dim, with the stage number spaced before them.
- **Body** (500, 14px, 1.5): Markdown-rendered prose, instructions, reports, and artifacts.
- **Label** (700, 12px, 0.08em, uppercase): section headers ("WHAT THIS STEP DOES", "POLICIES ITS
  WORK MUST MEET", "AGENT REPORTED", "WHY IT COUNTS") and list headers.
- **Count** (700, 13px): tabular numbers in work-item boxes, measure pills, and KPI cards.

### Named Rules
**The Stencil Once Rule.** The stencil face is the brand's and appears nowhere else.

## Layout

Desktop (`> 960px`) pairs a persistent **236px left rail** (brand stencil, live version pulse,
`# find` box, five navigation links with staged indicator dot, and an Owner attention card when
something waits on Owner) with a centred **900px max-width** reading column on warm archival paper.
Below `960px`, the rail collapses cleanly into a sticky `52px` top bar.

- **The Workflow page** opens with an executive 4-card KPI strip, the project **Objective** card
  (when defined), and the **Swiss Railway Timetable overview** (strictly symmetric `1fr 48px 1fr`
  so the central track aligns at exact 50.0% with every stage card below), followed by the
  **Measure Trends** card (last-5 vs all-time averages, clickable `#1..#N` sparkline bars, and
  `by_input` chips) and one elevated card per stage with flush top-to-bottom tracks, 2-way and
  3+-way branching, and `stage rules ›` links. Clicking any step opens an in-place **Step popup**
  (`open in process ›`); clicking any work item opens an in-place **Work Item popup** (`open full
  page ›`).
- **The Process page** uses the 900px column with:
  - an **Asked band** (warm amber surface) when Agent has asked Owner a question,
  - a **sticky floating Staged change bar** when a workflow change is staged (with scrollable
    `"the changes"` drawer and `"now"` / `"after the change"` toggle; sand wash when a hand-in waits
    for Owner),
  - a numbered **"Stages"** contents list, and
  - one elevated bordered card per stage featuring a **continuous left vertical train track**
    (`72px` track gutter aligned with the stage number at `x = 36px`). Single steps run on 1 lane;
    2-way splits and conditional sidings fork symmetrically into 2 lanes (`x = 22`, `x = 50`);
    3+-way splits cap at 3 lanes (right entry distributor `54`, centre platform `36`, left exit
    collector `18`). Switch curves anchor at fixed vertical offsets so they stay compact and
    constant-size whether a step is folded or open.
  - Closed steps display mono station-number badges (`4.1`), dotted station leaders, plain-word
    micro-tags (`reports`, `sets <name>`, `skippable`, `updates`), one-line Markdown summary, and
    policy count. Opening a step tints its header on archival paper (`colors.ground`), reveals
    `"What it does"` (Markdown) and `"Policies its work must meet"`, and offers `history ›` (opening
    the **Step History modal** with `versions`, `feedback`, and `activity` tabs) and `copy link`.
  - While scrolling a long open step, a sticky opaque reading line (`2 build > 2.2 run the tests`)
    pins cleanly below the header (and below the floating staged bar when present).
- **A work item's route** (`WorkItemPage` and `WorkItemModal`) opens with the item's Markdown
  description, the track `Key` directly above the route card, and the full route on a 46-unit row
  grid. Hovering any step highlights its scoped branch/row cleanly without flicker or overlapping
  stage labels. Clicking opens **one step at a time** into a full-width archival report drawer:
  `"WHAT THIS STEP DOES"` and `"POLICIES ITS WORK MUST MEET"` (with `"go to step rules ›"`),
  followed by compact **toggle pills** (`report`, grouped artifacts like `assumption · 4 ›`,
  `the evidence ›`, `every tool call · N ›`). Delivery opens with toggle pills (`summary`,
  `artifacts · N ›` with inline image previews & download links, `added after delivery · N ›`,
  `Agent post-mortem`, `Drillmaster post-mortem`) and a PR badge/link when present.
- **Changes & Retrospectives** pairs a segmented `[ workflow changes | retrospectives ]` tab bar:
  changes display tabular before → after figures with baseline-vs-after visual comparison bars;
  retrospectives display archival cards with clickable work-item/version chips and toggle pills for
  `summary`, `improve` (with step links), `keep`, `proposals`, and `decisions`.
- **Lists** (work items, changes, complaints) sit inside elevated archival cards on hairline
  dividers with quiet uppercase headers. Plain native scrolling throughout.

## Elevation & Depth

Subtle archival paper layering: warm paper ground (`#F5F2EB`), elevated crisp cards (`#FDFCF9`)
with `1px` `rule` borders and whisper-quiet shadow (`0 1px 2px rgb(23 26 24 / 0.05), 0 6px 20px
rgb(23 26 24 / 0.04)`). Emphasis comes from contrast: reached marks in deep ink, secondary labels
in dim, unreached tracks in not-yet stone, skipped steps faded to 28%. Modals and floating keys use
translucent paper surfaces without decorative motion.

## Shapes

- **Stops on the line:** always = filled rounded square (18 units, 4 radius); if = hollow rounded
  square; Owner's approval = sand diamond; Drillmaster's review = filled square inside a ring.
- **Work items:** a rounded box (22 high, fully rounded) holding a count or one work item's number,
  left of a dot; always an aggregate on the Workflow page.
- **Measures:** a pill (28 high, fully rounded) per measure, its short name and count in the
  measure's colour (`PF 2`), right of the line; old friction a dashed dim pill (`F 1`). What no step
  covers sits on its own row, `"no step covers it"`, between the last stage and delivery.
- **Splits:** smooth cubic curves forking and merging cleanly; only steps that are alternatives on
  the same input split.
- **Delivery:** a short horizontal bar across the line; after delivery the line continues dotted
  (only when post-delivery events exist).
- **Controls:** the find box, toggle pills, and `"deeper"` buttons are pills with hairline borders.

## Components

### Stops, boxes and rings (the drawing)
- **Reached:** ink (`#171A18`) at full strength. **Skipped:** faded to 28%, name dim, reason beneath
  (`skipped: only when kind is feature`). **Not reached:** at half strength on the not-yet line.
- **Doors:** a work-item box or measure pill opens the Work Item modal (or a short picker when it
  holds several); a stage row jumps to its stage; a step on Workflow opens the Step modal; a step on
  a route opens its archival report drawer.
- Every mark is reachable with Tab and Enter/Space, shows its explanation on focus as on hover, and
  uses a 2px ink focus ring.

### Tip
- **Style:** dark ink `tipGround` (`#171A18`), crisp `tipText` (`#FDFCF9`), 6px radius, 4px 12px
  padding, 13px 600; at most 40 characters wide; never under the pointer; hidden while scrolling.

### Key
- **Style:** `keyGround`, hairline `rule` border, 10px radius, 12px 16px padding; one swatch and word
  per drawn symbol, sand and measure entries in their colour; a measure entry shows its definition
  on hover. Floats in the bottom-right margin on wide screens (`> 1480px`) and flows inline directly
  above the diagram on narrower viewports (and above the route on Work Item pages).
- **Rule:** a page lists only the symbols it draws.

### Rail, Header, and Find
- **Desktop (`> 960px`):** persistent `236px` left rail with stencil brand, live pulse & workflow
  version, `# find` input, page navigation, and Owner attention card.
- **Narrow (`<= 960px`):** sticky `52px` top bar with brand, page links, and `# find`.
- **Find box:** typing a work item's number and pressing Enter opens it; shows `"no #N"` in sand
  when none matches.

### Markdown Everywhere
- All multi-line collected prose (item descriptions, step instructions, policy rules, reports,
  artifacts, delivery summaries, retrospective text, complaints, staged change rationales) renders
  through `<Markdown />`, preserving intentional line breaks and formatting test-runner status lines
  (`✔`/`✖`/`ℹ`/`✓`/`✗`) in aligned monospace code blocks.
- Single-line labels and summaries render through `<InlineMarkdown />` (inline code, bold, italic,
  optional links) without breaking single-line layout.

## Do's and Don'ts

### Do:
- **Do** open each page on its answer, and let detail open in place via popups, accordions, and
  toggle pills.
- **Do** keep work items left of the line and problems right of it, on every screen.
- **Do** keep the central train track pixel-aligned between the Overview and every Stage card.
- **Do** show work items as aggregate boxes with the count left of the dot, all dots in one column.
- **Do** give every symbol an explanation on hover and focus, and an entry in the key.
- **Do** say conditions, verdicts, and step traits in plain words, with exact figures in tooltips.
- **Do** draw from real recorded data, never hand-placed numbers.

### Don't:
- **Don't** zoom, snap, or drive animation from scroll.
- **Don't** repeat the overview at the end of the page or strand the key at the bottom.
- **Don't** use cryptic icons where plain micro-tags or train-track symbols communicate clearly.
- **Don't** use a measure colour for anything but a measure.
- **Don't** dress the screen in military costume: no camouflage, badges, or stencil beyond the brand.
