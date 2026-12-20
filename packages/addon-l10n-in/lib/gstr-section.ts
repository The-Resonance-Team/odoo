// GSTR grouping of Odoo 20's l10n_in
// (l10n_in/models/account_move_line.py:87-321). Odoo groups account.move.line
// recordsets; here a line is a plain value and the result is a map from section
// to line ids, in Odoo's grouped() order.

import type { GstrLine, GstrTaxTags } from './gstr-types';
import { purchaseGstrSection } from './gstr-purchase';
import { saleGstrSection } from './gstr-sale';

/**
 * `_get_l10n_in_gstr_section` (account_move_line.py:87-321): classify every
 * Indian sale and purchase product/tax line and group them by section. The
 * purchase map is merged over the sale map like Odoo's `{**sale, **purchase}`.
 */
export function gstrSections(lines: readonly GstrLine[], tags: GstrTaxTags): Map<string, number[]> {
  const saleLines = lines.filter(
    (line) =>
      line.move.countryCode === 'IN' &&
      line.move.isSaleDocument &&
      (line.displayType === 'product' || line.displayType === 'tax'),
  );
  const purchaseLines = lines.filter(
    (line) =>
      line.move.countryCode === 'IN' &&
      line.move.isPurchaseDocument &&
      (line.displayType === 'product' || line.displayType === 'tax'),
  );
  const saleGroups = new Map<string, number[]>();
  for (const line of saleLines) {
    const section = saleGstrSection(line, tags);
    saleGroups.set(section, [...(saleGroups.get(section) ?? []), line.id]);
  }
  const purchaseGroups = new Map<string, number[]>();
  for (const line of purchaseLines) {
    const section = purchaseGstrSection(line, tags);
    purchaseGroups.set(section, [...(purchaseGroups.get(section) ?? []), line.id]);
  }
  const merged = new Map(saleGroups);
  for (const [section, ids] of purchaseGroups) merged.set(section, ids);
  return merged;
}
