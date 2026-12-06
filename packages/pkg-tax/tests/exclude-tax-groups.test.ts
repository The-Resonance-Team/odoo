// Regression for `_exclude_tax_groups_from_tax_totals_summary`
// (odoo-old/addons/account/models/account_tax.py:3062-3096). Every expected output is the pinned method's
// own: tests/fixtures/run-exclude-tax-groups-oracle.py extracts its source with `ast` from the pinned
// checkout (commit 67611077d3ee) and runs it against the summaries real Odoo 20 returned in the
// `tax-totals` and `cash-rounding` capture scopes, each run twice: as captured, and extended with the
// `non_deductible_*` keys `account_tax.py:3039-3040` adds plus a `custom_metadata` JSON-like probe.
// No expected value is invented here; compareSummary compares numbers with Object.is and requires
// identical key sets, so a dropped field, subtotal or extra key is a diff. The clone tests pin the copy
// contract: own "__proto__" keys stay own data, values outside the JSON-like domain throw, the input is
// never mutated.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { excludeTaxGroupsFromTaxTotalsSummary, type TaxTotalsSummary } from '@odoo/pkg-tax';

import { compareSummary, toCamel } from './summary-compare';

interface OracleRecord {
  source: string;
  case: string;
  ids: number[];
  augmented: boolean;
  output: Record<string, unknown>;
}

interface VectorCase {
  name: string;
  output: { summary?: Record<string, unknown> };
}

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const oracle = JSON.parse(
  readFileSync(join(import.meta.dir, 'fixtures', 'exclude-tax-groups-oracle.json'), 'utf8'),
) as { method: string; odooCommit: string; records: OracleRecord[] };

const vectorCache = new Map<string, VectorCase[]>();
function loadVector(name: string): VectorCase[] {
  const cached = vectorCache.get(name);
  if (cached) return cached;
  const vector = JSON.parse(readFileSync(join(import.meta.dir, 'vectors', name), 'utf8')) as {
    cases: VectorCase[];
  };
  vectorCache.set(name, vector.cases);
  return vector.cases;
}

function summaryOf(record: OracleRecord): Record<string, unknown> {
  const entry = loadVector(record.source).find((c) => c.name === record.case);
  const summary = entry?.output.summary;
  if (!summary) throw new Error(`case ${record.case} has no summary`);
  return summary;
}

// Mirrors `augment()` in run-exclude-tax-groups-oracle.py on the raw snake_case summary. If the two ever
// diverge, the oracle comparison fails loudly: the input would no longer be what the pinned method ran on.
function augmentSummary(summary: Record<string, unknown>): Record<string, unknown> {
  const probe = (level: string): unknown => ({ probe: [level, { deep: [1, 2, 3] }] });
  const augmented = structuredClone(summary) as {
    custom_metadata?: unknown;
    subtotals: { custom_metadata?: unknown; tax_groups: Record<string, unknown>[] }[];
  };
  augmented.custom_metadata = probe('summary');
  for (const subtotal of augmented.subtotals) {
    subtotal.custom_metadata = probe('subtotal');
    for (const group of subtotal.tax_groups) {
      group['non_deductible_tax_amount'] = group['tax_amount'];
      group['non_deductible_tax_amount_currency'] = group['tax_amount_currency'];
      group['custom_metadata'] = probe('group');
    }
  }
  return augmented as unknown as Record<string, unknown>;
}

function inputOf(record: OracleRecord): TaxTotalsSummary {
  const raw = record.augmented ? augmentSummary(summaryOf(record)) : summaryOf(record);
  return toCamel(raw) as TaxTotalsSummary;
}

type Probe = { probe: [string, { deep: number[] }] };

const baseRecords = oracle.records.filter((r) => !r.augmented);
const augmentedRecords = oracle.records.filter((r) => r.augmented);
const emptyExclusionRecords = baseRecords.filter((r) => r.ids.length === 0);
// A real captured summary (tax-totals-000) with one subtotal and two groups: every level exists in it.
const cloneTestInput = (): TaxTotalsSummary => inputOf(emptyExclusionRecords[0]);
const asRecord = (value: object): Record<string, unknown> =>
  value as unknown as Record<string, unknown>;

interface CloneView {
  customMetadata: Probe;
  subtotals: {
    customMetadata: Probe;
    taxGroups: { id: number; involvedTaxIds: number[]; customMetadata: Probe }[];
  }[];
}

describe('_exclude_tax_groups_from_tax_totals_summary (pinned oracle)', () => {
  test('the fixture is the pinned method on every captured summary, base and augmented, covering each behavior class', () => {
    expect(oracle.method).toBe('addons/account/models/account_tax.py:3062-3096');
    expect(oracle.odooCommit).toBe(ORACLE_COMMIT);
    expect(oracle.records).toHaveLength(3872);
    const covered = new Set(oracle.records.map((r) => `${r.source}:${r.case}:${r.augmented}`));
    expect(covered.size).toBe(800);
    const summaryNames = ['tax-totals.json', 'cash-rounding.json'].flatMap((name) =>
      loadVector(name)
        .filter((entry) => entry.output.summary)
        .map((entry) => `${name}:${entry.name}`),
    );
    expect(summaryNames).toHaveLength(400);
    for (const key of summaryNames) {
      expect(covered.has(`${key}:false`)).toBe(true);
      expect(covered.has(`${key}:true`)).toBe(true);
    }
    // Each required behavior class is present in the recorded outputs.
    expect(emptyExclusionRecords.length).toBe(400);
    expect(oracle.records.some((r) => r.ids.length === 1 && r.ids[0] === 999999)).toBe(true);
    expect(oracle.records.some((r) => r.ids.length === 2 && r.ids[0] === r.ids[1])).toBe(true);
    expect(
      oracle.records.some(
        (r) => (r.output as { subtotals: unknown[] }).subtotals.length === 0 && r.ids.length > 0,
      ),
    ).toBe(true);
  });

  test('every oracle record matches the port: empty, no match, partial, complete, duplicates, cash rounding, augmented fields', () => {
    const diffs: string[] = [];
    for (const record of oracle.records) {
      const input = inputOf(record);
      const result = excludeTaxGroupsFromTaxTotalsSummary(input, record.ids);
      const label = `${record.source}:${record.case} ${record.augmented ? 'augmented' : 'base'} ids=${JSON.stringify(record.ids)}`;
      diffs.push(...compareSummary(label, record.output, result));
    }
    expect(diffs.join('\n')).toBe('');
  });

  test('the input summary is never mutated', () => {
    for (const record of oracle.records) {
      const input = inputOf(record);
      const before = structuredClone(input);
      const result = excludeTaxGroupsFromTaxTotalsSummary(input, record.ids);
      expect(input).toEqual(before);
      expect(result).not.toBe(input);
      for (const subtotal of result.subtotals) {
        expect(
          subtotal.taxGroups.every(
            (group) => !input.subtotals.some((s) => s.taxGroups.includes(group)),
          ),
        ).toBe(true);
      }
    }
  });

  test('retained nested values are independent copies: metadata and involvedTaxIds are never shared with the input', () => {
    for (const record of augmentedRecords) {
      const input = inputOf(record) as unknown as CloneView;
      const result = excludeTaxGroupsFromTaxTotalsSummary(
        input as unknown as TaxTotalsSummary,
        record.ids,
      ) as unknown as CloneView;
      expect(result.customMetadata).toEqual(input.customMetadata);
      expect(result.customMetadata).not.toBe(input.customMetadata);
      expect(result.customMetadata.probe[1].deep).not.toBe(input.customMetadata.probe[1].deep);
      // Mutating the result never reaches the input...
      result.customMetadata.probe[1].deep[0] = 999;
      expect(input.customMetadata.probe[1].deep[0]).toBe(1);
      // ...and mutating the input afterwards never reaches the result.
      input.customMetadata.probe[1].deep[0] = 777;
      expect(result.customMetadata.probe[1].deep[0]).toBe(999);
      const excluded = new Set(record.ids);
      const kept = input.subtotals.filter((subtotal) =>
        subtotal.taxGroups.some((group) => !excluded.has(group.id)),
      );
      expect(result.subtotals).toHaveLength(kept.length);
      kept.forEach((inputSubtotal, i) => {
        const subtotal = result.subtotals[i];
        expect(subtotal.customMetadata).not.toBe(inputSubtotal.customMetadata);
        expect(subtotal.customMetadata.probe[1].deep).not.toBe(
          inputSubtotal.customMetadata.probe[1].deep,
        );
        inputSubtotal.taxGroups
          .filter((group) => !excluded.has(group.id))
          .forEach((inputGroup, j) => {
            const group = subtotal.taxGroups[j];
            expect(group.involvedTaxIds).not.toBe(inputGroup.involvedTaxIds);
            expect(group.customMetadata).not.toBe(inputGroup.customMetadata);
            expect(group.customMetadata.probe[1].deep).not.toBe(
              inputGroup.customMetadata.probe[1].deep,
            );
            const inputLength = inputGroup.involvedTaxIds.length;
            group.involvedTaxIds.push(123456);
            expect(inputGroup.involvedTaxIds).toHaveLength(inputLength);
          });
      });
    }
  });

  test('values outside the JSON-like input domain throw a TypeError naming their path', () => {
    const inject = (value: unknown): TaxTotalsSummary => {
      const copy = cloneTestInput();
      (copy.subtotals[0].taxGroups[0] as unknown as Record<string, unknown>)['extra'] = value;
      return copy;
    };
    const path = 'taxTotals\\.subtotals\\[0\\]\\.taxGroups\\[0\\]\\.extra';
    const unsupported: [unknown, RegExp][] = [
      [() => 1, new RegExp(`${path} is function`)],
      [Symbol('s'), new RegExp(`${path} is symbol`)],
      [new Map(), new RegExp(`${path} is not a plain object`)],
      [new Date(), new RegExp(`${path} is not a plain object`)],
    ];
    for (const [value, message] of unsupported) {
      expect(() => excludeTaxGroupsFromTaxTotalsSummary(inject(value), [])).toThrow(message);
    }
    // null, undefined and NaN are inside the domain: kept, with their key.
    for (const value of [null, undefined, Number.NaN]) {
      const result = excludeTaxGroupsFromTaxTotalsSummary(inject(value), []) as unknown as {
        subtotals: { taxGroups: Record<string, unknown>[] }[];
      };
      expect('extra' in result.subtotals[0].taxGroups[0]).toBe(true);
      expect(result.subtotals[0].taxGroups[0]['extra']).toBe(value);
    }
  });

  test('an own "__proto__" metadata key is copied as own data, never installed as a prototype', () => {
    // JSON.parse('{"__proto__": ...}') produces an own data property named "__proto__". The copy must
    // keep it as own data at every level; the inherited setter must never turn it into a prototype.
    const injected = (): Record<string, unknown> =>
      JSON.parse('{"__proto__":{"marker":"injected"}}') as Record<string, unknown>;
    const checkData = (level: string, meta: Record<string, unknown>): void => {
      expect(Object.hasOwn(meta, '__proto__'), level).toBe(true);
      const descriptor = Object.getOwnPropertyDescriptor(meta, '__proto__');
      expect(descriptor, level).toBeDefined();
      expect(descriptor?.writable, level).toBe(true);
      expect(descriptor?.enumerable, level).toBe(true);
      expect(descriptor?.configurable, level).toBe(true);
      expect(descriptor?.value, level).toEqual({ marker: 'injected' });
      expect('marker' in meta, level).toBe(false);
      expect(Object.getPrototypeOf(meta), level).toBe(Object.prototype);
    };

    const input = cloneTestInput();
    asRecord(input)['customMetadata'] = injected();
    asRecord(input.subtotals[0])['customMetadata'] = injected();
    asRecord(input.subtotals[0].taxGroups[0])['customMetadata'] = injected();

    const result = excludeTaxGroupsFromTaxTotalsSummary(input, []);
    checkData('summary', asRecord(result)['customMetadata'] as Record<string, unknown>);
    checkData(
      'subtotal',
      asRecord(result.subtotals[0])['customMetadata'] as Record<string, unknown>,
    );
    checkData(
      'group',
      asRecord(result.subtotals[0].taxGroups[0])['customMetadata'] as Record<string, unknown>,
    );

    // The own values are independent copies, not the input's objects; the input is not mutated and
    // Object.prototype stays untouched.
    const outputValue = Object.getOwnPropertyDescriptor(
      asRecord(result)['customMetadata'] as Record<string, unknown>,
      '__proto__',
    )?.value;
    const inputMeta = asRecord(input)['customMetadata'] as Record<string, unknown>;
    const inputValue = Object.getOwnPropertyDescriptor(inputMeta, '__proto__')?.value;
    expect(outputValue).not.toBe(inputValue);
    expect(Object.hasOwn(inputMeta, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(inputMeta)).toBe(Object.prototype);
    expect(Object.hasOwn(Object.prototype, 'marker')).toBe(false);
    expect(({} as Record<string, unknown>)['marker']).toBeUndefined();
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  });

  test('null-prototype plain inputs stay accepted: own "__proto__" keys are copied as own data', () => {
    // A null-prototype object inherits no setter: assigning "__proto__" creates an own data property.
    const nullProtoMeta = Object.create(null) as Record<string, unknown>;
    nullProtoMeta['__proto__'] = { marker: 'injected' };
    nullProtoMeta['plain'] = 1;

    const input = cloneTestInput();
    asRecord(input)['customMetadata'] = nullProtoMeta;
    const result = excludeTaxGroupsFromTaxTotalsSummary(input, []);
    const outputMeta = asRecord(result)['customMetadata'] as Record<string, unknown>;
    expect(Object.hasOwn(outputMeta, '__proto__')).toBe(true);
    expect(Object.getOwnPropertyDescriptor(outputMeta, '__proto__')?.value).toEqual({
      marker: 'injected',
    });
    expect('marker' in outputMeta).toBe(false);
    expect(Object.getPrototypeOf(outputMeta)).toBe(Object.prototype);
    expect(outputMeta['plain']).toBe(1);
    expect(Object.getPrototypeOf(nullProtoMeta)).toBe(null);

    // The whole summary may be null-prototype too: accepted, copied to a plain object with the same fields.
    const wholeNullProto = cloneTestInput();
    Object.setPrototypeOf(wholeNullProto, null);
    const result2 = excludeTaxGroupsFromTaxTotalsSummary(wholeNullProto, []);
    expect(Object.getPrototypeOf(result2)).toBe(Object.prototype);
    expect(result2.subtotals).toHaveLength(1);
  });
});
