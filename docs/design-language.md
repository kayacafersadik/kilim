# Kilim design language

A dense grid with soft status: hairline borders, compact rows, and states filled with light grounds from the Kilim colour scale, with dark text on them. Bars and stripes use the strong tone. Focus keeps the org's colour. There is no ornament.

In LWC it is the CSS-only module `kilimTokens` (`@import 'c/kilimTokens';`). Without Salesforce it is [reference/kilim.css](reference/kilim.css), shown in [reference/index.html](reference/index.html).

## Colour

Colours come from SLDS 2 global styling hooks, so the org theme and dark themes apply. The fallback is used where the hook is not defined. Apart from the colour scale, never write a colour without its hook.

## Themes

The default look is **soft**. `kilimThemes` adds three more. Put two classes on the element that wraps the parts:

```css
@import 'c/kilimTokens';
@import 'c/kilimThemes';
```

```html
<div class="kilim-theme kilim-theme-night">…</div>
```

| Theme | Look | Meant for |
|---|---|---|
| soft (`kilim-theme` alone) | the org's surfaces, soft colour cells | everyday work |
| `ledger` | serif headings, square corners, dark green | finance and approvals |
| `night` | dark ground, tinted tiles, tick bars | dashboards |
| `studio` | warm neutral, black buttons | calm, long work |

A theme sets `--kilim-theme-…` properties, which the tokens read before their defaults, and the SLDS hooks that `lightning-button` uses. Your own theme is one more class that sets the same properties. A test checks text contrast in every theme.

## Colour scale

Fixed in every org theme (the themes above bring their own shades). A `kilim-tone-…` class sets `--kilim-tone` (soft), `--kilim-on-tone` (ink) and `--kilim-tone-strong`. A test keeps each ink at 4.5:1 or better on its ground.

| Tone | Soft (ground) | Ink (text) | Strong (bars, stripes) |
|---|---|---|---|
| `indigo` | `#dbeafe` | `#1e3a8a` | `#3b82f6` |
| `teal` | `#cffafe` | `#155e75` | `#0891b2` |
| `plum` | `#ede9fe` | `#5b21b6` | `#8b5cf6` |
| `walnut` | `#ffedd5` | `#9a3412` | `#ea7a2f` |
| `green` | `#dcfce7` | `#166534` | `#22a05a` |
| `madder` | `#fee2e2` | `#991b1b` | `#e5534b` |
| `saffron` | `#fef3c7` | `#854d0e` | `#d99a06` |
| `stone` | `#eef0f3` | `#434a58` | `#8a94a6` |


| Token | Hook (`--slds-g-color-…`) | Fallback |
|---|---|---|
| `--kilim-surface` | `surface-container-1` | `#fff` |
| `--kilim-surface-hover` | `surface-container-2` | `#f3f3f3` |
| `--kilim-text` | `on-surface-2` | `#2e2e2e` |
| `--kilim-text-weak` | `on-surface-1` | `#5c5c5c` |
| `--kilim-border` | `border-1` | `#c9c9c9` |
| `--kilim-focus` | `accent-1` | `#066afe` |
| `--kilim-accent`, `--kilim-on-accent` | none: fixed blue | `#2563eb`, `#fff` |
| `--kilim-tint` | a 12% wash of the accent | |
| `--kilim-sunk` | `surface-container-2` | `#f3f3f3` |

Status pairs (background and text belong together):

| Status | Background | Text | Mark |
|---|---|---|---|
| neutral (with a hairline) | `surface-container-2` `#f3f3f3` | `on-surface-2` `#2e2e2e` | none |
| info | `info-container-1` `#d8e6fe` | `on-info-1` `#0b5cab` | i |
| success | `success-container-1` `#acf3e4` | `on-success-1` `#056764` | ✓ |
| warning | `warning-container-1` `#f9e3b6` | `on-warning-1` `#8c4b02` | ! |
| error | `error-container-1` `#fddde3` | `on-error-1` `#b60554` | ✕ |

## Shape and spacing

| Token | Value | Use |
|---|---|---|
| `--kilim-space-1` … `-4` | 0.25, 0.5, 0.75, 1rem | gaps and padding; nothing in between |
| `--kilim-radius` | 0.25rem | small boxes, focus ring |
| `--kilim-radius-panel` | 0.5rem | tiles, cards, panels |
| `--kilim-radius-pill` | 15rem | status badges only |
| border | 1px solid `--kilim-border` | separates; no shadows |

A row is about 2rem high: `--kilim-space-1` above and below one line of text, and a hairline under it.

## Type

The font is inherited from the page.

| Token | Size | Use |
|---|---|---|
| `--kilim-font-small` | 0.75rem | badges, field names, deltas |
| `--kilim-font` | 0.8125rem | body and rows |
| `--kilim-font-title` | 1rem, 600 | headings |
| `--kilim-font-value` | 1.5rem, 600, tabular digits | the number of a stat tile |

## States

- **Current:** filled with the accent in a stage path, the tint in a list; never a thick accent outline, which would look like focus.
- **Hover:** only what can be used changes, to `--kilim-surface-hover`.
- **Focus:** a 2px `--kilim-focus` outline on `:focus-visible`. Never remove it without a replacement.
- **Empty:** a dashed hairline box that says what is missing and, if possible, what to do.

## Accessibility

- Colour is never the only carrier of meaning: a status has a mark and a name for screen readers, a direction has an arrow and a name.
- Use native `<a>` and `<button>` (or `lightning-button`), so the keyboard works without extra code.
- Marks are decorative (`aria-hidden`); their meaning is in text (`.kilim-sr-only`).
- A target is at least 24 by 24 CSS pixels.
- Content wraps; a 375px screen has no sideways scrolling.

## Do and don't

| Do | Don't |
|---|---|
| Keep badge text to one or two words | Put a sentence in a pill |
| Use a status variant for a status | Use status colours as decoration |
| Separate with a hairline and space | Add shadows or nested boxes |
| Show the delta with its direction | Assume up is good and tint it |
| Give each empty state a next step where there is one | Leave a blank area |
