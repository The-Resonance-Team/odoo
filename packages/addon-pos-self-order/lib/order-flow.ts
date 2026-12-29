// Pure pos.order business decisions shared by the controller and model:
// signed partner tokens, floating names, preset validation, safe order creation
// result, payment notification fields and self-order send-to-preparation rule.
// Sources: odoo-old/addons/pos_self_order/models/pos_order.py:59-117,231-330,369-389;
// controllers/orders.py:81-101.

/** `_get_signed_self_partner_id` (pos_order.py:373-375). */
export function signedSelfPartnerId(partnerId: number, token: string): string {
  return `${partnerId}-${token}`;
}

/** Python `hmac.compare_digest`/odoo.tools.consteq on strings. */
export function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    diff |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return diff === 0;
}

/**
 * `_get_self_partner_from_token` parsing and signature check (:377-389).
 * The HMAC secret and Odoo serialization are caller-supplied via `tokenForPartner`;
 * the caller then verifies the partner exists.
 */
export function resolveSignedSelfPartnerId(
  signedPartner: unknown,
  tokenForPartner: (partnerId: number) => string,
): number | null {
  if (typeof signedPartner !== 'string' || !signedPartner.includes('-')) return null;
  const hyphen = signedPartner.indexOf('-');
  const rawId = signedPartner.slice(0, hyphen);
  const token = signedPartner.slice(hyphen + 1);
  const trimmed = rawId.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const partnerId = Number(trimmed);
  if (!Number.isSafeInteger(partnerId)) return null;
  if (!constantTimeEqual(token, tokenForPartner(partnerId))) return null;
  return partnerId;
}

/** `_send_self_order_receipt` eligibility (pos_order.py:59-66). */
export function shouldSendSelfOrderReceipt(input: {
  readonly state: string;
  readonly email: string | false | null | undefined;
  readonly presetMailTemplateId: number | false | null | undefined;
}): boolean {
  return (
    ['paid', 'done'].includes(input.state) &&
    Boolean(input.email) &&
    Boolean(input.presetMailTemplateId)
  );
}

/** `action_send_self_order_receipt` attachment decision (pos_order.py:82-85). */
export function shouldAttachSelfOrderReceipt(input: {
  readonly state: string;
  readonly ticketImage: unknown;
}): boolean {
  return ['paid', 'done'].includes(input.state) && Boolean(input.ticketImage);
}

/** `_send_payment_result` order fields (:98-108), verified by test_partner_validation. */
export function filterPaymentResultOrderFields(fields: readonly string[]): string[] {
  return fields.filter((field) => field !== 'partner_id');
}

/** `_should_send_to_preparation` (pos_order.py:87-96). */
export function shouldSendToPreparation(input: {
  readonly payAfter: string;
  readonly source: string;
  readonly hasValidSelfPaymentMethod: boolean;
  readonly baseShouldSend: boolean;
}): boolean {
  if (input.payAfter !== 'each' && input.source === 'mobile') return true;
  return !input.hasValidSelfPaymentMethod || input.baseShouldSend;
}

/** `_get_self_order_floating_name` (pos_order.py:231-241). */
export function getSelfOrderFloatingName(input: {
  readonly deviceType: string;
  readonly tableStandNumber?: string | number | false | null;
  readonly trackingNumber: string | number;
  readonly hasTable: boolean;
  readonly floatingOrderName?: string | false | null;
  readonly serviceMode: string;
  readonly tableNumber?: string | number;
}): string {
  if (input.deviceType === 'kiosk') {
    return input.tableStandNumber
      ? `Table tracker ${input.tableStandNumber}`
      : `Kiosk Order ${input.trackingNumber}`;
  }
  if (!input.hasTable && input.floatingOrderName) return input.floatingOrderName;
  if (!input.hasTable) return `Self-Order ${input.trackingNumber}`;
  if (input.serviceMode === 'dynamic_qr') {
    return `T ${input.tableNumber} - ${input.trackingNumber}`;
  }
  return `Self-Order T ${input.tableNumber}`;
}

/** `_check_pos_order` preset validation (pos_order.py:245-257). */
export function validateSelfOrderPreset(input: {
  readonly usePresets: boolean;
  readonly hasPreset: boolean;
  readonly presetAvailableInSelf?: boolean;
  readonly isDefaultPreset?: boolean;
  readonly presetAvailableInConfig?: boolean;
}): string | null {
  if (!input.hasPreset && input.usePresets) return 'Invalid preset';
  if (input.hasPreset && !input.presetAvailableInSelf && !input.isDefaultPreset) {
    return 'Preset is not available in self-ordering';
  }
  if (input.hasPreset && !input.presetAvailableInConfig) {
    return 'Preset is not available in this configuration';
  }
  return null;
}

/** `_check_pos_order` fiscal position/pricelist choice (pos_order.py:270-271). */
export function resolveSelfOrderPricingSource(input: {
  readonly hasPreset: boolean;
  readonly presetFiscalPositionId?: number | false | null;
  readonly presetPricelistId?: number | false | null;
  readonly configDefaultFiscalPositionId?: number | false | null;
  readonly configPricelistId?: number | false | null;
}): { readonly fiscalPositionId: number | false; readonly pricelistId: number | false } {
  return {
    fiscalPositionId:
      (input.hasPreset ? input.presetFiscalPositionId : input.configDefaultFiscalPositionId) ||
      false,
    pricelistId: (input.hasPreset ? input.presetPricelistId : input.configPricelistId) || false,
  };
}

/** `source` in `_check_pos_order` (pos_order.py:303). */
export function orderSourceForDevice(deviceType: string): 'kiosk' | 'mobile' {
  return deviceType === 'kiosk' ? 'kiosk' : 'mobile';
}

/** `_check_pos_order` result construction (pos_order.py:286-330). */
export function buildSelfOrderCheckResult(input: {
  readonly order: Readonly<Record<string, unknown>>;
  readonly deviceType: string;
  readonly companyId: number;
  readonly sessionId: number;
  readonly pricelistId: number | false;
  readonly fiscalPositionId: number | false;
  readonly presetId: number | false;
  readonly partner: {
    readonly id: number;
    readonly email?: string | false | null;
    readonly phone?: string | false | null;
  } | null;
  readonly floatingOrderName: string | false | null;
  readonly lines: readonly unknown[];
  readonly paymentLines: readonly unknown[];
  readonly dateOrder: string;
  readonly mode: string;
  readonly serviceMode: string;
  readonly payAfter: string;
  readonly table: { readonly id: number } | null;
}): Record<string, unknown> {
  const order = input.order;
  const result: Record<string, unknown> = {
    id: order.id,
    customer_count: order.customer_count,
    date_order: input.dateOrder,
    amount_difference: order.amount_difference,
    amount_tax: order.amount_tax,
    amount_total: order.amount_total,
    amount_paid: order.amount_paid,
    amount_return: order.amount_return,
    company_id: input.companyId,
    pricelist_id: input.pricelistId || false,
    partner_id: input.partner ? input.partner.id : false,
    sequence_number: order.sequence_number,
    session_id: input.sessionId,
    fiscal_position_id: input.fiscalPositionId || false,
    preset_id: input.presetId || false,
    preset_time: order.preset_time,
    source: orderSourceForDevice(input.deviceType),
    email: input.partner ? input.partner.email : order.email,
    mobile: input.partner ? input.partner.phone : order.mobile,
    state: 'draft',
    floating_order_name: input.floatingOrderName,
    general_customer_note: order.general_customer_note,
    nb_print: order.nb_print,
    to_invoice: order.to_invoice,
    is_tipped: order.is_tipped,
    tip_amount: order.tip_amount,
    ticket_code: order.ticket_code,
    uuid: order.uuid,
    has_deleted_line: order.has_deleted_line,
    lines: [...input.lines],
    payment_ids: [...input.paymentLines],
    relations_uuid_mapping: order.relations_uuid_mapping ?? {},
  };
  if (input.mode === 'kiosk') {
    result.table_stand_number = order.table_stand_number;
  }
  if (input.table && input.serviceMode === 'table') {
    result.table_stand_number = order.table_stand_number;
    result.self_ordering_table_id = input.table.id;
    if (input.payAfter === 'meal') result.table_id = input.table.id;
  }
  return result;
}

/** `generateReturnValues` mode-specific stripping/inclusion (orders.py:81-101). */
export function returnValuesModeAdjustments(mode: string): {
  readonly omitEmailMobile: boolean;
  readonly includePaymentMethod: boolean;
} {
  return {
    omitEmailMobile: mode !== 'kiosk',
    includePaymentMethod: mode === 'mobile',
  };
}

/** Controller `process_order` negative line rejection (orders.py:62-67). */
export function hasNegativeSubtotalLine(
  lines: readonly { readonly price_subtotal_incl: number }[],
): boolean {
  return lines.some((line) => line.price_subtotal_incl < 0);
}

/** `_get_order_prices` (orders.py:376-379). */
export function getOrderPrices(
  lines: readonly { readonly price_subtotal: number; readonly price_subtotal_incl: number }[],
): { readonly amountTotal: number; readonly amountUntaxed: number } {
  return {
    amountTotal: lines.reduce((sum, line) => sum + line.price_subtotal_incl, 0),
    amountUntaxed: lines.reduce((sum, line) => sum + line.price_subtotal, 0),
  };
}
