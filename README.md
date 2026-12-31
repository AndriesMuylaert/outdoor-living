# 🌿 Renson Pergola Card

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark_logo.png">
  <img src="docs/logo.png" alt="Pergola Card for RENSON Camargue" width="480">
</picture>

> **This integration was made possible with the help of [Claude](https://claude.ai) from Anthropic.**

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Andries%20Muylaert-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/AndriesMuylaert)

[![Open your Home Assistant instance and open this repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=AndriesMuylaert&repository=outdoor-living&category=plugin)

A configurable Home Assistant Lovelace card for **Renson pergolas** (such as the Camargue) using the [OverKiz](https://www.home-assistant.io/integrations/overkiz/) integration. Describe your own pergola — roofs, screens and LEDs — and the card draws and controls exactly that.

> *RENSON* and *Camargue* are registered trademarks of the Renson group. This card is an independent project and is not affiliated with or endorsed by Renson. Use it at your own risk.

## Features

- **Configurable pergola:** up to 2 roofs, 2 front screens, 1 left screen, 1 right screen and 3 LEDs. Anything you leave out is not drawn or shown.
- **Live front-view drawing:** roof panels follow the real tilt, screens drop to their real position, LED strips and their downlight appear when a light is on, with soft shadows.
- **Roofs:** open tilt / My (stop) / close tilt with live % readout. Panels can run **vertical** or **horizontal**.
- **Screens:** open / My (stop) / close with live % readout, for the front (with widths), left and right.
- **LEDs:** on / My (preferred position) / off, plus an optional position slider.
- **Quick-set rows:** one-tap 0 / 25 / 50 / 75 / 100 % for all roofs and screens, and Off / My (~50%) / On for the LEDs.
- **Automate:** up to 5 automations as on/off switches with your own text and the automation's own icon, plus a button in the editor that creates the missing ones.
- **Visual editor** to add and remove roofs, screens and LEDs.
- **Backwards compatible:** v1 configurations keep working without changes.
- **Colours:** frame and posts (default `RAL 9008`, structure anthracite), roof slats (default `RAL 9002`) and screen fabric (default Sergé `SC3030` charcoal / antraciet) are each configurable. Frame and slats take a RAL code or a `#hex` value, the screens a Sergé fabric reference of the Renson fabric guide or a `#hex` value.
- **Labels and status:** roofs, LEDs, screens and side screens are named in the drawing, with their state (`closed` / `open` / `45%`, `on` / `off`) or percentage.
- **Nature:** optional trees, shrubs, flowers and a flagstone edge around the pergola (`show_nature`, on by default).
- **Follows your Home Assistant theme:** transparent background, theme colours and fonts (light and dark), no hover effects, tap-friendly buttons without lingering highlight.

## Preview

The drawings below are produced by the card's own renderer. They show the pergola drawing only; the controls sit underneath it in the card. Colours, labels and states follow your configuration and the live entity states.

**A. Compact** (1 vertical roof at 70%, 1 front screen at 35%, 1 LED; example A below):

![Compact pergola](./docs/pergola-compact.png)

**B. A Camargue** (1 vertical roof tilted at 45%, front screens 60 / 30 %, 2 LEDs; example B below, same as the v1 layout):

![Camargue pergola](./docs/pergola-current.png)

**C. Large setup in anthracite** (`color: RAL 7016`, 2 horizontal roofs, 2 front screens, 2 side screens, 3 LEDs, two of them on the lower row and one on the upper row of the roofs):

![Large pergola](./docs/pergola-large.png)

**Two vertical roofs with a person for scale** (`show_person: true`, 3 LEDs, one off):

![Pergola with person](./docs/pergola-person.png)

**White pergola** (`color: RAL 9016`, 2 roofs, one fully open and one at 55%, `show_person: false`):

![White pergola](./docs/pergola-white.png)

**Without nature** (`show_nature: false`):

![Pergola without nature](./docs/pergola-no-nature.png)

## Installation

### Via HACS (recommended)

Click the button to open this repository in HACS on your own Home Assistant (it asks for your instance URL the first time), then choose **Download**:

[![Open your Home Assistant instance and open this repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=AndriesMuylaert&repository=outdoor-living&category=plugin)

Or add it by hand:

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
color: RAL 9008                # optional, frame and posts (RAL code or #hex), default RAL 9008
slats_color: RAL 9002          # optional, roof slats, default RAL 9002
screen_color: SC3030           # optional, Sergé fabric reference (default SC3030), or #hex
show_nature: true              # trees, shrubs, flowers (default true)
reverse_buttons:               # swap the up / down arrows per group (default false)
  roofs: false
  screens: false
  leds: false
automations:                   # optional, up to 5 switches in an "Automate" section
  - entity: automation.open_camargue_dak_when_freezing
    name: OPEN the ROOF 5% when it starts freezing
  - entity: automation.close_camargue_screens_when_sunset
    name: CLOSE the SCREENS at sunset
automation_settings:           # optional, used by the editor's "Create the missing automations" button (values shown are the defaults)
  weather: weather.buienradar  # weather entity used by the generated automations
  master_switch: input_boolean.automations  # automations only run when this is on (empty = no condition)
  freeze_temp: 1               # freezing when the temperature drops below this
  freeze_open_seconds: 2       # roof opens for this many seconds of tilt when freezing
  snow_open_seconds: 10        # roof opens for this many seconds of tilt when snowing
  wind_speed: 40               # windy above this wind speed
  wind_gust: 75                # strong gusts above this (snow opens the roof, rain does not close it)
button_text: false             # true = text instead of arrows (roof CLOSE/OPEN, screen UP/DOWN, LED ON/OFF)
transparent_background: true   # follow the Home Assistant theme (default true)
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
| `color` | Colour of the posts and the roof frame: a RAL code (`RAL 7016`, `ral7016` or `7016`) from the table below, or any `#rrggbb` / `#rgb` value. Default is `RAL 9008` (structure anthracite grey). |
| `slats_color` | Colour of the roof slats, same formats as `color`. Default is `RAL 9002`. Very dark colours are lightened a little in the drawing so the slats stay visible. |
| `screen_color` | Screen fabric: a Sergé glass-fibre reference from the Renson fabric guide (default `SC3030`, charcoal / antraciet) from the table below, written like `SC3030`, `sc 3030` or `SC5 3030`, or any `#hex` value. The percentage text switches to dark on light fabrics. |
| `reverse_buttons` | `roofs`, `screens`, `leds` (each `true` / `false`, default `false`). By default the up arrow closes a roof or screen and turns a LED on, and the down arrow does the opposite. Set a group to `true` to swap its arrows. |
| `button_text` | `true` replaces the arrows with text: roof `CLOSE` (up) / `OPEN` (down), screen `UP` / `DOWN`, LED `ON` / `OFF`. The text follows the action, so with `reverse_buttons` the words swap places too. Default `false`. |
| `automations[]` | Up to 5 Home Assistant automations shown as switches (with the automation icon) in an **Automate** section below the lighting. Each has `entity` (an `automation.*`, required) and `name` (the text; defaults to the automation's friendly name). Tapping the switch calls `automation.turn_on` / `automation.turn_off`. v1 configurations without this key show the five Camargue automations (freezing, snow, rain, wind, sunset); a new card from the picker starts with them too. |
| `automation_settings` | `weather` (default `weather.buienradar`), `master_switch` (`input_boolean.automations`, empty for none), `freeze_temp` (1), `freeze_open_seconds` (2), `snow_open_seconds` (10), `wind_speed` (40) and `wind_gust` (75). Only used when the editor creates the missing automations. Use the units of your weather entity. |
| `show_nature` | `true` (default) draws trees, shrubs, flowers and a flagstone edge around the pergola, `false` draws only the pergola on a ground line. |
| `transparent_background` | `true` (default) gives the card no background of its own, so it follows your Home Assistant theme and dashboard. `false` uses the normal card background of your theme. |

The card shows a clear error when a limit is exceeded (for example 3 roofs or 4 LEDs) or an `entity` is missing.

### Screen fabrics

The screen fabrics are the Sergé glass-fibre fabrics of the Renson fabric guide ("Typologie doeken", pages 212-213). Use the reference as `screen_color`. The default is `SC3030`, the charcoal / antraciet fabric. Fabrics with a RAL equivalent are drawn in that RAL colour. The other colours are my estimates from the printed swatches, and the guide notes that printed colours can differ from the real fabric, so use a `#hex` value for an exact match.

**Colours with a corresponding RAL colour**

| `screen_color` | Drawn colour | Note |
|---|---|---|
| `SC0202` | #F4F4F4 | RAL 9003 |
| `SC2020` | #E6D2B5 | RAL 1015 |
| `SC4949` | #A5A5A5 | RAL 9006 |
| `SC0707` | #B0B0A9 | RAL 7038 |
| `SC0101` | #7D7F7D | RAL 7037 |
| `SC1111` | #8F8B7C | RAL 7048 |
| `SC5959` | #293133 | RAL 7016 |
| `SC3030` | #23282B | charcoal / antraciet, RAL 7021 |
| `SC6060` | #0A0A0D | RAL 9005 |

**Other colours**

| `screen_color` | Drawn colour | Note |
|---|---|---|
| `SCM36` | #E4E6E6 | - |
| `SC2002` | #E6DCC8 | - |
| `SCM45` | #A39E94 | - |
| `SC1002` | #D7C5AA | - |
| `SC0110` | #8A7B6E | - |
| `SC0102` | #9AA0A4 | - |
| `SCM31` | #BDBDBD | - |
| `SC0207` | #B9ADAA | - |
| `SC0606` | #4B3F37 | - |
| `SC1011` | #3A3A36 | - |
| `SC0130` | #2D3744 | - |
| `SC1006` | #8C6F4E | - |
| `SC2050` | #7E8D84 | - |
| `SCM33` | #6E7A8C | - |
| `SC0140` | #2E3A55 | - |

**Architects' selection**

| `screen_color` | Drawn colour | Note |
|---|---|---|
| `SC3131` | #6E7167 | - |
| `SC3231` | #7F7A63 | - |
| `SC3232` | #8A8060 | - |
| `SC3301` | #565A55 | - |
| `SC3332` | #6D6A5D | - |
| `SC3333` | #6A6C66 | - |

### RAL colours

The RAL values are digital approximations (RAL 9008 is a Renson structure coating that is not in RAL Classic; it is drawn close to RAL 7016). Use a `#hex` value for an exact match with your own pergola.

| RAL | Name | RAL | Name |
|---|---|---|---|
| 1013 | Oyster white | 7038 | Agate grey |
| 1015 | Light ivory | 7039 | Quartz grey |
| 3004 | Purple red | 7040 | Window grey |
| 5008 | Grey blue | 8014 | Sepia brown |
| 5014 | Pigeon blue | 8017 | Chocolate brown |
| 6005 | Moss green | 9001 | Cream |
| 6009 | Fir green | 9002 | Grey white (default slats) |
| 7011 | Iron grey | 9003 | Signal white |
| 7012 | Basalt grey | 9005 | Jet black |
| 7015 | Slate grey | 9006 | White aluminium |
| 7016 | Anthracite grey | 9007 | Grey aluminium |
| 7021 | Black grey | 9008 | Structure anthracite grey (default frame) |
| 7022 | Umbra grey | 9010 | Pure white |
| 7024 | Graphite grey | 9016 | Traffic white |
| 7035 | Light grey | 9017 | Traffic black |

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

### Creating the automations

In the visual editor, the **Automate** group shows how many of the listed automations exist. Check the weather entity, the optional master switch and the thresholds (they start with the Camargue values) and press **Create the missing automations**. The card then creates each missing automation in Home Assistant (this needs an administrator account) and reloads the automations. Existing automations are never changed. The result is exactly the YAML of the example below, with the roofs and screens of your card filled in. The kind is recognised from the entity id:

| Entity id contains | Trigger | Condition | Action |
|---|---|---|---|
| `freez` | temperature below `freeze_temp` | roofs closed | open tilt, wait `freeze_open_seconds`, stop |
| `snow` | weather becomes `snowy`, or `wind_gust_speed` above `wind_gust` | roofs closed | open tilt, wait `snow_open_seconds`, stop |
| `rain` | weather becomes `pouring` / `rainy` | roofs open and `wind_gust_speed` below `wind_gust` | close tilt |
| `wind` | weather becomes `windy`, or `wind_speed` above `wind_speed` | | each screen that is open: close |
| `sunset` | sun sets | | each screen that is open: close |

All of them also need the master switch to be on (when one is set). The new automation gets the name that matches your entity id, for example `automation.close_camargue_dak_if_raining` becomes "Close camargue dak if raining". Automations whose id matches none of these words are skipped. Open the created automations in Home Assistant afterwards to adjust them.

### Example: the five Camargue automations

These are the automations behind the default switches, taken from a working setup and written with entity ids instead of device ids. Paste them into `automations.yaml` (or create them in the UI from YAML) and adapt the entities: `weather.buienradar` is the weather entity, `cover.camargue_roof` the roof, `cover.camargue_screen_left` / `cover.camargue_screen_right` the screens and `input_boolean.automations` an optional master switch (remove that condition if you have none). The aliases are chosen so that Home Assistant gives them the entity ids used as card defaults, such as `automation.open_camargue_dak_when_freezing`. If your automations have other entity ids, rename them in the UI or list their ids under `automations:` in the card.

```yaml
- id: camargue_dak_open_when_freezing
  alias: Open camargue dak when freezing
  description: Opens the roof about 5% (2 seconds of tilt) when it starts freezing, so the slats do not freeze shut
  triggers:
    - trigger: numeric_state
      entity_id: weather.buienradar
      attribute: temperature
      below: 1
  conditions:
    - condition: state
      entity_id: input_boolean.automations
      state: "on"
    - condition: state
      entity_id: cover.camargue_roof
      state: closed
  actions:
    - action: cover.open_cover_tilt
      target:
        entity_id: cover.camargue_roof
    - delay:
        seconds: 2
    - action: cover.stop_cover_tilt
      target:
        entity_id: cover.camargue_roof
  mode: single

- id: camargue_dak_open_when_snowy
  alias: Open camargue dak when snowy
  description: Opens the roof about 50% (10 seconds of tilt) when it starts snowing or when the wind gusts get strong
  triggers:
    - trigger: state
      entity_id: weather.buienradar
      to: snowy
    - trigger: numeric_state
      entity_id: weather.buienradar
      attribute: wind_gust_speed
      above: 75
  conditions:
    - condition: state
      entity_id: input_boolean.automations
      state: "on"
    - condition: state
      entity_id: cover.camargue_roof
      state: closed
  actions:
    - action: cover.open_cover_tilt
      target:
        entity_id: cover.camargue_roof
    - delay:
        seconds: 10
    - action: cover.stop_cover_tilt
      target:
        entity_id: cover.camargue_roof
  mode: single

- id: camargue_dak_close_if_raining
  alias: Close camargue dak if raining
  description: Closes the roof when it rains, unless the wind gusts are strong
  triggers:
    - trigger: state
      entity_id: weather.buienradar
      to:
        - pouring
        - rainy
  conditions:
    - condition: state
      entity_id: input_boolean.automations
      state: "on"
    - condition: state
      entity_id: cover.camargue_roof
      state: open
    - condition: numeric_state
      entity_id: weather.buienradar
      attribute: wind_gust_speed
      below: 75
  actions:
    - action: cover.close_cover_tilt
      target:
        entity_id: cover.camargue_roof
  mode: single

- id: camargue_screens_close_when_windy
  alias: Close camargue screens when windy
  description: Closes the screens that are open when it is windy or the wind speed is high
  triggers:
    - trigger: state
      entity_id: weather.buienradar
      to: windy
    - trigger: numeric_state
      entity_id: weather.buienradar
      attribute: wind_speed
      above: 40
  conditions:
    - condition: state
      entity_id: input_boolean.automations
      state: "on"
  actions:
    - if:
        - condition: state
          entity_id: cover.camargue_screen_left
          state: open
      then:
        - action: cover.close_cover
          target:
            entity_id: cover.camargue_screen_left
    - if:
        - condition: state
          entity_id: cover.camargue_screen_right
          state: open
      then:
        - action: cover.close_cover
          target:
            entity_id: cover.camargue_screen_right
  mode: single

- id: camargue_screens_close_when_sunset
  alias: Close camargue screens when sunset
  description: Closes the screens that are open at sunset
  triggers:
    - trigger: sun
      event: sunset
      offset: 0
  conditions:
    - condition: state
      entity_id: input_boolean.automations
      state: "on"
  actions:
    - if:
        - condition: state
          entity_id: cover.camargue_screen_left
          state: open
      then:
        - action: cover.close_cover
          target:
            entity_id: cover.camargue_screen_left
    - if:
        - condition: state
          entity_id: cover.camargue_screen_right
          state: open
      then:
        - action: cover.close_cover
          target:
            entity_id: cover.camargue_screen_right
  mode: single
```

The matching card configuration:

```yaml
automations:
  - entity: automation.open_camargue_dak_when_freezing
    name: OPEN the ROOF 5% when it starts freezing
  - entity: automation.open_camargue_dak_when_snowy
    name: OPEN the ROOF when it starts snowing
  - entity: automation.close_camargue_dak_if_raining
    name: CLOSE the ROOF when raining
  - entity: automation.close_camargue_screens_when_windy
    name: CLOSE the SCREENS when windy or wind gusts
  - entity: automation.close_camargue_screens_when_sunset
    name: CLOSE the SCREENS at sunset
```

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

**C. Large setup:** see the configuration at the top of this section (2 horizontal roofs, 2 front and 2 side screens). Add two more LEDs on roof 2 (`roof: 2`, `position: 20` and `80`) and `color: RAL 7016` to get the picture in the preview.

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

**Author:** [Andries Muylaert](https://github.com/AndriesMuylaert)

This integration was made possible with the help of **[Claude](https://claude.ai)** from [Anthropic](https://www.anthropic.com).

## License

MIT

## Support

Do you enjoy this project? You can support me by buying me a coffee ☕ Scan the QR code or click it. Thank you!

[![QR code to buy Andries Muylaert a coffee](./docs/buymeacoffee-qr.png)](https://www.buymeacoffee.com/AndriesMuylaert)
