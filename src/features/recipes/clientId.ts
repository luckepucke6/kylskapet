import type { Recipe } from './usage';

// Skapar ett klientsidigt id (UUID om möjligt, annars en enkel räknare).
let counter = 0;
export function makeClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  counter += 1;
  return `local-${Date.now().toString(36)}-${counter}`;
}

// Ger receptet ett stabilt klient-id om det saknas. Skickas aldrig till servern.
export function withClientId<T extends Recipe>(recipe: T): T & { clientId: string } {
  return recipe.clientId ? (recipe as T & { clientId: string }) : { ...recipe, clientId: makeClientId() };
}
