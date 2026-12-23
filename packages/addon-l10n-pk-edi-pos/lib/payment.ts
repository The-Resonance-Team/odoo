// FBR payment mapping and the POS special products.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_config.py and
// models/pos_payment_method.py at Odoo 20 commit 67611077d3ee.

import type { PkPosPayment } from './types';

/**
 * `_create_cash_payment_method` (models/pos_config.py:48-53): the cash method
 * of a Pakistani company gets FBR code '1' (Cash); another country leaves the
 * field unset.
 */
export function pkCashPaymentMethodCode(countryCode: string | null | undefined): '1' | null {
  return countryCode === 'PK' ? '1' : null;
}

/**
 * `_l10n_pk_edi_pos_payment_mode` (models/pos_order.py:189-198): the single FBR
 * code of the order's payment methods, 1 (cash) when there is none, 5 (mixed)
 * when they differ. An unset code is part of the set, as in Odoo, so a lone
 * unset method gives `int(False)` = 0.
 */
export function pkPaymentMode(payments: readonly PkPosPayment[] = []): number {
  const codes = new Set(payments.map((payment) => payment.paymentMethod.fbrPaymentCode ?? false));
  if (codes.size === 0) return 1;
  if (codes.size !== 1) return 5;
  const [code] = codes;
  return code === false ? 0 : Number(code);
}

/**
 * `_get_special_products` (models/pos_config.py:55-62), PK contribution: the
 * default fee product and every configuration's fee product join the base
 * special products the caller already has.
 */
export function pkServiceFeeProductIds(
  defaultFeeProductId: number | null | undefined,
  configFeeProductIds: Iterable<number | null | undefined>,
): Set<number> {
  const ids = new Set<number>();
  if (defaultFeeProductId) ids.add(defaultFeeProductId);
  for (const id of configFeeProductIds) if (id) ids.add(id);
  return ids;
}
