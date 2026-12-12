export function validateProductName(value: string): string {
  const name = value.trim();
  if (!name) throw new Error('Fyll i produktens namn.');
  if (Array.from(name).length > 100) throw new Error('Namnet får vara högst 100 tecken.');
  return name;
}

export function renamedSearchTerms(terms: string[], previousName: string, name: string, limit: number): string[] {
  const key = (term: string) => term.trim().toLocaleLowerCase('sv');
  const previous = key(previousName);
  const next = key(name);
  return [name, ...terms.filter((term) => key(term) !== previous && key(term) !== next)].slice(0, limit);
}
