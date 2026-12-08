// Differential test for the us-keep-zero-tax-lines option (ADR 0012) against the vector
// captured from Odoo 20 with l10n_us_account installed (scripts/capture-tax-options.sh).
// CI only compares; it never starts Odoo.
import { describe, expect, test } from 'bun:test';

import {
  addAccountingDataInBaseLinesTaxDetails,
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type CompanyInput,
  type CurrencyInput,
  type TaxInput,
  type TaxOptionContext,
  type TaxOptionId,
} from '@odoo/pkg-tax';

import vector from './vectors/tax-options-us.json';

interface VectorTax extends TaxInput {
  readonly countryCode?: string | null;
  readonly usExemptParentTaxId?: number | null;
  readonly usNontaxableParentTaxId?: number | null;
}

interface VectorTaxRep {
  readonly taxId: number;
  readonly repartitionType: 'base' | 'tax';
  readonly documentType: 'invoice' | 'refund';
  readonly keepZeroLine: boolean;
  readonly coreKeepZeroLine: boolean;
  readonly baseAmount: number;
  readonly taxAmount: number;
  readonly taxAmountCurrency: number;
}

interface VectorKeptTaxLine {
  readonly taxRepartitionLineId: number;
  readonly groupTaxId: number | null;
  readonly taxBaseAmount: number;
  readonly amountCurrency: number;
  readonly balance: number;
}

interface VectorCase {
  readonly name: string;
  readonly input: {
    readonly fiscalCountryCode: string;
    readonly chartTemplate: string;
    readonly currency: CurrencyInput;
    readonly company: CompanyInput;
    readonly taxes: readonly VectorTax[];
    readonly lines: readonly {
      readonly id: number;
      readonly priceUnit: number;
      readonly quantity: number;
      readonly discount: number;
      readonly rate: number;
      readonly taxIds: readonly number[];
    }[];
  };
  readonly output: {
    readonly taxReps: readonly VectorTaxRep[];
    readonly keptTaxLines: readonly VectorKeptTaxLine[];
    readonly coreKeptTaxLines: readonly VectorKeptTaxLine[];
  };
}

interface VectorFile {
  readonly version: number;
  readonly kind: string;
  readonly scope: string;
  readonly option: string;
  readonly oracle: Record<string, unknown>;
  readonly generator: { readonly name: string; readonly cases: number };
  readonly cases: readonly VectorCase[];
}

const ORACLE_COMMIT = '67611077d3eee3553491e6e6a8afe5d538dbeb7b';
const file = vector as VectorFile;
const OPTION = file.option as TaxOptionId;

interface RunTaxRep {
  readonly taxId: number;
  readonly repartitionType: 'base' | 'tax';
  readonly keepZeroLine: boolean;
  readonly baseAmount: number;
  readonly taxAmount: number;
  readonly taxAmountCurrency: number;
}

function runCase(vectorCase: VectorCase, optionEnabled: boolean): RunTaxRep[] {
  const { input } = vectorCase;
  const taxes = new Map(input.taxes.map((tax) => [tax.id, tax]));
  const lines: BaseLineInput[] = input.lines.map((line) => ({
    id: line.id,
    priceUnit: line.priceUnit,
    quantity: line.quantity,
    discount: line.discount,
    rate: line.rate,
    currency: input.currency,
    taxes: line.taxIds.map((id) => {
      const tax = taxes.get(id);
      if (!tax) throw new Error(`vector references unknown tax ${id}`);
      return tax;
    }),
  }));
  const context: TaxOptionContext = {
    fiscalCountryCode: input.fiscalCountryCode,
    chartTemplate: input.chartTemplate,
  };
  const rounded = computeBaseLinesTaxDetails(lines, input.company);
  const accounted = addAccountingDataInBaseLinesTaxDetails(rounded, input.company, {
    enabledOptions: optionEnabled ? [OPTION] : [],
    optionContext: context,
  });
  return accounted.flatMap((line) =>
    line.taxDetails.taxesData.flatMap((data) =>
      (data.taxRepsData ?? []).map((rep) => ({
        taxId: data.tax.id,
        repartitionType: rep.rep.repartitionType,
        keepZeroLine: rep.groupingKey.keepZeroLine,
        baseAmount: data.baseAmount,
        taxAmount: data.taxAmount,
        taxAmountCurrency: data.taxAmountCurrency,
      })),
    ),
  );
}

const show = (value: unknown): string => JSON.stringify(value);

/** One line per differing value; empty when the case matches. */
function compareCase(vectorCase: VectorCase): string[] {
  const { name, output } = vectorCase;
  const diffs: string[] = [];
  const withOption = runCase(vectorCase, true);
  const withoutOption = runCase(vectorCase, false);
  const same = (path: string, expected: unknown, got: unknown): void => {
    if (show(expected) !== show(got)) {
      diffs.push(`${name} ${path}: expected ${show(expected)}, got ${show(got)}`);
    }
  };

  same('taxReps.length (option on)', output.taxReps.length, withOption.length);
  output.taxReps.forEach((want, i) => {
    const got = withOption[i];
    if (!got) return;
    same(`taxReps[${i}].taxId`, want.taxId, got.taxId);
    same(`taxReps[${i}].repartitionType`, want.repartitionType, got.repartitionType);
    same(`taxReps[${i}].keepZeroLine`, want.keepZeroLine, got.keepZeroLine);
  });

  same('taxReps.length (option off)', output.taxReps.length, withoutOption.length);
  output.taxReps.forEach((want, i) => {
    const got = withoutOption[i];
    if (!got) return;
    same(`taxReps[${i}].keepZeroLine (option off)`, want.coreKeepZeroLine, got.keepZeroLine);
  });

  // The zero-line filter of _prepare_tax_lines: a key survives when it keeps zero
  // lines or either amount is non-zero.
  const kept = (reps: readonly RunTaxRep[]): RunTaxRep[] =>
    reps.filter((rep) => rep.keepZeroLine || rep.taxAmountCurrency !== 0 || rep.taxAmount !== 0);
  const compareKept = (
    label: string,
    reps: readonly RunTaxRep[],
    expected: readonly VectorKeptTaxLine[],
  ): void => {
    const keptReps = kept(reps);
    same(`keptTaxLines.length (${label})`, expected.length, keptReps.length);
    keptReps.forEach((rep, i) => {
      const want = expected[i];
      if (!want) return;
      same(`keptTaxLines[${i}].taxBaseAmount (${label})`, want.taxBaseAmount, rep.baseAmount);
      same(
        `keptTaxLines[${i}].amountCurrency (${label})`,
        want.amountCurrency,
        rep.taxAmountCurrency,
      );
    });
  };
  compareKept('option on', withOption, output.keptTaxLines);
  compareKept('option off', withoutOption, output.coreKeptTaxLines);
  return diffs;
}

describe('us-keep-zero-tax-lines differential against Odoo 20 (tax-options-us.json)', () => {
  test('the vector was captured from the pinned commit with l10n_us_account', () => {
    expect(file.version).toBe(1);
    expect(file.kind).toBe('tax-option');
    expect(file.scope).toBe('us-keep-zero-tax-lines');
    expect(file.oracle.odoo).toBe('20');
    expect(file.oracle.commit).toBe(ORACLE_COMMIT);
    expect(file.oracle.modules).toEqual(['account', 'l10n_us_account']);
    expect(file.oracle.demoData).toBe(false);
    expect(file.generator.name).toBe('us-keep-zero-tax-lines-v1');
    expect(file.cases.length).toBe(file.generator.cases);
  });

  test('all case names are unique', () => {
    expect(new Set(file.cases.map((c) => c.name)).size).toBe(file.cases.length);
  });

  test('the Odoo override changes the flag somewhere', () => {
    expect(
      file.cases.some((c) => c.output.taxReps.some((r) => r.keepZeroLine !== r.coreKeepZeroLine)),
    ).toBe(true);
  });

  for (const vectorCase of file.cases) {
    test(vectorCase.name, () => {
      expect(compareCase(vectorCase).join('\n')).toBe('');
    });
  }

  test('the comparator detects a changed flag', () => {
    const original = file.cases.find((c) => c.output.taxReps[0]?.keepZeroLine === true)!;
    const changed: VectorCase = {
      ...original,
      output: {
        ...original.output,
        taxReps: [
          { ...original.output.taxReps[0]!, keepZeroLine: false },
          ...original.output.taxReps.slice(1),
        ],
      },
    };
    expect(compareCase(changed).length).toBeGreaterThan(0);
  });
});
