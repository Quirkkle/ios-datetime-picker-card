# 🕰️ iOS DateTime Picker Card

[![HACS][hacs-shield]][hacs-link]
[![GitHub Release][releases-shield]][releases-link]
[![Downloads][downloads-shield]][downloads-link]
[![License][license-shield]][license-link]
[![Project Maintenance][maintenance-shield]][maintenance-link]

**iOS-style date & time picker card for [Home Assistant](https://www.home-assistant.io/)'s [Lovelace UI](https://www.home-assistant.io/lovelace).**

No steppers, no dropdowns — just the scrolling wheels you already know from your phone. Flick a
column with a finger, a mouse, or the arrow keys and every part — day, month, year, hour, minute,
second, AM/PM — spins independently on its own 3D drum. It's built entirely on native scroll-snap
and CSS 3D transforms, so there's no animation library and no dependency beyond [Lit](https://lit.dev).

<p align="center">
  <img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/hero-datetime.png" alt="iOS DateTime Picker Card showing a full date and time picker" width="480">
</p>

## Contents

- [Features](#features)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Examples](#examples)
- [Options](#options)
- [Theme variables](#theme-variables)
- [Delay](#delay)
- [Meta](#meta)

## Features

- 🎡 **Real scrolling wheels** — momentum, rubber-banding and snapping come from native scroll, not
  a JS animation loop.
- 📅 **Date, time, or both** — one card handles `datetime`, `date`-only, and `time`-only
  [Input Datetime](https://www.home-assistant.io/integrations/input_datetime/) entities.
- 🔁 **Independent columns** — every wheel (day, month, year, hour, minute, second, AM/PM) scrolls
  on its own, exactly like the native iOS picker.
- 🗓️ **Compact date mode** — collapse Month/Day/Year into a single relative/weekday-labelled column
  ("Today", "Tomorrow", "Wed Sep 9", …), localized to `hass.language`.
- 🎨 **Themeable down to the wheel** — every color, radius, font size and row height is a CSS
  variable, so it adopts your Lovelace theme automatically or can be fully customized.
- 🧩 **Flexible layout** — embed it chromeless inside another card, shrink it with a thin layout,
  move the name inside the body, or align the controls left/center/right.
- 🖱️ **Actions** — `tap`, `double_tap`, and `hold` actions, same as any other Lovelace card.
- 🛠️ **Visual editor** — full point-and-click configuration, no YAML required.
- 🪶 **Tiny footprint** — no dependencies beyond Lit; the wheel only ever renders the handful of
  rows near the current value, however long the underlying list is.

## Installation

### HACS

This card isn't in the default HACS store yet, so add it as a custom repository first:

1. In Home Assistant, open **HACS**.
2. Click the three-dot menu (⋮) in the top right and choose **Custom repositories**.
3. Add `https://github.com/Quirkkle/ios-datetime-picker-card` as the repository URL and select
   **Dashboard** as the category.
4. Find **iOS DateTime Picker Card** in HACS and install it.

HACS adds the Lovelace resource automatically. If you need to add it manually:

```yaml
resources:
  - url: /hacsfiles/ios-datetime-picker-card/ios-datetime-picker-card.js
    type: module
```

### Manual

Download `ios-datetime-picker-card.js` from the [latest release][releases-link] and place it in
your `config/www` folder. Then add:

```yaml
resources:
  - url: /local/ios-datetime-picker-card.js
    type: module
```

## Quick start

Requires an [Input Datetime](https://www.home-assistant.io/integrations/input_datetime/) entity
with `has_date: true` and/or `has_time: true`, matching whichever `mode` you configure.

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
```

Prefer clicking to typing YAML? Click **+ Add Card** in the Lovelace editor and search for
**DateTime Picker** — every option below is available through the visual editor too.

## Examples

### 12-hour mode with AM/PM

Set `hour_mode: 12` to get a dedicated AM/PM wheel alongside the hour and minute columns.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/12-hour-am-pm.png" alt="12-hour picker with an AM/PM wheel" width="480">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
hour_mode: 12
```

### Seconds

Seconds are hidden by default. Set `hide.seconds: false` to add a third time wheel.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/seconds-wheel.png" alt="Picker with hour, minute and seconds wheels" width="480">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
hour_mode: 12
hide:
  seconds: false
```

### Date only

`mode: date` drops the time wheels entirely and shows Month/Day/Year.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/date-only.png" alt="Date-only picker with Month, Day and Year wheels" width="480">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.birthday
mode: date
```

### Time only

`mode: time` drops the date wheels and shows just the time columns.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/time-only.png" alt="Time-only picker" width="260">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
mode: time
```

### Reordering the Month wheel

`month_position` moves Month before, between, or after Day/Year — handy for US-style ordering.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/month-position-left.png" alt="Date picker with the Month wheel on the left" width="480">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.trip_start
mode: date
month_position: left
```

### Compact date column

`compact_date: true` merges Month/Day/Year into a single relative/weekday-formatted column
("Today", "Tomorrow", "Wed Sep 9", …), matching the classic iOS "date and time" picker. Note that
`month_position` and `hide.day` / `hide.month` / `hide.year` have no effect in this mode — there
are no separate columns left to reorder or hide.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/compact-date.png" alt="Compact merged date wheel showing relative labels" width="480">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.reminder
compact_date: true
```

### Hiding wheels

Any date wheel can be hidden individually — useful for things like a recurring anniversary that
doesn't need a year.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/hide-year.png" alt="Date picker with the Year wheel hidden" width="300">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.anniversary
mode: date
hide:
  year: true
```

### Thin layout

`layout.thin: true` trims row height and visible rows for a more compact card.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/thin-layout.png" alt="Thin layout with reduced padding and fewer visible rows" width="420">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
name: Compact
layout:
  thin: true
```

### Name inside the card

`layout.name: inside` moves the name (and entity icon) into the card body instead of a header bar.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/name-inside.png" alt="Card with its name and icon shown inside the body instead of a header" width="360">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.kitchen_timer
mode: time
name: Kitchen timer
layout:
  name: inside
```

### Aligning the controls

`layout.align_controls` pushes the wheel columns to the left, center, or right of the card.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/align-controls-right.png" alt="Time picker with wheels aligned to the right of the card" width="260">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm_time
mode: time
hour_mode: 12
name: Right aligned
layout:
  align_controls: right
```

### Embedded style

`layout.embedded: true` strips the card's own padding, shadow and header, so it blends seamlessly
when nested inside another card (e.g. as a row of an `entities` or `vertical-stack` card).

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/embedded-in-context.png" alt="Embedded, chromeless picker nested inside another card" width="360">

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.lights_off
mode: time
name: Lights off
layout:
  embedded: true
  name: inside
```

### Dark theme

The card follows your Lovelace theme automatically — no configuration needed.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/dark-theme.png" alt="Picker rendered in a dark Lovelace theme" width="480">

### Custom theme

Every color and radius is a CSS variable, so a custom theme can restyle the card completely.

<img src="https://raw.githubusercontent.com/Quirkkle/ios-datetime-picker-card/main/examples/custom-theme.png" alt="Picker restyled with custom pink theme variables" width="480">

```yaml
# themes.yaml
my_theme:
  ios-datetime-picker-elements-background-color: '#ff375f'
  ios-datetime-picker-border-radius: '20px'
  ios-datetime-picker-wheel-selection-color: '#ffe0e9'
```

## Options

| Name              | Type                       | Requirement  | Description                                                                                                                              | Default                  |
| ----------------- | -------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| type              | string                     | **Required** | `custom:ios-datetime-picker-card`                                                                                                          |                           |
| entity            | string                     | **Required** | [Input Datetime](https://www.home-assistant.io/integrations/input_datetime/) entity, with `has_date`/`has_time` matching `mode`            |                           |
| name              | string                     | Optional     | Card name                                                                                                                                   | Entity's `friendly_name` |
| mode              | `datetime`, `date`, `time` | Optional     | Which wheels to show: date + time, date only, or time only                                                                                  | `datetime`                |
| hour_mode         | `12` or `24`               | Optional     | Hour format. If `12`, the card shows an AM/PM wheel                                                                                         | `24`                      |
| hour_step         | number                     | Optional     | Granularity of the hour wheel                                                                                                               | `1`                       |
| minute_step       | number                     | Optional     | Granularity of the minute wheel                                                                                                             | `5`                       |
| second_step       | number                     | Optional     | Granularity of the second wheel (only with `hide.seconds: false`)                                                                           | `5`                       |
| month_position    | `left`, `middle`, `right`  | Optional     | Where the Month wheel sits relative to Day/Year (base order is Day, Year — `middle` inserts Month between them, `left`/`right` put it before/after both) | `middle`                  |
| compact_date      | boolean                    | Optional     | Replace the separate Month/Day/Year wheels with a single merged, relative-label date column                                                | `false`                   |
| delay             | number                     | Optional     | Delay in ms before updating the entity — see [Delay](#delay)                                                                                | `0`                       |
| layout            | object                     | Optional     | Layout configuration — see [below](#layout-object)                                                                                          | `none`                    |
| hide              | object                     | Optional     | Hide configuration — see [below](#hide-object)                                                                                              | `none`                    |
| tap_action        | action                     | Optional     | Home Assistant action to perform on tap                                                                                                     | `more-info`                |
| double_tap_action | action                     | Optional     | Home Assistant action to perform on double tap                                                                                              | `more-info`                |
| hold_action       | action                     | Optional     | Home Assistant action to perform on hold                                                                                                    | `more-info`                |
| link_values       | boolean                    | *Deprecated* | Ignored. Each wheel scrolls independently, as in the iOS picker.                                                                            | `false`                    |

Month names are localized using Home Assistant's selected language (`hass.language`), as is the
`compact_date` column's relative/weekday formatting.

### Layout object

| Name           | Value                     | Requirement  | Description                                                            | Default  |
| -------------- | ------------------------- | ------------ | ------------------------------------------------------------------------ | -------- |
| align_controls | `left`, `center`, `right` | Optional     | Horizontal alignment of the controls                                     | `center` |
| name           | `header`, `inside`        | Optional     | Whether to show the name as a header or inside the card body             | `header` |
| embedded       | boolean                   | Optional     | Chromeless style — disables padding, box shadow, and card header         | `false`  |
| thin           | boolean                   | Optional     | Reduced paddings and row height                                          | `false`  |
| hour_mode      | `single`, `double`        | *Deprecated* | Ignored. AM/PM is now its own wheel.                                     | `double` |

### Hide object

| Name    | Type    | Requirement | Description                                              | Default |
| ------- | ------- | ----------- | ---------------------------------------------------------- | ------- |
| name    | boolean | Optional    | Hides the card name                                         | `false` |
| icon    | boolean | Optional    | Hides the card icon (only with `layout.name: inside`)        | `false` |
| seconds | boolean | Optional    | Hides the seconds wheel                                      | `true`  |
| day     | boolean | Optional    | Hides the Day wheel (ignored with `compact_date: true`)      | `false` |
| month   | boolean | Optional    | Hides the Month wheel (ignored with `compact_date: true`)    | `false` |
| year    | boolean | Optional    | Hides the Year wheel (ignored with `compact_date: true`)     | `false` |

## Theme variables

The card picks up colors from your Lovelace theme automatically, but every part of it can be
overridden individually in your theme's config file.

### Card

| Name                                            | Default                        | Description                                                          |
| ------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------------- |
| `ios-datetime-picker-elements-background-color`  | `var(--primary-color)`          | Background color of the card header                                    |
| `ios-datetime-picker-text-color`                 | `white`                          | Card header text color                                                 |
| `ios-datetime-picker-icon-color`                 | `var(--primary-text-color)`     | Entity icon color (with `layout.name: inside`)                         |
| `ios-datetime-picker-border-radius`              | `var(--ha-card-border-radius)`  | Border radius of the card                                              |
| `ios-datetime-picker-control-padding`            | `8px`                            | Padding around the controls                                            |
| `ios-datetime-picker-accent-color`               | `var(--primary-color)`          | Keyboard focus ring                                                    |

### Wheel

| Name                                             | Default                              | Description                                                     |
| --------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------ |
| `ios-datetime-picker-wheel-selection-color`         | `var(--secondary-background-color)`   | Fill of the selection pill behind the current row                 |
| `ios-datetime-picker-wheel-selection-radius`        | `8px`                                  | Corner radius of the selection pill                                |
| `ios-datetime-picker-wheel-selected-text-color`     | `var(--primary-text-color)`           | Color of the selected value                                       |
| `ios-datetime-picker-wheel-text-color`              | `var(--secondary-text-color)`         | Color of the surrounding values                                   |
| `ios-datetime-picker-wheel-item-height`             | `34px`                                 | Row height                                                         |
| `ios-datetime-picker-wheel-item-width`              | `3.4ch`                                | Column width for numeric wheels (Hour/Minute/Second/Day/AM-PM)     |
| `ios-datetime-picker-wheel-visible-items`           | `5`                                     | Rows visible per column; sets the card height                      |
| `ios-datetime-picker-wheel-font-size`               | `1.45rem`                              | Value font size                                                    |
| `ios-datetime-picker-wheel-perspective`             | `120px`                                | Strength of the 3D effect. Larger is flatter                       |

The Month, Year, and `compact_date` wheels size themselves to fit their (locale-dependent) longest
label and don't use `ios-datetime-picker-wheel-item-width`.

## Delay

Every change is written to the entity through the `delay` debounce. Because a wheel passes through
every value on the way to the one you want, spinning one with `delay: 0` sends a `set_datetime`
call per value. Setting `delay` to `300` or so coalesces a spin into a single write:

```yaml
type: custom:ios-datetime-picker-card
entity: input_datetime.alarm
delay: 300
```

## Meta

**Quirkkle**

- [![GitHub][github-icon]][github-link] [Quirkkle][github-link]

Forked from [GeorgeSG/lovelace-time-picker-card](https://github.com/georgesg/lovelace-time-picker-card)
by Georgi Gardev — many thanks for the original stepper-era card that this project's config schema
and visual editor grew out of. MIT licensed, as before.

[hacs-shield]: https://img.shields.io/badge/HACS-Custom-orange.svg
[hacs-link]: https://hacs.xyz/docs/faq/custom_repositories/
[downloads-shield]: https://img.shields.io/github/downloads/Quirkkle/ios-datetime-picker-card/latest/total?color=brightgreen&logo=github
[downloads-link]: https://github.com/Quirkkle/ios-datetime-picker-card/releases
[releases-shield]: https://img.shields.io/github/release/Quirkkle/ios-datetime-picker-card.svg
[releases-link]: https://github.com/Quirkkle/ios-datetime-picker-card/releases
[maintenance-shield]: https://img.shields.io/maintenance/yes/2026.svg
[maintenance-link]: https://github.com/Quirkkle/ios-datetime-picker-card
[license-shield]: https://img.shields.io/github/license/Quirkkle/ios-datetime-picker-card?color=brightgreen
[license-link]: https://github.com/Quirkkle/ios-datetime-picker-card/blob/main/LICENSE
[github-icon]: http://i.imgur.com/9I6NRUm.png
[github-link]: https://github.com/Quirkkle/
