import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const TOKENS_JSON_PATH = path.join(ROOT_DIR, 'design-system', 'tokens.json');
const OUTPUT_CSS_PATH = path.join(ROOT_DIR, 'src', 'styles', 'tokens.css');

/**
 * Läser och parsar designtokens från design-system/tokens.json.
 */
export function readDesignTokens() {
  const raw = fs.readFileSync(TOKENS_JSON_PATH, 'utf8');
  return JSON.parse(raw);
}

/**
 * Returnerar färgtokens som ett uppslagsobjekt { [namn]: värde },
 * t.ex. för PWA-manifestets theme_color och background_color.
 *
 * @returns {Record<string, string>}
 */
export function getColorTokens() {
  const tokens = readDesignTokens();
  /** @type {Record<string, string>} */
  const colors = {};
  for (const token of tokens.color?.tokens ?? []) {
    colors[token.name] = token.value;
  }
  return colors;
}

/**
 * Genererar src/styles/tokens.css med CSS-variabler på :root för alla tokens.
 */
export function buildTokens() {
  const tokens = readDesignTokens();
  const lines = [
    '/* Genererad av scripts/build-tokens.mjs – redigera inte för hand. */',
    ':root {',
  ];

  // Färger: --color-<name>
  lines.push('  /* Färger */');
  for (const token of tokens.color?.tokens ?? []) {
    lines.push(`  --color-${token.name}: ${token.value};`);
  }

  // Typografi: --font-sans och per stil --text-<name>-size/-line/-weight/-tracking
  lines.push('');
  lines.push('  /* Typografi */');
  if (tokens.type?.families?.sans) {
    lines.push(`  --font-sans: ${tokens.type.families.sans};`);
  }
  for (const group of tokens.type?.groups ?? []) {
    for (const style of group.styles ?? []) {
      lines.push(`  --text-${style.name}-size: ${style.fontSize};`);
      lines.push(`  --text-${style.name}-line: ${style.lineHeight};`);
      lines.push(`  --text-${style.name}-weight: ${style.fontWeight};`);
      lines.push(
        `  --text-${style.name}-tracking: ${style.letterSpacing ?? 'normal'};`,
      );
    }
  }

  // Avstånd: --space-N
  lines.push('');
  lines.push('  /* Avstånd */');
  for (const token of tokens.spacing?.tokens ?? []) {
    lines.push(`  --${token.name}: ${token.value};`);
  }

  // Radie: --radius-X
  lines.push('');
  lines.push('  /* Hörnradie */');
  for (const token of tokens.radius?.tokens ?? []) {
    lines.push(`  --${token.name}: ${token.value};`);
  }

  // Skugga: --shadow-X
  lines.push('');
  lines.push('  /* Skuggor */');
  for (const token of tokens.shadow?.tokens ?? []) {
    lines.push(`  --${token.name}: ${token.value};`);
  }

  // Opacitet: --level-X
  lines.push('');
  lines.push('  /* Opacitet (mängdnivåer) */');
  for (const token of tokens.opacity?.tokens ?? []) {
    lines.push(`  --${token.name}: ${token.value};`);
  }

  lines.push('}');
  lines.push('');

  fs.mkdirSync(path.dirname(OUTPUT_CSS_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_CSS_PATH, lines.join('\n'), 'utf8');
  return OUTPUT_CSS_PATH;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const outPath = buildTokens();
  console.log(`Genererade designtokens till ${path.relative(ROOT_DIR, outPath)}`);
}
