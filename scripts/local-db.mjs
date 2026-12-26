// Sparar och återställer data i den LOKALA Supabase-databasen (Docker-containern).
// Bara schemat public hanteras; auth-användare rörs inte.
// Ingen URL och inga miljövariabler läses, så skriptet kan inte pekas mot en annan databas.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dbContainer } from './check-migrations.mjs';

// Mappen är gitignorerad (supabase/.temp/).
const dir = new URL('../supabase/.temp/local-db/', import.meta.url);
const snapshotFile = new URL('snapshot.sql', dir);
const metaFile = new URL('snapshot.json', dir);
const beforeFile = new URL('before-restore.sql', dir);

// Bygger SQL-skriptet för återställning; körs i en enda transaktion.
export function buildRestoreSql(tables, dump) {
  return [
    // Triggers får inte skriva om data medan den läses in.
    'set session_replication_role = replica;',
    // Ett enda kommando utan cascade, så att inget utanför listan töms.
    ...(tables.length ? [`truncate table ${tables.join(', ')};`] : []),
    // Dumpen sist: dess SET-rader (t.ex. tom search_path) påverkar då inte raderna ovan.
    dump,
  ].join('\n');
}

// Kör ett kommando inne i containern, utan skal.
function inContainer(args, input) {
  return execFileSync('docker', ['exec', ...(input === undefined ? [] : ['-i']), dbContainer(), ...args], {
    encoding: 'utf8',
    input,
    maxBuffer: 512 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function query(sql) {
  return inContainer(['psql', '-U', 'supabase_admin', '-d', 'postgres', '-Atc', sql]).trim();
}

function migrationVersion() {
  return query('select max(version) from supabase_migrations.schema_migrations');
}

// Dumpar till en temporär fil och byter namn först när allt lyckats.
function dumpTo(file) {
  const dump = inContainer(['pg_dump', '-U', 'supabase_admin', '-d', 'postgres', '--data-only', '--schema=public']);
  mkdirSync(dir, { recursive: true });
  const tmp = new URL(`${file.href}.tmp`);
  writeFileSync(tmp, dump);
  renameSync(tmp, file);
  return dump;
}

function save() {
  const migration = migrationVersion();
  const dump = dumpTo(snapshotFile);
  const savedAt = new Date().toISOString();
  writeFileSync(metaFile, `${JSON.stringify({ savedAt, migration }, null, 2)}\n`);
  const tableCount = dump.match(/^COPY public\./gm)?.length ?? 0;
  console.log(`Sparade ${tableCount} tabeller ${new Date(savedAt).toLocaleString('sv-SE')} (migration ${migration}).`);
}

function restore() {
  if (!existsSync(snapshotFile) || !existsSync(metaFile)) {
    throw new Error('Det finns ingen ögonblicksbild. Kör npm run db:save först.');
  }
  const { savedAt, migration } = JSON.parse(readFileSync(metaFile, 'utf8'));
  const current = migrationVersion();
  if (current !== migration) {
    throw new Error(`Ögonblicksbilden är från migration ${migration} men databasen har ${current}. Återställer inte.`);
  }
  const dump = readFileSync(snapshotFile, 'utf8');
  // Spara nuläget så att återställningen går att ångra.
  dumpTo(beforeFile);
  const tables = query("select format('%I.%I', schemaname, tablename) from pg_tables where schemaname = 'public'")
    .split('\n')
    .filter(Boolean);
  // --single-transaction kräver -f; "-" betyder stdin.
  inContainer(
    ['psql', '-U', 'supabase_admin', '-d', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', '--single-transaction', '-f', '-'],
    buildRestoreSql(tables, dump),
  );
  console.log(`Återställde data sparad ${new Date(savedAt).toLocaleString('sv-SE')}.`);
  console.log(`Läget före återställningen finns i ${fileURLToPath(beforeFile)}.`);
}

function main() {
  const commands = { save, restore };
  const command = process.argv[2];
  if (!Object.hasOwn(commands, command ?? '')) {
    console.error('Användning: node scripts/local-db.mjs <save|restore>');
    process.exit(1);
  }
  try {
    commands[command]();
  } catch (error) {
    // Vid fel rullas transaktionen tillbaka, så datan är orörd.
    console.error(`Det gick inte att ${command === 'save' ? 'spara' : 'återställa'}. Databasens data är orörd.`);
    console.error(String(error.stderr || error.message).trim());
    process.exit(1);
  }
}

// Körs bara när filen startas direkt, inte vid import.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
