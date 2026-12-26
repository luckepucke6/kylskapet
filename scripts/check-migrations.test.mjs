// @vitest-environment node
// Tester för migrationskontrollen.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { missingMigrations } from './check-migrations.mjs';

describe('missingMigrations', () => {
  it('listar saknade sorterat', () => {
    const files = ['0003_c.sql', '0001_a.sql', '0002_b.sql'];
    expect(missingMigrations(files, ['0002'])).toEqual(['0001_a.sql', '0003_c.sql']);
  });

  it('ger tom lista när inget saknas', () => {
    expect(missingMigrations(['0001_a.sql', '0002_b.sql'], ['0001', '0002'])).toEqual([]);
  });

  it('ignorerar filer som inte är migrationer', () => {
    const files = ['README.md', 'seed.sql', '0002_b.sql.bak', 'x_0003.sql', '0001_a.sql'];
    expect(missingMigrations(files, [])).toEqual(['0001_a.sql']);
  });

  it('ger alla när inget är kört', () => {
    expect(missingMigrations(['0001_a.sql', '0002_b.sql'], [])).toEqual(['0001_a.sql', '0002_b.sql']);
  });
});

describe('kontrollskriptet', () => {
  it('körs av predev', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(pkg.scripts.predev).toContain('node scripts/check-migrations.mjs');
  });

  it('ger exit 0 utan docker', () => {
    // Tom PATH-katalog gör att docker inte hittas.
    const empty = mkdtempSync(join(tmpdir(), 'no-docker-'));
    try {
      const script = fileURLToPath(new URL('./check-migrations.mjs', import.meta.url));
      const result = spawnSync(process.execPath, [script], { encoding: 'utf8', env: { PATH: empty } });
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('Migrationskontrollen hoppades över');
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});
