import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

// ADR 0006: every addon folder and migration directory is validated against the declared tier registry.
const prisma = new URL('../prisma/', import.meta.url);
const registry = JSON.parse(readFileSync(new URL('addons.json', prisma), 'utf8')) as {
  addons: Record<string, { tier: number; depends: string[] }>;
};
const dirs = (url: URL) =>
  readdirSync(url, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
const addonMigrations = dirs(new URL('migrations/', prisma))
  .filter((name) => /^t\d+_/.test(name))
  .map((name) => {
    const match = /^t(\d+)_(.+?)__(.+)$/.exec(name);
    return { name, tier: Number(match?.[1]), addon: match?.[2] ?? '' };
  });

test('every addon model folder is declared in the tier registry', () => {
  const folders = dirs(new URL('models/', prisma));
  expect(folders.filter((folder) => !(folder in registry.addons))).toEqual([]);
});

test('every addon migration is named t<two-digit tier>_<addon>__<name> with the declared tier', () => {
  const malformed = dirs(new URL('migrations/', prisma)).filter(
    (name) => name.startsWith('t') && !/^t\d{2}_.+?__.+$/.test(name),
  );
  expect(malformed).toEqual([]);
  expect(addonMigrations.filter((m) => !(m.addon in registry.addons))).toEqual([]);
  expect(
    addonMigrations.filter((m) => registry.addons[m.addon]?.tier !== m.tier).map((m) => m.name),
  ).toEqual([]);
});

test('a dependency always has a lower tier than the addon that needs it', () => {
  const bad: string[] = [];
  for (const [addon, entry] of Object.entries(registry.addons)) {
    for (const dependency of entry.depends) {
      const declared = registry.addons[dependency];
      if (!declared) bad.push(`${addon} depends on undeclared ${dependency}`);
      else if (declared.tier >= entry.tier)
        bad.push(`${addon} (${entry.tier}) <= ${dependency} (${declared.tier})`);
    }
  }
  expect(bad).toEqual([]);
});

test('migrations sort in tier order within the addon series', () => {
  const sorted = [...addonMigrations].sort((a, b) => (a.name < b.name ? -1 : 1));
  const tiers = sorted.map((m) => m.tier);
  expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
  // Two digits keep text order equal to numeric order up to tier 99.
  expect(Math.max(...tiers)).toBeLessThan(100);
});
