// Line selection and cart validation of the FBR submission.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:116-183.

import { pkPosCredentials } from './credentials';
import { pkIsRefundOrNegative } from './order';
import { pkIsFurtherTax } from './further-tax';
import type { PkPaymentMethod, PkPosLine, PkPosOrder, PkPosPayment, PkPosProduct } from './types';

/** One line's product per id, in first-seen order, like a recordset's mapped(). */
function uniqueProducts(lines: readonly PkPosLine[]): PkPosProduct[] {
  const seen = new Set<number>();
  const products: PkPosProduct[] = [];
  for (const line of lines) {
    if (seen.has(line.product.id)) continue;
    seen.add(line.product.id);
    products.push(line.product);
  }
  return products;
}

/** One payment method per id, in first-seen order. */
function uniqueMethods(payments: readonly PkPosPayment[]): PkPaymentMethod[] {
  const seen = new Set<number>();
  const methods: PkPaymentMethod[] = [];
  for (const payment of payments) {
    const method = payment.paymentMethod;
    if (seen.has(method.id)) continue;
    seen.add(method.id);
    methods.push(method);
  }
  return methods;
}

function joinedProductNames(lines: readonly PkPosLine[]): string {
  return uniqueProducts(lines)
    .map((product) => product.displayName)
    .join(', ');
}

/** `_l10n_pk_edi_pos_fee_lines` (:116-121): the service-fee product's lines. */
export function pkFeeLines(order: Pick<PkPosOrder, 'lines' | 'config'>): PkPosLine[] {
  const feeProductId = order.config.serviceFeeProductId;
  if (!feeProductId) return [];
  return order.lines.filter((line) => line.product.id === feeProductId);
}

/**
 * `_l10n_pk_edi_pos_reported_lines` (:123-126): every line but the fee lines,
 * keeping only lines with a quantity (Python truthiness: NaN counts).
 */
export function pkReportedLines(order: Pick<PkPosOrder, 'lines' | 'config'>): PkPosLine[] {
  const feeProductId = order.config.serviceFeeProductId;
  return order.lines.filter(
    (line) => !(feeProductId && line.product.id === feeProductId) && line.qty !== 0,
  );
}

/**
 * `_l10n_pk_edi_pos_untaxed_lines` (:128-132): the reported lines whose taxes
 * are all further tax - further tax is no substitute for a sales tax, and
 * `all()` of an empty tax list is true, so a taxless line is untaxed too.
 */
export function pkUntaxedLines(lines: readonly PkPosLine[]): PkPosLine[] {
  return lines.filter((line) => (line.taxIds ?? line.taxes).every(pkIsFurtherTax));
}

/**
 * `_l10n_pk_edi_pos_wrong_way_lines` (:134-137): a line whose quantity goes
 * the other way than its order; the order's sign is flipped for a refund.
 */
export function pkWrongWayLines(
  order: Pick<PkPosOrder, 'lines' | 'config' | 'isRefund' | 'amountTotal'>,
): PkPosLine[] {
  const sign = pkIsRefundOrNegative(order) ? -1 : 1;
  return pkReportedLines(order).filter((line) => sign * line.qty < 0);
}

/**
 * `_l10n_pk_edi_pos_check_lines` (:139-155): what only the cart can fix, so the
 * cashier is not left with an order that can never be reported. Odoo raises a
 * UserError with these messages joined by newlines; they are returned here.
 */
export function pkCheckLines(
  order: Pick<PkPosOrder, 'lines' | 'config' | 'isRefund' | 'amountTotal'>,
): string[] {
  const errors: string[] = [];
  const untaxed = pkUntaxedLines(pkReportedLines(order));
  if (untaxed.length) {
    errors.push(
      `These products have no sales tax, so they cannot be sold: ${joinedProductNames(untaxed)}.`,
    );
  }
  const wrongWay = pkWrongWayLines(order);
  if (wrongWay.length) {
    errors.push(
      `These lines go against the order and cannot be reported: ${joinedProductNames(wrongWay)}.`,
    );
  }
  return errors;
}

export type PkCheckCode =
  | 'fbr_shop_id_missing'
  | 'fbr_shop_token_missing'
  | 'fbr_payment_code_missing'
  | 'fbr_negative_price'
  | 'fbr_hs_code_missing'
  | 'fbr_internal_reference_missing';

export interface PkCheckError {
  readonly code: PkCheckCode;
  readonly message: string;
}

/**
 * `_l10n_pk_edi_pos_check_data` (:157-183): every reason the order cannot be
 * submitted, gathered in one pass so the cashier does not get a new rejection
 * at each resend. The sandbox token is the config parameter the ORM would read.
 */
export function pkCheckData(order: PkPosOrder, sandboxToken: string | null = null): PkCheckError[] {
  const errors: PkCheckError[] = [];
  const { posid, token } = pkPosCredentials(order.config, sandboxToken);
  if (!posid) {
    errors.push({
      code: 'fbr_shop_id_missing',
      message: 'The FBR Shop ID is not configured on this Point of Sale.',
    });
  }
  if (!token) {
    errors.push({
      code: 'fbr_shop_token_missing',
      message: 'The FBR Shop Token is not configured on this Point of Sale.',
    });
  }
  const methods = uniqueMethods(order.payments ?? []);
  const unmapped = methods.filter((method) => !method.fbrPaymentCode);
  if (unmapped.length) {
    errors.push({
      code: 'fbr_payment_code_missing',
      message: `These payment methods have no FBR Payment Code: ${unmapped.map((method) => method.name).join(', ')}.`,
    });
  }
  const lines = pkReportedLines(order);
  const negativePrice = lines.filter((line) => line.priceUnit < 0);
  if (negativePrice.length) {
    errors.push({
      code: 'fbr_negative_price',
      message: `The FBR does not accept negative prices. Remove these lines: ${joinedProductNames(negativePrice)}.`,
    });
  }
  const products = uniqueProducts(lines);
  const withoutHsCode = products.filter((product) => !product.hsCode);
  if (withoutHsCode.length) {
    errors.push({
      code: 'fbr_hs_code_missing',
      message: `These products have no HS Code: ${withoutHsCode.map((product) => product.displayName).join(', ')}.`,
    });
  }
  const withoutReference = products.filter((product) => !product.defaultCode);
  if (withoutReference.length) {
    errors.push({
      code: 'fbr_internal_reference_missing',
      message: `These products have no Internal Reference: ${withoutReference.map((product) => product.displayName).join(', ')}.`,
    });
  }
  return errors;
}
