/**
 * Renson Pergola Card
 * A configurable Home Assistant Lovelace card for Renson pergolas (e.g. Camargue)
 * via the OverKiz integration.
 *
 * GitHub: https://github.com/AndriesMuylaert/outdoor-living
 * Version: 3.9.0
 */

const CARD_VERSION = '3.9.0';

// Maximum number of devices the card can draw and control.
const LIMITS = { roofs: 2, front: 2, left: 1, right: 1, leds: 3, automations: 5 };

// The Camargue automations used by v1 configurations and the new-card stub.
const DEFAULT_AUTOMATIONS = [
  { entity: 'automation.open_camargue_dak_when_freezing', name: 'OPEN the roofs 5% when it starts freezing' },
  { entity: 'automation.open_camargue_dak_when_snowy', name: 'OPEN the roofs when it starts snowing' },
  { entity: 'automation.close_camargue_dak_if_raining', name: 'CLOSE the roofs when raining' },
  { entity: 'automation.close_camargue_screens_when_windy', name: 'CLOSE the screens when windy or wind gusts' },
  { entity: 'automation.close_camargue_screens_when_sunset', name: 'CLOSE the screens at sunset' },
];

const ORIENTATIONS = ['vertical', 'horizontal'];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function num(v, fallback) {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Tilt % -> visual open angle in degrees (0 = closed/flat, 100 = 75deg)
function tiltToAngle(pct) {
  return (pct / 100) * 75;
}

// HA cover position (0..100). Falls back to the open/closed state.
function coverPct(stateObj) {
  if (!stateObj) return 0;
  const pos = stateObj.attributes?.current_position;
  if (pos !== undefined && pos !== null) return Math.round(pos);
  if (stateObj.state === 'open') return 100;
  return 0;
}

function tiltPct(stateObj) {
  if (!stateObj) return 0;
  const pos = stateObj.attributes?.current_tilt_position;
  if (pos !== undefined && pos !== null) return Math.round(pos);
  if (stateObj.state === 'open') return 100;
  return 0;
}

// ---------------------------------------------------------------------------
// Configuration
//
// New schema:
//   roofs:   [{ entity, name?, orientation?: vertical|horizontal, width? }]   (max 2)
//   screens: { front: [{ entity, name?, width? }]  (max 2),
//              left:  [{ entity, name? }]          (max 1),
//              right: [{ entity, name? }]          (max 1) }
//   leds:    [{ light, name?, roof?: 1|2, position?: 0-100, my_button?, slider? }] (max 3)
//   quick_set: { roofs: all|each|false, screens: all|each|grouped|false, leds: all|each|false }
//   reverse_buttons: { roofs, screens, leds } swap the up / down arrows (default false)
//   button_text: true shows text (roof CLOSE/OPEN, screen UP/DOWN, LED ON/OFF) instead of arrows
//   automations: [{ entity: automation.x, name }] (max 5) shown as switches in an "Automate" section
//   automation_settings: { weather, master_switch, freeze_temp, freeze_open_seconds, snow_open_seconds, wind_speed, wind_gust }
//     used by the editor to create missing automations (defaults are the Camargue values)
//   show_person, screen_height (metres)
//   color: RAL code ("RAL 7016", "7016") or #hex for the pergola frame and slats (default RAL 9008)
//   slats_color: colour of the roof slats (default RAL 9002); screen_color: screen fabric (default SC3030, anthracite)
//   show_nature (default true), transparent_background (default true)
//
// The previous flat keys (roof_cover, screen_left, ...) are translated
// automatically so existing dashboards keep working.
// ---------------------------------------------------------------------------

function asList(value, key, max) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error(`${key} must be a list`);
  if (value.length > max) {
    throw new Error(`${key}: at most ${max} item${max === 1 ? '' : 's'} allowed (got ${value.length})`);
  }
  return value;
}

function entityId(item, path) {
  const id = typeof item === 'string' ? item : item?.entity;
  if (!id || typeof id !== 'string') throw new Error(`${path}.entity is required`);
  return id;
}

// Share 100% between items; honour given widths. mode 'fill' scales to exactly
// 100, mode 'max' only scales down when the total exceeds 100.
function normalizeWidths(items, mode) {
  if (!items.length) return items;
  const share = 100 / items.length;
  const widths = items.map((i) => {
    const w = num(i.width, share);
    return w > 0 ? w : share;
  });
  const total = widths.reduce((a, b) => a + b, 0);
  const scale = mode === 'fill' ? 100 / total : total > 100 ? 100 / total : 1;
  return items.map((item, idx) => ({ ...item, width: widths[idx] * scale }));
}

function normalizeQuickSet(raw) {
  const qs = raw && typeof raw === 'object' ? raw : {};
  // Each group is false (no quick-set), 'all' (one row for the whole group) or
  // 'each' (one row per roof / screen / LED). true and per_side are kept as aliases.
  const mode = (key) => {
    let v = qs[key];
    if (v === true || v === undefined) v = 'all';
    if (v === 'per_side') v = 'each';
    if (v === 'grouped' && key !== 'screens') v = 'invalid';
    if (v !== false && v !== 'all' && v !== 'each' && v !== 'grouped') {
      throw new Error(`quick_set.${key} must be all, each${key === 'screens' ? ', grouped' : ''} or false`);
    }
    return v;
  };
  return { roofs: mode('roofs'), screens: mode('screens'), leds: mode('leds') };
}

// Common RAL Classic colours (digital approximations).
const RAL_COLORS = {
  1013: ['#E3D9C6', 'Oyster white'],
  1015: ['#E6D2B5', 'Light ivory'],
  3004: ['#6B1C23', 'Purple red'],
  5008: ['#26252D', 'Grey blue'],
  5014: ['#637D96', 'Pigeon blue'],
  6005: ['#2F4538', 'Moss green'],
  6009: ['#27352A', 'Fir green'],
  7011: ['#555D61', 'Iron grey'],
  7012: ['#4D5645', 'Basalt grey'],
  7015: ['#51565C', 'Slate grey'],
  7016: ['#293133', 'Anthracite grey'],
  7021: ['#23282B', 'Black grey'],
  7022: ['#332F2C', 'Umbra grey'],
  7024: ['#474A51', 'Graphite grey'],
  7035: ['#CBD0CC', 'Light grey'],
  7038: ['#B0B0A9', 'Agate grey'],
  7039: ['#6C6960', 'Quartz grey'],
  7040: ['#9DA3A6', 'Window grey'],
  8014: ['#4E3B31', 'Sepia brown'],
  8017: ['#45322E', 'Chocolate brown'],
  9001: ['#E9E0D2', 'Cream'],
  9005: ['#0A0A0D', 'Jet black'],
  9006: ['#A5A5A5', 'White aluminium'],
  9007: ['#8F8F8F', 'Grey aluminium'],
  9008: ['#2F3437', 'Structure anthracite grey'], // Renson structure coating, close to 7016
  9002: ['#E7EBDA', 'Grey white'],
  9003: ['#F4F4F4', 'Signal white'],
  9010: ['#F1EDE1', 'Pure white'],
  9016: ['#F1F0EA', 'Traffic white'],
  9017: ['#29292A', 'Traffic black'],
};

const DEFAULT_COLOR = 'RAL 9008'; // frame and posts
const DEFAULT_SLATS = 'RAL 9002'; // roof slats
const DEFAULT_SCREEN = 'SC3030'; // screen fabric

// Screen fabrics: the Sergé glass-fibre fabrics of the Renson fabric guide (Typologie
// doeken, p. 212-213). A reference is "SC" + 4 digits. Fabrics that have a RAL
// equivalent use that RAL colour. The others are my estimates from the printed
// swatches, and the guide notes that printed colours can differ from the real fabric.
const FABRIC_COLORS = {
  // colours with a corresponding RAL colour
  SC0202: ['#F4F4F4', 'SC0202 (RAL 9003)'],
  SC2020: ['#E6D2B5', 'SC2020 (RAL 1015)'],
  SC4949: ['#A5A5A5', 'SC4949 (RAL 9006)'],
  SC0707: ['#B0B0A9', 'SC0707 (RAL 7038)'],
  SC0101: ['#7D7F7D', 'SC0101 (RAL 7037)'],
  SC1111: ['#8F8B7C', 'SC1111 (RAL 7048)'],
  SC5959: ['#293133', 'SC5959 (RAL 7016)'],
  SC3030: ['#23282B', 'SC3030 charcoal / antraciet (RAL 7021)'],
  SC6060: ['#0A0A0D', 'SC6060 (RAL 9005)'],
  // other colours
  SCM36: ['#E4E6E6', 'SCM36'],
  SC2002: ['#E6DCC8', 'SC2002'],
  SCM45: ['#A39E94', 'SCM45'],
  SC1002: ['#D7C5AA', 'SC1002'],
  SC0110: ['#8A7B6E', 'SC0110'],
  SC0102: ['#9AA0A4', 'SC0102'],
  SCM31: ['#BDBDBD', 'SCM31'],
  SC0207: ['#B9ADAA', 'SC0207'],
  SC0606: ['#4B3F37', 'SC0606'],
  SC1011: ['#3A3A36', 'SC1011'],
  SC0130: ['#2D3744', 'SC0130'],
  SC1006: ['#8C6F4E', 'SC1006'],
  SC2050: ['#7E8D84', 'SC2050'],
  SCM33: ['#6E7A8C', 'SCM33'],
  SC0140: ['#2E3A55', 'SC0140'],
  // Architects' selection
  SC3131: ['#6E7167', 'SC3131'],
  SC3231: ['#7F7A63', 'SC3231'],
  SC3232: ['#8A8060', 'SC3232'],
  SC3301: ['#565A55', 'SC3301'],
  SC3332: ['#6D6A5D', 'SC3332'],
  SC3333: ['#6A6C66', 'SC3333'],
};
const FABRIC_ALIASES = { CHARCOAL: 'SC3030', ANTRACIET: 'SC3030', ANTRACITE: 'SC3030', ANTHRACITE: 'SC3030' };

// "RAL 7016", "ral7016", "7016", 7016 or "#293133" -> "#293133"; empty -> null
function parseColor(v) {
  if (v === undefined || v === null || v === '' || v === false) return null;
  const t = String(v).trim();
  const hex = t.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1];
    return `#${h.toLowerCase()}`;
  }
  const ral = t.match(/^(?:ral)?[\s-]*(\d{4})$/i);
  if (ral && RAL_COLORS[ral[1]]) return RAL_COLORS[ral[1]][0].toLowerCase();
  throw new Error(`color: unknown colour "${t}" - use a RAL code from the README (e.g. RAL 7016) or a #hex value`);
}

// Screen fabric: "SC3030", "Sergé SC 3030", a RAL code or a #hex value
function parseScreenColor(v) {
  if (v === undefined || v === null || v === '') v = DEFAULT_SCREEN;
  const text = String(v).trim();
  const word = text.toUpperCase().replace(/SUNCONFEX|SERG[EÉ]|[\s_-]+/g, '');
  let key = FABRIC_COLORS[word] ? word : FABRIC_ALIASES[word];
  if (!key) {
    const m = word.match(/^SC\d?(\d{4})$/); // "SC5 3030" (Sunconfex notation) -> SC3030
    if (m && FABRIC_COLORS[`SC${m[1]}`]) key = `SC${m[1]}`;
  }
  if (key) return FABRIC_COLORS[key][0].toLowerCase();
  try {
    return parseColor(text); // a #hex value (a RAL code is still accepted for configs written for v3.2)
  } catch (err) {
    throw new Error(`screen_color: unknown fabric "${text}" - use a Sergé reference such as SC3030 (see the README) or a #hex value`);
  }
}

// Swaps the up / down arrows per group: { roofs, screens, leds } (all false by default).
function normalizeReverse(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return { roofs: r.roofs === true, screens: r.screens === true, leds: r.leds === true };
}

// Settings used when the editor creates the missing automations.
const DEFAULT_AUTOMATION_SETTINGS = {
  weather: 'weather.buienradar',
  master_switch: 'input_boolean.automations',
  freeze_temp: 1,
  freeze_open_seconds: 2,
  snow_open_seconds: 10,
  wind_speed: 40,
  wind_gust: 75,
};
function normalizeAutomationSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_AUTOMATION_SETTINGS;
  const text = (v, def) => (v === undefined || v === null ? def : String(v).trim());
  return {
    weather: text(r.weather, d.weather) || d.weather,
    master_switch: text(r.master_switch, d.master_switch), // empty = no master switch condition
    freeze_temp: num(r.freeze_temp, d.freeze_temp),
    freeze_open_seconds: num(r.freeze_open_seconds, d.freeze_open_seconds),
    snow_open_seconds: num(r.snow_open_seconds, d.snow_open_seconds),
    wind_speed: num(r.wind_speed, d.wind_speed),
    wind_gust: num(r.wind_gust, d.wind_gust),
  };
}

// ---------------------------------------------------------------------------
// Automation templates. The editor can create the five default automations in
// Home Assistant when they do not exist yet. The kind is recognised from the
// entity id, the entity id of a new automation comes from its alias.
const automationKind = (entity) => {
  const id = String(entity).replace(/^automation\./, '');
  if (/freez/.test(id)) return 'freezing';
  if (/snow/.test(id)) return 'snowing';
  if (/rain/.test(id)) return 'raining';
  if (/wind/.test(id)) return 'windy';
  if (/sunset/.test(id)) return 'sunset';
  return null;
};

// cfg: plain card config (roofs, screens); returns { id, body } or { skip: reason }
function buildAutomation(entity, name, cfg, settingsRaw) {
  const st = normalizeAutomationSettings(settingsRaw);
  const kind = automationKind(entity);
  if (!kind) return { skip: 'no template for this automation' };
  const roofs = (cfg.roofs || []).map((r) => r.entity).filter(Boolean);
  const sc = cfg.screens || {};
  const screens = [...(sc.front || []), ...(sc.left || []), ...(sc.right || [])].map((x) => x.entity).filter(Boolean);
  const objectId = String(entity).replace(/^automation\./, '');
  const alias = objectId.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const target = (ids) => ({ entity_id: ids.length === 1 ? ids[0] : ids });
  const master = st.master_switch ? [{ condition: 'state', entity_id: st.master_switch, state: 'on' }] : [];
  const roofIs = (state) => ({ condition: 'state', entity_id: target(roofs).entity_id, state });
  let description;
  let triggers;
  let conditions;
  let actions;
  if (kind === 'freezing' || kind === 'snowing') {
    if (!roofs.length) return { skip: 'no roof configured' };
    const secs = kind === 'freezing' ? st.freeze_open_seconds : st.snow_open_seconds;
    description = kind === 'freezing'
      ? `Opens the roof a little (${secs} seconds of tilt) when it starts freezing, so the slats do not freeze shut`
      : `Opens the roof about halfway (${secs} seconds of tilt) when it starts snowing or the wind gusts get strong`;
    triggers = kind === 'freezing'
      ? [{ trigger: 'numeric_state', entity_id: st.weather, attribute: 'temperature', below: st.freeze_temp }]
      : [
          { trigger: 'state', entity_id: st.weather, to: 'snowy' },
          { trigger: 'numeric_state', entity_id: st.weather, attribute: 'wind_gust_speed', above: st.wind_gust },
        ];
    conditions = [...master, roofIs('closed')];
    actions = [
      { action: 'cover.open_cover_tilt', target: target(roofs) },
      { delay: { seconds: secs } },
      { action: 'cover.stop_cover_tilt', target: target(roofs) },
    ];
  } else if (kind === 'raining') {
    if (!roofs.length) return { skip: 'no roof configured' };
    description = 'Closes the roof when it rains, unless the wind gusts are strong';
    triggers = [{ trigger: 'state', entity_id: st.weather, to: ['pouring', 'rainy'] }];
    conditions = [
      ...master,
      roofIs('open'),
      { condition: 'numeric_state', entity_id: st.weather, attribute: 'wind_gust_speed', below: st.wind_gust },
    ];
    actions = [{ action: 'cover.close_cover_tilt', target: target(roofs) }];
  } else {
    if (!screens.length) return { skip: 'no screen configured' };
    const windy = kind === 'windy';
    description = windy
      ? 'Closes the screens that are open when it is windy or the wind speed is high'
      : 'Closes the screens that are open at sunset';
    triggers = windy
      ? [
          { trigger: 'state', entity_id: st.weather, to: 'windy' },
          { trigger: 'numeric_state', entity_id: st.weather, attribute: 'wind_speed', above: st.wind_speed },
        ]
      : [{ trigger: 'sun', event: 'sunset', offset: 0 }];
    conditions = master;
    actions = screens.map((id) => ({
      if: [{ condition: 'state', entity_id: id, state: 'open' }],
      then: [{ action: 'cover.close_cover', target: { entity_id: id } }],
    }));
  }
  return { id: `renson_pergola_${objectId}`, body: { alias, description, mode: 'single', triggers, conditions, actions } };
}

function normalizeOptions(raw) {
  const height = num(raw.screen_height, 3);
  return {
    show_person: raw.show_person === true,
    reverse_buttons: normalizeReverse(raw.reverse_buttons),
    automation_settings: normalizeAutomationSettings(raw.automation_settings),
    button_text: raw.button_text === true,
    screen_height: height > 0 ? height : 3,
    light_effect: raw.light_effect !== false,
    show_nature: raw.show_nature !== false,
    transparent_background: raw.transparent_background !== false,
    color: parseColor(raw.color === undefined ? DEFAULT_COLOR : raw.color),
    slats_color: parseColor(raw.slats_color === undefined ? DEFAULT_SLATS : raw.slats_color),
    screen_color: parseScreenColor(raw.screen_color),
  };
}

function normalizeNew(raw) {
  const roofsRaw = asList(raw.roofs, 'roofs', LIMITS.roofs);
  const screensRaw = raw.screens && typeof raw.screens === 'object' ? raw.screens : {};
  const front = asList(screensRaw.front, 'screens.front', LIMITS.front);
  const left = asList(screensRaw.left, 'screens.left', LIMITS.left);
  const right = asList(screensRaw.right, 'screens.right', LIMITS.right);
  const ledsRaw = asList(raw.leds, 'leds', LIMITS.leds);

  if (!roofsRaw.length && !front.length && !left.length && !right.length && !ledsRaw.length) {
    throw new Error('Configure at least one roof, screen or LED');
  }

  const roofs = normalizeWidths(
    roofsRaw.map((r, i) => {
      const orientation = r.orientation || 'vertical';
      if (!ORIENTATIONS.includes(orientation)) {
        throw new Error(`roofs[${i}].orientation must be vertical or horizontal`);
      }
      return {
        entity: entityId(r, `roofs[${i}]`),
        name: r.name || (roofsRaw.length > 1 ? `Roof ${i + 1}` : 'Roof'),
        orientation,
        width: r.width,
      };
    }),
    'fill',
  );

  const mapScreens = (list, side, label) =>
    list.map((s, i) => ({
      entity: entityId(s, `screens.${side}[${i}]`),
      name: s.name || (list.length > 1 ? `${label} ${i + 1}` : label),
      width: s.width,
      side,
    }));

  const screens = {
    front: normalizeWidths(mapScreens(front, 'front', 'Front screen'), 'max'),
    left: mapScreens(left, 'left', 'Left screen'),
    right: mapScreens(right, 'right', 'Right screen'),
  };

  const leds = ledsRaw.map((l, i) => {
    const roofIdx = clamp(Math.round(num(l.roof, 1)), 1, Math.max(1, roofs.length));
    return {
      light: entityId({ entity: l.light || l.entity }, `leds[${i}]`).toString(),
      name: l.name || `LED ${i + 1}`,
      roof: roofIdx,
      position: clamp(num(l.position, Math.round(((i + 1) / (ledsRaw.length + 1)) * 100)), 0, 100),
      my_button: l.my_button || null,
      slider: l.slider || null,
    };
  });

  const automations = asList(raw.automations, 'automations', LIMITS.automations).map((a, i) => ({
    entity: entityId(a, `automations[${i}]`).toString(),
    name: (typeof a === 'object' && a.name) || '',
  }));

  return {
    name: raw.name || 'Renson Pergola',
    subtitle: raw.subtitle || 'Renson · OverKiz',
    roofs,
    screens,
    leds,
    automations,
    quick_set: normalizeQuickSet(raw.quick_set),
    options: normalizeOptions(raw),
    legacy: false,
  };
}

// Old flat configuration (v1.x): 1 roof, 2 front screens (60/30), 2 LEDs (60/30).
function normalizeLegacy(raw) {
  const migrated = {
    name: raw.name || 'Renson Camargue',
    subtitle: raw.subtitle,
    roofs: [{ entity: raw.roof_cover || 'cover.camargue_roof', name: 'Roof', orientation: 'vertical' }],
    screens: {
      front: [
        { entity: raw.screen_left || 'cover.camargue_screen_left', name: 'Screen Left', width: 60 },
        { entity: raw.screen_right || 'cover.camargue_screen_right', name: 'Screen Right', width: 30 },
      ],
    },
    leds: [
      {
        light: raw.led_left || 'light.camargue_led_left',
        name: 'LED Left',
        roof: 1,
        position: 60,
        my_button: raw.led_left_button || 'button.camargue_led_li_my_position',
        slider: raw.led_left_slider || 'number.camargue_led_li_my_position',
      },
      {
        light: raw.led_right || 'light.camargue_led_right',
        name: 'LED Right',
        roof: 1,
        position: 30,
        my_button: raw.led_right_button || 'button.camargue_led_rec_my_position',
        slider: raw.led_right_slider || 'number.camargue_led_rec_my_position',
      },
    ],
    automations: raw.automations === undefined ? DEFAULT_AUTOMATIONS : raw.automations,
    quick_set: raw.quick_set,
    show_person: raw.show_person,
    reverse_buttons: raw.reverse_buttons,
    automation_settings: raw.automation_settings,
    button_text: raw.button_text,
    screen_height: raw.screen_height,
    light_effect: raw.light_effect,
    show_nature: raw.show_nature,
    transparent_background: raw.transparent_background,
    color: raw.color,
    slats_color: raw.slats_color,
    screen_color: raw.screen_color,
  };
  const cfg = normalizeNew(migrated);
  cfg.legacy = true;
  return cfg;
}

function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid configuration');
  const isNew = raw.roofs !== undefined || raw.screens !== undefined || raw.leds !== undefined;
  return isNew ? normalizeNew(raw) : normalizeLegacy(raw);
}

// Plain config (new schema) derived from a normalised one. Used by the editor to
// migrate legacy configs.
function toPlainConfig(cfg) {
  const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  const out = {
    type: 'custom:renson-pergola-card',
    name: cfg.name,
    roofs: cfg.roofs.map((r) => strip({ entity: r.entity, name: r.name, orientation: r.orientation, width: Math.round(r.width) })),
    screens: {},
    leds: cfg.leds.map((l) => strip({ light: l.light, name: l.name, roof: l.roof, position: l.position, my_button: l.my_button, slider: l.slider })),
    quick_set: { ...cfg.quick_set },
  };
  if (cfg.automations.length) out.automations = cfg.automations.map((a) => strip({ entity: a.entity, name: a.name }));
  ['front', 'left', 'right'].forEach((side) => {
    if (cfg.screens[side].length) {
      out.screens[side] = cfg.screens[side].map((s) => strip({ entity: s.entity, name: s.name, width: s.width === undefined ? undefined : Math.round(s.width) }));
    }
  });
  if (cfg.options.show_person) out.show_person = true;
  const rev = Object.fromEntries(Object.entries(cfg.options.reverse_buttons).filter(([, v]) => v));
  if (Object.keys(rev).length) out.reverse_buttons = rev;
  if (cfg.options.button_text) out.button_text = true;
  const dflt = normalizeAutomationSettings(undefined);
  const as = Object.fromEntries(Object.entries(cfg.options.automation_settings).filter(([k, v]) => v !== dflt[k]));
  if (Object.keys(as).length) out.automation_settings = as;
  if (cfg.options.screen_height !== 3) out.screen_height = cfg.options.screen_height;
  if (cfg.options.show_nature === false) out.show_nature = false;
  if (cfg.options.transparent_background === false) out.transparent_background = false;
  if (cfg.options.color !== parseColor(DEFAULT_COLOR)) out.color = cfg.options.color || '';
  if (cfg.options.slats_color !== parseColor(DEFAULT_SLATS)) out.slats_color = cfg.options.slats_color || '';
  if (cfg.options.screen_color !== parseScreenColor(DEFAULT_SCREEN)) out.screen_color = cfg.options.screen_color || '';
  return out;
}

// ---------------------------------------------------------------------------
// SVG renderer (front view)
// ---------------------------------------------------------------------------

const G = {
  W: 680,
  H: 316,
  pergolaX: 140,
  pergolaW: 400,
  postW: 12,
  roofY: 24,
  roofH: 50,
  screenTop: 74, // screens hang straight from the roof / ceiling
  screenH: 200, // = screen height (3 m by default); a small gap stays above the floor
  ground: 284,
  barW: 48,
  leftBarX: 78,
  rightBarX: 554,
};

const BASE_COLORS = {
  roofBody: '#2c353c',
  roofStroke: '#455a64',
  panel: '#b0bec5',
  post: '#546e7a',
  track: '#546e7a',
  drop: '#263238',
  dropEdge: '#37474f',
  ledOn: '#ffd54f',
  ledOff: '#546e7a',
  text: 'rgba(255,255,255,0.55)',
  textMuted: '#7a8694',
  postStroke: 'none',
  panelOpacity: 0.55,
};
let COLORS = BASE_COLORS;

const mixHex = (hex, other, t) => {
  const a = hex.replace('#', '');
  const b = other.replace('#', '');
  const ch = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t);
  return `#${[0, 2, 4].map((i) => ch(i).toString(16).padStart(2, '0')).join('')}`;
};
const luminance = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
// Colours of frame and slats follow the configured pergola colour.
function paletteFor(opts) {
  const color = opts.color;
  const slats = opts.slats_color;
  const screen = opts.screen_color;
  const out = { ...BASE_COLORS };
  if (color) {
    const dark = luminance(color) < 0.3;
    Object.assign(out, {
      post: color,
      postStroke: mixHex(color, dark ? '#ffffff' : '#000000', dark ? 0.3 : 0.25),
      roofBody: mixHex(color, '#000000', dark ? 0.1 : 0.45),
      roofStroke: mixHex(color, dark ? '#ffffff' : '#000000', dark ? 0.35 : 0.25),
    });
  }
  if (slats) {
    out.panel = luminance(slats) < 0.3 ? mixHex(slats, '#ffffff', 0.35) : slats;
    out.panelOpacity = 0.95;
  }
  if (screen) {
    const light = luminance(screen) > 0.55;
    Object.assign(out, {
      drop: screen,
      dropEdge: mixHex(screen, light ? '#000000' : '#ffffff', 0.22),
      text: light ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.6)',
    });
  }
  return out;
}

const f1 = (n) => Math.round(n * 10) / 10;

// Silhouette of a standing person, drawn in a 400-unit tall box (feet at y=400).
const PERSON_PATHS = `
  <path d="M-18 26C-20 10 -10 0 2 0C16 0 22 12 20 26C19 36 15 46 8 51L-6 52C-13 47 -17 38 -18 26Z"/>
  <rect x="-8" y="48" width="16" height="14"/>
  <path fill-rule="evenodd" d="M-8 58C-20 62 -40 66 -48 76C-56 86 -58 120 -60 150C-61 172 -50 190 -38 202L-36 212C-38 226 -40 236 -38 250C-38 300 -36 340 -32 372L-34 380C-48 384 -58 390 -62 398L-62 400L-14 400C-12 392 -12 384 -10 378C-8 340 -4 300 -2 262L2 262C4 300 8 340 10 378C12 384 12 392 14 400L62 400C64 398 58 390 46 384L36 380L34 372C38 340 40 300 42 250L52 238C58 232 58 224 56 214C58 190 60 160 58 130C57 104 56 90 50 78C44 68 28 62 8 58ZM-44 124L-36 120L-35 192L-42 188C-46 170 -46 146 -44 124Z"/>
`;

// Lay out the front screens inside the frame. Returns segments + optional middle post.
function layoutFront(front, innerX, innerW) {
  if (!front.length) return { segs: [], midPost: null };
  const widths = front.map((s) => (innerW * s.width) / 100);
  if (front.length === 1) {
    return { segs: [{ x: innerX, w: widths[0], s: front[0] }], midPost: null };
  }
  const x2 = innerX + innerW - widths[1];
  const gapStart = innerX + widths[0];
  const gap = x2 - gapStart;
  const midPost = gap >= 6 ? { x: gapStart + (gap - Math.min(12, gap)) / 2, w: Math.min(12, gap) } : null;
  // Screens run right up to the post (or to each other when there is no post).
  const end1 = midPost ? midPost.x : gapStart + gap / 2;
  const start2 = midPost ? midPost.x + midPost.w : gapStart + gap / 2;
  return {
    segs: [
      { x: innerX, w: end1 - innerX, s: front[0] },
      { x: start2, w: innerX + innerW - start2, s: front[1] },
    ],
    midPost,
  };
}

function renderRoofs(m, lights, marks) {
  const out = [];
  const gap = 4;
  const usable = G.pergolaW - gap * (m.roofs.length - 1);
  const roofBottom = G.roofY + G.roofH;
  let rx = G.pergolaX;
  const roofLabels = [];

  m.roofs.forEach((roof, ri) => {
    const w = (usable * roof.width) / 100;
    const x = rx;
    rx += w + gap;
    out.push(`<rect x="${f1(x)}" y="${G.roofY}" width="${f1(w)}" height="${G.roofH}" rx="4" fill="${COLORS.roofBody}" stroke="${COLORS.roofStroke}" stroke-width="0.7"/>`);

    roofLabels.push({ x, w, name: roof.name, pct: roof.pct });
    const ledsHere = m.leds.filter((l) => l.roof === ri + 1);
    const panelSegs = [];
    const ledSegs = [];

    if (roof.orientation === 'vertical') {
      // Wide panels: each panel is as wide as half the roof height.
      const chord = G.roofH / 2;
      const spacing = chord + 3;
      const n = Math.max(1, Math.floor((w - 6) / spacing));
      const start = x + (w - (n - 1) * spacing) / 2;
      const cy = G.roofY + G.roofH / 2;
      const ang = (tiltToAngle(roof.pct) * Math.PI) / 180;
      const dx = (chord / 2) * Math.cos(ang);
      const dy = (chord / 2) * Math.sin(ang);
      const seg = (idx) => {
        const cx = start + idx * spacing;
        return { cx, d: `M${f1(cx - dx)} ${f1(cy + dy)}L${f1(cx + dx)} ${f1(cy - dy)}` };
      };
      for (let i = 0; i < n; i++) panelSegs.push(seg(i).d);
      ledsHere.forEach((led) => {
        const idx = clamp(Math.round((led.position / 100) * (n - 1)), 0, n - 1);
        const s = seg(idx);
        ledSegs.push({ led, d: s.d });
        marks.push({ led, cx: s.cx });
        if (led.on && led.light_effect !== false) {
          lights.push({ x0: s.cx - dx, x1: s.cx + dx, spread: 26, intensity: led.intensity, source: roofBottom + 2 });
        }
      });
    } else {
      // Horizontal roof: two wide rows running along the full roof width.
      const rows = [G.roofY + 13, G.roofY + 37];
      rows.forEach((ry) => panelSegs.push(`M${f1(x + 6)} ${ry}H${f1(x + w - 6)}`));
      ledsHere.forEach((led) => {
        const row = led.position < 50 ? 0 : 1;
        ledSegs.push({ led, d: `M${f1(x + 6)} ${rows[row]}H${f1(x + w - 6)}` });
        marks.push({ led, cx: x + w * (row === 0 ? 0.35 : 0.65) });
        if (led.on && led.light_effect !== false) {
          lights.push({
            x0: x + 6,
            x1: x + w - 6,
            spread: 6,
            intensity: led.intensity * 0.6 * (row === 0 ? 0.5 : 1), // wide curtains read stronger, so tone them down
            source: roofBottom + 2,
          });
        }
      });
    }

    const panelWidth = roof.orientation === 'vertical' ? 5 : 20;
    out.push(`<path d="${panelSegs.join('')}" fill="none" stroke="${COLORS.panel}" stroke-width="${panelWidth}" opacity="${COLORS.panelOpacity}"/>`);
    ledSegs.forEach(({ led, d }) => {
      out.push(`<path d="${d}" fill="none" stroke="${led.on ? COLORS.ledOn : COLORS.ledOff}" stroke-width="2"/>`);
    });
  });
  out.labels = roofLabels;
  return out;
}

function renderScreenTrack(x, w, pct, withLabel) {
  const top = G.screenTop;
  const h = G.screenH;
  const fill = (h * clamp(pct, 0, 100)) / 100;
  const out = [`<rect x="${f1(x)}" y="${top}" width="${f1(w)}" height="${h}" fill="none" stroke="${COLORS.track}" stroke-width="0.8" stroke-dasharray="4 4"/>`];
  // The bottom bar stays visible at 0% so a fully retracted screen is still shown.
  out.push(`<rect x="${f1(x)}" y="${f1(top + Math.max(fill, 3) - 3)}" width="${f1(w)}" height="3" fill="${COLORS.dropEdge}"/>`);
  if (fill > 0) {
    out.push(`<rect x="${f1(x)}" y="${top}" width="${f1(w)}" height="${f1(fill)}" fill="${COLORS.drop}"/>`);
    out.push(`<rect x="${f1(x)}" y="${f1(top + fill - 3)}" width="${f1(w)}" height="3" fill="${COLORS.dropEdge}"/>`);
    out.push(`<rect x="${f1(x)}" y="${top}" width="${f1(w)}" height="${f1(Math.min(8, fill))}" fill="#000" opacity="0.28"/>`);
    if (withLabel && fill > 24) {
      out.push(`<text x="${f1(x + w / 2)}" y="${f1(top + fill - 9)}" text-anchor="middle" font-size="16" font-family="ui-monospace, Menlo, Consolas, monospace" fill="${COLORS.text}">${pct}%</text>`);
    }
  }
  return out;
}

const LABEL_FONT = 'ui-monospace, Menlo, Consolas, monospace';
const clip = (text, max) => {
  const t = String(text);
  return t.length > max ? `${t.slice(0, Math.max(1, max - 1))}…` : t;
};
const labelText = (x, y, text, anchor, size) =>
  `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor || 'middle'}" font-size="${size || 13}" font-family="${LABEL_FONT}" style="fill:var(--primary-text-color,#e8eaed);opacity:0.8">${esc(text)}</text>`;

const roofState = (pct) => (pct <= 0 ? 'closed' : pct >= 100 ? 'open' : `${pct}%`);

// Labels for roofs and LEDs share one row; labels that would touch are pushed sideways.
function layoutTopLabels(items, width) {
  const GAP = 10;
  const wOf = (t) => t.text.length * 8.4;
  const sorted = [...items].sort((a, b) => a.anchor - b.anchor);
  let prev = -Infinity;
  sorted.forEach((it) => {
    const w = wOf(it);
    it.cx = Math.max(it.anchor, prev + GAP + w / 2, w / 2 + 2);
    prev = it.cx + w / 2;
  });
  let next = Infinity; // pull back from the right edge
  for (let i = sorted.length - 1; i >= 0; i--) {
    const it = sorted[i];
    const w = wOf(it);
    const maxCx = Math.min(width - w / 2 - 2, next - GAP - w / 2);
    if (it.cx > maxCx) it.cx = maxCx;
    next = it.cx - w / 2;
  }
  return sorted;
}

const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

function renderNatureBack() {
  const o = [];
  const tree = (cx, h, k) => {
    const top = G.ground - h;
    o.push(`<rect x="${cx - 4}" y="${top + h * 0.45}" width="8" height="${h * 0.55}" fill="#4b3d33" opacity="0.9"/>`);
    [[0, 0, 30], [-20, 22, 24], [20, 20, 26], [-6, 40, 22]].forEach(([dx, dy, r], i) =>
      o.push(`<circle cx="${cx + dx * k}" cy="${top + 28 + dy * k}" r="${r * k}" fill="${i % 2 ? '#2f4a37' : '#355540'}" opacity="0.95"/>`));
  };
  tree(26, 160, 0.85);
  // shrubs on the right instead of a tree
  const shrub = (cx, rr, c) => o.push(`<ellipse cx="${cx}" cy="${G.ground - rr * 0.85}" rx="${rr * 1.05}" ry="${rr}" fill="${c}"/>`);
  shrub(652, 34, '#2c4534'); shrub(634, 22, '#34513c'); shrub(672, 26, '#3a5c44'); shrub(650, 20, '#3f6348'); shrub(626, 13, '#3a5c44'); shrub(666, 12, '#47704f');
  // distant low hedge
  const hx0 = G.leftBarX - 18;
  const hx1 = G.rightBarX + G.barW + 18;
  o.push(`<rect x="0" y="${G.ground - 14}" width="${hx0}" height="14" fill="#2a3f30" opacity="0.6"/>`);
  o.push(`<rect x="${hx1}" y="${G.ground - 14}" width="${G.W - hx1}" height="14" fill="#2a3f30" opacity="0.6"/>`);
  return o;
}

function renderNatureFront() {
  const o = [];
  const r = rnd(7);
  // Terrace under and around the pergola, grass only outside it
  const tx0 = G.leftBarX - 18;
  const tx1 = G.rightBarX + G.barW + 18;
  o.push(`<rect x="0" y="${G.ground}" width="${tx0}" height="5" fill="#2f4636"/>`);
  o.push(`<rect x="${tx1}" y="${G.ground}" width="${G.W - tx1}" height="5" fill="#3a3129"/>`);
  // One row of natural flagstones below the feet, with a soft shadow under it
  const stones = ['#4a4f55', '#52575d', '#43484e', '#575c61', '#4d5258', '#3f444a'];
  for (let x = tx0; x < tx1; ) {
    const w = 26 + r() * 26;
    const x1 = Math.min(x + w, tx1);
    o.push(`<rect x="${f1(x)}" y="${G.ground}" width="${f1(x1 - x - 1)}" height="5" rx="1" fill="${stones[Math.floor(r() * stones.length)]}"/>`);
    x += w;
  }
  o.push(`<rect x="${tx0}" y="${G.ground}" width="${tx1 - tx0}" height="1.2" fill="#6a7077" opacity="0.8"/>`);
  o.push(`<ellipse cx="${(tx0 + tx1) / 2}" cy="${G.ground + 8}" rx="${(tx1 - tx0) / 2}" ry="4" fill="#000" opacity="0.3"/>`);
  for (let x = 6; x < G.W; x += 9 + r() * 10) {
    if (x > tx0 - 4) continue; // grass only on the left; flower bed on the right
    const h = 4 + r() * 5;
    o.push(`<path d="M${f1(x)} ${G.ground}l${f1(-2 - r() * 2)} ${f1(-h)}M${f1(x)} ${G.ground}l${f1(r() * 2 - 1)} ${f1(-h - 2)}M${f1(x)} ${G.ground}l${f1(2 + r() * 2)} ${f1(-h)}" stroke="#4a6e52" stroke-width="1.3" stroke-linecap="round" fill="none"/>`);
  }
  // flower bed on the right
  const fr2 = rnd(11);
  const heads = ['#d49ab0', '#e0c76e', '#e9e4dc', '#a78bc9', '#e08a7a'];
  for (let x = tx1 + 4; x < G.W - 2; x += 5 + fr2() * 6) {
    const h = 7 + fr2() * 9;
    o.push(`<line x1="${f1(x)}" y1="${G.ground}" x2="${f1(x + fr2() * 2 - 1)}" y2="${f1(G.ground - h)}" stroke="#4a6e52" stroke-width="1.1"/>`);
    o.push(`<circle cx="${f1(x)}" cy="${f1(G.ground - h - 1)}" r="${f1(1.8 + fr2() * 1.3)}" fill="${heads[Math.floor(fr2() * heads.length)]}"/>`);
  }
  const bush = (cx, rr) => {
    o.push(`<ellipse cx="${cx}" cy="${G.ground - rr * 0.6}" rx="${rr * 1.5}" ry="${rr}" fill="#2f4a37"/>`);
    o.push(`<ellipse cx="${cx - rr * 0.5}" cy="${G.ground - rr * 0.9}" rx="${rr}" ry="${rr * 0.8}" fill="#3b5e46"/>`);
    o.push(`<ellipse cx="${cx + rr * 0.6}" cy="${G.ground - rr * 0.7}" rx="${rr * 0.9}" ry="${rr * 0.75}" fill="#355540"/>`);
  };
  bush(14, 12); bush(42, 7);
  [[8, 40, '#d49ab0'], [24, 36, '#e0c76e'], [46, 28, '#e0c76e'], [676, 24, '#e0c76e']].forEach(([x, dy, c]) =>
    o.push(`<circle cx="${x}" cy="${G.ground - dy / 2 - 6}" r="1.8" fill="${c}"/>`));
  return o;
}

const sideName = (name) => clip(name, 14);

function renderPergolaSVG(m, opts) {
  COLORS = paletteFor(opts);
  const gx0 = G.pergolaX;
  const gx1 = G.pergolaX + G.pergolaW;
  const innerX = gx0 + G.postW;
  const innerW = G.pergolaW - 2 * G.postW;
  const roofBottom = G.roofY + G.roofH;
  const lights = [];
  const marks = [];
  const out = [];
  const topPad = m.roofs.length ? 36 : 0;
  const bottomPad = m.front.length || m.left.length || m.right.length ? 18 : -16;

  out.push(`<defs><linearGradient id="rpc-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffd54f" stop-opacity="0.45"/><stop offset="100%" stop-color="#ffd54f" stop-opacity="0"/></linearGradient></defs>`);
  if (opts.show_nature) out.push(...renderNatureBack());
  out.push(`<ellipse cx="${(gx0 + gx1) / 2}" cy="${G.ground + 4}" rx="${G.pergolaW / 2 + 10}" ry="6" fill="#000" opacity="0.25"/>`);

  if (m.roofs.length) {
    const roofOut = renderRoofs(m, lights, marks);
    out.push(...roofOut);
    // Roof labels share the LED label row (state on top, name below), above the side
    // screens: one roof on the right, two roofs with roof 1 left and roof 2 right.
    // A 45-degree dashed leader runs down to the nearest top corner of the roof.
    const n = roofOut.labels.length;
    const ry = G.roofY - 22;
    roofOut.labels.forEach((r, i) => {
      const right = n === 1 || i === n - 1;
      const cx = (right ? G.rightBarX : G.leftBarX) + G.barW / 2;
      const name = clip(r.name, 12);
      const edge = right ? r.x + r.w : r.x;
      const d = G.roofY - (ry + 6);
      const sx = edge + (right ? d : -d);
      out.push(`<path d="M${f1(sx)} ${ry + 6}L${f1(edge)} ${G.roofY}" fill="none" style="stroke:var(--secondary-text-color,#7a8694)" stroke-width="0.8" stroke-dasharray="3 3"/>`);
      out.push(labelText(cx, ry, name, 'middle', 14));
      out.push(labelText(cx, ry - 17, roofState(r.pct), 'middle', 12));
    });
    // LED labels in one row above the roofs, each with a dashed leader down to the roof.
    const items = [];
    marks.forEach(({ led, cx }) =>
      items.push({ anchor: cx, name: clip(led.name, 14), state: led.on ? 'on' : 'off' }));
    const y = G.roofY - 22;
    items.forEach((it) => { it.text = it.name.length > it.state.length ? it.name : it.state; });
    layoutTopLabels(items, G.W).forEach((it) => {
      const half = it.text.length * 4.2;
      const off = it.anchor - it.cx;
      let d = `M${f1(it.anchor)} ${G.roofY - 2}V${y + 6}`;
      if (Math.abs(off) > half - 6) d += `H${f1(it.cx + Math.sign(off) * (half - 2))}`;
      out.push(`<path d="${d}" fill="none" style="stroke:var(--secondary-text-color,#7a8694)" stroke-width="0.8" stroke-dasharray="3 3"/>`);
      out.push(labelText(it.cx, y, it.name, 'middle', 14));
      out.push(labelText(it.cx, y - 17, it.state, 'middle', 12));
    });
  }

  // Posts
  const postTop = m.roofs.length ? roofBottom : G.screenTop - 12;
  out.push(`<rect x="${gx0}" y="${postTop}" width="${G.postW}" height="${G.ground - postTop}" fill="${COLORS.post}" stroke="${COLORS.postStroke}" stroke-width="0.6"/>`);
  out.push(`<rect x="${gx1 - G.postW}" y="${postTop}" width="${G.postW}" height="${G.ground - postTop}" fill="${COLORS.post}" stroke="${COLORS.postStroke}" stroke-width="0.6"/>`);

  // Front screens
  const { segs, midPost } = layoutFront(m.front, innerX, innerW);
  if (midPost) {
    out.push(`<rect x="${f1(midPost.x)}" y="${postTop}" width="${f1(midPost.w)}" height="${G.ground - postTop}" fill="${COLORS.post}" stroke="${COLORS.postStroke}" stroke-width="0.6"/>`);
  }
  segs.forEach(({ x, w, s }) => {
    out.push(...renderScreenTrack(x, w, s.pct, true));
    out.push(labelText(x + w / 2, G.ground + 24, clip(s.name, Math.floor(w / 7.6)), 'middle', 13));
    out.push(labelText(x + w / 2, G.ground + 42, `${s.pct}%`, 'middle', 13));
  });

  // Side screens (small bars next to the pergola)
  if (m.left.length) {
    out.push(...renderScreenTrack(G.leftBarX, G.barW, m.left[0].pct, false));
    out.push(labelText(G.leftBarX + G.barW / 2, G.ground + 24, sideName(m.left[0].name, 'Left'), 'middle', 13));
    out.push(labelText(G.leftBarX + G.barW / 2, G.ground + 42, `${m.left[0].pct}%`, 'middle', 13));
  }
  if (m.right.length) {
    out.push(...renderScreenTrack(G.rightBarX, G.barW, m.right[0].pct, false));
    out.push(labelText(G.rightBarX + G.barW / 2, G.ground + 24, sideName(m.right[0].name, 'Right'), 'middle', 13));
    out.push(labelText(G.rightBarX + G.barW / 2, G.ground + 42, `${m.right[0].pct}%`, 'middle', 13));
  }

  // Downlight from lit LEDs
  if (opts.light_effect) {
    const bottom = G.ground - 34;
    lights.forEach((l) => {
      const x0 = clamp(l.x0, innerX, innerX + innerW);
      const x1 = clamp(l.x1, innerX, innerX + innerW);
      const bx0 = clamp(l.x0 - l.spread, innerX, innerX + innerW);
      const bx1 = clamp(l.x1 + l.spread, innerX, innerX + innerW);
      out.push(`<polygon points="${f1(x0)},${l.source} ${f1(x1)},${l.source} ${f1(bx1)},${bottom} ${f1(bx0)},${bottom}" fill="url(#rpc-light)" opacity="${f1(l.intensity)}"/>`);
    });
  }

  // Optional person for scale (screens are screen_height metres high)
  if (opts.show_person) {
    const ppm = G.screenH / opts.screen_height;
    const personH = 1.75 * ppm;
    const target = segs.length ? segs.reduce((a, b) => (b.w > a.w ? b : a)) : { x: gx0, w: G.pergolaW };
    const cx = target.x + target.w / 2;
    const scale = personH / 400;
    out.push(`<ellipse cx="${f1(cx)}" cy="${G.ground + 1}" rx="18" ry="3" fill="#000" opacity="0.3"/>`);
    out.push(`<g transform="translate(${f1(cx)} ${f1(G.ground - personH)}) scale(${f1(scale * 1000) / 1000})" style="fill:var(--secondary-text-color,#cfd8dc)" opacity="0.55">${PERSON_PATHS}</g>`);
  }

  if (opts.show_nature) out.push(...renderNatureFront());
  else out.push(`<line x1="${G.leftBarX - 16}" y1="${G.ground}" x2="${G.rightBarX + G.barW + 16}" y2="${G.ground}" style="stroke:var(--divider-color,#353b45)" stroke-width="1"/>`);

  return `<svg class="pergola-svg" viewBox="0 0 ${G.W} ${G.H + topPad + bottomPad}" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0 ${topPad})">${out.join('')}</g></svg>`;
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

const ICONS = {
  home: 'M3 13h1v7c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-4h4v4c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-7h1c.55 0 1-.45 1-1 0-.28-.11-.53-.29-.71L12 3 3.29 11.29C3.11 11.47 3 11.72 3 12c0 .55.45 1 1 1z',
  screen: 'M4 3h16v2H4V3zm1 3h14v12H5V6zm-1 14h16v2H4v-2z',
  bulb: 'M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z',
  robot: 'M12,2A2,2 0 0,1 14,4C14,4.74 13.6,5.39 13,5.73V7H14A7,7 0 0,1 21,14H22A1,1 0 0,1 23,15V18A1,1 0 0,1 22,19H21V20A2,2 0 0,1 19,22H5A2,2 0 0,1 3,20V19H2A1,1 0 0,1 1,18V15A1,1 0 0,1 2,14H3A7,7 0 0,1 10,7H11V5.73C10.4,5.39 10,4.74 10,4A2,2 0 0,1 12,2M7.5,13A2.5,2.5 0 0,0 5,15.5A2.5,2.5 0 0,0 7.5,18A2.5,2.5 0 0,0 10,15.5A2.5,2.5 0 0,0 7.5,13M16.5,13A2.5,2.5 0 0,0 14,15.5A2.5,2.5 0 0,0 16.5,18A2.5,2.5 0 0,0 19,15.5A2.5,2.5 0 0,0 16.5,13Z',
  up: 'M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z',
  down: 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z',
};

const MY_ICON = `
  <svg viewBox="0 0 24 24" class="somfy-my-icon">
    <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" />
    <text x="12" y="15.5" font-family="Roboto, Arial, sans-serif" font-weight="800" font-size="10.5" text-anchor="middle" fill="currentColor">my</text>
  </svg>`;

const QUICK_PCTS = [0, 25, 50, 75, 100];
const QUICK_LED_PCTS = [0, 50, 100];

const STYLES = `
  :host {
    display: block;
    -webkit-tap-highlight-color: transparent;
    /* Follows the Home Assistant theme; the fallbacks are the old dark colours. */
    --surface: var(--secondary-background-color, #22262c);
    --surface2: color-mix(in srgb, var(--primary-text-color, #e8eaed) 12%, transparent);
    --border: var(--divider-color, #353b45);
    --accent: var(--primary-color, #4fc3f7);
    --accent2: #ffd54f;
    --text: var(--primary-text-color, #e8eaed);
    --text-muted: var(--secondary-text-color, #7a8694);
    --green: #69f0ae;
    --mono: ui-monospace, 'Roboto Mono', Menlo, Consolas, monospace;
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, 'Helvetica Neue', Arial, sans-serif));
  }
  .card { display: block; overflow: hidden; color: var(--text); user-select: none; }
  .card.transparent { background: transparent; box-shadow: none; border: none; --ha-card-border-width: 0px; }
  .header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px 12px; border-bottom: 1px solid var(--border); }
  .header-left { display: flex; align-items: center; gap: 10px; }
  .header-icon { width: 32px; height: 32px; background: linear-gradient(135deg, var(--accent), #0288d1); border-radius: 8px; display: flex; align-items: center; justify-content: center; }
  .header-icon svg { width: 18px; height: 18px; fill: white; }
  .card-title { font-size: 15px; font-weight: 600; letter-spacing: 0.2px; }
  .card-subtitle { font-size: 11px; color: var(--text-muted); font-family: var(--mono); text-transform: uppercase; letter-spacing: 0.8px; }
  .status-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--green); box-shadow: 0 0 6px var(--green); }
  .pergola-viewport { padding: 12px 12px 4px; display: flex; justify-content: center; }
  .pergola-svg { width: 100%; max-width: 560px; height: auto; }
  .controls { padding: 8px 16px 16px; display: flex; flex-direction: column; gap: 10px; }
  .section-label { font-size: 10px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; padding: 0 4px 4px; }
  .section-label:not(:first-child) { margin-top: 4px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
  .control-row { background: var(--surface); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; border: 1px solid var(--border); }
  .ctrl-header { display: flex; align-items: center; gap: 10px; }
  .ctrl-icon { width: 34px; height: 34px; border-radius: 8px; background: var(--surface2); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .ctrl-icon svg { width: 18px; height: 18px; }
  .ctrl-info { flex: 1; min-width: 0; }
  .ctrl-label { font-size: 12px; font-weight: 500; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ctrl-pct { font-size: 20px; font-weight: 600; font-family: var(--mono); line-height: 1; }
  .ctrl-pct small { font-size: 12px; color: var(--text-muted); }
  .pct-bar-wrap { width: 100%; height: 4px; background: var(--surface2); border-radius: 2px; }
  .pct-bar { height: 100%; border-radius: 2px; background: linear-gradient(90deg, var(--accent), #0288d1); transition: width 0.5s ease; }
  .ctrl-btns { display: flex; justify-content: space-between; gap: 6px; }
  button { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface2); color: var(--text); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.1s, transform 0.1s; padding: 0; -webkit-tap-highlight-color: transparent; outline: none; font-family: inherit; }
  button:focus, button:focus-visible { outline: none; box-shadow: none; }
  button:active { background: var(--accent); border-color: var(--accent); color: #000; transform: scale(0.95); }
  button:disabled { opacity: 0.35; cursor: default; }
  .ctrl-btns button { flex: 1; height: 30px; }
  button .btn-text { font-size: 11px; font-weight: 600; letter-spacing: 0.04em; }
  button svg { width: 14px; height: 14px; fill: currentColor; }
  button svg.somfy-my-icon { width: 18px; height: 18px; }
  .led-slider { width: 100%; margin: 2px 0 0; -webkit-appearance: none; appearance: none; height: 4px; border-radius: 2px; background: var(--surface2); outline: none; cursor: pointer; }
  .led-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 14px; height: 14px; border-radius: 50%; background: var(--accent2); cursor: pointer; box-shadow: 0 0 4px rgba(255,213,79,0.6); }
  .led-slider::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: var(--accent2); cursor: pointer; border: none; box-shadow: 0 0 4px rgba(255,213,79,0.6); }
  .auto-list { display: flex; flex-direction: column; gap: 6px; }
  .auto-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; background: var(--surface2); }
  .auto-icon { width: 20px; height: 20px; flex: none; fill: var(--text-muted); color: var(--text-muted); --mdc-icon-size: 20px; display: inline-flex; }
  .auto-icon.on { fill: var(--accent); color: var(--accent); }
  .auto-label { flex: 1; font-size: 13px; color: var(--text); }
  button.switch { flex: none; width: 38px; height: 22px; padding: 0; border: none; border-radius: 11px; position: relative; background: var(--divider-color, #666); cursor: pointer; }
  button.switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left 0.15s; }
  button.switch.on { background: var(--accent); }
  button.switch.on::after { left: 18px; }
  button.switch:disabled { opacity: 0.4; cursor: default; }
  .quick-set-row { display: flex; gap: 6px; margin-top: 2px; }
  .quick-set-row button { flex: 1; width: auto; height: 28px; font-family: var(--mono); font-size: 11px; font-weight: 600; }
  .error { padding: 16px; color: #ef9a9a; font-size: 13px; }
`;

class RensonPergolaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._cfg = null;
    this._error = null;
    this._lastKey = null;
    this.shadowRoot.addEventListener('click', (e) => this._onClick(e));
    this.shadowRoot.addEventListener('change', (e) => this._onChange(e));
  }

  setConfig(config) {
    this._cfg = normalizeConfig(config); // throws a readable error for HA to display
    this._error = null;
    this._lastKey = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 8;
  }

  // ---- entity bookkeeping -------------------------------------------------

  _entityIds() {
    const c = this._cfg;
    const ids = [];
    c.roofs.forEach((r) => ids.push(r.entity));
    ['front', 'left', 'right'].forEach((side) => c.screens[side].forEach((s) => ids.push(s.entity)));
    c.automations.forEach((a) => ids.push(a.entity));
    c.leds.forEach((l) => {
      ids.push(l.light);
      if (l.slider) ids.push(l.slider);
    });
    return ids;
  }

  _stateKey() {
    if (!this._hass) return 'nohass';
    return this._entityIds()
      .map((id) => {
        const s = this._hass.states?.[id];
        if (!s) return `${id}:missing`;
        const a = s.attributes || {};
        return [id, s.state, a.current_position, a.current_tilt_position, a.brightness, a.min, a.max].join('|');
      })
      .join(';');
  }

  _model() {
    const c = this._cfg;
    const st = (id) => this._hass?.states?.[id];
    const mapScreens = (list) => list.map((s) => ({ ...s, pct: coverPct(st(s.entity)) }));
    return {
      roofs: c.roofs.map((r) => ({ ...r, pct: tiltPct(st(r.entity)) })),
      front: mapScreens(c.screens.front),
      left: mapScreens(c.screens.left),
      right: mapScreens(c.screens.right),
      leds: c.leds.map((l) => {
        const obj = st(l.light);
        const on = obj?.state === 'on';
        const b = obj?.attributes?.brightness;
        const slider = l.slider ? st(l.slider) : null;
        return {
          ...l,
          on,
          intensity: on ? (b !== undefined && b !== null ? 0.35 + (0.65 * b) / 255 : 1) : 0,
          sliderVal: slider ? Math.round(parseFloat(slider.state) || 0) : null,
          sliderMin: slider?.attributes?.min ?? 0,
          sliderMax: slider?.attributes?.max ?? 100,
        };
      }),
    };
  }

  // ---- rendering ----------------------------------------------------------

  _render() {
    if (!this._cfg) return;
    const key = this._stateKey();
    if (key === this._lastKey) return; // nothing relevant changed, keep the DOM (and slider drags)
    this._lastKey = key;

    const cfg = this._cfg;
    const m = this._model();
    const svg = renderPergolaSVG(m, cfg.options);

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card class="card${cfg.options.transparent_background ? ' transparent' : ''}">
        <div class="header">
          <div class="header-left">
            <div class="header-icon"><svg viewBox="0 0 24 24"><path d="${ICONS.home}"/></svg></div>
            <div>
              <div class="card-title">${esc(cfg.name)}</div>
              <div class="card-subtitle">${esc(cfg.subtitle)}</div>
            </div>
          </div>
          <div class="status-dot" title="Connected"></div>
        </div>
        <div class="pergola-viewport">${svg}</div>
        <div class="controls">
          ${this._roofSection(m)}
          ${this._screenSection(m)}
          ${this._ledSection(m)}
          ${this._automationSection()}
        </div>
      </ha-card>`;
  }

  _pctRow({ icon, color, label, pct, buttons, bar = true, extra = '' }) {
    return `
      <div class="control-row">
        <div class="ctrl-header">
          <div class="ctrl-icon"><svg viewBox="0 0 24 24" fill="${color}"><path d="${icon}"/></svg></div>
          <div class="ctrl-info">
            <div class="ctrl-label">${esc(label)}</div>
            <div class="ctrl-pct" style="color:var(--accent)">${pct}<small>%</small></div>
          </div>
        </div>
        ${bar ? `<div class="pct-bar-wrap"><div class="pct-bar" style="width:${pct}%"></div></div>` : ''}
        <div class="ctrl-btns">${buttons}</div>
        ${extra}
      </div>`;
  }

  _btn(attrs, title, inner) {
    return `<button title="${esc(title)}" ${attrs}>${inner}</button>`;
  }

  _coverButtons(kind, entity, openTitle, closeTitle) {
    const a = (act) => `data-act="${act}" data-kind="${kind}" data-entity="${esc(entity)}"`;
    const rev = this._cfg.options.reverse_buttons[kind === 'roof' ? 'roofs' : 'screens'];
    const text = this._cfg.options.button_text;
    const words = kind === 'roof' ? { close: 'CLOSE', open: 'OPEN' } : { close: 'UP', open: 'DOWN' };
    const icon = (d, act) => (text ? `<span class="btn-text">${words[act]}</span>` : `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`);
    // Default: up arrow = close, down arrow = open. reverse_buttons swaps them.
    const up = rev ? ['open', openTitle] : ['close', closeTitle];
    const down = rev ? ['close', closeTitle] : ['open', openTitle];
    return this._btn(a(up[0]), up[1], icon(ICONS.up, up[0])) + this._btn(a('stop'), 'Stop (My)', MY_ICON) + this._btn(a(down[0]), down[1], icon(ICONS.down, down[0]));
  }

  _quickRow(target, pcts) {
    return `<div class="quick-set-row">${pcts
      .map((p) => `<button class="quick-btn" data-qs="${target}" data-pct="${p}" title="${p}%">${p}%</button>`)
      .join('')}</div>`;
  }

  _roofSection(m) {
    if (!m.roofs.length) return '';
    const mode = this._cfg.quick_set.roofs;
    const rows = m.roofs
      .map((r, i) =>
        this._pctRow({
          icon: ICONS.home,
          color: r.pct > 0 ? 'var(--accent)' : 'var(--text-muted)',
          label: r.name,
          pct: r.pct,
          buttons: this._coverButtons('roof', r.entity, 'Open (tilt)', 'Close (tilt)'),
          extra: mode === 'each' ? this._quickRow(`roof:${i}`, QUICK_PCTS) : '',
        }),
      )
      .join('');
    const qs = mode === 'all' ? this._quickRow('roofs', QUICK_PCTS) : '';
    return `<div class="section-label">${m.roofs.length > 1 ? 'Roofs' : 'Roof'}</div><div class="grid">${rows}</div>${qs}`;
  }

  _screenSection(m) {
    const sides = [
      ['front', m.front],
      ['left', m.left],
      ['right', m.right],
    ].filter(([, list]) => list.length);
    if (!sides.length) return '';
    const mode = this._cfg.quick_set.screens;
    const groups = sides
      .map(([side, list]) => {
        const rows = list
          .map((s, i) =>
            this._pctRow({
              icon: ICONS.screen,
              color: s.pct > 0 ? 'var(--accent)' : 'var(--text-muted)',
              label: s.name,
              pct: s.pct,
              buttons: this._coverButtons('screen', s.entity, 'Open', 'Close'),
              extra: mode === 'each' || (mode === 'grouped' && side !== 'front') ? this._quickRow(`screen:${side}:${i}`, QUICK_PCTS) : '',
            }),
          )
          .join('');
        const frontRow = mode === 'grouped' && side === 'front' ? this._quickRow('screens:front', QUICK_PCTS) : '';
        return `<div class="grid">${rows}</div>${frontRow}`;
      })
      .join('');
    const all = mode === 'all' ? this._quickRow('screens:all', QUICK_PCTS) : '';
    return `<div class="section-label">Screens</div>${groups}${all}`;
  }

  _automationSection() {
    const list = this._cfg.automations;
    if (!list.length) return '';
    const rows = list
      .map((a) => {
        const obj = this._hass?.states?.[a.entity];
        const on = obj?.state === 'on';
        const unavailable = !obj || obj.state === 'unavailable';
        const label = a.name || obj?.attributes?.friendly_name || a.entity;
        // The icon set on the automation itself (mdi:...), else the default automation icon.
        const own = obj?.attributes?.icon;
        const icon = own
          ? `<ha-icon class="auto-icon ${on ? 'on' : ''}" icon="${esc(own)}"></ha-icon>`
          : `<svg viewBox="0 0 24 24" class="auto-icon ${on ? 'on' : ''}"><path d="${ICONS.robot}"/></svg>`;
        return `
          <div class="auto-row">
            ${icon}
            <span class="auto-label">${esc(label)}</span>
            <button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" title="${on ? 'Turn off' : 'Turn on'}" data-act="${on ? 'off' : 'on'}" data-kind="auto" data-entity="${esc(a.entity)}" ${unavailable ? 'disabled' : ''}></button>
          </div>`;
      })
      .join('');
    return `<div class="section-label">Automate</div><div class="auto-list">${rows}</div>`;
  }

  _ledSection(m) {
    if (!m.leds.length) return '';
    const mode = this._cfg.quick_set.leds;
    const revLed = this._cfg.options.reverse_buttons.leds;
    const ledFace = (d, word) => (this._cfg.options.button_text ? `<span class="btn-text">${word}</span>` : `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`);
    const rows = m.leds
      .map((l, i) => {
        const a = (act) => `data-act="${act}" data-kind="led" data-entity="${esc(l.light)}"`;
        const my = l.my_button
          ? this._btn(`data-act="my" data-kind="led" data-entity="${esc(l.light)}" data-button="${esc(l.my_button)}"`, 'My (preferred position)', MY_ICON)
          : this._btn('disabled', 'No My button configured', MY_ICON);
        const slider = l.slider && l.sliderVal !== null
          ? `<input type="range" class="led-slider" data-slider="${esc(l.slider)}" min="${l.sliderMin}" max="${l.sliderMax}" value="${l.sliderVal}"/>`
          : '';
        const pct = l.sliderVal !== null ? l.sliderVal : l.on ? 100 : 0;
        return `
          <div class="control-row">
            <div class="ctrl-header">
              <div class="ctrl-icon" style="${l.on ? 'background:rgba(255,213,79,0.15)' : ''}"><svg viewBox="0 0 24 24" fill="${l.on ? 'var(--accent2)' : 'var(--text-muted)'}"><path d="${ICONS.bulb}"/></svg></div>
              <div class="ctrl-info">
                <div class="ctrl-label">${esc(l.name)}</div>
                <div class="ctrl-pct" style="color:var(--accent2)">${l.sliderVal !== null ? `${pct}<small>%</small>` : l.on ? 'ON' : 'OFF'}</div>
              </div>
            </div>
            ${slider}
            <div class="ctrl-btns">
              ${this._btn(a(revLed ? 'off' : 'on'), revLed ? 'Turn off' : 'Turn on', ledFace(ICONS.up, revLed ? 'OFF' : 'ON'))}
              ${my}
              ${this._btn(a(revLed ? 'on' : 'off'), revLed ? 'Turn on' : 'Turn off', ledFace(ICONS.down, revLed ? 'ON' : 'OFF'))}
            </div>
            ${mode === 'each' ? this._quickRow(`led:${i}`, QUICK_LED_PCTS) : ''}
          </div>`;
      })
      .join('');
    const qs = mode === 'all' ? this._quickRow('leds', QUICK_LED_PCTS) : '';
    return `<div class="section-label">Lighting</div><div class="grid">${rows}</div>${qs}`;
  }

  // ---- actions ------------------------------------------------------------

  _callService(domain, service, entityId, extra = {}) {
    if (!this._hass || !entityId) return;
    this._hass.callService(domain, service, { entity_id: entityId, ...extra });
  }

  _onClick(e) {
    const el = e.target.closest?.('[data-act],[data-qs]');
    if (!el || el.disabled) return;
    if (el.dataset.qs) {
      this._quickSet(el.dataset.qs, parseInt(el.dataset.pct, 10));
      return;
    }
    const { act, kind, entity, button } = el.dataset;
    if (kind === 'roof') {
      const svc = { open: 'open_cover_tilt', stop: 'stop_cover_tilt', close: 'close_cover_tilt' }[act];
      this._callService('cover', svc, entity);
    } else if (kind === 'screen') {
      const svc = { open: 'open_cover', stop: 'stop_cover', close: 'close_cover' }[act];
      this._callService('cover', svc, entity);
    } else if (kind === 'auto') {
      this._callService('automation', act === 'on' ? 'turn_on' : 'turn_off', entity);
    } else if (kind === 'led') {
      if (act === 'on') this._callService('light', 'turn_on', entity);
      if (act === 'off') this._callService('light', 'turn_off', entity);
      if (act === 'my') this._callService('button', 'press', button);
    }
  }

  _onChange(e) {
    const el = e.target;
    if (el?.dataset?.slider) {
      this._callService('number', 'set_value', el.dataset.slider, { value: parseFloat(el.value) });
    }
  }

  _quickSet(target, pct) {
    const c = this._cfg;
    const roofs = (list) => list.forEach((r) => this._callService('cover', 'set_cover_tilt_position', r.entity, { tilt_position: pct }));
    const screens = (list) => list.forEach((s) => this._callService('cover', 'set_cover_position', s.entity, { position: pct }));
    // The LED position slider does not dim on this hardware: only off, the
    // "My" preset (about 50%) and on are reliable.
    const leds = (list) =>
      list.forEach((l) => {
        if (pct <= 0) this._callService('light', 'turn_off', l.light);
        else if (pct >= 100) this._callService('light', 'turn_on', l.light);
        else if (l.my_button) this._callService('button', 'press', l.my_button);
      });
    const [kind, a, b] = target.split(':');
    if (target === 'roofs') roofs(c.roofs);
    else if (kind === 'roof') roofs(c.roofs.slice(Number(a), Number(a) + 1));
    else if (target === 'screens:all') screens(['front', 'left', 'right'].flatMap((side) => c.screens[side]));
    else if (kind === 'screens' && c.screens[a]) screens(c.screens[a]);
    else if (kind === 'screen') screens((c.screens[a] || []).slice(Number(b), Number(b) + 1));
    else if (target === 'leds') leds(c.leds);
    else if (kind === 'led') leds(c.leds.slice(Number(a), Number(a) + 1));
  }

  // ---- HA hooks -----------------------------------------------------------

  static getConfigElement() {
    return document.createElement('renson-pergola-card-editor');
  }

  static getStubConfig() {
    return {
      name: 'Pergola',
      roofs: [{ entity: 'cover.pergola_roof', orientation: 'vertical' }],
      screens: {
        front: [
          { entity: 'cover.pergola_screen_left', width: 60 },
          { entity: 'cover.pergola_screen_right', width: 30 },
        ],
      },
      leds: [
        { light: 'light.pergola_led_left', roof: 1, position: 60 },
        { light: 'light.pergola_led_right', roof: 1, position: 30 },
      ],
      automations: DEFAULT_AUTOMATIONS.map((a) => ({ ...a })),
    };
  }
}

// ---------------------------------------------------------------------------
// Visual editor
// ---------------------------------------------------------------------------

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k, i) => {
    if (o[k] === undefined || o[k] === null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[k];
  });
  const last = keys[keys.length - 1];
  if (value === '' || value === undefined || value === null || Number.isNaN(value)) delete o[last];
  else o[last] = value;
}

function screenOptions(current) {
  const opts = Object.entries(FABRIC_COLORS).map(([code, [, name]]) => [code, `${name}${code === DEFAULT_SCREEN ? ' (default)' : ''}`]);
  if (current && !opts.some(([v]) => v === String(current))) opts.push([String(current), String(current)]);
  return opts;
}

// Options of the colour picker; a colour set in YAML that is not in the list stays selectable.
function colorOptions(current, def) {
  const opts = [...Object.entries(RAL_COLORS).map(([code, [, name]]) => [`RAL ${code}`, `RAL ${code} - ${name}${`RAL ${code}` === def ? ' (default)' : ''}`])];
  if (current && !opts.some(([v]) => v === String(current))) opts.push([String(current), String(current)]);
  return opts;
}

class RensonPergolaCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this.shadowRoot.addEventListener('change', (e) => this._onInput(e));
    this.shadowRoot.addEventListener('click', (e) => this._onClick(e));
  }

  setConfig(config) {
    let plain;
    try {
      const n = normalizeConfig(config);
      plain = n.legacy ? toPlainConfig(n) : JSON.parse(JSON.stringify(config));
    } catch (err) {
      plain = JSON.parse(JSON.stringify(config || {}));
    }
    this._config = plain;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot.querySelectorAll('ha-entity-picker').forEach((p) => {
      p.hass = hass;
    });
    this._updateAutoStatus();
  }

  // Automations from the list that are not known to Home Assistant yet.
  _missingAutomations() {
    const list = (this._config.automations || []).filter((a) => a && a.entity);
    return list.filter((a) => !this._hass?.states?.[a.entity]);
  }

  _updateAutoStatus() {
    const box = this.shadowRoot.querySelector('.auto-status');
    if (!box) return;
    const list = (this._config.automations || []).filter((a) => a && a.entity);
    const missing = this._missingAutomations();
    box.textContent = !this._hass
      ? ''
      : missing.length
        ? `${list.length - missing.length} of ${list.length} exist. Missing: ${missing.map((a) => a.entity.replace(/^automation\./, '')).join(', ')}`
        : list.length ? `All ${list.length} automations exist.` : 'No automations configured.';
    const btn = this.shadowRoot.querySelector('[data-create-automations]');
    if (btn) btn.disabled = !this._hass || !missing.length;
  }

  async _createAutomations() {
    const out = this.shadowRoot.querySelector('.auto-result');
    const missing = this._missingAutomations();
    const lines = [];
    let created = 0;
    for (const a of missing) {
      const r = buildAutomation(a.entity, a.name, this._config, this._config.automation_settings);
      if (r.skip) {
        lines.push(`Skipped ${a.entity}: ${r.skip}`);
        continue;
      }
      try {
        await this._hass.callApi('POST', `config/automation/config/${r.id}`, r.body);
        created += 1;
        lines.push(`Created ${a.entity}`);
      } catch (err) {
        lines.push(`Failed ${a.entity}: ${err?.body?.message || err?.message || err} (an administrator account is needed)`);
      }
    }
    if (created) {
      try {
        await this._hass.callService('automation', 'reload');
      } catch (err) {
        lines.push('Reload the automations from Developer tools if they do not show up.');
      }
    }
    if (out) out.textContent = lines.join('\n') || 'Nothing to create.';
    this._updateAutoStatus();
  }

  _emit() {
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config: this._config }, bubbles: true, composed: true }),
    );
  }

  // Value shown for a field: the configured one, else the default of an automation setting.
  _value(path) {
    const v = getPath(this._config, path);
    if (v !== undefined) return v;
    const m = /^automation_settings\.(\w+)$/.exec(path);
    return m ? DEFAULT_AUTOMATION_SETTINGS[m[1]] : undefined;
  }

  _text(label, path, type = 'text', extra = '') {
    const v = this._value(path);
    return `<label class="f"><span>${esc(label)}</span><input data-path="${path}" data-type="${type}" type="${type}" value="${esc(v ?? '')}" ${extra}/></label>`;
  }

  _check(label, path, def = false) {
    const v = getPath(this._config, path);
    const checked = v === undefined ? def : v !== false;
    return `<label class="f row"><input data-path="${path}" data-type="bool" type="checkbox" ${checked ? 'checked' : ''}/><span>${esc(label)}</span></label>`;
  }

  _select(label, path, options, def) {
    const v = getPath(this._config, path) ?? def;
    const opts = options
      .map(([val, text]) => `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(text)}</option>`)
      .join('');
    return `<label class="f"><span>${esc(label)}</span><select data-path="${path}" data-type="select">${opts}</select></label>`;
  }

  _quickSetBlock(key, enableLabel, options) {
    const v = getPath(this._config, `quick_set.${key}`);
    const mode = v === undefined || v === true ? 'all' : v === 'per_side' ? 'each' : v;
    const on = mode !== false;
    const radio = ([val, text]) =>
      `<label class="f row sub"><input type="radio" name="qs-${key}" data-path="quick_set.${key}" data-type="radio" value="${val}" ${mode === val ? 'checked' : ''}/><span>${esc(text)}</span></label>`;
    return `
      <label class="f row"><input type="checkbox" data-qs-enable="${key}" ${on ? 'checked' : ''}/><span>${esc(enableLabel)}</span></label>
      ${on ? options.map(radio).join('') : ''}`;
  }

  _picker(label, path, domain) {
    return `<div class="f"><span>${esc(label)}</span><ha-entity-picker data-path="${path}" data-domain="${domain}"></ha-entity-picker></div>`;
  }

  _group(title, listPath, max, itemHtml, addLabel, heading) {
    const list = getPath(this._config, listPath) || [];
    const items = list
      .map(
        (_, i) => `
        <div class="item">
          <div class="item-head"><b>${esc(title)} ${i + 1}</b><button data-remove="${listPath}" data-idx="${i}">Remove</button></div>
          ${itemHtml(`${listPath}.${i}`, i)}
        </div>`,
      )
      .join('');
    const add = list.length < max ? `<button class="add" data-add="${listPath}">+ ${esc(addLabel)}</button>` : '';
    return `<h3>${esc(heading || `${title}s`)} <small>(max ${max})</small></h3>${items}${add}`;
  }

  _render() {
    const c = this._config;
    const roofCount = (c.roofs || []).length || 1;
    const roofOptions = Array.from({ length: roofCount }, (_, i) => [i + 1, `Roof ${i + 1}`]);
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        h3 { margin: 16px 0 6px; font-size: 14px; }
        h3 small { font-weight: 400; opacity: 0.6; }
        .f { display: flex; flex-direction: column; gap: 4px; margin: 6px 0; font-size: 13px; }
        .f.row { flex-direction: row; align-items: center; gap: 8px; }
        .f input[type=text], .f input[type=number], .f select { padding: 8px; border-radius: 6px; border: 1px solid var(--divider-color, #888); background: var(--card-background-color, #fff); color: var(--primary-text-color, #000); }
        .f.sub { margin-left: 28px; }
        .auto-create { margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--divider-color, #888); border-radius: 8px; font-size: 13px; }
        .auto-create small { display: block; opacity: 0.7; margin: 2px 0 4px; }
        .auto-result { margin-top: 6px; font-size: 12px; white-space: pre-line; }
        .f small { opacity: 0.6; }
        .item { border: 1px solid var(--divider-color, #888); border-radius: 8px; padding: 8px 10px; margin: 8px 0; }
        .item-head { display: flex; justify-content: space-between; align-items: center; }
        button { cursor: pointer; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--divider-color, #888); background: transparent; color: var(--primary-text-color, #000); }
        button.add { margin-top: 4px; }
      </style>
      ${this._text('Name', 'name')}
      ${this._group('Roof', 'roofs', LIMITS.roofs, (p) => `
        ${this._picker('Roof cover', `${p}.entity`, 'cover')}
        ${this._select('Panel direction', `${p}.orientation`, [['vertical', 'Vertical'], ['horizontal', 'Horizontal']], 'vertical')}
        ${this._text('Width (%)', `${p}.width`, 'number', 'min="1" max="100"')}
      `, 'Add roof')}
      ${this._group('Front screen', 'screens.front', LIMITS.front, (p) => `
        ${this._picker('Screen cover', `${p}.entity`, 'cover')}
        ${this._text('Width (%)', `${p}.width`, 'number', 'min="1" max="100"')}
      `, 'Add front screen')}
      ${this._group('Left screen', 'screens.left', LIMITS.left, (p) => this._picker('Screen cover', `${p}.entity`, 'cover'), 'Add left screen')}
      ${this._group('Right screen', 'screens.right', LIMITS.right, (p) => this._picker('Screen cover', `${p}.entity`, 'cover'), 'Add right screen')}
      ${this._group('LED', 'leds', LIMITS.leds, (p) => `
        ${this._picker('Light', `${p}.light`, 'light')}
        ${this._select('On roof', `${p}.roof`, roofOptions, 1)}
        ${this._text('Position on roof (0-100)', `${p}.position`, 'number', 'min="0" max="100"')}
        ${this._picker('My button (optional)', `${p}.my_button`, 'button')}
        ${this._picker('Position slider (optional)', `${p}.slider`, 'number')}
      `, 'Add LED')}
      ${this._group('Automation', 'automations', LIMITS.automations, (p) => `
        ${this._picker('Automation', `${p}.entity`, 'automation')}
        ${this._text('Text', `${p}.name`)}
      `, 'Add automation', 'Automate')}
      <div class="auto-create">
        <b>Create missing automations</b>
        <small>Creates the automations above that do not exist in Home Assistant yet (freezing, snow, rain, wind and sunset), using the roofs and screens of this card.</small>
        ${this._picker('Weather entity', 'automation_settings.weather', 'weather')}
        ${this._picker('Master switch (optional, the automations only run when it is on)', 'automation_settings.master_switch', 'input_boolean')}
        ${this._text('Freezing below (temperature)', 'automation_settings.freeze_temp', 'number', 'step="any"')}
        ${this._text('Freezing: open the roof for (seconds)', 'automation_settings.freeze_open_seconds', 'number', 'min="1" step="1"')}
        ${this._text('Snow: open the roof for (seconds)', 'automation_settings.snow_open_seconds', 'number', 'min="1" step="1"')}
        ${this._text('Windy above (wind speed)', 'automation_settings.wind_speed', 'number', 'step="any"')}
        ${this._text('Strong gusts above (wind gust)', 'automation_settings.wind_gust', 'number', 'step="any"')}
        <div class="auto-status"></div>
        <button class="add" data-create-automations>Create the missing automations</button>
        <div class="auto-result"></div>
      </div>
      <h3>Show or hide the Quick-set buttons</h3>
      ${this._quickSetBlock('roofs', 'Enable quick-set for the roof(s)', [['all', 'One row for all roofs'], ['each', 'One row for each roof']])}
      ${this._quickSetBlock('screens', 'Enable quick-set for the screen(s)', [['all', 'One row for all screens'], ['each', 'One row for each screen'], ['grouped', 'One row for the front screen(s) and one row for each side screen(s)']])}
      ${this._quickSetBlock('leds', 'Enable quick-set for the LED(s)', [['all', 'One row for all LEDs'], ['each', 'One row for each LED']])}
      <h3>Buttons</h3>
      ${this._check('Reverse the up / down buttons of the roof(s)', 'reverse_buttons.roofs', false)}
      ${this._check('Reverse the up / down buttons of the screen(s)', 'reverse_buttons.screens', false)}
      ${this._check('Reverse the up / down buttons of the LED(s)', 'reverse_buttons.leds', false)}
      ${this._check('Show text instead of arrows on the buttons (roof CLOSE / OPEN, screen UP / DOWN, LED ON / OFF)', 'button_text', false)}
      <h3>Display</h3>
      ${this._select('Frame and posts colour (RAL)', 'color', colorOptions(c.color, DEFAULT_COLOR), DEFAULT_COLOR)}
      ${this._select('Roof slats colour (RAL)', 'slats_color', colorOptions(c.slats_color, DEFAULT_SLATS), DEFAULT_SLATS)}
      ${this._select('Screen fabric (Sergé)', 'screen_color', screenOptions(c.screen_color), DEFAULT_SCREEN)}
      ${this._check('Show nature (trees, shrubs, flowers)', 'show_nature', true)}
      ${this._check('Transparent background (follows the Home Assistant theme)', 'transparent_background', true)}
      ${this._check('Show silhouette of a person', 'show_person', false)}
      ${this._text('Screen height (m)', 'screen_height', 'number', 'min="1" max="6" step="0.1"')}
    `;

    this.shadowRoot.querySelectorAll('ha-entity-picker').forEach((p) => {
      p.hass = this._hass;
      p.value = this._value(p.dataset.path) || '';
      p.includeDomains = [p.dataset.domain];
      p.allowCustomEntity = true;
      p.addEventListener('value-changed', (e) => {
        e.stopPropagation();
        this._update(p.dataset.path, e.detail.value || '');
      });
    });
    this._updateAutoStatus();
  }

  _update(path, value) {
    setPath(this._config, path, value);
    // An emptied master switch must stay empty (no condition), not fall back to the default.
    if (path === 'automation_settings.master_switch' && value === '') this._config.automation_settings.master_switch = '';
    this._emit();
    this._updateAutoStatus();
  }

  _onInput(e) {
    const el = e.target;
    if (el?.dataset?.qsEnable) {
      // checkbox: on -> default "one row for all", off -> no quick-set row
      this._update(`quick_set.${el.dataset.qsEnable}`, el.checked ? 'all' : false);
      this._render();
      return;
    }
    const path = el?.dataset?.path;
    if (!path || el.tagName === 'HA-ENTITY-PICKER') return;
    const type = el.dataset.type;
    let value;
    if (type === 'bool') value = el.checked;
    else if (type === 'radio') value = el.value;
    else if (type === 'number') value = el.value === '' ? '' : Number(el.value);
    else if (type === 'select') {
      value = el.value;
      if (/\.roof$/.test(path)) value = Number(value);
    } else value = el.value;
    const defaults = { color: DEFAULT_COLOR, slats_color: DEFAULT_SLATS, screen_color: DEFAULT_SCREEN };
    if (defaults[path] !== undefined && value === defaults[path]) {
      delete this._config[path];
      this._emit();
      return;
    }
    this._update(path, value);
  }

  _onClick(e) {
    const btn = e.target.closest?.('button');
    if (!btn) return;
    if (btn.hasAttribute('data-create-automations')) {
      if (!btn.disabled) this._createAutomations();
      return;
    }
    if (btn.dataset.add) {
      const listPath = btn.dataset.add;
      let list = getPath(this._config, listPath);
      if (!Array.isArray(list)) {
        setPath(this._config, listPath, []);
        list = getPath(this._config, listPath);
      }
      list.push({});
      this._emit();
      this._render();
    } else if (btn.dataset.remove) {
      const list = getPath(this._config, btn.dataset.remove);
      list.splice(parseInt(btn.dataset.idx, 10), 1);
      this._emit();
      this._render();
    }
  }
}

customElements.define('renson-pergola-card', RensonPergolaCard);
customElements.define('renson-pergola-card-editor', RensonPergolaCardEditor);

// Register with the Home Assistant custom cards registry
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'renson-pergola-card',
  name: 'Renson Pergola Card',
  description: 'Configurable control card for Renson pergolas via OverKiz: roofs, screens and LEDs.',
  preview: true,
  documentationURL: 'https://github.com/AndriesMuylaert/outdoor-living',
});

console.info(
  `%c RENSON-PERGOLA-CARD %c v${CARD_VERSION} `,
  'background:#4fc3f7;color:#000;font-weight:bold;padding:2px 6px;border-radius:4px 0 0 4px',
  'background:#1a1d21;color:#4fc3f7;font-weight:bold;padding:2px 6px;border-radius:0 4px 4px 0',
);
