import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPlaceLook } from './placeLook';

// WCAG AA-gränsen för vanlig text.
const MIN_CONTRAST = 4.5;

// Läser en fil relativt den här testfilen.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// Färgerna hämtas ur designtokens, så att inga hexvärden står i testet.
const colorTokens = new Map<string, string>(
  (JSON.parse(read('../../design-system/tokens.json')).color.tokens as { name: string; value: string }[])
    .map(({ name, value }) => [name, value]),
);

// Slår upp en variabel som var(--color-x) till tokenens hexvärde.
function hex(variable: string): string {
  const name = variable.match(/^var\(--color-([\w-]+)/)?.[1];
  const value = name ? colorTokens.get(name) : undefined;
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Kan inte tolka färgen ${variable}`);
  return value;
}

// Relativ luminans enligt WCAG.
function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Kontrasten mellan två färger, från 1 till 21.
function contrast(first: string, second: string): number {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

// Alla namn i placeLooks tabell, plus ett okänt namn som ger reservutseendet.
const placeNames = [
  ...[...read('./placeLook.ts').matchAll(/\[\s*'([^']+)',/g)].map((match) => match[1]),
  'en egen plats utan egen färg',
];

// components.css utan kommentarer.
const css = read('../styles/components.css').replace(/\/\*[\s\S]*?\*\//g, '');

// Hämtar det sista värdet för en egenskap bland reglerna med exakt den väljaren.
function declaration(selector: string, property: string): string | undefined {
  let found: string | undefined;
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(',').some((part) => part.trim() === selector)) continue;
    const value = body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))?.[1];
    if (value) found = value.trim();
  }
  return found;
}

describe('kontrast på platskort', () => {
  // Skyddar mot att tabellen i placeLook byter form så att inga platser hittas.
  it('hittar platserna i placeLook', () => {
    expect(placeNames).toEqual(expect.arrayContaining(['kyl', 'frys', 'skafferi', 'egen plats']));
  });

  // Text och siffror ovanpå platsfärgen.
  it.each(placeNames)('"%s" har läsbar text på platsfärgen', (name) => {
    const { color, onColor } = getPlaceLook(name);
    const ratio = contrast(hex(onColor), hex(color));
    expect(ratio, `${name}: ${hex(onColor)} på ${hex(color)}`).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  // Datumvarningarna har en egen bakgrund på platskorten.
  it.each(['soon', 'expired'])('.sk-pill--%s har en egen bakgrund på platskort', (status) => {
    const background = declaration(`.sk-place .sk-pill--${status}`, 'background');
    expect(background).toBeDefined();
    expect(() => hex(background!)).not.toThrow();
  });

  // Varningstexten mot den bakgrunden.
  it.each(['soon', 'expired'])('.sk-pill--%s har läsbar text på platskort', (status) => {
    const text = hex(declaration(`.sk-pill--${status}`, 'color')!);
    const background = hex(declaration(`.sk-place .sk-pill--${status}`, 'background')!);
    expect(contrast(text, background), `${text} på ${background}`).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });
});
