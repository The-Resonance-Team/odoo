// Pure ports of the loyalty.card decisions of Odoo 20.
// Source: odoo-old/addons/loyalty/models/loyalty_card.py (pinned
// 67611077d3ee):
//   _generate_code                         :17-21
//   _compute_display_name                  :22-26
//   _check_expiration_date                 :59-66
//   _contrains_code                        :67-77
//   _check_single_loyalty_card_per_partner  :78-95
//   _inverse_points                        :107-121
//   _format_points                         :127-135
//   _compute_use_count                     :136-138
//   _search_points                         :139-155
//   _get_default_template                  :156-161
//   _get_mail_author                       :162-167
//   _send_points_reach_communication       :233-266 (milestone selection)
// Recordsets, searches and mail sending stay in the caller.

import { roundCurrency } from '@odoo/pkg-currency';
import { floatCompare, floatIsZero } from '@odoo/pkg-currency/float-round';

import type { Domain } from './domain';

/**
 * _generate_code (loyalty_card.py:17-21): `"044" + str(uuid4())[7:-18]`.
 * Odoo's uuid string is 36 characters, so the slice keeps the 11 characters
 * from index 7 to 17 inclusive.
 */
export function generateCode(uuid: string): string {
  return `044${uuid.slice(7, -18)}`;
}

/** _compute_display_name (loyalty_card.py:22-26). */
export function computeCardDisplayName(programName: string, code: string): string {
  return `${programName}: ${code}`;
}

/** _check_expiration_date (loyalty_card.py:59-66): ISO dates compare as strings. */
export function checkExpirationDate(expirationDate: string | null, today: string): string | null {
  if (expirationDate && expirationDate < today) {
    return 'The expiry date cannot be in the past. Please select a valid date.';
  }
  return null;
}

/**
 * _contrains_code (loyalty_card.py:67-77): a coupon may not share its code
 * with a with_code rule (active or not, as Odoo does not filter on active).
 */
export function checkCardCodeAgainstRules(
  cardCodes: readonly string[],
  withCodeRuleCodes: readonly string[],
): string | null {
  if (cardCodes.some((code) => withCodeRuleCodes.includes(code))) {
    return 'A trigger with the same code as one of your coupon already exists.';
  }
  return null;
}

/**
 * _check_single_loyalty_card_per_partner (loyalty_card.py:78-95): a partner
 * has at most one card per loyalty program. Odoo searches for any other card
 * with the same partner and program, so a duplicate in the given set fails.
 */
export function checkSingleLoyaltyCardPerPartner(
  cards: readonly {
    readonly id: bigint;
    readonly partnerId: bigint | null;
    readonly programId: bigint;
    readonly programType: string;
  }[],
): string | null {
  const seen = new Set<string>();
  for (const card of cards) {
    if (!card.partnerId || card.programType !== 'loyalty') {
      continue;
    }
    const key = `${card.partnerId}:${card.programId}`;
    if (seen.has(key)) {
      return 'A customer can only have one active loyalty card per program.';
    }
    seen.add(key);
  }
  return null;
}

/**
 * _inverse_points (loyalty_card.py:107-121): the difference between the
 * written balance and the one stored in history, when it is not zero at two
 * digits. Odoo then records it as one history movement per card.
 */
export function planPointsInverse(
  cards: readonly { readonly cardId: bigint; readonly points: number; readonly stored: number }[],
): { readonly cardId: bigint; readonly difference: number }[] {
  const differences: { cardId: bigint; difference: number }[] = [];
  for (const card of cards) {
    const difference = card.points - card.stored;
    if (!floatIsZero(difference, { precisionDigits: 2 })) {
      differences.push({ cardId: card.cardId, difference });
    }
  }
  return differences;
}

export interface PointsCurrency {
  readonly symbol: string;
  readonly position: 'before' | 'after';
  readonly decimalPlaces: number;
  readonly rounding: number;
}

export interface PointsFormatInput {
  readonly points: number;
  readonly pointName: string;
  readonly currency: PointsCurrency | null;
  /** Defaults to the en_US separators Odoo's `format_amount` uses there. */
  readonly groupingSeparator?: string;
  readonly decimalSeparator?: string;
}

// Odoo format_amount (odoo/tools/misc.py:1608-1628) uses the language's
// grouping and decimal separators and non-breaking spaces around the symbol;
// the minus sign gains a zero-width no-break space.
function formatCurrencyAmount(points: number, currency: PointsCurrency, input: PointsFormatInput) {
  const grouping = input.groupingSeparator ?? ',';
  const decimal = input.decimalSeparator ?? '.';
  const rounded = roundCurrency(points, currency.rounding);
  const fixed = Math.abs(rounded).toFixed(currency.decimalPlaces);
  const [integerPart, decimalPart] = fixed.split('.');
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, grouping);
  const amount = decimalPart === undefined ? grouped : `${grouped}${decimal}${decimalPart}`;
  const signed = rounded < 0 ? `-\u200b${amount}` : amount;
  return currency.position === 'before'
    ? `${currency.symbol}\u00a0${signed}`
    : `${signed}\u00a0${currency.symbol}`;
}

/**
 * _format_points (loyalty_card.py:127-135): when the point name is the
 * program currency symbol, the amount is formatted as that currency; an
 * integral amount prints as an integer, others with two decimals, both
 * followed by the point name.
 */
export function formatPoints(input: PointsFormatInput): string {
  const { points, pointName, currency } = input;
  if (currency && pointName === currency.symbol) {
    return formatCurrencyAmount(points, currency, input);
  }
  if (points === Math.trunc(points)) {
    return `${Math.trunc(points)} ${pointName || ''}`;
  }
  return `${points.toFixed(2)} ${pointName || ''}`;
}

/**
 * _search_points (loyalty_card.py:139-155): only `>` and `=` are supported.
 * `>` compares the raw balance, `=` compares it rounded at two digits. The
 * result is the `id in` domain Odoo returns; null is NotImplemented.
 */
export function searchPoints(input: {
  readonly operator: string;
  readonly value: number;
  readonly data: readonly {
    readonly cardId: bigint;
    readonly issued: number;
    readonly used: number;
  }[];
}): Domain | null {
  if (input.operator !== '>' && input.operator !== '=') {
    return null;
  }
  const value = Number(input.value);
  const matchingIds =
    input.operator === '>'
      ? input.data.filter((row) => row.issued - row.used > value).map((row) => row.cardId)
      : input.data
          .filter((row) => floatCompare(row.issued - row.used, value, { precisionDigits: 2 }) === 0)
          .map((row) => row.cardId);
  return [['id', 'in', matchingIds]];
}

/**
 * _get_default_template (loyalty_card.py:156-161): the first mail template of
 * the communication plans triggered at creation.
 */
export function getDefaultTemplate(
  communicationPlans: readonly {
    readonly trigger: string;
    readonly mailTemplateId: bigint | null;
  }[],
): bigint | null {
  for (const plan of communicationPlans) {
    if (plan.trigger === 'create' && plan.mailTemplateId) {
      return plan.mailTemplateId;
    }
  }
  return null;
}

/** _get_mail_author (loyalty_card.py:162-167): first of user, company, current company. */
export function getMailAuthor(input: {
  readonly userIsInternal: boolean;
  readonly userPartnerId: bigint | null;
  readonly companyPartnerId: bigint | null;
  readonly envCompanyPartnerId: bigint | null;
}): bigint | null {
  if (input.userIsInternal && input.userPartnerId) {
    return input.userPartnerId;
  }
  return input.companyPartnerId || input.envCompanyPartnerId;
}

/** _compute_use_count (loyalty_card.py:136-138): meant to be overridden. */
export function computeUseCount(): number {
  return 0;
}

/** _has_source_order (loyalty_card.py:172-174): meant to be overridden. */
export function hasSourceOrder(): boolean {
  return false;
}

export interface PointsReachMilestone {
  readonly points: number;
  readonly mailTemplateId: bigint;
}

/**
 * _send_points_reach_communication (loyalty_card.py:233-266), selection part:
 * milestones are tried highest first, and only the one crossed by a positive
 * change on a partner-owned coupon is sent.
 */
export function selectPointsReachMilestone(input: {
  readonly oldPoints: number;
  readonly newPoints: number;
  readonly hasPartner: boolean;
  readonly milestones: readonly PointsReachMilestone[];
}): PointsReachMilestone | null {
  if (input.milestones.length === 0 || !input.hasPartner || input.oldPoints >= input.newPoints) {
    return null;
  }
  const sorted = [...input.milestones].sort((a, b) => b.points - a.points);
  for (const milestone of sorted) {
    if (input.oldPoints < milestone.points && milestone.points <= input.newPoints) {
      return milestone;
    }
  }
  return null;
}
