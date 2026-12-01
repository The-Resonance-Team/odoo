// Differential test: fiscal position matching against vectors captured from a real Odoo 20
// (scripts/capture-fpos-matching.py). CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { FPOS_VERSION } from './fpos-mapping-compare';
import { compareFposMatchingCase, isGet, isZip, type GetCase } from './fpos-matching-compare';
import { fposFiles, loadFposMatching, vectorsDir } from './vector-files';

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const file = loadFposMatching('fpos-matching.json');

describe('fpos-matching.json', () => {
  test('is in the shared list of fiscal position files', () => {
    expect(fposFiles).toContain('fpos-matching.json');
  });

  test('header records the oracle and the generator', () => {
    expect(file.version).toBe(FPOS_VERSION);
    expect(file.kind).toBe('fpos-matching');
    expect(file.scope).toBe('fpos-matching');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe(ORACLE_COMMIT);
    expect(file.oracle.modules).toEqual(['account']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.oracle.dockerImageId).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(file.oracle.imageInputsSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(file.generator.name).toBe('fpos-matching-random-v1');
    expect(file.generator.seed).toBe(20260181);
    expect(file.cases.length).toBe(file.generator.cases);
    expect(file.cases.length).toBe(200);
  });

  test('contains no secrets, hashes or dumps', () => {
    const text = readFileSync(join(vectorsDir, 'fpos-matching.json'), 'utf8');
    expect(text).not.toMatch(
      /password|passwd|secret|token|api[_-]?key|\$pbkdf2|\$2[aby]\$|pg_dump|INSERT INTO/i,
    );
  });

  test('all case names are unique', () => {
    expect(new Set(file.cases.map((c) => c.name)).size).toBe(file.cases.length);
  });

  for (const vectorCase of file.cases) {
    test(vectorCase.name, () => {
      expect(compareFposMatchingCase(vectorCase).join('\n')).toBe('');
    });
  }
});

describe('the matching comparator detects changes', () => {
  const sample = file.cases.find(
    (c): c is GetCase => isGet(c) && c.output.fiscalPositionId !== null,
  )!;
  const zip = file.cases.find((c) => isZip(c) && c.output.stored !== null)!;

  test('a changed fiscal position id is a diff', () => {
    const changed = structuredClone(sample);
    changed.output.fiscalPositionId = null;
    expect(compareFposMatchingCase(changed)).toHaveLength(1);
  });

  test('a changed stored zip or validity is a diff', () => {
    const changed = structuredClone(zip);
    if (!isZip(changed)) throw new Error('not a zip case');
    changed.output.stored = { zipFrom: 'changed', zipTo: null };
    changed.output.valid = !changed.output.valid;
    expect(compareFposMatchingCase(changed)).toHaveLength(2);
  });
});
