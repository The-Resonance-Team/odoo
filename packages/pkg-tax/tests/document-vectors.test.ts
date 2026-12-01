// Differential test: pkg-tax documents against vectors captured from a real Odoo 20
// (scripts/capture-document-common.py). CI only runs this comparison; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compareDocument, runDocument, type DocumentCase } from './document-compare';
import { bitsOf, documentFiles, loadDocument, nextAwayFromZero, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';

for (const name of documentFiles) {
  const file = loadDocument(name);

  describe(name, () => {
    test('header records the oracle and the generator', () => {
      expect(file.version).toBe(3);
      expect(file.kind).toBe('document');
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

    for (const documentCase of file.cases) {
      test(documentCase.name, () => {
        // Join the diffs so a failure prints every differing number.
        expect(compareDocument(documentCase).join('\n')).toBe('');
      });
    }
  });
}

describe('the document comparator detects changes', () => {
  const cases = loadDocument('round-globally.json').cases;
  const withDelta = cases.find((c) => c.output.lines?.some((l) => l.deltaTotalExcluded !== 0))!;

  test('the unchanged case matches', () => {
    expect(compareDocument(withDelta)).toEqual([]);
  });

  test('a one-bit change in a delta, a tax amount and a raw total is a diff', () => {
    const lineIndex = withDelta.output.lines!.findIndex((l) => l.deltaTotalExcluded !== 0);
    const changed = structuredClone(withDelta);
    const line = changed.output.lines![lineIndex]!;
    line.deltaTotalExcluded = nextAwayFromZero(line.deltaTotalExcluded);
    expect(
      bitsOf(line.deltaTotalExcluded) -
        bitsOf(withDelta.output.lines![lineIndex]!.deltaTotalExcluded),
    ).toBe(1n);
    expect(compareDocument(changed)).toHaveLength(1);

    const amount = structuredClone(withDelta);
    const data = amount.output.lines![lineIndex]!.taxesData[0]!;
    data.taxAmount = nextAwayFromZero(data.taxAmount);
    expect(compareDocument(amount)).toHaveLength(1);

    const raw = structuredClone(withDelta);
    const rawLine = raw.output.lines![lineIndex]!;
    rawLine.rawTotalIncluded = nextAwayFromZero(rawLine.rawTotalIncluded);
    expect(compareDocument(raw)).toHaveLength(1);
  });

  test('-0 is not equal to 0', () => {
    const changed = structuredClone(withDelta);
    const line = changed.output.lines!.find((l) => Object.is(l.deltaTotalExcluded, 0))!;
    line.deltaTotalExcluded = -0;
    expect(compareDocument(changed)).toHaveLength(1);
  });

  test('a changed id list and a changed compute_all number are diffs', () => {
    const grouped = cases.find((c) =>
      c.output.lines?.some((l) => l.taxesData.some((d) => d.taxes.length > 0)),
    )!;
    const changed = structuredClone(grouped);
    const data = changed.output.lines!.flatMap((l) => l.taxesData).find((d) => d.taxes.length > 0)!;
    data.taxes = [...data.taxes, 99];
    expect(compareDocument(changed).some((d) => d.includes('.taxes:'))).toBe(true);

    const single = cases.find((c) => c.input.computeAll && c.output.computeAll!.taxes.length > 0)!;
    const wrong = structuredClone(single);
    wrong.output.computeAll!.totalIncluded = nextAwayFromZero(
      single.output.computeAll!.totalIncluded,
    );
    expect(compareDocument(wrong).some((d) => d.includes('totalIncluded'))).toBe(true);
  });

  test('an Odoo error is expected to throw, and a value is not an error', () => {
    const errorCase: DocumentCase = {
      ...structuredClone(withDelta),
      output: { error: 'ZeroDivisionError' },
    };
    expect(compareDocument(errorCase).some((d) => d.includes('Odoo raised'))).toBe(true);
    const throwing = structuredClone(withDelta);
    throwing.input.rate = Number.NaN;
    throwing.input.lines[0]!.taxes = [
      {
        id: 1,
        sequence: 1,
        amount: 1,
        amountType: 'group',
        includeBaseAmount: false,
        children: [
          { id: 2, sequence: 1, amount: 1, amountType: 'group', includeBaseAmount: false },
        ],
      },
    ];
    expect(() => runDocument(throwing)).toThrow();
    expect(compareDocument(throwing).some((d) => d.includes('threw'))).toBe(true);
  });
});
