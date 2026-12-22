import type { TgTaxRepartitionRow } from './types';

/**
 * One account.tax.repartition.line template row.
 *
 * Every row of the Togo CSVs leaves factor_percent empty, so null keeps Odoo's
 * field default 100 (account/models/account_tax.py:5220-5226) visible. An empty
 * account_id stays null; the tag names are the literal CSV tag_ids.
 */
export function repartitionLine(
  repartitionType: 'base' | 'tax',
  documentType: 'invoice' | 'refund',
  tagNames: readonly string[],
  accountXmlid: string | null = null,
): TgTaxRepartitionRow {
  return { repartitionType, documentType, tagNames, accountXmlid, factorPercent: null };
}
