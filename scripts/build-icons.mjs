// Bygger linjeikonerna (outline) till src/icons/iconBodies.ts och synkar
// ikonblocket "var I = {...}" i design-system/components/bundle.js.
//
// Stil: 24x24, fill="none", stroke="currentColor", stroke-width 1.5, runda ändar
// (attributen sätts på <svg> i Icon.tsx / iconSvg(), inte i varje ikon).
//
// Källor:
//  - LUCIDE: path-data läses ur devDependency "lucide-static" (ISC-licens,
//    https://lucide.dev, © Lucide Contributors). Linjetjockleken styrs av <svg>.
//  - CUSTOM: egenritade ikoner i samma stil (stroke 1.5, 24-grid, ingen fyllning).
// Kör: node scripts/build-icons.mjs   (npm run icons)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lucideDir = join(root, 'node_modules/lucide-static/icons');

// Namn i appen -> Lucide-ikon (nycklarna måste vara oförändrade).
const LUCIDE = {
  home: 'house', grid: 'layout-grid', cart: 'shopping-cart', pot: 'cooking-pot', store: 'store',
  plus: 'plus', minus: 'minus', close: 'x', check: 'check', 'chevron-right': 'chevron-right',
  'chevron-down': 'chevron-down', 'arrow-up-right': 'arrow-up-right', search: 'search',
  barcode: 'scan-barcode', receipt: 'receipt', clock: 'clock', calendar: 'calendar',
  sparkle: 'lightbulb', trash: 'trash-2', household: 'users', warning: 'triangle-alert',
  settings: 'settings', edit: 'pencil', filter: 'funnel', info: 'info', help: 'circle-question-mark',
  heart: 'heart', star: 'star', bell: 'bell', camera: 'camera', user: 'user', sort: 'arrow-up-down', undo: 'undo-2',
  list: 'list', sun: 'sun', moon: 'moon',
  fridge: 'refrigerator', freezer: 'thermometer-snowflake', pantry: 'wheat', spice: 'sprout',
  fruitbowl: 'salad', cabinet: 'archive', snowflake: 'snowflake',
  dairy: 'cheese', meat: 'beef', chicken: 'drumstick', fish: 'fish', produce: 'leafy-green', grains: 'wheat',
  bread: 'croissant', bottle: 'wine', other: 'package',
  egg: 'egg', milk: 'milk', cheese: 'cheese', apple: 'apple', banana: 'banana', carrot: 'carrot',
  lemon: 'citrus', berries: 'cherry', juice: 'cup-soda', coffee: 'coffee', icecream: 'ice-cream-cone',
  pizza: 'pizza', peas: 'bean', coldcuts: 'ham',
  breakfast: 'sunrise', lunch: 'sandwich', dinner: 'utensils', snack: 'cookie', evening: 'moon-star',
  lunchbox: 'briefcase', healthy: 'vegan', protein: 'dumbbell', weekend: 'party-popper', quick: 'timer',
};

// Egenritade ikoner (inre SVG-element, samma stil som Lucide).
const CUSTOM = {
  butter: '<rect x="3" y="10" width="15" height="9" rx="1"/><path d="M3 10l3-4h15l-3 4"/><path d="M21 6v9l-3 4"/>',
  yogurt: '<path d="M5 6h14l-1.5 13a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8z"/><path d="M8 11h8"/>',
  onion: '<path d="M12 3v3"/><path d="M12 6c4 2 7 5 7 9a7 6 0 0 1-14 0c0-4 3-7 7-9z"/><path d="M9 19c-1.5-3-1.5-7 1-10M15 19c1.5-3 1.5-7-1-10"/>',
  tomato: '<circle cx="12" cy="13.5" r="7"/><path d="M12 6.5V3.5"/><path d="M8.5 7.5 12 9.5l3.5-2"/>',
  sausage: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9 12.5l2.5 2.5"/>',
  pasta: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M7 8c1.5-2 3-2 4.500 0s3 2 4.500 0"/>',
  can: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M9 14h6"/>',
  potato: '<path d="M5 9c2-4 8-5 12-3s4 6 2 10-8 6-12 4-4-7-2-11z"/><path d="M9.500 10h.01M14 13h.01M10.500 15.500h.01"/>',
  garlic: '<path d="M12 3c.8 1.800 1 3 .5 4.500 3.500 1.200 6.500 4.500 6.500 8A7 5 0 0 1 12 21a7 5 0 0 1-7-5c0-3.500 3-6.800 6.500-8C11 6 11.200 4.800 12 3z"/><path d="M12 21c-2.500-3-2.500-8 0-12M12 21c2.500-3 2.500-8 0-12"/>',
  avocado: '<path d="M12 3c-2.500 0-3.500 3-4.500 5.500S4 12 4 15.500A8 5.500 0 0 0 12 21a8 5.500 0 0 0 8-5.500c0-3.500-3.500-5-4.500-7S14.500 3 12 3z"/><circle cx="12" cy="15" r="2.500"/>',
  cucumber: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M10.500 12h.01M13.500 12h.01"/>',
  bellpepper: '<path d="M12 8c-1.500-1-3-1-4.500-.5C5 8.500 4 11 4 14c0 4 3 7 6 7 1 0 1.500-.5 2-.5s1 .5 2 .5c3 0 6-3 6-7 0-3-1-5.500-3.500-6.500C15 7 13.500 7 12 8z"/><path d="M12 8c0-2 .5-3.500 2-5"/>',
  broccoli: '<path d="M8 15H7a4 4 0 0 1-.5-7.900A4 4 0 0 1 12 4a4 4 0 0 1 5.500 3.100A4 4 0 0 1 17 15h-1"/><path d="M8 15h8l-1.500 6h-5z"/>',
  mushroom: '<path d="M3.500 12a8.500 8 0 0 1 17 0z"/><path d="M9.500 12v5.500a2.500 2.500 0 0 0 5 0V12"/>',
  rice: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7.500h.01M12 6h.01M16 7.500h.01"/>',
  flour: '<path d="M7 3h10l1 4H6z"/><path d="M6 7h12l1 14H5z"/><path d="M9 14h6"/>',
  oil: '<path d="M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/><path d="M8 13h8"/>',
  chocolate: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 9h14M5 15h14M12 3v18"/>',
  cereal: '<rect x="6" y="3" width="12" height="18" rx="1.500"/><path d="M6 8h12"/><circle cx="12" cy="14" r="2.500"/>',
  honey: '<path d="M7 7h10v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/><path d="M6 4h12v3H6z"/><rect x="9" y="12" width="6" height="5" rx="1"/>',
  mince: '<path d="M3 18c0-4 4-9 9-9s9 5 9 9z"/><path d="M9 15h.01M13 13h.01M15.500 16h.01M11 17h.01"/>',
  chili: '<path d="M17 5c3 3 2 9-2 13-3 3-8 4-11 3 4 0 8-3 10-7 1.500-2.500 1.500-5.500 3-9z"/><path d="M17 5c0-1.500.5-2.500 2-3"/>',
};

// Läs inre SVG-element ur en Lucide-fil.
function lucideBody(file) {
  const svg = readFileSync(join(lucideDir, `${file}.svg`), 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?>\s*(?=<(?!svg))/, '').replace(/<\/svg>\s*$/, '');
  return inner.replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>').replace(/\s+/g, ' ').trim();
}

const all = { ...CUSTOM };
for (const [name, file] of Object.entries(LUCIDE)) all[name] = lucideBody(file);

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
console.log(`Ikoner: ${Object.keys(LUCIDE).length} Lucide, ${Object.keys(CUSTOM).length} egenritade`);
