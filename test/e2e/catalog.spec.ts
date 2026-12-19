import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from './fixtures/hass';
import { setState, useDashboard } from './helpers/homeassistant';

// The README's catalog: one card per diagram type, each on live demo states with what the card
// adds where the type allows it (templates, bindings, moving edges, icons). Every run checks
// that they all render; `npm run catalog` also writes the screenshots to docs/catalog
// (needs ImageMagick and cwebp).
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/catalog');

const STATES: [string, string, Record<string, unknown>][] = [
  ['sensor.solar_power', '3200', { friendly_name: 'Solar', unit_of_measurement: 'W' }],
  ['sensor.grid_power', '900', { friendly_name: 'Grid', unit_of_measurement: 'W' }],
  ['sensor.heat_pump_power', '2300', { friendly_name: 'Heat pump', unit_of_measurement: 'W' }],
  ['sensor.washer_power', '650', { friendly_name: 'Washer', unit_of_measurement: 'W' }],
  ['switch.heat_pump', 'on', { friendly_name: 'Heat pump' }],
  ['switch.washer', 'on', { friendly_name: 'Washer' }],
  ['switch.dishwasher', 'off', { friendly_name: 'Dishwasher' }],
  ['light.kitchen', 'on', { friendly_name: 'Kitchen' }],
  ['light.living_room', 'off', { friendly_name: 'Living room' }],
  ['light.bedroom', 'off', { friendly_name: 'Bedroom' }],
  ['light.hall', 'on', { friendly_name: 'Hall light' }],
  ['binary_sensor.hall_motion', 'on', { friendly_name: 'Hall motion', device_class: 'motion' }],
  ['sensor.living_room_temperature', '21.6', { friendly_name: 'Living room', unit_of_measurement: '°C' }],
  ['sensor.bedroom_temperature', '19.2', { friendly_name: 'Bedroom', unit_of_measurement: '°C' }],
  ['sensor.living_room_humidity', '48', { friendly_name: 'Living room humidity', unit_of_measurement: '%' }],
  ['sensor.bedroom_humidity', '56', { friendly_name: 'Bedroom humidity', unit_of_measurement: '%' }],
  [
    'climate.living_room',
    'heat',
    { friendly_name: 'Living room', current_temperature: 21.6, temperature: 22, hvac_action: 'heating' },
  ],
  ['vacuum.robot', 'cleaning', { friendly_name: 'Robot' }],
  ['input_boolean.chore_filter', 'off', { friendly_name: 'Clean the vacuum filter' }],
  ['input_boolean.chore_bulb', 'off', { friendly_name: 'Replace hall bulb' }],
  ['input_boolean.chore_battery', 'on', { friendly_name: 'Smoke alarm battery' }],
  ['input_boolean.chore_gutter', 'off', { friendly_name: 'Clean the gutters' }],
  ['sensor.door_battery', '82', { friendly_name: 'Door sensor', unit_of_measurement: '%' }],
  ['sensor.remote_battery', '18', { friendly_name: 'Remote', unit_of_measurement: '%' }],
  ['sensor.smoke_battery', '35', { friendly_name: 'Smoke alarm', unit_of_measurement: '%' }],
  ['sensor.thermostat_battery', '71', { friendly_name: 'Thermostat', unit_of_measurement: '%' }],
  ['sensor.kitchen_temperature', '20.4', { friendly_name: 'Kitchen', unit_of_measurement: '°C' }],
  ['sensor.bathroom_temperature', '23.1', { friendly_name: 'Bathroom', unit_of_measurement: '°C' }],
  ['sensor.office_temperature', '20.8', { friendly_name: 'Office', unit_of_measurement: '°C' }],
  ['sensor.living_room_co2', '820', { friendly_name: 'Living room CO2', unit_of_measurement: 'ppm' }],
  ['sensor.bedroom_co2', '1150', { friendly_name: 'Bedroom CO2', unit_of_measurement: 'ppm' }],
  ['sensor.living_room_illuminance', '320', { friendly_name: 'Living room light', unit_of_measurement: 'lx' }],
  ['sensor.bedroom_illuminance', '80', { friendly_name: 'Bedroom light', unit_of_measurement: 'lx' }],
  ['sensor.battery_level', '64', { friendly_name: 'Battery', unit_of_measurement: '%' }],
  ['sensor.fridge_power', '140', { friendly_name: 'Fridge', unit_of_measurement: 'W' }],
  ['sensor.oven_power', '590', { friendly_name: 'Oven', unit_of_measurement: 'W' }],
  ['sensor.tv_power', '120', { friendly_name: 'TV', unit_of_measurement: 'W' }],
  ['sensor.lights_power', '90', { friendly_name: 'Lights', unit_of_measurement: 'W' }],
  ['sensor.desk_power', '210', { friendly_name: 'Desk', unit_of_measurement: 'W' }],
];

type Card = { file: string; title: string } & Record<string, unknown>;

const CATALOG: Card[] = [
  {
    file: 'flowchart',
    title: 'Energy flow',
    content: `flowchart LR
  SOLAR@{ icon: "mdi:solar-power", label: "Solar<br>{{ states('sensor.solar_power') }} W" }
  GRID@{ icon: "mdi:transmission-tower", label: "Grid<br>{{ states('sensor.grid_power') }} W" }
  HOME[Home]
  HP@{ icon: "mdi:heat-pump", label: "Heat pump<br>{{ states('sensor.heat_pump_power') }} W" }
  WASH@{ icon: "mdi:washing-machine", label: "Washer<br>{{ states('sensor.washer_power') }} W" }
  SOLAR solar@--> HOME
  GRID grid@--> HOME
  HOME hp@--> HP
  HOME wash@--> WASH`,
    entities: {
      solar: { entity: 'sensor.solar_power', speed: 'auto', max: 4000 },
      grid: { entity: 'sensor.grid_power', speed: 'auto', max: 4000 },
      hp: { entity: 'sensor.heat_pump_power', speed: 'auto', max: 4000 },
      wash: { entity: 'sensor.washer_power', speed: 'auto', max: 4000 },
      HP: 'switch.heat_pump',
      WASH: 'switch.washer',
    },
  },
  {
    file: 'state',
    title: 'Robot vacuum',
    content: `stateDiagram-v2
  direction LR
  [*] --> Docked
  Docked --> Cleaning: schedule
  Cleaning --> Returning: done
  Returning --> Docked
  Cleaning --> Error: stuck`,
    entities: {
      Docked: { entity: 'vacuum.robot', active_when: 'docked' },
      Cleaning: { entity: 'vacuum.robot', active_when: 'cleaning' },
      Returning: { entity: 'vacuum.robot', active_when: 'returning' },
      Error: { entity: 'vacuum.robot', active_when: 'error' },
    },
  },
  {
    file: 'mindmap',
    title: 'Lights',
    content: `mindmap
root((Home))
  Ground floor
    Kitchen
    Living room
    Hall light
  First floor
    Bedroom`,
    entities: {
      Kitchen: 'light.kitchen',
      'Living room': 'light.living_room',
      'Hall light': 'light.hall',
      Bedroom: 'light.bedroom',
    },
  },
  {
    file: 'pie',
    title: 'Power now',
    content: `pie showData
  "Heat pump" : {{ states('sensor.heat_pump_power') }}
  "Washer" : {{ states('sensor.washer_power') }}
  "Everything else" : {{ (states('sensor.solar_power') | float + states('sensor.grid_power') | float - states('sensor.heat_pump_power') | float - states('sensor.washer_power') | float) | round(0) }}`,
    entities: { 'Heat pump': 'sensor.heat_pump_power', Washer: 'sensor.washer_power' },
  },
  {
    file: 'gantt',
    title: 'Appliances today',
    diagram_type: 'gantt',
    content: `dateFormat HH:mm
axisFormat %H:%M
todayMarker off
section Laundry
Wash :wash, 08:00, 90m
Dry :dry, after wash, 60m
section Kitchen
Dishwasher :dish, 12:30, 120m`,
    entities: { wash: 'switch.washer', dish: 'switch.dishwasher' },
  },
  {
    file: 'kanban',
    title: 'Chores',
    diagram_type: 'kanban',
    content: `{%- set chores = expand('input_boolean.chore_filter', 'input_boolean.chore_bulb', 'input_boolean.chore_battery', 'input_boolean.chore_gutter') %}
{%- set who = {'chore_filter': 'Alex', 'chore_bulb': 'Sam', 'chore_battery': 'Alex', 'chore_gutter': 'Sam'} %}
{%- set priority = {'chore_filter': 'Low', 'chore_bulb': 'High', 'chore_battery': 'Very High', 'chore_gutter': 'Low'} %}
todo[To do]
{%- for e in chores | selectattr('state', 'eq', 'off') %}
  {{ e.object_id }}[{{ e.name }}]@{ assigned: '{{ who[e.object_id] }}', priority: '{{ priority[e.object_id] }}' }
{%- endfor %}
done[Done]
{%- for e in chores | selectattr('state', 'eq', 'on') %}
  {{ e.object_id }}[{{ e.name }}]@{ assigned: '{{ who[e.object_id] }}' }
{%- endfor %}`,
    entities: {
      chore_filter: { entity: 'input_boolean.chore_filter', tap_action: { action: 'toggle' } },
      chore_bulb: { entity: 'input_boolean.chore_bulb', tap_action: { action: 'toggle' } },
      chore_battery: { entity: 'input_boolean.chore_battery', tap_action: { action: 'toggle' } },
      chore_gutter: { entity: 'input_boolean.chore_gutter', tap_action: { action: 'toggle' } },
    },
  },
  {
    file: 'sankey',
    title: 'Where the power goes',
    content: `---
config:
  sankey: { showValues: true, linkColor: source }
---
sankey-beta
Solar,Home,{{ states('sensor.solar_power') }}
Grid,Home,{{ states('sensor.grid_power') }}
Home,Heat pump,{{ states('sensor.heat_pump_power') }}
Home,Washer,{{ states('sensor.washer_power') }}
Home,Everything else,{{ (states('sensor.solar_power') | float + states('sensor.grid_power') | float - states('sensor.heat_pump_power') | float - states('sensor.washer_power') | float) | round(0) }}`,
    entities: { Solar: 'sensor.solar_power', Grid: 'sensor.grid_power', 'Heat pump': 'sensor.heat_pump_power' },
  },
  {
    file: 'sequence',
    title: 'Hall light',
    content: `sequenceDiagram
  participant S as Hall motion
  participant HA as Home Assistant
  participant L as Hall light
  S->>HA: {{ state_translated('binary_sensor.hall_motion') }}
  HA->>L: turn on
  Note over HA,L: light is {{ states('light.hall') }}
  HA->>L: off after 3 minutes`,
  },
  {
    file: 'class',
    title: 'Thermostat',
    content: `classDiagram
  class Living_room["{{ state_attr('climate.living_room', 'friendly_name') }}"] {
    +state {{ states('climate.living_room') }}
    +current {{ state_attr('climate.living_room', 'current_temperature') }} °C
    +target {{ state_attr('climate.living_room', 'temperature') }} °C
    +set_temperature()
  }
  class Heat_pump["Heat pump"] {
    +power {{ states('sensor.heat_pump_power') }} W
    +turn_on()
  }
  Living_room --> Heat_pump : asks for heat`,
    entities: { Living_room: 'climate.living_room', Heat_pump: 'switch.heat_pump' },
  },
  {
    file: 'er',
    title: 'How Home Assistant is built',
    content: `erDiagram
  direction LR
  AREA ||--o{ DEVICE : contains
  DEVICE ||--|{ ENTITY : provides
  AUTOMATION }o--o{ ENTITY : watches
  AREA {
    string area_id PK
    string name
    string floor_id FK
  }
  DEVICE {
    string device_id PK
    string area_id FK
    string model
  }
  ENTITY {
    string entity_id PK "{{ states | count }} here"
    string device_id FK
    string state
  }
  AUTOMATION {
    string id PK
    string alias
    string mode
  }`,
  },
  {
    file: 'timeline',
    title: 'Sun today',
    content: `timeline
  {{ as_local(as_datetime(state_attr('sun.sun', 'next_rising'))).strftime('%H.%M') }} : Sunrise : Blinds up
  Day : Away mode
  {{ as_local(as_datetime(state_attr('sun.sun', 'next_setting'))).strftime('%H.%M') }} : Sunset : Evening scene
  Night : Night mode`,
  },
  {
    file: 'journey',
    title: 'Coming home',
    content: `journey
  section Arriving
    Garage opens: 4: Me
    Hall light on: {{ 5 if is_state('light.hall', 'on') else 2 }}: Home Assistant
  section Evening
    Living room warm: {{ 5 if states('sensor.living_room_temperature') | float >= 21 else 3 }}: Home Assistant`,
  },
  {
    file: 'xychart',
    title: 'Temperatures',
    content: `---
config:
  xyChart: { height: 280 }
---
xychart-beta
  {%- set rooms = ['living_room', 'kitchen', 'bathroom', 'office', 'bedroom'] %}
  {%- set target = state_attr('climate.living_room', 'temperature') %}
  x-axis ["Living room", "Kitchen", "Bathroom", "Office", "Bedroom"]
  y-axis "°C" 16 --> 25
  bar [{% for room in rooms %}{{ states('sensor.' ~ room ~ '_temperature') }}{{ ', ' if not loop.last }}{% endfor %}]
  line [{% for room in rooms %}{{ target }}{{ ', ' if not loop.last }}{% endfor %}]`,
  },
  {
    file: 'quadrant',
    title: 'Batteries',
    content: `quadrantChart
  x-axis Rarely used --> Often used
  y-axis Empty --> Full
  quadrant-1 Fine
  quadrant-2 Fine
  quadrant-3 Replace soon
  quadrant-4 Replace now
  Door sensor: [0.25, {{ states('sensor.door_battery') | float / 100 }}]
  Remote: [0.85, {{ states('sensor.remote_battery') | float / 100 }}]
  Smoke alarm: [0.1, {{ states('sensor.smoke_battery') | float / 100 }}]
  Thermostat: [0.65, {{ states('sensor.thermostat_battery') | float / 100 }}]`,
  },
  {
    file: 'radar',
    title: 'Room comfort',
    // Each axis is a score out of 100: warmth against 22 °C, humidity against 45 %, CO2 above
    // 400 ppm, light up to 400 lx.
    content: `radar-beta
  axis w["Warmth"], h["Humidity"], a["Air"], l["Light"], q["Quiet"]
  {%- macro scores(room, quiet) %}{
    {{- [100, states('sensor.' ~ room ~ '_temperature') | float / 22 * 100] | min | round(0) }},
    {{- 100 - (states('sensor.' ~ room ~ '_humidity') | float - 45) | abs * 2 }},
    {{- 100 - (states('sensor.' ~ room ~ '_co2') | float - 400) / 12 | round(0) }},
    {{- [100, states('sensor.' ~ room ~ '_illuminance') | float / 4] | min | round(0) }}, {{ quiet }} }
  {%- endmacro %}
  curve living["Living room"]{{ scores('living_room', 60) }}
  curve bed["Bedroom"]{{ scores('bedroom', 90) }}
  max 100
  ticks 4
  graticule polygon`,
  },
  {
    file: 'treemap',
    title: 'Power by device',
    content: `treemap-beta
"Heating"
    "Heat pump": {{ states('sensor.heat_pump_power') }}
"Kitchen"
    "Oven": {{ states('sensor.oven_power') }}
    "Fridge": {{ states('sensor.fridge_power') }}
"Laundry"
    "Washer": {{ states('sensor.washer_power') }}
"Living room"
    "TV": {{ states('sensor.tv_power') }}
    "Lights": {{ states('sensor.lights_power') }}
"Office"
    "Desk": {{ states('sensor.desk_power') }}`,
  },
  {
    file: 'block',
    title: 'Energy system',
    content: `block-beta
  columns 3
  Solar["Solar<br>{{ states('sensor.solar_power') }} W"] space Grid["Grid<br>{{ states('sensor.grid_power') }} W"]
  space Inverter(("Inverter")) space
  Battery[("Battery<br>{{ states('sensor.battery_level') }} %")] space House["House<br>{{ (states('sensor.solar_power') | float + states('sensor.grid_power') | float) | round(0) }} W"]
  Solar --> Inverter
  Inverter --> Battery
  Inverter --> House
  Grid --> House`,
  },
  {
    file: 'architecture',
    title: 'Network',
    content: `architecture-beta
  group home(mdi:home)[Home network]
  service router(mdi:router-wireless)[Router] in home
  service ha(mdi:home-assistant)[Home Assistant] in home
  service nas(mdi:nas)[NAS] in home
  router:R -- L:ha
  ha:R -- L:nas`,
  },
  {
    file: 'gitgraph',
    title: 'Config history',
    content: `gitGraph
  commit id: "Install"
  commit id: "Energy dashboard" tag: "2026.10"
  branch heating
  commit id: "Heat pump"
  checkout main
  branch lights
  commit id: "Motion lights"
  checkout heating
  commit id: "Schedules"
  checkout main
  merge heating tag: "2026.11"
  merge lights
  commit id: "Backup"`,
  },
  // New in the card with Mermaid 13: types whose headers it did not know before.
  {
    file: 'swimlane',
    title: 'Hall light automation',
    content: `swimlane-beta
  subgraph sensors [Sensors]
    motion[Hall motion: {{ states('binary_sensor.hall_motion') }}]
  end
  subgraph ha [Home Assistant]
    dark{Dark outside?}
  end
  subgraph lights [Lights]
    hall[Hall light: {{ states('light.hall') }}]
  end
  motion --> dark -->|yes| hall`,
  },
  {
    file: 'agentflow',
    title: 'Voice assistant',
    content: `agentflow LR
  ask["Turn on the kitchen light"]@{ shape: input }
  intent["Understand the intent"]@{ shape: task }
  service["light.turn_on"]@{ shape: tool }
  check["Light on?"]@{ shape: decision }
  reply["Kitchen light is {{ states('light.kitchen') }}"]@{ shape: action }
  ask --> intent --> service --> check
  check -- yes --> reply
  check --x service`,
  },
  {
    file: 'ishikawa',
    title: 'Why is it cold?',
    content: `ishikawa
  Living room at {{ states('sensor.living_room_temperature') }} °C
  Heating
    Heat pump {{ states('switch.heat_pump') }}
    Flow temperature too low
  Thermostat
    Battery {{ states('sensor.thermostat_battery') }} %
    Target {{ state_attr('climate.living_room', 'temperature') }} °C
  Windows
    Window left open
    Draught at the door
  Air
    Humidity {{ states('sensor.living_room_humidity') }} %
    Fan running`,
  },
  {
    file: 'venn',
    title: 'Lights and motion',
    content: `venn-beta
  set Lights["Lights on: {{ states.light | selectattr('state', 'eq', 'on') | list | count }}"]
  set Motion["Motion: {{ states.binary_sensor | selectattr('state', 'eq', 'on') | list | count }}"]
  union Lights,Motion["Hall"]`,
  },
  {
    file: 'treeview',
    title: 'Home',
    // Folder names stay unquoted: a quoted "Ground floor"/ ends the folder, and its rows slip a
    // level up. Mermaid draws the root as /, the home itself.
    content: `treeView-beta
  Ground floor/
    Kitchen ## light {{ states('light.kitchen') }}
    Hall ## motion {{ states('binary_sensor.hall_motion') }}
    Living room ## {{ states('sensor.living_room_temperature') }} °C
    Robot ## {{ states('vacuum.robot') }}
  First floor/
    Bedroom ## {{ states('sensor.bedroom_temperature') }} °C
    Bathroom ## {{ states('sensor.bathroom_temperature') }} °C
    Office ## {{ states('sensor.office_temperature') }} °C`,
  },
  {
    file: 'usecase',
    title: 'Who does what',
    content: `usecase-beta
direction LR
actor Family
actor Guest
systemBoundary "Home"
  Unlock("Unlock the door")
  Lights("Hall light: {{ states('light.hall') }}")
  Alarm("Arm the alarm")
end
Family --> Unlock
Family --> Alarm
Family --> Lights
Guest --> Lights`,
  },
  {
    file: 'c4',
    title: 'Smart home context',
    content: `c4-beta context
person family "Family" "Lives in the house"
softwareSystem ha "Home Assistant" "Runs the automations"
softwareSystem zigbee "Zigbee network" "{{ states.light | selectattr('state', 'eq', 'on') | list | count }} lights on"
softwareSystem weather "Weather service" "Forecast"
family --> ha : "Uses" "App and dashboard"
ha --> zigbee : "Switches"
ha --> weather : "Asks"`,
  },
  {
    file: 'eventmodeling',
    title: 'Doorbell',
    content: `eventmodeling

tf 01 ui Doorbell
tf 02 cmd Ring
tf 03 evt DoorbellRang
tf 04 rmo VisitorLog`,
  },
  {
    file: 'cynefin',
    title: 'Home repairs',
    content: `cynefin-beta
  clear
    "Smoke alarm battery at {{ states('sensor.smoke_battery') }} %"
  complicated
    "Tune the heat pump curve"
  complex
    "Wi-Fi drops at night"
  chaotic
    "Water on the floor"
  confusion
    "A noise in the attic"`,
  },
  {
    file: 'wardley',
    title: 'Smart home value chain',
    content: `---
config:
  wardley-beta: { width: 520, height: 400, labelFontSize: 13, axisFontSize: 12 }
---
wardley-beta
anchor Family [0.95, 0.55]
component Comfort [0.82, 0.40]
component Safety [0.82, 0.70]
component Automations [0.66, 0.30]
component Home Assistant [0.52, 0.48]
component Cameras [0.55, 0.78]
component Zigbee [0.34, 0.66]
component Cloud services [0.30, 0.86]
component Internet [0.16, 0.92]
component Power [0.06, 0.96]
Family -> Comfort
Family -> Safety
Comfort -> Automations
Safety -> Cameras
Automations -> Home Assistant
Cameras -> Home Assistant
Home Assistant -> Zigbee
Home Assistant -> Cloud services
Cloud services -> Internet
Zigbee -> Power
Internet -> Power`,
  },
  {
    file: 'railroad',
    title: 'Voice command',
    content: `railroad-ebnf-beta
command = ( "turn on" | "turn off" ) , "the" , room , "light" ;
room = "kitchen" | "living room" | "bedroom" | "hall" ;`,
  },
  {
    file: 'json',
    title: 'Thermostat state',
    content: `json
{
  "entity_id": "climate.living_room",
  "state": "{{ states('climate.living_room') }}",
  "attributes": {
    "current_temperature": {{ state_attr('climate.living_room', 'current_temperature') }},
    "temperature": {{ state_attr('climate.living_room', 'temperature') }},
    "hvac_action": "{{ state_attr('climate.living_room', 'hvac_action') }}"
  }
}`,
  },
  {
    file: 'yaml',
    title: 'Automation',
    content: `yaml
alias: Hall light on motion
triggers:
  - trigger: state
    entity_id: binary_sensor.hall_motion
    to: "on"
actions:
  - action: light.turn_on
    target:
      entity_id: light.hall`,
  },
];

// The states stay after the run, so the catalog dashboard keeps working when shown in the sidebar.
// Compact enough for the sidebar view's narrow column.
const BESIDE = new Set(['mindmap', 'kanban', 'class', 'block', 'gitgraph']);

test.beforeAll(async () => {
  for (const [entityId, state, attributes] of STATES) await setState(entityId, state, attributes);
});

test('every catalog diagram renders', async ({ page, consoleErrors }) => {
  const configs = CATALOG.map((card) => ({ type: 'custom:mermaid-card', ...card, file: undefined })); // JSON drops it
  const urlPath = await useDashboard('catalog', {
    views: [
      // To browse: wide types in the main column, compact ones beside them.
      {
        title: 'Catalog',
        path: 'catalog',
        type: 'sidebar',
        cards: configs.map((card, index) =>
          BESIDE.has(CATALOG[index].file) ? { ...card, view_layout: { position: 'sidebar' } } : card,
        ),
      },
      // To photograph: one column, so every card has the same width and wide types fit.
      {
        title: 'Screenshots',
        path: 'screenshots',
        subview: true,
        type: 'panel',
        cards: [{ type: 'vertical-stack', cards: configs }],
      },
    ],
  });
  // Narrow enough that the sidebar folds away, wide enough for the wide types to fit.
  await page.setViewportSize({ width: 820, height: 900 });
  const cards = page.locator('mermaid-card');
  const rendered = async (view: string) => {
    await page.goto(`/${urlPath}/${view}`);
    await expect(cards.locator('svg[aria-roledescription]')).toHaveCount(CATALOG.length, { timeout: 60_000 });
    await expect(cards.locator('ha-alert')).toHaveCount(0);
  };
  await rendered('catalog');
  expect(consoleErrors).toEqual([]);
  if (!process.env.CATALOG) return;

  await rendered('screenshots');

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  // Both themes: the README shows GitHub's dark mode the dark ones.
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(1500); // the theme re-renders the diagrams; icons and moving edges settle
    for (const [index, { file }] of CATALOG.entries()) {
      const name = scheme === 'dark' ? `${file}-dark` : file;
      const png = resolve(OUT, `${name}.png`);
      await cards.nth(index).locator('ha-card').screenshot({ path: png, animations: 'disabled' });
      // One size for every tile, so the README's captions line up: the card fitted in, the rest transparent.
      execFileSync('magick', [
        png,
        '-resize',
        '820x520>',
        '-background',
        'none',
        '-gravity',
        'center',
        '-extent',
        '820x520',
        png,
      ]);
      execFileSync('cwebp', ['-quiet', '-q', '85', '-exact', png, '-o', resolve(OUT, `${name}.webp`)]);
      rmSync(png);
    }
  }
});
