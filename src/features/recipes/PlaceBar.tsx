import { getPlaceLook } from '../../lib/placeLook';
import type { Place } from '../inventory/types';
import type { RecipeScore } from './libraryMatch';

export interface PlaceSegment {
  key: string;
  label: string; // t.ex. "Kyl 3", "Alltid hemma 2" eller "1" (saknas)
  count: number; // styr segmentets bredd
  color?: string; // saknas för neutrala segment
  onColor?: string;
  missing?: boolean; // streckad ruta
}

export function placeSegments(score: RecipeScore, places: Place[]): PlaceSegment[] {
  // Utan alla platser (t.ex. innan de har laddats) skulle raden visa för lite hemma.
  const known = new Set(places.map((place) => place.id));
  if (Object.keys(score.placeCounts).some((id) => !known.has(id))) return [];

  // Platsernas egen ordning, så att alla recept blir lätta att jämföra.
  const segments: PlaceSegment[] = places.flatMap((place) => {
    const count = score.placeCounts[place.id] ?? 0;
    if (count === 0) return [];
    const { color, onColor } = getPlaceLook(place.name);
    return [{ key: place.id, label: `${place.name} ${count}`, count, color, onColor }];
  });

  const unplaced = score.unplacedCount;
  if (unplaced > 0) {
    segments.push({ key: 'always', label: `Alltid hemma ${unplaced}`, count: unplaced });
  }

  const missing = score.missing.length;
  if (missing > 0) {
    segments.push({ key: 'missing', label: String(missing), count: missing, missing: true });
  }
  return segments;
}

// Färgraden är ett komplement. Antal och saknade varor står också som text på kortet.
export function PlaceBar({ score, places }: { score: RecipeScore; places: Place[] }) {
  const segments = placeSegments(score, places);
  if (segments.length === 0) return null;

  return (
    <ul className="sk-placebar" aria-label="Var ingredienserna finns">
      {segments.map((segment) => (
        <li
          key={segment.key}
          className={`sk-placebar__segment${segment.missing ? ' sk-placebar__segment--missing' : ''}`}
          style={{ flexGrow: segment.count, background: segment.color, color: segment.onColor }}
        >
          {segment.missing && <span className="sr-only">Saknas: </span>}
          {segment.label}
        </li>
      ))}
    </ul>
  );
}
