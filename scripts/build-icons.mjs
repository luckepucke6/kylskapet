// Bygger linjeikonerna (outline) till src/icons/iconBodies.ts och synkar
// ikonblocket "var I = {...}" i design-system/components/bundle.js.
//
// Stil: 24x24, fill="none", stroke="currentColor", stroke-width 1.5, runda ändar
// (attributen sätts på <svg> i Icon.tsx / iconSvg()). Matikonerna och grytan går
// före med en egen <g>: stroke 2.5, raka ändar och skarpa hörn.
//
// Källor:
//  - LUCIDE: path-data läses ur devDependency "lucide-static" (ISC-licens,
//    https://lucide.dev, © Lucide Contributors).
//  - HEAVY: egenritade kraftiga matikoner och grytan.
//  - CUSTOM: övriga egenritade ikoner (just nu inga).
// Kör: node scripts/build-icons.mjs   (npm run icons)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lucideDir = join(root, 'node_modules/lucide-static/icons');

// Namn i appen -> Lucide-ikon (nycklarna måste vara oförändrade).
const LUCIDE = {
  home: 'house', grid: 'layout-grid', cart: 'shopping-cart', store: 'store',
  plus: 'plus', minus: 'minus', close: 'x', check: 'check', 'chevron-right': 'chevron-right',
  'chevron-down': 'chevron-down', 'arrow-up-right': 'arrow-up-right', search: 'search',
  barcode: 'scan-barcode', receipt: 'receipt', clock: 'clock', calendar: 'calendar',
  sparkle: 'lightbulb', trash: 'trash-2', household: 'users', warning: 'triangle-alert',
  settings: 'settings', edit: 'pencil', filter: 'funnel', info: 'info', help: 'circle-question-mark',
  heart: 'heart', star: 'star', bell: 'bell', camera: 'camera', user: 'user', sort: 'arrow-up-down', undo: 'undo-2',
  list: 'list', sun: 'sun', moon: 'moon',
  fridge: 'refrigerator', freezer: 'thermometer-snowflake', pantry: 'wheat', spice: 'sprout',
  fruitbowl: 'salad', cabinet: 'archive',             breakfast: 'sunrise', lunch: 'sandwich', dinner: 'utensils', snack: 'cookie', evening: 'moon-star',
  lunchbox: 'briefcase', healthy: 'vegan', protein: 'dumbbell', weekend: 'party-popper', quick: 'timer',
};

// Egenritade ikoner (inre SVG-element, samma stil som Lucide).
const CUSTOM = {
};

// Matikoner och grytan: kraftiga raka linjer (bredd 2.5, raka ändar, spetsiga hörn).
// Attributen sätts på en <g> runt ikonen, eftersom <svg> har bredd 1.5 för övriga ikoner.
const HEAVY = {
  milk: '<path d="M8 3h8v3l2 3v12H6V9l2-3z"/><path d="M6 13h12"/>',
  cheese: '<path d="M3 18V11l14-5 4 5v7z"/><path d="M3 11h18"/><circle cx="9" cy="14.5" r="1.2"/>',
  egg: '<path d="M12 3c4 0 7 7 7 11a7 7 0 0 1-14 0c0-4 3-11 7-11z"/>',
  apple: '<path d="M12 7c-2-2-8-1-8 5s4 9 8 8c4 1 8-2 8-8s-6-7-8-5z"/><path d="M12 7V3"/>',
  carrot: '<path d="M14 7l3 3L4 21z"/><path d="M15.5 8.5 21 3M15.5 8.5V3M15.5 8.5H21"/>',
  fish: '<path d="M3 12c4-7 11-7 14 0-3 7-10 7-14 0z"/><path d="M17 12l4-5v10z"/>',
  pot: '<path d="M4 9h16v11H4z"/><path d="M4 12H2M20 12h2M3 6h18M10 3h4v3"/>',
  dairy: '<path d="M5 8l4-5h6l4 5v13H5z"/><path d="M5 8h14M9 3v5"/>',
  butter: '<path d="M3 10h14v9H3z"/><path d="M3 10l4-4h14l-4 4M21 6v9l-4 4"/>',
  yogurt: '<path d="M6 8h12l-2 13H8z"/><path d="M4 8h16l-3-4H7z"/>',
  meat: '<path d="M4 9l6-5h7l4 6-3 8-8 3-6-5z"/><circle cx="14" cy="10" r="2"/>',
  chicken: '<path d="M13 3h5l3 3v5l-4 4h-5l-3-3V7z"/><path d="M10 13l-5 5M3 17l4 4"/>',
  mince: '<path d="M3 19v-4l4-6 5-3 5 3 4 6v4z"/><path d="M8 15l3-3M13 16l3-3"/>',
  coldcuts: '<circle cx="10" cy="10" r="7"/><path d="M17 8l4 6-4 6-7 1-3-4"/><circle cx="10" cy="10" r="2"/>',
  sausage: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M10 10l4 4"/>',
  produce: '<path d="M12 21L4 13V6l5 2 3-5 3 5 5-2v7z"/><path d="M12 21V9"/>',
  potato: '<path d="M4 10l5-6 9 1 3 8-6 8-9-2z"/><path d="M9 10h1M14 9h1M12 15h1"/>',
  onion: '<path d="M12 6l7 7v3l-4 5H9l-4-5v-3z"/><path d="M12 6V3M12 6v15"/>',
  garlic: '<path d="M12 3l2 6 6 4-2 8H6l-2-8 6-4z"/><path d="M12 9v12"/>',
  tomato: '<path d="M8 6h8l5 5v6l-5 4H8l-5-4v-6z"/><path d="M12 6V3M8 9l4-3 4 3"/>',
  lemon: '<path d="M3 12l5-6h8l5 6-5 6H8z"/><path d="M3 12H2M21 12h1"/>',
  avocado: '<path d="M10 3h4l2 6 4 5v3l-4 4H8l-4-4v-3l4-5z"/><circle cx="12" cy="15" r="2.5"/>',
  cucumber: '<path d="M3 17L16 4h3l1 1v3L7 21H4l-1-1z"/><path d="M10 13h1M13 10h1"/>',
  bellpepper: '<path d="M5 9l3-2 4 2 4-2 3 2v8l-3 4-4-1-4 1-3-4z"/><path d="M12 9V5l3-2"/>',
  broccoli: '<path d="M7 15l-4-3V8l4-1 2-4h6l2 4 4 1v4l-4 3z"/><path d="M10 15l-1 6h6l-1-6"/>',
  mushroom: '<path d="M3 12l3-6 4-3h4l4 3 3 6z"/><path d="M9 12v9h6v-9"/>',
  peas: '<path d="M3 8c3 11 14 14 18 6C14 17 8 14 3 8z"/><circle cx="8" cy="7" r="2"/><circle cx="13" cy="8" r="2"/><circle cx="18" cy="9" r="2"/>',
  chili: '<path d="M17 7l3 3c-2 8-9 12-17 10 7-2 11-6 14-13z"/><path d="M18 8l1-4 3-1"/>',
  banana: '<path d="M15 3h3v3l3 5-2 6-6 4H8l-5-3 1-2 7 1 4-3 1-5-1-3z"/>',
  berries: '<circle cx="7" cy="16" r="4"/><circle cx="17" cy="17" r="4"/><path d="M7 12l5-9 5 10M12 3h6"/>',
  rice: '<path d="M3 11h18l-4 9H7z"/><path d="M8 7h1M12 5h1M16 7h1"/>',
  pasta: '<path d="M3 12h18l-4 9H7z"/><path d="M7 12l3-9M12 12l3-9M17 12l3-9"/>',
  grains: '<path d="M12 21V4"/><path d="M12 9L7 5M12 9l5-4M12 14L7 10M12 14l5-4M12 19l-5-4M12 19l5-4"/>',
  flour: '<path d="M6 8h12l2 13H4z"/><path d="M6 8L5 3h14l-1 5"/><path d="M9 14h6"/>',
  cereal: '<path d="M6 3h12v18H6z"/><path d="M6 8h12"/><circle cx="12" cy="15" r="3"/>',
  bread: '<path d="M5 11L3 9V6l4-3h10l4 3v3l-2 2v10H5z"/>',
  can: '<path d="M5 4h14v17H5z"/><path d="M3 4h18M5 9h14M5 16h14"/>',
  bottle: '<path d="M10 2h4v6l3 4v10H7V12l3-4z"/><path d="M7 15h10"/>',
  juice: '<path d="M5 8h14l-2 13H7z"/><path d="M5 13h13M12 8l3-6h4"/>',
  oil: '<path d="M10 2h4v5l4 3v12H6V10l4-3z"/><path d="M12 12l-2 4 2 2 2-2z"/>',
  coffee: '<path d="M4 9h13v8l-3 4H7l-3-4z"/><path d="M17 11h4v5h-4M8 3v3M12 3v3"/>',
  honey: '<path d="M6 8h12l1 3v10H5V11z"/><path d="M7 4h10v4H7z"/><path d="M9 13h6v4H9z"/>',
  chocolate: '<path d="M5 3h14v18H5z"/><path d="M5 9h14M5 15h14M12 3v18"/>',
  icecream: '<path d="M7 10l5 12 5-12z"/><path d="M6 10V6l4-4h4l4 4v4z"/>',
  pizza: '<path d="M3 6l5-3h8l5 3-9 16z"/><path d="M5 9h14"/><circle cx="10" cy="13" r="1.2"/><circle cx="13" cy="16" r="1.2"/>',
  snowflake: '<path d="M12 2v20M3 7l18 10M21 7L3 17"/><path d="M9 3l3 3 3-3M9 21l3-3 3 3"/>',
  other: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
};
const heavy = (body) => `<g stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter">${body}</g>`;

// Läs inre SVG-element ur en Lucide-fil.
function lucideBody(file) {
  const svg = readFileSync(join(lucideDir, `${file}.svg`), 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?>\s*(?=<(?!svg))/, '').replace(/<\/svg>\s*$/, '');
  return inner.replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>').replace(/\s+/g, ' ').trim();
}

const all = { ...CUSTOM };
for (const [name, file] of Object.entries(LUCIDE)) all[name] = lucideBody(file);
for (const [name, body] of Object.entries(HEAVY)) all[name] = heavy(body);

const q = (n) => (/^[a-z]+$/.test(n) ? n : `'${n}'`);

// 1) src/icons/iconBodies.ts
const ts = [
  '// Genererad av scripts/build-icons.mjs (linjeikoner: Lucide, ISC-licens, plus egenritade). Ändra där, inte här.',
  '// Ikonerna ritas med stroke="currentColor", bredd 1.5 och runda ändar (satt på <svg> i Icon.tsx).',
  'export const iconBodies = {',
  ...Object.entries(all).map(([n, b]) => `  '${n}': '${b}',`),
  '} as const;',
  '',
].join('\n');
writeFileSync(join(root, 'src/icons/iconBodies.ts'), ts);

// 2) design-system/components/bundle.js: byt ut ikonblocket och svg-attributen
const bp = join(root, 'design-system/components/bundle.js');
let js = readFileSync(bp, 'utf8');
const start = js.indexOf('  var I = {');
const end = js.indexOf('\n  };', start) + 5;
const block = '  var I = {\n' + Object.entries(all).map(([n, b]) => `    ${q(n)}: '${b}',`).join('\n') + '\n  };';
js = js.slice(0, start) + block + js.slice(end);
js = js.replace(/   Ikoner: 24x24, fyllda[^\n]*\n[^\n]*\n/, '   Ikoner: 24x24 linjeikoner (outline), stroke 1.5, runda ändar. Genereras av scripts/build-icons.mjs (Lucide, ISC, plus egenritade).\n');
js = js.replace('fill="currentColor" aria-hidden="true">', 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">');
writeFileSync(bp, js);
console.log(`Ikoner: ${Object.keys(LUCIDE).length} Lucide, ${Object.keys(CUSTOM).length} egenritade, ${Object.keys(HEAVY).length} kraftiga`);
