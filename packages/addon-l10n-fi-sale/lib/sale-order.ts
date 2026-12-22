// Pure part of the l10n_fi_sale sale.order extension.

import { paymentReferenceFinnish } from './finnish-reference';

/**
 * Values accepted by the \`reference\` key of a \`sale.order\` write. Odoo's
 * \`reference\` is a char field, so the meaningful values are a string, the
 * falsy empty string and \`False\`; \`null\` stands for a missing SQL value.
 */
export type SaleOrderWriteValues = {
  reference?: string | false | null;
  [field: string]: unknown;
};

/**
 * Ports the pure decision of \`SaleOrder.write\`
 * (l10n_fi_sale/models/sale.py:9-15).
 *
 * When \`reference\` is truthy it is replaced by
 * \`paymentReferenceFinnish(reference)\`; a falsy or absent reference and every
 * other field pass through untouched. Odoo mutates \`vals\` in place and then
 * calls \`super().write\`; this returns a shallow copy and leaves the ORM write
 * to the caller.
 */
export function applyReferenceOnWrite(vals: SaleOrderWriteValues): SaleOrderWriteValues {
  const { reference } = vals;
  if (!reference) {
    return { ...vals };
  }
  return { ...vals, reference: paymentReferenceFinnish(reference) };
}
