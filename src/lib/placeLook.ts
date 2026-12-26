import type { IconName } from '../icons';
import type { IllustrationName } from '../illustrations';

type PlaceLook = {
  icon: IconName;
  illustration: IllustrationName;
  color: string;
  onColor: string;
  soft: string;
};

// Alla tre färgerna hör till samma plats.
function placeLook(token: string, icon: IconName, illustration: IllustrationName): PlaceLook {
  return {
    icon,
    illustration,
    color: `var(--color-place-${token})`,
    onColor: `var(--color-place-${token}-on)`,
    soft: `var(--color-place-${token}-soft)`,
  };
}

const spice = placeLook('spice', 'spice', 'spice');
const custom = placeLook('custom-1', 'cabinet', 'empty-pantry');

const places = new Map([
  ['kyl', placeLook('fridge', 'fridge', 'fridge')],
  ['frys', placeLook('freezer', 'freezer', 'freezer')],
  ['skafferi', placeLook('pantry', 'pantry', 'pantry')],
  ['kryddhylla', spice],
  ['kryddor', spice],
  ['fruktskål', placeLook('fruit', 'fruitbowl', 'fruit')],
  ['egen plats', custom],
]);

export function getPlaceLook(name: string): PlaceLook {
  return places.get(name.toLocaleLowerCase('sv')) ?? custom;
}
