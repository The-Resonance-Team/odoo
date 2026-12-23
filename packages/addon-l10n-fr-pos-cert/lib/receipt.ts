/**
 * Receipt/printing decisions of the certification: whether the hash and the
 * old unit price appear, and which lines are eligible.
 *
 * Sources: receipt/pos_order_receipt.xml, receipt/pos_order_receipt.py,
 * static/src/js/pos_order_line.js and static/src/js/generate_printer_data.js.
 */

/** The receipt prints the hash before the footer (pos_order_receipt.xml:5-9). */
export function receiptShowsHash(orderHash: string | false | null | undefined): boolean {
  return Boolean(orderHash);
}

export interface ReceiptLineVisibilityInput {
  readonly orderHash: string | false | null | undefined;
  readonly basicReceipt: boolean;
  readonly showOldUnitPrice?: boolean;
  readonly priceType?: string | false;
}

/** The old unit price block (pos_order_receipt.xml:13-20). */
export function receiptShowsOldUnitPrice(input: ReceiptLineVisibilityInput): boolean {
  return Boolean(input.orderHash) && !input.basicReceipt && Boolean(input.showOldUnitPrice);
}

/** The standard unit price `t-if` override (pos_order_receipt.xml:21-23). */
export function receiptShowsStandardUnitPrice(input: ReceiptLineVisibilityInput): boolean {
  return !input.basicReceipt && (!input.orderHash || input.priceType !== 'original');
}

/** A `pos.order.line` for the Python receipt decision. */
export interface ReceiptLineInput {
  readonly priceType: string | false;
  readonly productId: number | false;
  /** `is_reward_line`, added by pos_loyalty: absent when the field does not exist. */
  readonly isRewardLine?: boolean;
  /** `event_ticket_id`, added by pos_event. */
  readonly eventTicketId?: number | false;
}

/** A `pos.config` for the Python receipt decision. */
export interface ReceiptConfigInput {
  readonly tipProductId: number | false;
  readonly modulePosDiscount?: boolean;
  /** `discount_product_id`, added by pos_discount: absent when the field does not exist. */
  readonly discountProductId?: number | false;
  /**
   * Trigger product ids of the gift_card/ewallet programs, or `null` when
   * pos_loyalty is not installed (`_get_program_ids` absent).
   */
  readonly loyaltyTriggerProductIds?: readonly number[] | null;
}

/**
 * Odoo compares a recordset with another recordset, or with Python `None`
 * when an optional module is absent: an empty recordset is `false`, and
 * `false != None` is true.
 */
function differentProduct(
  productId: number | false,
  other: number | false | null | undefined,
): boolean {
  if (other === null || other === undefined) return true;
  return productId !== other;
}

/**
 * `pos.order.receipt._show_old_unit_price` (receipt/pos_order_receipt.py:15-41):
 * only manual prices on ordinary products are shown. Discount products,
 * loyalty trigger products, tip products, reward lines and event tickets are
 * excluded; each optional module field is `hasattr`-guarded in Odoo.
 */
export function showOldUnitPriceReceipt(
  line: ReceiptLineInput,
  config: ReceiptConfigInput,
): boolean {
  const discountProduct = config.modulePosDiscount
    ? config.discountProductId === undefined
      ? null
      : config.discountProductId
    : null;
  const loyaltyTriggerProducts = config.loyaltyTriggerProductIds ?? [];
  return (
    line.priceType === 'manual' &&
    differentProduct(line.productId, config.tipProductId) &&
    !line.isRewardLine &&
    !line.eventTicketId &&
    !loyaltyTriggerProducts.includes(line.productId as number) &&
    differentProduct(line.productId, discountProduct)
  );
}

/** A `pos.order.line` for the frontend decision. */
export interface FrontendLineInput {
  readonly priceType: string | false;
  readonly isRewardLine?: boolean;
  readonly isTipLine: boolean;
  /** `_e_wallet_program_id`, added by pos_loyalty. */
  readonly eWalletProgramId?: number | false;
  readonly productId: number;
  readonly productTemplateId: number;
  /** `event_ticket_id`, added by pos_event. */
  readonly eventTicketId?: number | false;
}

/** A `pos.config` for the frontend decision. */
export interface FrontendConfigInput {
  readonly modulePosDiscount?: boolean;
  readonly discountProductId?: number | false;
  readonly specialDisplayProductIds?: readonly number[];
}

/**
 * `PosOrderline._isGiftCardOrEWalletLine` (static/src/js/pos_order_line.js:16-22):
 * an e-wallet line, or a product shown specially by the config.
 */
export function isGiftCardOrEWalletLine(
  line: FrontendLineInput,
  config: FrontendConfigInput,
): boolean {
  if (line.eWalletProgramId) return true;
  return (config.specialDisplayProductIds ?? []).includes(line.productTemplateId);
}

/**
 * `PosOrderline.showOldUnitPrice` (static/src/js/pos_order_line.js:5-15), the
 * JS twin of the Python receipt decision: manual price, not a reward, tip,
 * gift-card/e-wallet, event-ticket or discount line.
 */
export function showOldUnitPriceFrontend(
  line: FrontendLineInput,
  config: FrontendConfigInput,
): boolean {
  return (
    line.priceType === 'manual' &&
    !line.isRewardLine &&
    !line.isTipLine &&
    !isGiftCardOrEWalletLine(line, config) &&
    !line.eventTicketId &&
    (!config.modulePosDiscount || line.productId !== config.discountProductId)
  );
}
