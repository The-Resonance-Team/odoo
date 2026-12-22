import type { KmDocumentType, KmRepartitionType, KmTax, KmTaxRepartitionLine } from './types';

/** The CSV columns a l10n_km tax row group sets, with ORM defaults applied. */
export interface KmTaxInput {
  readonly xmlid: string;
  readonly name: string;
  readonly amount: number;
  readonly typeTaxUse: 'sale' | 'purchase';
  readonly taxGroupXmlid: string;
  readonly repartitionLines: readonly KmTaxRepartitionLine[];
  readonly description?: { readonly en_US: string; readonly fr?: string };
  readonly fiscalPositionXmlids?: readonly string[];
  readonly originalTaxXmlids?: readonly string[];
}

/**
 * Builds one `account.tax` value from its CSV row group. The CSV leaves
 * `amount_type`, `invoice_label`, `active`, `price_include` and
 * `include_base_amount` unset, so the ORM defaults apply
 * (account_tax.py:64-132): percent, no label, active, not price-included and no
 * base affect. Only `amount_type` is material to the definition here and is
 * recorded explicitly as `percent`.
 */
export function defineTax(input: KmTaxInput): KmTax {
  return {
    xmlid: input.xmlid,
    name: { en_US: input.name },
    description: input.description ?? null,
    invoiceLabel: null,
    amount: input.amount,
    amountType: 'percent',
    typeTaxUse: input.typeTaxUse,
    taxGroupXmlid: input.taxGroupXmlid,
    fiscalPositionXmlids: input.fiscalPositionXmlids ?? [],
    originalTaxXmlids: input.originalTaxXmlids ?? [],
    repartitionLines: input.repartitionLines,
  };
}

/**
 * The four repartition lines every l10n_km tax repeats, in CSV order:
 * invoice base, invoice tax, refund base, refund tax (account.tax-km.csv:2-33,
 * account.tax-km_syscebnl.csv:2-33). `factor_percent` and `sequence` are the
 * ORM defaults the CSV does not set (account_tax.py:5220-5237).
 */
export function fourLines(
  baseTagNames: readonly string[],
  taxTagNames: readonly string[],
  taxAccountXmlid: string | null = null,
): readonly KmTaxRepartitionLine[] {
  return [
    line('base', 'invoice', baseTagNames, null),
    line('tax', 'invoice', taxTagNames, taxAccountXmlid),
    line('base', 'refund', baseTagNames, null),
    line('tax', 'refund', taxTagNames, taxAccountXmlid),
  ];
}

function line(
  repartitionType: KmRepartitionType,
  documentType: KmDocumentType,
  tagNames: readonly string[],
  accountXmlid: string | null,
): KmTaxRepartitionLine {
  return { repartitionType, documentType, accountXmlid, tagNames, factorPercent: 100, sequence: 1 };
}
