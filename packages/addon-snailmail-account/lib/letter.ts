// Pure ports of snailmail_account/account.move.send letter decisions.
// Source: odoo-old/addons/snailmail_account/models/account_move_send.py
// (Odoo 20 @ 67611077d3ee). ORM, recordsets, env and the snailmail print/send
// service stay in the caller: these functions decide applicability, values and
// which moves produce a letter.

import { SNAILMAIL_SENDING_METHOD } from './constants';

export interface SnailmailLetterValues {
  readonly partnerId: bigint;
  readonly model: 'account.move';
  readonly resId: bigint;
  readonly companyId: bigint;
  readonly reportTemplateId: bigint;
}

/**
 * _prepare_snailmail_letter_values (:34-42): the snailmail.letter values for
 * a move. The report template id is the caller's resolved
 * `ir.actions.report` id.
 */
export function prepareSnailmailLetterValues(input: {
  readonly partnerId: bigint;
  readonly moveId: bigint;
  readonly companyId: bigint;
  readonly reportTemplateId: bigint;
}): SnailmailLetterValues {
  return {
    partnerId: input.partnerId,
    model: 'account.move',
    resId: input.moveId,
    companyId: input.companyId,
    reportTemplateId: input.reportTemplateId,
  };
}

/**
 * _is_applicable_to_move (:47-52): snailmail applicability is the partner
 * address validity. Returns a boolean for snailmail, or null when the method
 * is not snailmail so the caller delegates to super().
 */
export function isSnailmailApplicable(method: string, hasValidAddress: boolean): boolean | null {
  if (method !== SNAILMAIL_SENDING_METHOD) {
    return null;
  }
  return hasValidAddress;
}

export interface SnailmailSendMove {
  readonly id: bigint;
  readonly partnerId: bigint;
  readonly companyId: bigint;
  readonly reportTemplateId: bigint;
  /** 'snailmail' is present in this move's sending_methods. */
  readonly hasSnailmailSending: boolean;
  /** snailmail.letter._is_valid_address(move.partner_id). */
  readonly hasValidAddress: boolean;
  /** move_data author_user_id; falsy falls back to the current user. */
  readonly authorUserId: bigint | null;
}

export interface SnailmailLetterPlan {
  readonly userId: bigint;
  readonly values: SnailmailLetterValues;
}

/**
 * The selection and payload of _hook_if_success (:54-71): moves that request
 * snailmail and have a valid address produce a letter whose user is the move
 * author or the current user. The caller creates the letters and prints them
 * with `immediate=False`.
 */
export function planSnailmailLetters(
  moves: readonly SnailmailSendMove[],
  currentUserId: bigint,
): SnailmailLetterPlan[] {
  return moves
    .filter(
      (move) =>
        move.hasSnailmailSending &&
        isSnailmailApplicable(SNAILMAIL_SENDING_METHOD, move.hasValidAddress) === true,
    )
    .map((move) => ({
      userId: move.authorUserId ?? currentUserId,
      values: prepareSnailmailLetterValues({
        partnerId: move.partnerId,
        moveId: move.id,
        companyId: move.companyId,
        reportTemplateId: move.reportTemplateId,
      }),
    }));
}
