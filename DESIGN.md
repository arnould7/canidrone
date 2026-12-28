---
name: CanIDrone
description: Aeronautical chart and travel papers. The answer first, in words, on the colour of the map.
colors:
  ink: "#1c1330"
  soft-ink: "#4b4160"
  paper: "#ffffff"
  sea: "#a5d2e3"
  disc: "#e9f6fa"
  course-magenta: "#a4144f"
  ready-green: "#1d6a40"
  go-green: "#3f9b62"
  step-amber: "#f3bd3a"
  ban-red: "#c01f45"
  unknown-lilac: "#cfcad8"
  go-field: "#9ed8ae"
  step-field: "#f8d368"
  ban-field: "#f5c3cb"
  ask-field: "#ddd8e6"
typography:
  answer: { fontFamily: "B612", fontSize: "clamp(42px, 6.2vw, 84px)", fontWeight: 700, lineHeight: 1, letterSpacing: "-0.04em" }
  display: { fontFamily: "B612", fontSize: "clamp(38px, 5vw, 66px)", fontWeight: 700, lineHeight: 1.03 }
  body: { fontFamily: "B612", fontSize: "16px", fontWeight: 400, lineHeight: 1.6 }
  small: { fontFamily: "B612", fontSize: "14px", fontWeight: 400, lineHeight: 1.35 }
rounded:
  control: "6px"
  chip: "4px"
  sheet: "14px"
components:
  button-primary: { backgroundColor: "{colors.ink}", textColor: "{colors.paper}", rounded: "{rounded.chip}" }
  button-ghost: { backgroundColor: "{colors.paper}", textColor: "{colors.ink}", rounded: "{rounded.chip}" }
  chip-pressed: { backgroundColor: "{colors.ink}", textColor: "{colors.paper}", rounded: "{rounded.chip}" }
---

# Design System: CanIDrone

The tokens live in `src/style.css` (`:root`, light and dark). This file says how to use them.

## Overview

Two worlds a travelling pilot already trusts: the aeronautical chart (flat land and sea, graticule, magenta course line, triangle waypoints) and travel papers (black on white, ruled lines, a sheet handed to customs). Nothing is decorative: a colour is a legal status, a hatch is a ban, a triangle is a stage of the trip.

One question per page, answered in words anyone understands, in very large type, on the colour the country has on the map. Everything else comes after, in the order of the trip.

## Colors

- **Status.** Green = allowed, all online. Amber = allowed, extra steps. Red hatching = restricted or banned. Lilac = rules unclear. Dark green (`ready`) exists only in the planner: nothing to do at all with this drone.
- **Fields** (`go-field`, `step-field`, `ban-field`, `ask-field`) are the same statuses as large backgrounds.
- **Magenta** is the course line: the trip stages, the current menu item, progress, keyboard focus. Never a status, never a button.
- **Sea blue** is the ground of the maps and of the pilots' messages.
- Dark mode is a night chart: same hues, light land outlines. Every token has a dark value.

**The Same Word Rule.** A status has one colour and one label on the whole site: the labels of `KEY` in `build.py`, repeated in `src/i18n.js` (`verdict_*`, `pLeg*`).

**The Never Alone Rule.** Colour always comes with a word or a pattern. Bans are hatched. Signs in the checklist are different shapes (tick, i, triangle, barred circle).

## Typography

B612, the typeface made for Airbus cockpit screens, regular and bold only, served from the site (`vendor/fonts`, OFL). Round brackets come from the fallback because B612 draws them square. Figures are tabular.

The answer is the largest text of the site; page titles come second. No uppercase labels above titles, no letter-spaced captions, no italic accents. Text lines stay under about 70 characters.

## Layout

- Content width 1240 px, 20 px margins on a phone. Full-width coloured bands separated by 2 px ink lines; no floating cards on a grey page.
- A country page: answer and form on the left, the country's own map on the right (under the form on a phone); then the checklist, the height drawing, the pilots' messages, the long reads, the sources.
- The checklist is one course line with seven stages. Boxes to tick are things to do; signs are things to know. The number in the answer equals the number of boxes under "Before you leave".
- When the answer is no, there is no checklist: the reasons, what to do if the drone is already packed, and the legal way in folded away.
- Phones (820 px and under): tab bar at the bottom, windows become sheets that can be pulled down.

## Elevation & Depth

Flat. Depth is an ink line of 2 px, never a shadow. A window sits on a dimmed page.

## Shapes

6 px corners on fields and windows, 4 px on buttons and chips, 14 px on the top of phone sheets. Circles are map symbols only. Country silhouettes come from Natural Earth (`tools/make_charts.mjs`), icons from Lucide (`tools/make_icons.py`).

## Components

- **Buttons**: ink fill for the one main action, outline for the others; at least 44 px high; they shrink to 97 % when pressed.
- **Focus**: 3 px magenta ring, 3 px away.
- **Globe** (`src/globe.js`): drag with momentum, pinch, + and −. Zoomed in, it stays inside its first circle. A small state inside a large one only answers right on its dot.
- **Windows** (`FL.modal`): a real `<dialog>`; the page behind keeps its layout.
- **Motion**: `--out` for entrances, 160 ms for a press, under 300 ms for the interface, 380 ms for a phone sheet. Moves with a purpose: feedback, where something came from, a change of state. Reduced motion goes straight to the result.
- **Ads** (`ad_block` in `build.py`, `src/ads.js`): two at most on a country page (after the height drawing, after the sources), one on the home, planner and trip pages, none elsewhere. 728 × 90 on a computer, 300 × 250 on a phone, in a place kept free at that exact size. Never before the answer, in the checklist, in a window or over the page, and at least 80 px from a button. Google imposes the wording above them. No ad, no gap: the block goes away while it is off screen.
- **Paper**: every checklist prints in black and white, with the addresses of the links.

## Do's and Don'ts

- Do say the answer first, then when to start, then whose drone it is for.
- Do say "not confirmed" as loudly as "banned".
- Do give one delay per country: the longest step decides (`start_days` in `build.py`).
- Don't show a drone or a country of residence as the visitor's own before they chose it ("Example with…").
- Don't write an acronym of an authority without saying what it is.
- Don't add gradients, shadows, badges, emoji, numbered labels, side stripes or identical icon cards.
- Don't animate what a keyboard starts, nor anything the visitor is reading.
