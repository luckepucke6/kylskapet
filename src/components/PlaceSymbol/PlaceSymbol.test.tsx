import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getPlaceLook } from '../../lib/placeLook';
import { PlaceSymbol } from './PlaceSymbol';

// Symbolen för ett platsnamn, som statisk HTML.
const symbol = (name: string) => renderToStaticMarkup(<PlaceSymbol icon={getPlaceLook(name).icon} />);

describe('PlaceSymbol', () => {
  it('har en egen dold 40 px-symbol per känd plats', () => {
    const names = ['Kyl', 'Frys', 'Skafferi', 'Kryddhylla', 'Fruktskål', 'Egen plats'];
    const markup = names.map(symbol);
    expect(new Set(markup).size).toBe(names.length);
    for (const html of markup) expect(html).toMatch(/^<svg width="40" height="40"[^>]*aria-hidden="true"/);
  });

  it('visar okänd plats som egen plats', () => {
    expect(symbol('Vinkällaren')).toBe(symbol('Egen plats'));
    expect(renderToStaticMarkup(<PlaceSymbol icon="warning" />)).toBe(symbol('Egen plats'));
  });
});
