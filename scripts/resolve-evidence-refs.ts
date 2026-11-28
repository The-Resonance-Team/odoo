import { readFileSync, writeFileSync } from 'node:fs';

// Temporary codemod: publish sanitized evidence references in docs.
// Keep until these documentation changes are merged.
const EVIDENCE = 'packages/pkg-db/docs/evidence/';

type Edit = { from: string; to: string; count: number };
type Plan = Record<string, Edit[]>;

const plan: Plan = {
  'docs/DIFF.md': [
    {
      from: '`salesteam-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/salesteam-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`utm-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/utm-ref-pg17.txt`',
      count: 2,
    },
    {
      from: '`stock-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/stock-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`wh-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/wh-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`quant-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/quant-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`move-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/move-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`direction-synthetic-results.txt`',
      to: '`packages/pkg-db/docs/evidence/direction-synthetic-results.txt`',
      count: 1,
    },
    {
      from: '`oracle-synthetic.py`',
      to: '`packages/pkg-db/docs/evidence/oracle-synthetic.py`',
      count: 1,
    },
    {
      from: '`oracle-synthetic-results.txt`',
      to: '`packages/pkg-db/docs/evidence/oracle-synthetic-results.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/schema-stock-map.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m/`',
      to: '`packages/pkg-db/docs/evidence/`',
      count: 1,
    },
    {
      from: '`stock-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/stock-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`wh-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/wh-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`quant-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/quant-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`move-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/move-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`direction-synthetic.py`',
      to: '`packages/pkg-db/docs/evidence/direction-synthetic.py`',
      count: 1,
    },
    {
      from: '`direction-synthetic-results.txt`',
      to: '`packages/pkg-db/docs/evidence/direction-synthetic-results.txt`',
      count: 1,
    },
    {
      from: '`oracle-synthetic.py`',
      to: '`packages/pkg-db/docs/evidence/oracle-synthetic.py`',
      count: 1,
    },
    {
      from: '`oracle-synthetic-results.txt`',
      to: '`packages/pkg-db/docs/evidence/oracle-synthetic-results.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/schema-sales-team-map.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m/`',
      to: '`packages/pkg-db/docs/evidence/`',
      count: 1,
    },
    {
      from: '`salesteam-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/salesteam-ref-pg17.txt`',
      count: 1,
    },
    {
      from: '`utm-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/utm-ref-pg17.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/schema-mail-foundation-map.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m/`',
      to: '`packages/pkg-db/docs/evidence/`',
      count: 2,
    },
    {
      from: '`mail-reference-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/mail-reference-pg17.txt`',
      count: 1,
    },
    {
      from: '`mail-ref2-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/mail-ref2-pg17.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/schema-utm-map.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m/`',
      to: '`packages/pkg-db/docs/evidence/`',
      count: 1,
    },
    {
      from: '`utm-ref-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/utm-ref-pg17.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/schema-product-map.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m/product-reference.sql`',
      to: '`packages/pkg-db/docs/evidence/product-reference.sql`',
      count: 1,
    },
    {
      from: '`product-reference-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/product-reference-pg17.txt`',
      count: 1,
    },
  ],
  'packages/pkg-db/docs/odoo-product-reference-pg17.md': [
    {
      from: '`/tmp/opencode/odoo-community-inventory.7J7Y1m`',
      to: '`packages/pkg-db/docs/evidence`',
      count: 1,
    },
    {
      from: '`product-reference.sql`',
      to: '`packages/pkg-db/docs/evidence/product-reference.sql`',
      count: 1,
    },
    {
      from: '`product-reference-pg17.txt`',
      to: '`packages/pkg-db/docs/evidence/product-reference-pg17.txt`',
      count: 1,
    },
    {
      from: '`product-reference.txt`',
      to: '`packages/pkg-db/docs/evidence/product-reference.txt`',
      count: 1,
    },
    {
      from: '`product-reference-pg17-vs-pg19.diff`',
      to: '`packages/pkg-db/docs/evidence/product-reference-pg17-vs-pg19.diff`',
      count: 1,
    },
  ],
};

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

function rewrite(text: string, edits: Edit[]): string {
  let result = text;
  for (const edit of edits) {
    const actual = count(result, edit.from);
    if (actual !== edit.count) {
      throw new Error(`${edit.from}: expected ${edit.count}, found ${actual}`);
    }
    result = result.replaceAll(edit.from, edit.to);
  }
  return result;
}

function validate(path: string, before: string, after: string): void {
  if (before.split('\n').length !== after.split('\n').length) {
    throw new Error(`${path}: line count changed`);
  }
  if (!after.includes(EVIDENCE)) throw new Error(`${path}: no evidence reference`);
}

if (process.argv[2] !== '--check') {
  for (const [path, edits] of Object.entries(plan)) {
    const before = readFileSync(path, 'utf8');
    const after = rewrite(before, edits);
    validate(path, before, after);
    if (process.argv[2] === '--apply') writeFileSync(path, after);
  }
}

if (process.argv[2] === '--check') {
  for (const [path, edits] of Object.entries(plan)) {
    const text = readFileSync(path, 'utf8');
    for (const edit of edits) {
      if (count(text, edit.from) !== 0)
        throw new Error(`${path}: old reference remains: ${edit.from}`);
      if (count(text, edit.to) !== edit.count) {
        throw new Error(`${path}: expected ${edit.count} of ${edit.to}`);
      }
    }
  }
  process.stdout.write(
    `Checked ${Object.keys(plan).length} docs for resolved evidence references.\n`,
  );
} else if (process.argv[2] === '--apply') {
  process.stdout.write(`Applied ${Object.keys(plan).length} docs reference rewrites.\n`);
} else if (process.argv[2] === '--dry-run') {
  process.stdout.write(`Validated ${Object.keys(plan).length} docs and their reference counts.\n`);
} else {
  throw new Error('Use --dry-run, --apply, or --check');
}
