// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ItemMemorySuggestions } from './ItemMemorySuggestions';

it.each([true, false])('visar högst sex träffar med includeExact=%s', (includeExact) => {
  const names = ['fil', 'mjölk 1', 'mjölk 2', 'mjölk 3', 'mjölk 4', 'mjölk 5', 'mjölk 6', 'mjölk 7', 'mjölk'];
  const memory = names.map((name_norm) => ({
    household_id: 'hh', name_norm, place_id: null, category: null, qty_type: null, updated_at: '',
  }));
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <ItemMemorySuggestions memory={memory} name=" MJÖLK " includeExact={includeExact} onSelect={vi.fn()} />,
  );
  expect([...container.querySelectorAll('li')].map((li) => li.textContent)).toEqual(
    includeExact ? ['mjölk', ...names.slice(1, 6)] : names.slice(1, 7),
  );
});
