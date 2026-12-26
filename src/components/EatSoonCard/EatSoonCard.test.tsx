import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EatSoonCard, type EatSoonItem } from './EatSoonCard';

// Räkneanimationen stängs av så att slutvärdet syns direkt.
vi.mock('../Motion/useCountUp', () => ({ useCountUp: (value: number) => value }));

const now = new Date('2026-12-26T12:00:00Z');
const item = (namn: string, utgångsdatum: string, placeName?: string): EatSoonItem =>
  ({ namn, kategori: 'Mejeri', utgångsdatum, placeName });
const render = (items: EatSoonItem[]) =>
  renderToStaticMarkup(<MemoryRouter><EatSoonCard items={items} now={now} /></MemoryRouter>);

describe('EatSoonCard', () => {
  it('visar antal, länk och högst tre rader', () => {
    const html = render(['A', 'B', 'C', 'D'].map((namn) => item(namn, '2026-12-27')));
    expect(html).toContain('Ät snart · 4');
    expect(html).toContain('data-tour="soon"');
    expect(html).toContain('href="/lager"');
    expect(html.match(/class="sk-eat-soon__row"/g)).toHaveLength(3);
    expect(html).not.toContain('>D<');
  });

  it('ger listen platsens färg och okänd plats egen färg', () => {
    expect(render([item('Mjölk', '2026-12-27', 'Kyl')])).toContain('var(--color-place-fridge)');
    expect(render([item('Mjölk', '2026-12-27')])).toContain('var(--color-place-custom-1)');
  });

  it('märker bara rader med passerat datum', () => {
    expect(render([item('Mjölk', '2026-12-24')])).toContain('data-expired="true"');
    expect(render([item('Mjölk', '2026-12-26')])).not.toContain('data-expired');
  });

  it('visar tom text utan rader', () => {
    expect(render([])).toContain('Inga datumpåminnelser i Ät snart');
  });
});
