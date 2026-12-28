# 🌿 Renson Pergola Card

> **This integration was fully generated with [Claude](https://claude.ai) by Anthropic.**

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![Default](https://img.shields.io/badge/Default-Integration-blue.svg?style=for-the-badge&logo=homeassistant&logoColor=white)](https://www.home-assistant.io)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Andries%20Muylaert-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/AndriesMuylaert)

A configurable Home Assistant Lovelace card for **Renson pergolas** (such as the Camargue) using the [OverKiz](https://www.home-assistant.io/integrations/overkiz/) integration. Describe your own pergola — roofs, screens and LEDs — and the card draws and controls exactly that.

## Features

- **Configurable pergola:** up to 2 roofs, 2 front screens, 1 left screen, 1 right screen and 3 LEDs. Anything you leave out is not drawn or shown.
- **Live front-view drawing:** roof panels follow the real tilt, screens drop to their real position, LED strips and their downlight appear when a light is on, with soft shadows.
- **Roofs:** open tilt / My (stop) / close tilt with live % readout. Panels can run **vertical** or **horizontal**.
- **Screens:** open / My (stop) / close with live % readout, for the front (with widths), left and right.
- **LEDs:** on / My (preferred position) / off, plus an optional position slider.
- **Quick-set rows:** one-tap 0 / 25 / 50 / 75 / 100 % for all roofs and screens, and Off / My (~50%) / On for the LEDs.
- **Visual editor** to add and remove roofs, screens and LEDs.
- **Backwards compatible:** v1 configurations keep working without changes.
- Dark theme, no hover effects, tap-friendly buttons without lingering highlight.

## Preview

Drawings below are produced by the card's own renderer (the pergola drawing only; the controls sit underneath it).

**Your current Camargue** (1 roof, front screens 60 / 30, 2 LEDs, v1 configuration):

![Camargue pergola](./docs/pergola-current.png)

**Large setup** (2 horizontal roofs, 2 front + 2 side screens, 3 LEDs, person for scale):

![Large pergola](./docs/pergola-large.png)

**Vertical roof with a person for scale** (`show_person: true`):

![Pergola with person](./docs/pergola-person.png)

## Installation

### Via HACS (recommended)

1. Open **HACS → Frontend**.
2. Click the **⋮ menu → Custom repositories**.
3. Add `https://github.com/AndriesMuylaert/outdoor-living` with category **Dashboard** (Lovelace).
4. Find **Renson Pergola Card** and click **Download**.
5. Reload your browser.

### Manual

1. Download `renson-pergola-card.js` from the [latest release](https://github.com/AndriesMuylaert/outdoor-living/releases).
2. Copy it to `config/www/renson-pergola-card.js`.
3. In HA → **Settings → Dashboards → Resources**, add `/local/renson-pergola-card.js` as a **JavaScript module**.
4. Reload your browser.

## Configuration

Add a card with type `custom:renson-pergola-card`, either with the visual editor or in YAML.

```yaml
type: custom:renson-pergola-card
name: Garden pergola
roofs:                         # max 2
  - entity: cover.roof_1
    orientation: horizontal    # vertical (default) | horizontal
    width: 50                  # % of the pergola width
  - entity: cover.roof_2
    orientation: horizontal
    width: 50
screens:
  front:                       # max 2
    - { entity: cover.front_1, width: 50 }
    - { entity: cover.front_2, width: 50 }
  left:                        # max 1
    - { entity: cover.side_left }
  right:                       # max 1
    - { entity: cover.side_right }
leds:                          # max 3
  - light: light.led_1
    roof: 1                    # which roof the LED sits in (default 1)
    position: 50               # 0-100, where on that roof (default: spread evenly)
    my_button: button.led_1_my # optional, enables the My button and the 50% quick-set
    slider: number.led_1_pos   # optional, shows a position slider
quick_set:                     # each: all (default) | each | false
  roofs: all                   # one row for all roofs, one row for each roof, or none
  screens: each                # all | each | grouped (one row for the front screens + one row for each side screen) | false
  leds: all                    # one row for all LEDs, one row for each LED, or none
show_person: false             # optional, silhouette for scale
screen_height: 3               # metres, only used to scale the person
```

### Options

| Key | Description |
|---|---|
| `name` | Card title. |
| `roofs[]` | `entity` (required), `name`, `orientation` (`vertical` / `horizontal`), `width` (%). Widths are scaled so the roofs fill the pergola. |
| `screens.front[]` | `entity` (required), `name`, `width` (%). If the total is below 100 the rest is drawn as a post. Over 100 is scaled down. |
| `screens.left[]`, `screens.right[]` | `entity` (required), `name`. Drawn as a small bar beside the pergola. |
| `leds[]` | `light` (required), `name`, `roof`, `position`, `my_button`, `slider`. |
| `quick_set` | `roofs`, `screens`, `leds`. Each is `all` (one row for all), `each` (one row for each roof / screen / LED) or `false` (no quick-set). `screens` also accepts `grouped`: one row for the front screens together and one row for each side screen. Roofs and screens get 0 / 25 / 50 / 75 / 100 %, LEDs get 0 / 50 / 100 %. The old values `true` and `per_side` still work (`all` and `each`). |
| `show_person`, `screen_height` | Optional person silhouette (1.75 m) drawn to the scale of the screens. |

The card shows a clear error when a limit is exceeded (for example 3 roofs or 4 LEDs) or an `entity` is missing.

### Roof panels and LEDs

- **Vertical roof:** the roof is drawn as wide panels (each as wide as half the roof height) that tilt with the roof. An LED is a thin strip through the middle of one panel; `position` selects the panel from left to right.
- **Horizontal roof:** two wide rows run along the whole roof width. An LED is a thin strip through the middle of a row: `position` 0–49 is the upper row, 50–100 the lower row. Light from the upper row is drawn fainter.
- A lit LED casts a downlight. On a vertical roof it is a narrow cone, on a horizontal roof a wide curtain. Its strength follows the `brightness` attribute when the light provides one.

### Upgrading from v1

Existing v1 configurations (`roof_cover`, `screen_left`, `screen_right`, `led_left`, `led_right`, `led_left_slider`, `led_right_slider`, `led_left_button`, `led_right_button`) keep working unchanged. They are translated to: 1 vertical roof, front screens 60 / 30 and 2 LEDs at positions 60 / 30 on that roof. Opening the visual editor shows the translated configuration in the new format.

### Entity IDs with OverKiz

OverKiz entity IDs are generated from the device names you configured in the Somfy/Renson app. Open **Developer Tools → States** and search for your devices to find the exact IDs. Typical patterns for a Camargue:

| Device | Typical entity ID |
|---|---|
| Roof (louvres) | `cover.camargue_roof` |
| Screen left / right | `cover.camargue_screen_left`, `cover.camargue_screen_right` |
| LED left / right | `light.camargue_led_left`, `light.camargue_led_right` |
| LED position (number) | `number.camargue_led_li_my_position`, `number.camargue_led_rec_my_position` |
| LED My button | `button.camargue_led_li_my_position`, `button.camargue_led_rec_my_position` |

## Example configurations

**A. Compact:** 1 roof, 1 front screen, 1 LED

```yaml
type: custom:renson-pergola-card
name: Terrace
roofs:
  - entity: cover.roof
screens:
  front:
    - { entity: cover.screen_front, width: 100 }
leds:
  - { light: light.led, roof: 1, position: 50, my_button: button.led_my }
```

**B. A Camargue with 2 front screens and 2 LEDs** (the v1 layout in the new format)

```yaml
type: custom:renson-pergola-card
name: Renson Camargue
roofs:
  - entity: cover.camargue_roof
screens:
  front:
    - { entity: cover.camargue_screen_left,  width: 60 }
    - { entity: cover.camargue_screen_right, width: 30 }
leds:
  - light: light.camargue_led_left
    position: 60
    my_button: button.camargue_led_li_my_position
    slider: number.camargue_led_li_my_position
  - light: light.camargue_led_right
    position: 30
    my_button: button.camargue_led_rec_my_position
    slider: number.camargue_led_rec_my_position
```

**C. Large setup:** see the configuration at the top of this section (2 horizontal roofs, 2 front and 2 side screens, 3 LEDs).

## Controls reference

| Control | Open / On | Stop (My) | Close / Off |
|---|---|---|---|
| Roof | `cover.open_cover_tilt` | `cover.stop_cover_tilt` | `cover.close_cover_tilt` |
| Screens | `cover.open_cover` | `cover.stop_cover` | `cover.close_cover` |
| LEDs | `light.turn_on` | `button.press` (My position) | `light.turn_off` |
| LED position | `number.set_value` via slider | — | — |

The **My** button sends the OverKiz "preferred position" command, which works if you have a My position programmed in the Renson / Somfy app.

### Quick-set rows

| Row | Action |
|---|---|
| Roofs (0 / 25 / 50 / 75 / 100 %) | `cover.set_cover_tilt_position` with the chosen `tilt_position`, on every roof (`all`) or on the roof the row belongs to (`each`). |
| Screens (0 / 25 / 50 / 75 / 100 %) | `cover.set_cover_position` with the chosen `position`. With `all` one row sets every screen; with `each` every screen has its own row; with `grouped` the front screens share one row and each side screen has its own. |
| LEDs, 0 % | `light.turn_off` on every LED (`all`) or on one LED (`each`). |
| LEDs, 50 % | `button.press` on the `my_button` of every LED that has one (or of the one LED, with `each`). |
| LEDs, 100 % | `light.turn_on` on every LED. |

> **Why only 3 LED buttons?** On the Camargue hardware the LED position entity does not give real dimming: the remote only produces a visible change through its "My" button (a preset around 50%), with on and off as the only other reliable states. Quick-set buttons for 25% and 75% would do nothing, so they are not offered.

## Behaviour notes

- Buttons only react while pressed. There is no hover glow and no highlight lingers after a tap.
- The card only redraws when a relevant entity changes, so a slider you are dragging is not interrupted by unrelated updates.
- Percentages come straight from the entities: tilt for roofs, `current_position` for screens. A screen's dark area shows how far it has dropped.

## Requirements

- Home Assistant **2023.1** or newer
- [OverKiz](https://www.home-assistant.io/integrations/overkiz/) integration configured
- A Renson pergola connected via a Somfy TaHoma / OverKiz hub

## Credits

This integration was fully generated with **[Claude](https://claude.ai)** by [Anthropic](https://www.anthropic.com).

## License

MIT
