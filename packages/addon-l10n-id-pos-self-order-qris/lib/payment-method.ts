/**
 * `pos.payment.method` extensions
 * (odoo-old/addons/l10n_id_pos_self_order_qris/models/pos_payment_method.py:22-47
 * and static/src/payment/payment_qris.js:9-14).
 *
 * The pure field lists, predicates and domain builders are ported. The ORM
 * field definition, data loading and domain evaluation stay in the ledger.
 */
import { KIOSK_QR_ACTIONS } from './constants';
import type { PosDomain } from './domain';

/** The two `pos.payment.method` fields the kiosk QRIS decisions read. */
export interface KioskPaymentMethod {
  readonly paymentMethodType: string | null | undefined;
  readonly qrCodeMethod: string | null | undefined;
}

/**
 * `_is_kiosk_qris` (pos_payment_method.py:22-24) and `isKioskQris`
 * (payment_qris.js:9-14): a bank QR code paid through the Indonesian QRIS
 * method. `ensure_one` and the optional chaining are record-level concerns;
 * a missing method answers false.
 */
export function isKioskQris(paymentMethod: KioskPaymentMethod | null | undefined): boolean {
  return (
    paymentMethod?.paymentMethodType === 'bank_qr_code' && paymentMethod?.qrCodeMethod === 'id_qr'
  );
}

/**
 * `_load_pos_data_fields` (pos_payment_method.py:26-28): the base field list
 * with `qr_code_method` appended, in Odoo order.
 */
export function posDataFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'qr_code_method'];
}

/**
 * `_allowed_actions_in_self_order` (pos_payment_method.py:136-141): the base
 * actions with the two kiosk QRIS actions appended, in Odoo order.
 */
export function allowedSelfOrderActions(baseActions: readonly string[]): readonly string[] {
  return [...baseActions, ...KIOSK_QR_ACTIONS];
}

export interface SelfOrderPaymentDomainInput {
  /** The domain `super()._load_pos_self_data_domain(data)` returned. */
  readonly baseDomain: PosDomain;
  /** `data['pos.config'].self_ordering_mode`. */
  readonly selfOrderingMode: string | null | undefined;
  /** `data['pos.config'].payment_method_ids.ids`. */
  readonly paymentMethodIds: readonly number[];
}

/**
 * `_load_pos_self_data_domain` (pos_payment_method.py:30-47): outside kiosk
 * mode the base domain is returned untouched; in kiosk mode the QRIS methods
 * of the config are OR-ed in, because a `bank_qr_code` method has no
 * `payment_provider` and the base cash-or-provider domain leaves it out.
 */
export function selfOrderPaymentDomain(input: SelfOrderPaymentDomainInput): PosDomain {
  if (input.selfOrderingMode !== 'kiosk') {
    return input.baseDomain;
  }
  return {
    type: 'or',
    children: [
      {
        type: 'and',
        children: [
          { type: 'leaf', field: 'id', operator: 'in', value: input.paymentMethodIds },
          {
            type: 'leaf',
            field: 'payment_method_type',
            operator: '=',
            value: 'bank_qr_code',
          },
          { type: 'leaf', field: 'qr_code_method', operator: '=', value: 'id_qr' },
        ],
      },
      input.baseDomain,
    ],
  };
}
