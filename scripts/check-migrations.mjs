// Varnar om den lokala databasen saknar migrationer. Kör dem aldrig själv.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Returnerar de migrationsfiler vars version inte finns i databasen.
export function missingMigrations(files, applied) {
  const done = new Set(applied);
  return files
    .filter((file) => /^\d+_.*\.sql$/.test(file) && !done.has(file.split('_')[0]))
    .sort();
}

// Namnet på den lokala databascontainern, utifrån project_id i config.toml.
export function dbContainer() {
  const config = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
  const projectId = config.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1];
  if (!projectId) throw new Error('project_id saknas i supabase/config.toml');
  return `supabase_db_${projectId}`;
}

function main() {
  try {
    const files = readdirSync(new URL('../supabase/migrations/', import.meta.url));
    // Argumentlista utan skal; stderr tystas så att bara vår egen rad syns.
    const output = execFileSync('docker', [
      'exec', dbContainer(), 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc',
      'select version from supabase_migrations.schema_migrations',
    ], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
    const missing = missingMigrations(files, output.split('\n').filter(Boolean));
    if (!missing.length) return;
    console.warn([
      '',
      'VARNING: den lokala databasen saknar migrationer:',
      ...missing.map((file) => `  - ${file}`),
      'Till exempel kan sparande ge fel 400 lokalt tills de har körts.',
      'Kör dem själv med: supabase migration up --local',
      '',
    ].join('\n'));
  } catch {
    console.log('Migrationskontrollen hoppades över (den lokala databasen gick inte att nå).');
  }
}

// Körs bara när filen startas direkt, inte vid import. Exit-koden är alltid 0.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
