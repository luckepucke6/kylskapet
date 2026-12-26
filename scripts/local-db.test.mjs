// @vitest-environment node
// Tester för återställningsskriptet. Inget här når docker.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildRestoreSql } from './local-db.mjs';

const dump = "SELECT pg_catalog.set_config('search_path', '', false);\nCOPY public.items (id) FROM stdin;\n\\.\n";

describe('buildRestoreSql', () => {
  it('ordnar replica, truncate, dump', () => {
    expect(buildRestoreSql(['public.items', 'public.places'], dump)).toBe(
      `set session_replication_role = replica;\ntruncate table public.items, public.places;\n${dump}`,
    );
  });

  it('har ett enda truncate utan cascade', () => {
    const sql = buildRestoreSql(['public.items', 'public.places'], dump);
    expect(sql.match(/truncate/gi)).toHaveLength(1);
    expect(sql).not.toMatch(/cascade/i);
  });

  it('utelämnar truncate utan tabeller', () => {
    expect(buildRestoreSql([], dump)).toBe(`set session_replication_role = replica;\n${dump}`);
  });
});

describe('okänt kommando', () => {
  it.each([[[]], [['radera']], [['toString']]])('ger exit 1 och användning: %j', (args) => {
    // Tom PATH som extra skydd: docker kan inte startas.
    const empty = mkdtempSync(join(tmpdir(), 'no-docker-'));
    try {
      const script = fileURLToPath(new URL('./local-db.mjs', import.meta.url));
      const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { PATH: empty } });
      expect(result.status).toBe(1);
      expect(result.stderr.trim()).toBe('Användning: node scripts/local-db.mjs <save|restore>');
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});
