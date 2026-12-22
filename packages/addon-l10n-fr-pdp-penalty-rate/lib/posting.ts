/**
 * The posting plan for late payment penalties: group moves by company and
 * semester, resolve one rate per group and snapshot it on the moves.
 */

import { isLatePaymentPenaltiesApplicable } from './applicability';
import { companyLatePaymentPenaltiesRates, type CompanyPenaltyRatesInput } from './company-rates';
import { semesterStart, type IsoDate } from './dates';
import { latePaymentPenaltyWarning } from './notes';
import { roundRate } from './numbers';

export type MoveId = number | string;

/** The move fields the penalty plan reads. */
export interface PenaltyMove {
  id: MoveId;
  companyId: string;
  /** `account.move.invoice_date`; a falsy value means today in Odoo. */
  invoiceDate?: Date | string | null;
  /** `account.move.state`. */
  state: string;
  /** `account.move.move_type`. */
  moveType: string;
  /** `company.l10n_fr_pdp_late_payment_penalties_applicable`. */
  companyApplicable: boolean;
}

/** Company settings the plan reads; semester starts are supplied per batch. */
export type CompanyPenaltySettings = Omit<CompanyPenaltyRatesInput, 'periodStarts'>;

export interface PenaltyPlanOptions {
  /** Injected clock for a missing invoice date, as `fields.Date.today()`. */
  today?: Date | string;
}

/** One company/semester group of moves and the snapshot rate it receives. */
export interface PenaltyAssignment {
  companyId: string;
  periodStart: IsoDate;
  moveIds: MoveId[];
  rate: number;
  /** Warning logged on each move when the automatic rate was unavailable. */
  warning: string | null;
}

/**
 * Plan the rate snapshot applied after posting.
 *
 * Mirrors `account.move._l10n_fr_pdp_set_late_payment_penalties_rate`
 * (`l10n_fr_pdp_penalty_rate/models/account_move.py:25-58`):
 *
 * - only applicable moves are considered
 *   (`_l10n_fr_pdp_is_late_payment_penalties_applicable`, lines 17-23);
 * - moves are grouped by `(company, semester start)` and each company's
 *   periods are resolved together, so one IAP request covers every semester
 *   in the batch;
 * - a group whose period has no resolved rate falls back to the company's
 *   manual rate and gets the warning message;
 * - every assigned rate is stored through the 2-decimal ORM field.
 *
 * The ORM hook `_post` (`account_move.py:60-63`), message logging and the
 * database writes are left to the caller.
 */
export function planLatePaymentPenalties(
  moves: readonly PenaltyMove[],
  settingsByCompany: Readonly<Record<string, CompanyPenaltySettings>>,
  options: PenaltyPlanOptions = {},
): PenaltyAssignment[] {
  const groups = new Map<string, { companyId: string; periodStart: IsoDate; moveIds: MoveId[] }>();
  const periodsByCompany = new Map<string, Set<IsoDate>>();

  for (const move of moves) {
    if (!isLatePaymentPenaltiesApplicable(move)) {
      continue;
    }
    const periodStart = semesterStart(move.invoiceDate, options.today);
    const key = `${move.companyId}\u0000${periodStart}`;
    let group = groups.get(key);
    if (!group) {
      group = { companyId: move.companyId, periodStart, moveIds: [] };
      groups.set(key, group);
    }
    group.moveIds.push(move.id);

    let periods = periodsByCompany.get(move.companyId);
    if (!periods) {
      periods = new Set();
      periodsByCompany.set(move.companyId, periods);
    }
    periods.add(periodStart);
  }

  const ratesByCompany = new Map<string, Record<IsoDate, number>>();
  for (const [companyId, periods] of periodsByCompany) {
    const settings = settingsByCompany[companyId];
    if (!settings) {
      throw new Error(`No late payment penalty settings for company ${companyId}`);
    }
    ratesByCompany.set(
      companyId,
      companyLatePaymentPenaltiesRates({
        ...settings,
        periodStarts: [...periods].sort(),
      }),
    );
  }

  const assignments: PenaltyAssignment[] = [];
  for (const group of groups.values()) {
    const settings = settingsByCompany[group.companyId];
    const rate = ratesByCompany.get(group.companyId)?.[group.periodStart];
    if (rate === undefined) {
      const fallbackRate = roundRate(settings.manualRate);
      assignments.push({
        ...group,
        rate: fallbackRate,
        warning: latePaymentPenaltyWarning(fallbackRate),
      });
    } else {
      assignments.push({ ...group, rate: roundRate(rate), warning: null });
    }
  }
  return assignments;
}
