// Pure ports of the product_expiry extensions of stock.lot.
// Source: odoo-old/addons/product_expiry/models/production_lot.py (pinned
// 67611077d3ee):
//   _compute_display_name         :24-39
//   _compute_product_expiry_alert :41-48
//   _compute_expiration_date      :50-56
//   _compute_dates                :58-79
//   _alert_date_exceeded          :81-107
// The ORM searches, activity scheduling and writes stay in the caller.

import type { VariantId } from '@odoo/addon-product';

import { addDays, addSeconds, compareOdooDateTimes, diffSeconds, type OdooDateTime } from './dates';

export interface LotDisplayNameInput {
  /** The `formatted_display_name` context key. */
  readonly formattedDisplayName: boolean;
  readonly useExpirationDate: boolean;
  readonly name: string;
  readonly expirationDate: OdooDateTime | null;
  readonly alertDate: OdooDateTime | null;
  readonly now: OdooDateTime;
}

/**
 * `_compute_display_name` (:24-39): with the `formatted_display_name` context,
 * an expirable lot that has an expiration date is named with an expiry marker:
 * `--Expired--` once the expiration is reached, otherwise
 * `--Expire on DATE--` once the alert date is reached.
 *
 * Returns null when Odoo delegates to the base compute: the context is off, or
 * the lot is not expirable or has no expiration date.
 */
export function computeLotDisplayName(input: LotDisplayNameInput): string | null {
  if (!input.formattedDisplayName || !input.useExpirationDate || !input.expirationDate) {
    return null;
  }
  if (compareOdooDateTimes(input.now, input.expirationDate) >= 0) {
    return `${input.name}\t--Expired--`;
  }
  if (input.alertDate && compareOdooDateTimes(input.now, input.alertDate) >= 0) {
    return `${input.name}\t--Expire on ${input.expirationDate}--`;
  }
  return input.name;
}

/**
 * `_compute_product_expiry_alert` (:41-48): the alert flag is set when the
 * expiration date is reached; a lot without an expiration date never alerts.
 */
export function computeProductExpiryAlert(
  expirationDate: OdooDateTime | null,
  now: OdooDateTime,
): boolean {
  if (!expirationDate) return false;
  return compareOdooDateTimes(expirationDate, now) <= 0;
}

export interface ExpirationDateInput {
  readonly productUseExpirationDate: boolean;
  readonly expirationDate: OdooDateTime | null;
  readonly expirationTime: number;
  readonly now: OdooDateTime;
}

/**
 * `_compute_expiration_date` (:50-56): the compute clears every lot first and
 * then gives an expirable product's lot without an expiration date
 * `now + expiration_time` days.
 *
 * The leading clear is an ORM cache assignment; the port keeps the value the
 * following `not lot.expiration_date` guard is written to protect and returns
 * null for a non-expirable product.
 */
export function computeExpirationDate(input: ExpirationDateInput): OdooDateTime | null {
  if (!input.productUseExpirationDate) return null;
  if (input.expirationDate) return input.expirationDate;
  return addDays(input.now, input.expirationTime);
}

export interface LotDatesInput {
  readonly productUseExpirationDate: boolean;
  readonly expirationDate: OdooDateTime | null;
  readonly product: VariantId;
  /** lot._origin.product_id; null for an unsaved record. */
  readonly originProduct: VariantId | null;
  readonly useDate: OdooDateTime | null;
  readonly removalDate: OdooDateTime | null;
  readonly alertDate: OdooDateTime | null;
  /** lot._origin values; null when unset or for an unsaved record. */
  readonly originExpirationDate: OdooDateTime | null;
  readonly originUseDate: OdooDateTime | null;
  readonly originRemovalDate: OdooDateTime | null;
  readonly originAlertDate: OdooDateTime | null;
  /** product.template use_time, removal_time and alert_time, in days. */
  readonly templateUseTime: number;
  readonly templateRemovalTime: number;
  readonly templateAlertTime: number;
}

export interface LotDates {
  readonly useDate: OdooDateTime | null;
  readonly removalDate: OdooDateTime | null;
  readonly alertDate: OdooDateTime | null;
}

/**
 * `_compute_dates` (:58-79) for the best-before, removal and alert dates:
 *
 * - a product that does not use expiration dates clears all three;
 * - with an expiration date, a changed product, a lot with none of the three
 *   dates set, or a lot whose origin had no expiration date gets each date as
 *   the expiration minus the template delay;
 * - otherwise a changed expiration date shifts the origin dates by the same
 *   delta, keeping an unset date unset.
 *
 * When no branch applies the current values are kept, like an Odoo compute
 * that leaves a field untouched.
 */
export function computeLotDates(input: LotDatesInput): LotDates {
  if (!input.productUseExpirationDate) {
    return { useDate: null, removalDate: null, alertDate: null };
  }
  if (input.expirationDate) {
    const productChanged =
      input.originProduct === null || input.originProduct.id !== input.product.id;
    if (
      productChanged ||
      (!input.useDate && !input.removalDate && !input.alertDate) ||
      !input.originExpirationDate
    ) {
      return {
        useDate: addDays(input.expirationDate, -input.templateUseTime),
        removalDate: addDays(input.expirationDate, -input.templateRemovalTime),
        alertDate: addDays(input.expirationDate, -input.templateAlertTime),
      };
    }
    const delta = diffSeconds(input.originExpirationDate, input.expirationDate);
    return {
      useDate: input.originUseDate ? addSeconds(input.originUseDate, delta) : null,
      removalDate: input.originRemovalDate ? addSeconds(input.originRemovalDate, delta) : null,
      alertDate: input.originAlertDate ? addSeconds(input.originAlertDate, delta) : null,
    };
  }
  return {
    useDate: input.useDate,
    removalDate: input.removalDate,
    alertDate: input.alertDate,
  };
}

export interface AlertLot {
  readonly id: bigint;
  readonly alertDate: OdooDateTime | null;
  readonly reminded: boolean;
  /** product_id.with_company(company_id).responsible_id. */
  readonly companyResponsibleId: bigint | null;
  /** product_id.responsible_id. */
  readonly productResponsibleId: bigint | null;
}

export interface AlertQuant {
  readonly lotId: bigint;
  readonly quantity: number;
  /** location_id.usage. */
  readonly locationUsage: string;
}

export interface AlertActivity {
  readonly lotId: bigint;
  readonly userId: bigint;
  readonly note: string;
  readonly summary: string;
}

export interface AlertDateExceededPlan {
  readonly activities: readonly AlertActivity[];
  readonly remindedLotIds: readonly bigint[];
}

export const ALERT_ACTIVITY_NOTE = 'The alert date has been reached for this lot/serial number';
export const ALERT_ACTIVITY_SUMMARY = 'Alert Date Reached';

/**
 * `_alert_date_exceeded` (:81-107) as a plan. The lots whose alert date is
 * reached and that were not reminded yet, in search order, are kept only when
 * an internal quant has positive stock; each gets a to-do activity for the
 * product's company responsible, else its responsible, else the superuser, and
 * is then marked reminded.
 *
 * `today` is a Date; the domain compares it with the stored Datetime, which
 * Odoo converts to midnight 'YYYY-MM-DD 00:00:00'.
 */
export function planAlertDateExceeded(input: {
  readonly lots: readonly AlertLot[];
  readonly quants: readonly AlertQuant[];
  readonly today: string;
  readonly superuserId: bigint;
}): AlertDateExceededPlan {
  const todayStart = `${input.today} 00:00:00`;
  const alertLots = input.lots.filter(
    (lot) =>
      lot.alertDate !== null &&
      compareOdooDateTimes(lot.alertDate, todayStart) <= 0 &&
      !lot.reminded,
  );
  const alertLotIds = new Set(alertLots.map((lot) => lot.id));
  const lotById = new Map(alertLots.map((lot) => [lot.id, lot]));
  const stockedLotIds: bigint[] = [];
  const seen = new Set<bigint>();
  for (const quant of input.quants) {
    if (quant.quantity > 0 && quant.locationUsage === 'internal' && alertLotIds.has(quant.lotId)) {
      if (!seen.has(quant.lotId)) {
        seen.add(quant.lotId);
        stockedLotIds.push(quant.lotId);
      }
    }
  }
  const activities: AlertActivity[] = [];
  for (const lotId of stockedLotIds) {
    const lot = lotById.get(lotId);
    if (!lot) continue;
    activities.push({
      lotId,
      userId: lot.companyResponsibleId ?? lot.productResponsibleId ?? input.superuserId,
      note: ALERT_ACTIVITY_NOTE,
      summary: ALERT_ACTIVITY_SUMMARY,
    });
  }
  return { activities, remindedLotIds: stockedLotIds };
}
