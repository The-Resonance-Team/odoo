import type { PrismaClient } from '@prisma/client';
import { computeAll } from '@odoo/pkg-tax';
import { selectTaxRateVersion } from '@odoo/pkg-tax/rate-version';
import type { GroupTaxInput, TaxInput } from '@odoo/pkg-tax';
import type { TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

/**
 * Numeric differential for the VN loader: materializes each loaded tax from
 * the database and compares pkg-tax computeAll with the numbers real Odoo 20
 * recorded in tests/vectors/odoo-vn.json (price 100, quantity 1, invoice
 * excluded/included and refund). Returns one entry per mismatch; empty means
 * every number agrees.
 */
interface VnVectorTax {
  readonly xmlid: string;
  readonly compute?: {
    readonly invoiceExcluded?: VnCompute;
    readonly invoiceIncluded?: VnCompute;
    readonly refundExcluded?: VnCompute;
  };
}
interface VnCompute {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  readonly taxes: readonly {
    readonly xmlid: string;
    readonly baseAmount: number;
    readonly taxAmount: number;
  }[];
}
export interface VnVector {
  readonly taxes: readonly VnVectorTax[];
}

export interface Mismatch {
  readonly xmlid: string;
  readonly scenario: string;
  readonly field: string;
  readonly expected: number;
  readonly actual: number;
}

interface Args {
  readonly prisma: PrismaClient;
  readonly documentDate: string;
  readonly idByXmlid: ReadonlyMap<string, bigint>;
  /** The currency rounding of the captured Odoo company (VND: 1.0). */
  readonly precisionRounding: number;
}

function dayOf(value: Date | null): string | null {
  return value === null ? null : value.toISOString().slice(0, 10);
}

async function materialize(
  prisma: PrismaClient,
  id: bigint,
  documentDate: string,
  path: ReadonlySet<bigint> = new Set(),
): Promise<TaxInput | GroupTaxInput> {
  if (path.has(id)) throw new Error(`filiation cycle at ${id}`);
  const row = await prisma.accountTax.findUnique({
    where: { id },
    include: {
      repartitionLines: {
        orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
        include: { tags: true },
      },
      rateVersions: true,
      filiationParents: true,
    },
  });
  if (!row) throw new Error(`tax ${id} not found`);
  const versions = row.rateVersions.map((v): TaxRateVersionInput => ({
    amount: Number(v.amount),
    amountType: v.amountType as TaxRateVersionInput['amountType'],
    effectiveFrom: dayOf(v.effectiveFrom),
    effectiveTo: dayOf(v.effectiveTo),
  }));
  const selected = selectTaxRateVersion(versions, documentDate);
  if (selected.amountType === 'group') {
    const nextPath = new Set([...path, id]);
    const children = (await Promise.all(
      row.filiationParents.map((link) =>
        materialize(prisma, link.childTax, documentDate, nextPath),
      ),
    )) as TaxInput[];
    return { id: Number(row.id), sequence: row.sequence, amountType: 'group', children };
  }
  return {
    id: Number(row.id),
    sequence: row.sequence,
    amount: selected.amount,
    amountType: selected.amountType,
    includeBaseAmount: row.includeBaseAmount ?? false,
    repartitionLines: row.repartitionLines.map((line) => ({
      id: Number(line.id),
      factorPercent: Number(line.factorPercent),
      repartitionType: line.repartitionType as 'base' | 'tax',
      documentType: line.documentType as 'invoice' | 'refund',
      accountId: line.accountId === null ? null : Number(line.accountId),
      tagIds: line.tags.map((t) => Number(t.accountAccountTagId)),
      useInTaxClosing: line.useInTaxClosing ?? false,
      sequence: line.sequence ?? 1,
    })),
  };
}

async function compareOneTax(
  args: Args,
  tax: VnVectorTax,
  xmlidById: ReadonlyMap<string, string>,
): Promise<Mismatch[]> {
  const mismatches: Mismatch[] = [];
  if (!tax.compute) return mismatches;
  const id = args.idByXmlid.get(tax.xmlid);
  if (id === undefined) return mismatches;
  const input = await materialize(args.prisma, id, args.documentDate);
  for (const scenario of ['invoiceExcluded', 'invoiceIncluded', 'refundExcluded'] as const) {
    const expected = tax.compute[scenario];
    if (!expected) continue;
    const result = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [input],
      roundingMethod: 'round_per_line',
      precisionRounding: args.precisionRounding,
      companyPrecisionRounding: args.precisionRounding,
      documentTaxMode: scenario === 'invoiceIncluded' ? 'tax_included' : 'tax_excluded',
      isRefund: scenario === 'refundExcluded',
    });
    const push = (field: string, exp: number, act: number): void => {
      if (exp !== act)
        mismatches.push({ xmlid: tax.xmlid, scenario, field, expected: exp, actual: act });
    };
    push('totalExcluded', expected.totalExcluded, result.totalExcluded);
    push('totalIncluded', expected.totalIncluded, result.totalIncluded);
    const byTax = new Map<string, { baseAmount: number; taxAmount: number }>();
    for (const data of result.taxesData ?? []) {
      const key = xmlidById.get(String(data.taxId)) ?? String(data.taxId);
      const acc = byTax.get(key) ?? { baseAmount: data.baseAmount, taxAmount: 0 };
      acc.taxAmount += data.taxAmount;
      byTax.set(key, acc);
    }
    for (const exp of expected.taxes) {
      const act = byTax.get(exp.xmlid);
      if (!act) {
        mismatches.push({
          xmlid: tax.xmlid,
          scenario,
          field: `missing ${exp.xmlid}`,
          expected: 1,
          actual: 0,
        });
        continue;
      }
      push(`${exp.xmlid}.baseAmount`, exp.baseAmount, act.baseAmount);
      push(`${exp.xmlid}.taxAmount`, exp.taxAmount, act.taxAmount);
    }
  }
  return mismatches;
}

export async function compareVnCompute(
  args: Args & { readonly vector: VnVector },
): Promise<Mismatch[]> {
  const xmlidById = new Map(
    [...args.idByXmlid.entries()].map(([xmlid, id]) => [id.toString(), xmlid] as const),
  );
  const results = await Promise.all(
    args.vector.taxes.map((tax) => compareOneTax(args, tax, xmlidById)),
  );
  return results.flat();
}
