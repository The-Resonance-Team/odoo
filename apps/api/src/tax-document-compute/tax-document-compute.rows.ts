import type { RepartitionLineInput, TaxGroupInput } from '@odoo/pkg-tax';
import type { GroupTaxRateVersionInput, LeafTaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

/** The date part of a `@db.Date` / `@db.Timestamptz` column. */
export function dayOf(value: Date | null): string | null {
  return value === null ? null : value.toISOString().slice(0, 10);
}

export function textOf(value: unknown): { en_US?: string; zh_CN?: string; vi_VN?: string } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  const rec = value as Record<string, unknown>;
  const out: { en_US?: string; zh_CN?: string; vi_VN?: string } = {};
  for (const key of ['en_US', 'zh_CN', 'vi_VN'] as const) {
    if (typeof rec[key] === 'string') out[key] = rec[key] as string;
  }
  return out;
}

export function textOrNull(value: unknown): string | null {
  return textOf(value).en_US ?? null;
}

export function taxGroupInput(row: {
  id: bigint;
  name: unknown;
  sequence: number | null;
  precedingSubtotal: unknown;
  posReceiptLabel: string | null;
}): TaxGroupInput {
  return {
    id: Number(row.id),
    name: textOrNull(row.name) ?? '',
    sequence: row.sequence ?? 10,
    precedingSubtotal: textOrNull(row.precedingSubtotal),
    posReceiptLabel: row.posReceiptLabel,
  };
}

export function repartitionLineInput(row: {
  id: bigint;
  factorPercent: unknown;
  repartitionType: string;
  documentType: string;
  accountId: bigint | null;
  sequence: number | null;
  useInTaxClosing: boolean | null;
  tags: readonly { accountAccountTagId: bigint }[];
}): RepartitionLineInput {
  return {
    id: Number(row.id),
    factorPercent: Number(row.factorPercent),
    repartitionType: row.repartitionType as 'base' | 'tax',
    documentType: row.documentType as 'invoice' | 'refund',
    accountId: row.accountId === null ? null : Number(row.accountId),
    tagIds: row.tags.map((t) => Number(t.accountAccountTagId)),
    useInTaxClosing: row.useInTaxClosing ?? false,
    sequence: row.sequence ?? 1,
  };
}

/** One stored rate version row, classified by its amount type. */
export function versionInput(row: {
  amount: unknown;
  amountType: string;
  effectiveFrom: Date | null;
  effectiveTo: Date | null;
}): LeafTaxRateVersionInput | GroupTaxRateVersionInput {
  const base = {
    amount: Number(row.amount),
    effectiveFrom: dayOf(row.effectiveFrom),
    effectiveTo: dayOf(row.effectiveTo),
  };
  if (row.amountType === 'group') return { ...base, amountType: 'group' };
  return {
    ...base,
    amountType: row.amountType as LeafTaxRateVersionInput['amountType'],
  };
}

export function isGroupVersion(
  version: LeafTaxRateVersionInput | GroupTaxRateVersionInput,
): version is GroupTaxRateVersionInput {
  return version.amountType === 'group';
}
