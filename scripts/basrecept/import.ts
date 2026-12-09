import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HOUSEHOLD_DIET_MAP, validateRecipes, type Recipe, type RecipeFile } from './validate.ts';

const recipeDirectory = join(process.cwd(), 'data/recipes/basrecept');
const migrationDirectory = join(process.cwd(), 'supabase/migrations');
const fileNames = Array.from({ length: 6 }, (_, index) => `basrecept-${String(index + 1).padStart(2, '0')}.json`);
const files: RecipeFile[] = await Promise.all(fileNames.map(async (name) => ({
  file: name,
  data: JSON.parse(await readFile(join(recipeDirectory, name), 'utf8')) as unknown,
})));

const { ok, errors } = validateRecipes(files);
function recipesFor(file: RecipeFile): Recipe[] {
  const slugs = new Set(
    Array.isArray(file.data)
      ? file.data.flatMap((raw) => typeof raw === 'object' && raw !== null
        && 'slug' in raw && typeof raw.slug === 'string' ? [raw.slug.trim()] : [])
      : [],
  );
  return ok.filter((recipe) => slugs.has(recipe.slug));
}

for (const file of files) {
  const fileRecipes = recipesFor(file);
  console.log(`${file.file}: ${fileRecipes.length} recept validerade`);
}

const unmappedDiets = new Set<string>();
for (const file of files) {
  if (!Array.isArray(file.data)) continue;
  for (const raw of file.data) {
    if (typeof raw !== 'object' || raw === null || !('diets' in raw) || !Array.isArray(raw.diets)) continue;
    for (const diet of raw.diets) {
      if (typeof diet !== 'string') continue;
      const normalized = diet.trim().toLowerCase();
      if (!HOUSEHOLD_DIET_MAP[normalized]) unmappedDiets.add(normalized);
    }
  }
}
for (const diet of unmappedDiets) {
  console.warn(`Kostvärdet "${diet}" saknar motsvarighet bland hushållets snabbval; behålls oförändrat.`);
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`${error.file}${error.slug ? ` (${error.slug})` : ''}: ${error.reason}`);
  }
  process.exitCode = 1;
} else {
  const updateColumns = [
    'title', 'category', 'portions', 'minutes', 'health', 'tags', 'diets',
    'ingredients', 'ingredients_parsed', 'steps', 'source', 'license',
  ];

  for (const file of files) {
    const recipes = recipesFor(file);
    const sql = buildMigration(recipes);
    const fileNumber = file.file.match(/(\d{2})/)?.[1];
    if (!fileNumber) throw new Error(`Kunde inte läsa filnummer från ${file.file}`);
    // Unik version per fil (0017..0022) så Supabase CLI inte får krock
    const outputPath = join(migrationDirectory, `${String(16 + Number(fileNumber)).padStart(4, '0')}_library_seed_${fileNumber}.sql`);
    await writeFile(outputPath, sql, 'utf8');
    console.log(`Skrev ${outputPath}`);
  }

  function buildMigration(recipes: Recipe[]): string {
    const values = recipes.map((recipe) => `  (${[
      textLiteral(recipe.slug),
      textLiteral(recipe.title),
      textLiteral(recipe.category),
      String(recipe.portions),
      String(recipe.minutes),
      textLiteral(recipe.health),
      textArrayLiteral(recipe.tags),
      textArrayLiteral(recipe.diets),
      textArrayLiteral(recipe.ingredients),
      `${textLiteral(JSON.stringify(recipe.ingredients_parsed))}::jsonb`,
      textArrayLiteral(recipe.steps),
      textLiteral('basrecept'),
      textLiteral('egen (genererad för iSkafferi)'),
    ].join(', ')})`).join(',\n');
    return `-- Genererad från basrecept. Körs som del av Supabase-migrationerna.\n`
      + `insert into public.library_recipes (slug, title, category, portions, minutes, health, tags, diets, ingredients, ingredients_parsed, steps, source, license)\n`
      + `values\n${values}\n`
      + `on conflict (slug) do update set\n`
      + updateColumns.map((column) => `  ${column} = excluded.${column}`).join(',\n')
      + ';\n';
  }
}

function textLiteral(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function textArrayLiteral(values: string[]): string {
  return values.length === 0 ? "'{}'::text[]" : `array[${values.map(textLiteral).join(', ')}]::text[]`;
}
