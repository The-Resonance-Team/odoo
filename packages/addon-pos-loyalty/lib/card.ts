// Pure ports of the pos_loyalty extensions of loyalty.card in Odoo 20.
// Source: odoo-old/addons/pos_loyalty/models/loyalty_card.py (pinned
// 67611077d3ee):
//   _has_source_order   :27-28
//   _is_new_receipt_coupon :30-40
//   get_card_status     :50-64
//   _get_or_create_pos_card :66-94
// and the card expiry of static/src/app/models/loyalty_card.js:9-17.
// Searches, reads and creates stay in the caller.

import type { Ref } from './common';
import { isPaymentProgramType } from './common';

/**
 * isExpired (loyalty_card.js:9-17): no expiration date means no expiry;
 * otherwise the card expires after the end of its expiration day, which is
 * equivalent to comparing its ISO date with today's date.
 */
export function isCardExpired(expirationDate: string | null, today: string): boolean {
  if (!expirationDate) {
    return false;
  }
  return expirationDate < today;
}

/**
 * _has_source_order (loyalty_card.py:27-28): the base decision or a POS order
 * source.
 */
export function hasSourceOrder(sourcePosOrderId: Ref, baseHasSourceOrder = false): boolean {
  return baseHasSourceOrder || sourcePosOrderId !== null;
}

/**
 * _is_new_receipt_coupon (loyalty_card.py:30-40): a coupon issued by one of
 * the given orders, for a future order, and not a gift card or eWallet, is
 * printed with a barcode on the receipt.
 */
export function isNewReceiptCoupon(input: {
  readonly sourcePosOrderId: Ref;
  readonly orderIds: readonly bigint[];
  readonly appliesOn: string;
  readonly programType: string;
}): boolean {
  return (
    input.sourcePosOrderId !== null &&
    input.orderIds.includes(input.sourcePosOrderId) &&
    input.appliesOn === 'future' &&
    !isPaymentProgramType(input.programType)
  );
}

/** The card values get_card_status reads. */
export interface CardStatusCard {
  readonly programId: Ref;
  readonly programType: string;
  readonly expirationDate: string | null;
  readonly points: number;
  readonly partnerId: Ref;
  /** loyalty.history order ids of the card, 0 when the history has no order. */
  readonly historyOrderIds: readonly bigint[];
  readonly hasSourceOrder: boolean;
}

export interface CardStatus {
  /** Whether the code is usable (or unknown): the POS accepts it. */
  readonly status: boolean;
  /** Whether the card's program belongs to the config. */
  readonly inConfig: boolean;
  readonly hasSourceOrder: boolean;
}

/**
 * get_card_status (loyalty_card.py:50-64): a card is a valid gift card when
 * its program is in the config, it is unexpired with points left, it is a
 * gift card without a customer and no order ever moved it; an unknown code
 * still reports a positive status (it may be a pending coupon) while a known
 * card outside the config reports nothing.
 */
export function getCardStatus(input: {
  readonly card: CardStatusCard | null;
  readonly configProgramIds: readonly bigint[];
  readonly today: string;
}): CardStatus {
  const card = input.card;
  const inConfig =
    card !== null && card.programId !== null && input.configProgramIds.includes(card.programId);
  let isValidGiftCard = false;
  if (card && inConfig) {
    isValidGiftCard =
      (!card.expirationDate || card.expirationDate >= input.today) && card.points > 0;
    isValidGiftCard =
      isValidGiftCard && card.programType === 'gift_card' && card.partnerId === null;
    isValidGiftCard =
      isValidGiftCard && card.historyOrderIds.filter((orderId) => orderId !== 0n).length === 0;
  }
  return {
    status: isValidGiftCard || card === null,
    inConfig,
    hasSourceOrder: inConfig && card !== null ? card.hasSourceOrder : false,
  };
}

/**
 * _get_or_create_pos_card (loyalty_card.py:66-94): a nominative program
 * requires a customer and reuses the customer's card, any program reuses a
 * card with the given code, and otherwise the card is created with the
 * program, customer, zero points, the given or program's end date and the
 * optional code and source order.
 */
export type PosCardPlan =
  | { readonly kind: 'existing'; readonly cardId: bigint }
  | { readonly kind: 'create'; readonly values: Readonly<Record<string, unknown>> }
  | { readonly kind: 'error'; readonly message: string };

export function planGetOrCreatePosCard(input: {
  readonly program: {
    readonly id: bigint;
    readonly isNominative: boolean;
    readonly name: string;
    readonly dateTo: string | null;
  };
  readonly partnerId: Ref;
  readonly code: string | null;
  readonly expirationDate: string | null;
  readonly sourceOrderId: Ref;
  readonly existingCardIdByProgramPartner: Ref;
  readonly existingCardIdByCode: Ref;
}): PosCardPlan {
  if (input.program.isNominative) {
    if (input.partnerId === null) {
      return {
        kind: 'error',
        message: `A customer is required to create a ${input.program.name} card.`,
      };
    }
    if (input.existingCardIdByProgramPartner !== null) {
      return { kind: 'existing', cardId: input.existingCardIdByProgramPartner };
    }
  } else if (input.code && input.existingCardIdByCode !== null) {
    return { kind: 'existing', cardId: input.existingCardIdByCode };
  }
  const values: Record<string, unknown> = {
    program_id: input.program.id,
    partner_id: input.partnerId,
    points: 0,
    expiration_date: input.expirationDate || input.program.dateTo || false,
  };
  if (input.code) {
    values.code = input.code;
  }
  if (input.sourceOrderId !== null) {
    values.source_pos_order_id = input.sourceOrderId;
  }
  return { kind: 'create', values };
}
