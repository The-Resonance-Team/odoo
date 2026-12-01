// Differential test: the document accounting data and the aggregates by accounting grouping key against
// vectors captured from a real Odoo 20 (scripts/capture-aggregate.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AGGREGATE_VERSION, compareAggregateCase } from './aggregate-compare';
import { aggregateFiles, loadAggregate, nextAwayFromZero, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

for (const name of aggregateFiles) {
  const file = loadAggregate(name);

  describe(name, () => {
    test('header records the oracle and the generator', () => {
      expect(file.version).toBe(AGGREGATE_VERSION);
      expect(file.kind).toBe('document');
      expect(file.oracle.odoo).toBe('20');
      expect(file.oracle.commit).toBe(ORACLE_COMMIT);
      expect(file.oracle.modules).toEqual(['account']);
      expect(file.oracle.demoData).toBe(false);
      expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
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

    for (const aggregateCase of file.cases) {
      test(aggregateCase.name, () => {
        expect(compareAggregateCase(aggregateCase).join('\n')).toBe('');
      });
    }
  });
}

describe('the aggregate comparator detects changes', () => {
  const sample = loadAggregate('aggregate.json').cases.find(
    (c) => (c.output.lines?.[0]?.taxesData[0]?.taxRepsData.length ?? 0) > 0,
  )!;

  test('a one-bit change of a repartition amount and of an aggregated amount is a diff', () => {
    const changed = structuredClone(sample);
    const rep = changed.output.lines![0]!.taxesData[0]!.taxRepsData[0]!;
    rep.taxAmount = nextAwayFromZero(rep.taxAmount);
    const amounts = changed.output.aggregated!.first[0]!.amounts;
    amounts.taxAmount = nextAwayFromZero(amounts.taxAmount!);
    expect(compareAggregateCase(changed)).toHaveLength(2);
  });

  test('the aggregated amounts are compared by key, not by key order', () => {
    const reordered = structuredClone(sample);
    for (const values of reordered.output.aggregated!.first) {
      values.amounts = Object.fromEntries(Object.entries(values.amounts).reverse());
    }
    expect(compareAggregateCase(reordered)).toEqual([]);
  });

  test('a changed grouping key, base tag or account is a diff', () => {
    const changed = structuredClone(sample);
    const rep = changed.output.lines![0]!.taxesData[0]!.taxRepsData[0]!;
    rep.groupingKey.partnerId = 'partner_changed';
    rep.account = 'acc_changed';
    changed.output.lines![0]!.taxTagIds = ['tag_changed'];
    expect(compareAggregateCase(changed)).toHaveLength(3);
  });
});
