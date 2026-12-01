// Differential test: pkg-tax `computeAll` with repartition lines, reverse charge and tags against vectors
// captured from a real Odoo 20 (scripts/capture-accounting-common.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ACCOUNTING_VERSION, compareAccountingCase, runAccountingCase } from './accounting-compare';
import {
  accountingFiles,
  bitsOf,
  loadAccounting,
  nextAwayFromZero,
  vectorsDir,
} from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

for (const name of accountingFiles) {
  const file = loadAccounting(name);

  describe(name, () => {
    test('header records the oracle and the generator', () => {
      expect(file.version).toBe(ACCOUNTING_VERSION);
      expect(file.kind).toBe('accounting');
      expect(file.oracle.odoo).toBe('20');
      expect(file.oracle.commit).toBe(ORACLE_COMMIT);
      expect(file.oracle.modules).toEqual(['account']);
      expect(file.oracle.demoData).toBe(false);
      expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(file.oracle.pythonBaseImageDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(file.oracle.postgresImage).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(Number.isInteger(file.generator.seed)).toBe(true);
      expect(file.cases.length).toBe(file.generator.cases);
    });

    test('contains no secrets, hashes or dumps', () => {
      const text = readFileSync(join(vectorsDir, name), 'utf8');
      expect(text).not.toMatch(
        /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
      );
    });

    test('all case names are unique', () => {
      expect(new Set(file.cases.map((c) => c.name)).size).toBe(file.cases.length);
    });

    for (const vectorCase of file.cases) {
      test(vectorCase.name, () => {
        const diffs = compareAccountingCase(vectorCase, runAccountingCase(vectorCase));
        // Join the diffs so a failure prints every differing value.
        expect(diffs.join('\n')).toBe('');
      });
    }
  });
}

describe('the accounting comparator detects changes', () => {
  const sample = loadAccounting('repartition.json').cases.find((c) => c.output.taxes.length > 1)!;

  test('a one-bit change of an amount is a diff', () => {
    const changed = structuredClone(sample);
    const entry = changed.output.taxes[0]!;
    entry.amount = nextAwayFromZero(entry.amount);
    expect(bitsOf(entry.amount)).not.toBe(bitsOf(sample.output.taxes[0]!.amount));
    expect(compareAccountingCase(changed, runAccountingCase(sample))).toHaveLength(1);
  });

  test('a changed tag, account or repartition line id is a diff', () => {
    const changed = structuredClone(sample);
    changed.output.taxes[0]!.tagIds = ['tag_changed'];
    changed.output.taxes[0]!.accountId = 'acc_changed';
    changed.output.taxes[0]!.taxRepartitionLineId += 100;
    changed.output.baseTags = ['tag_changed'];
    expect(compareAccountingCase(changed, runAccountingCase(sample))).toHaveLength(4);
  });

  test('a missing line is a diff', () => {
    const changed = structuredClone(sample);
    changed.output.taxes.pop();
    expect(compareAccountingCase(changed, runAccountingCase(sample))[0]).toMatch(/taxes.length/);
  });
});
