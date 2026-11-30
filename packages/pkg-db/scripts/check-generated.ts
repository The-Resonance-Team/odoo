import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const generated = fileURLToPath(new URL('../src/generated/prisma', import.meta.url));

/** Fail closed: a missing tree is drift, not an empty client. */
function hashGenerated(dir: string, normalize?: (text: string) => string): string {
  const names: string[] = [];
  const collect = (current: string, prefix: string): void => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry);
      const relative = prefix ? `${prefix}/${entry}` : entry;
      if (statSync(path).isDirectory()) collect(path, relative);
      else names.push(relative);
    }
  };
  collect(dir, '');

  const hash = createHash('sha256');
  for (const name of names.sort()) {
    const text = readFileSync(join(dir, name), 'utf8');
    hash.update(name);
    hash.update('\0');
    hash.update(normalize ? normalize(text) : text);
  }
  return hash.digest('hex');
}

const originalHash = hashGenerated(generated);
// The space in the prefix is deliberate: paths with spaces must work.
const scratch = mkdtempSync(join(tmpdir(), 'pkg db generate check-'));
try {
  const scratchSchema = join(scratch, 'prisma');
  cpSync(join(packageRoot, 'prisma'), scratchSchema, { recursive: true });
  for (const name of ['package.json', 'tsconfig.json', 'prisma.config.ts']) {
    cpSync(join(packageRoot, name), join(scratch, name));
  }

  const scratchGenerated = join(scratch, 'generated', 'prisma');
  const schemaPath = join(scratchSchema, 'schema.prisma');
  const schema = readFileSync(schemaPath, 'utf8');
  const outputPattern = /output\s*=\s*"[^"]*"/g;
  const outputs = [...schema.matchAll(outputPattern)];
  if (outputs.length !== 1) {
    throw new Error(`Expected one Prisma generator output, found ${outputs.length}`);
  }
  writeFileSync(
    schemaPath,
    schema.replace(outputPattern, `output = ${JSON.stringify(scratchGenerated)}`),
  );

  const result = spawnSync('bunx', ['--bun', 'prisma', 'generate', '--schema', scratchSchema], {
    cwd: packageRoot,
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
      // Generation never connects; fixed stubs prevent inheriting real secrets.
      DATABASE_URL: 'postgresql://stub:stub@127.0.0.1:5432/stub',
      SHADOW_DATABASE_URL: 'postgresql://stub:stub@127.0.0.1:5432/stub_shadow',
    },
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`prisma generate failed: ${result.stderr || result.stdout}`);
  }

  // Prisma embeds the generator output path in the client; normalize it back
  // to the canonical relative path before comparing against the real tree.
  const freshHash = hashGenerated(scratchGenerated, (text) =>
    text.replaceAll(scratchGenerated, '../src/generated/prisma'),
  );
  if (originalHash !== freshHash) {
    throw new Error('Generated Prisma client is stale; run `bun --filter @odoo/pkg-db generate`');
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
process.stdout.write('Generated Prisma client is current.\n');
