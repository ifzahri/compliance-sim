---
name: Cloud Security Sandbox
description: An audit desk for Azure security. Calm, exact and honest about what is simulated.
colors:
  brand-blue: '#1868db'
  brand-blue-hover: '#1558bc'
  brand-blue-press: '#144794'
  focus-blue: '#4688ec'
  selected-wash: '#e9f2fe'
  ink: '#292a2e'
  ink-muted: '#505258'
  ink-subtlest: '#6b6e76'
  field-border: '#8c8f97'
  hairline: '#0b120e24'
  paper: '#ffffff'
  sunken: '#f8f8f8'
  pass-green: '#6a9a23'
  pass-green-soft: '#d3f1a7'
  pass-green-ink: '#37471f'
  fail-red: '#c9372c'
  fail-red-text: '#ae2e24'
  fail-red-soft: '#ffd5d2'
  fail-red-ink: '#5d1f1a'
  caution-amber: '#e06c00'
  caution-amber-soft: '#fce4a6'
  caution-amber-ink: '#693200'
  note-blue: '#357de8'
typography:
  display:
    fontFamily: "'Inter Variable', ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: '2rem'
    fontWeight: 653
    lineHeight: '2.25rem'
  headline:
    fontFamily: "'Inter Variable', ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: '1.5rem'
    fontWeight: 653
    lineHeight: '1.75rem'
  title:
    fontFamily: "'Inter Variable', ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: '1rem'
    fontWeight: 653
    lineHeight: '1.25rem'
  body:
    fontFamily: "'Inter Variable', ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: '1.25rem'
  label:
    fontFamily: "'Inter Variable', ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
    fontSize: '0.75rem'
    fontWeight: 600
    lineHeight: '1rem'
  code:
    fontFamily: "ui-monospace, Menlo, 'Cascadia Mono', Consolas, monospace"
    fontSize: '0.75rem'
    fontWeight: 400
    lineHeight: '1.25rem'
rounded:
  sm: '4px'
  md: '6px'
  lg: '12px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '20px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.brand-blue}'
    textColor: '{colors.paper}'
    rounded: '{rounded.md}'
    padding: '0 12px'
    height: '32px'
  button-primary-hover:
    backgroundColor: '{colors.brand-blue-hover}'
  button-default:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink-muted}'
    rounded: '{rounded.md}'
    padding: '0 12px'
    height: '32px'
  field:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.md}'
    padding: '5px 8px'
  badge-neutral:
    textColor: '{colors.ink-muted}'
    rounded: '{rounded.sm}'
    padding: '0 6px'
  badge-pass:
    backgroundColor: '{colors.pass-green-soft}'
    textColor: '{colors.pass-green-ink}'
    rounded: '{rounded.sm}'
    padding: '0 6px'
  card:
    backgroundColor: '{colors.paper}'
    rounded: '{rounded.lg}'
    padding: '16px'
  nav-item-active:
    backgroundColor: '{colors.selected-wash}'
    textColor: '{colors.brand-blue}'
    rounded: '{rounded.md}'
    height: '32px'
---

# Design System: Cloud Security Sandbox

## Overview

**Creative North Star: "The Audit Desk"**

The portal reads like a well-kept auditor's desk. Evidence is laid out in rows, every figure says what it was measured from, and nothing is dressed up. It is calm and exact, and honest about what is simulated.

The style follows the Atlassian Design System light theme. The layout borrows from the Azure portal: a header with search and notifications, a grouped side menu, breadcrumbs, a command bar under each title and panels that open from the right. Both are deliberate choices; keep the style Atlassian and the layout Azure.

This system rejects dark "hacker" styling (neon, terminal green, cyber imagery), marketing gloss (hero banners, gradients, decorative illustration), alarm-red dashboards and figures that look like proof when they are not.

**Key Characteristics:**

- Light, dense and quiet, with one blue for action and selection.
- Colour means status. It is never decoration.
- Tables and short sentences carry the content.
- Every limit is stated next to the claim it limits.

## Colors

A near-neutral page with one working blue, plus status colours that only appear when something has a status.

### Primary

- **Brand Blue** (brand-blue): primary buttons, links, the selected tab and menu item, meter fills. Hover and press step darker.
- **Selected Wash** (selected-wash): background of the current menu item, filter or row choice.
- **Focus Blue** (focus-blue): the focus ring only, 2px with a 2px offset.

### Neutral

- **Ink** (ink), **Muted Ink** (ink-muted) and **Subtlest Ink** (ink-subtlest): primary text, supporting text, and column headings and captions.
- **Paper** (paper) is the page and card surface. **Sunken** (sunken) holds code and row hover.
- **Hairline** (hairline): every divider and card border. **Field Border** (field-border) is stronger, for inputs.

### Status

- **Pass Green**: passed, compliant, deny in force.
- **Fail Red**: failed, non-compliant, destructive actions.
- **Caution Amber**: audit mode, warnings, items needing review.
- **Note Blue**: information and exemptions.

Each has a soft background with a dark ink of the same hue for badges.

### Named Rules

**The Status Only Rule.** Green, red and amber appear only on a real status. A result whose meaning depends on the exercise, such as "Allowed", stays neutral.

**The Word With Colour Rule.** Colour never works alone. A badge has a word, a chart has a legend and numbers, and a risk line on the graph is dashed as well as red.

## Typography

**Font:** Inter Variable, self-hosted, with system fallbacks. It stands in for Atlassian Sans, which is not licensed for reuse. **Code** uses the system monospace stack.

Compact and even. Hierarchy comes from weight (653 for headings, 600 for labels, 500 for controls) more than from size.

### Hierarchy

- **Display** (653, 2rem): the one headline figure on a score card.
- **Headline** (653, 1.5rem): page title, one per page. Dialog titles use 1.25rem.
- **Title** (653, 1rem): card headings.
- **Body** (400, 0.875rem): everything else. Prose stops at 65 to 75 characters a line.
- **Label** (600, 0.75rem): form labels, column headings, menu group names.
- **Code** (400, 0.75rem): resource types, actions, JSON and commands, never as decoration.

### Named Rules

**The Plain Sentence Rule.** Short sentences and labels. A control names its action, and a term such as SCF or PIM is explained where it first appears.

## Layout

A sticky header (56px) over a side menu (240px, or 56px collapsed) and a fluid main column capped at 100rem. Page padding is 16px, 24px from 768px, with 20px between blocks. Cards pair into two columns from 1024px; the rule editor splits from 1280px.

Each page runs in the same order: breadcrumb, title, one line of intro if it earns its place, command bar, then content.

Below 768px the menu sits behind a button, wide tables turn into one block per row with each value under its column name, and controls grow to 44px.

### Named Rules

**The Same Desk Rule.** A new page uses the same header order and command bar. Page-level actions go in the command bar; row actions stay in the row.

## Elevation & Depth

Softly lifted. Cards rest just above the page on a short shadow with their hairline border. Panels, menus, toasts and popovers float well above it over a dimmed blanket.

### Shadow Vocabulary

- **Raised** (`0 1px 1px #1e1f2140, 0 0 1px #1e1f214f`): resting cards.
- **Overlay** (`0 8px 12px #1e1f2126, 0 0 1px #1e1f214f`): side panels, search results, notifications and toasts.

### Named Rules

**The Two Heights Rule.** A surface either rests or floats. No third shadow, no hover lift and no nested cards.

## Shapes

Gently curved. Badges, chips and checkboxes use 4px, buttons, inputs, menu items and icon tiles 6px, cards 12px. Only meters are fully round. Side panels are square against the window edge. Borders are 1px; tabs mark the selection with a 2px underline.

## Components

Quiet and precise: small, bordered, and changing colour rather than size.

### Buttons

- **Primary:** Brand Blue on white text, one per command bar.
- **Default:** white with a hairline border. In a command bar it loses the border and fills on hover.
- **Link and destructive link:** blue or red text for row actions, underlined on hover. Destructive ones ask first and name what will be lost.
- **States:** 150ms colour change; disabled is a grey fill with faded text.

### Badges and tags

- **Badge:** a status word on its soft colour.
- **Tag:** white with a hairline border, for names and IDs, keeping their exact spelling.

### Cards and stats

A lifted card. Its heading sits in a 56px band above a hairline, with an optional icon tile and aside. Counts share one strip divided by hairlines; a count that filters has a blue underlined label.

### Inputs

Field Border, 6px corners, a label above. Focus turns the border blue. A form does not preselect a choice that is being scored or that widens access.

### Navigation

Grouped menu with a 16px line icon and a label; the current item sits on Selected Wash. Tabs scroll on wide screens and wrap on phones.

### Tables

A sunken header band with muted column headings, hairline rows with 12px above and below, a pale blue row hover and tabular figures. Identities and resources carry a neutral icon tile for their kind. Sortable where order helps. Empty results say what to do next.

### Side panel and toast

Panels slide from the right (up to 36rem), focus the first field and warn before discarding input. Toasts confirm changes; error toasts stay until dismissed.

### Charts

Plain elements, no charting library: a meter for a share, a segmented bar with a 2px gap for parts of a whole. Values are always written as text too.

## Do's and Don'ts

### Do:

- **Do** say what a figure covers, such as "1 of 12 resources checked", before any percentage.
- **Do** label estimates, candidates and simulated data where they appear.
- **Do** confirm each change, and ask before removing anything.
- **Do** keep icons from one library (lucide) at 16px.

### Don't:

- **Don't** use dark "hacker" styling: neon, terminal green or cyber imagery.
- **Don't** add marketing gloss: hero banners, gradients or decorative illustration.
- **Don't** use red or amber for drama.
- **Don't** show a score that looks like proof or a real Microsoft result.
- **Don't** reveal the scenario solutions through the interface.
