/**
 * OSS tax repartition lines, ported from Odoo 20 `l10n_eu_oss`.
 */

import type { OssRepartitionTagIds, OssRepartitionTagKey } from './tag-map';

export type RepartitionDocumentType = 'invoice' | 'refund';
export type RepartitionType = 'base' | 'tax';

/** One `account.tax.repartition.line` create command. */
export interface OssRepartitionLine {
  readonly documentType: RepartitionDocumentType;
  readonly repartitionType: RepartitionType;
  readonly tagIds: readonly string[];
  readonly accountId?: number;
}

/**
 * The invoice and refund repartition lines of an OSS tax:
 * `product(('invoice', 'refund'), ('base', 'tax'))`, each with the OSS tags
 * and, when the OSS account exists, its id.
 * Source: `res_company.py:149-158`.
 */
export function ossRepartitionLines(
  tags: OssRepartitionTagIds,
  accountId?: number | null,
): { invoice: OssRepartitionLine[]; refund: OssRepartitionLine[] } {
  const invoice: OssRepartitionLine[] = [];
  const refund: OssRepartitionLine[] = [];
  for (const documentType of ['invoice', 'refund'] as const) {
    for (const repartitionType of ['base', 'tax'] as const) {
      const tagKey = `${documentType}_${repartitionType}_tag` as OssRepartitionTagKey;
      const line: OssRepartitionLine = {
        documentType,
        repartitionType,
        tagIds: tags[tagKey],
        ...(accountId != null ? { accountId } : {}),
      };
      (documentType === 'invoice' ? invoice : refund).push(line);
    }
  }
  return { invoice, refund };
}
