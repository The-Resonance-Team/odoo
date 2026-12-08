// Pure port of Odoo 20 mrp.production._compute_components_availability.
// Source: odoo-old/addons/mrp/models/mrp_production.py:412-441.
//
// The compute reads stock.move.forecast_availability and
// forecast_expected_date, already-computed move values, and uom.uom.compare.
// The labels ("Available", "Not Available", "Exp %s") are not ported; the
// caller renders them from the returned state and forecast date.

import { compareProductUnit } from '@odoo/addon-uom';

export type ComponentsAvailabilityState = 'available' | 'expected' | 'late' | 'unavailable' | null;

export interface ComponentAvailabilityMove {
  /** move.product_id is set. */
  readonly hasProduct: boolean;
  /** move.state. */
  readonly state: string;
  /** move.forecast_availability, in the product UoM. */
  readonly forecastAvailability: number;
  /** move.product_qty, in the product UoM. */
  readonly productQty: number;
  /** move.forecast_expected_date, or null. */
  readonly forecastExpectedDate: Date | null;
}

export interface ComponentsAvailabilityInput {
  /** production.state. */
  readonly state: string;
  /** production.date_start, or null. */
  readonly dateStart: Date | null;
  /** production.move_raw_ids. */
  readonly moves: readonly ComponentAvailabilityMove[];
  /** decimal.precision('Product Unit'), used by uom.uom.compare. */
  readonly uomDigits: number;
}

export interface ComponentsAvailabilityResult {
  /** Odoo's components_availability_state; null for its False. */
  readonly state: ComponentsAvailabilityState;
  /** The latest forecast expected date among the raw moves, or null. */
  readonly forecastDate: Date | null;
}

/**
 * _compute_components_availability (mrp_production.py:412-441): a draft,
 * cancelled or done production has no component status. Any other production
 * is unavailable when a raw move's forecast availability is below its demand
 * (zero for a draft move, compared at the Product Unit precision), otherwise
 * available - expected or late when a forecast date exists, depending on
 * whether it is after date_start. A forecast date without a start date keeps
 * the state available, like Odoo leaving the state at its initial value.
 */
export function computeComponentsAvailability(
  input: ComponentsAvailabilityInput,
): ComponentsAvailabilityResult {
  if (input.state === 'cancel' || input.state === 'done' || input.state === 'draft') {
    return { state: null, forecastDate: null };
  }

  const isShort = input.moves.some(
    (move) =>
      move.hasProduct &&
      compareProductUnit(
        move.forecastAvailability,
        move.state === 'draft' ? 0 : move.productQty,
        input.uomDigits,
      ) === -1,
  );
  if (isShort) return { state: 'unavailable', forecastDate: null };

  const times = input.moves
    .map((move) => move.forecastExpectedDate)
    .filter((date): date is Date => date !== null)
    .map((date) => date.getTime());
  if (times.length === 0) return { state: 'available', forecastDate: null };

  const forecastDate = new Date(Math.max(...times));
  if (!input.dateStart) return { state: 'available', forecastDate };
  const state: ComponentsAvailabilityState =
    forecastDate.getTime() > input.dateStart.getTime() ? 'late' : 'expected';
  return { state, forecastDate };
}
