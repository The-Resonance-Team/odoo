/**
 * SII journal dashboard decisions.
 *
 * Port of l10n_es_edi_sii/models/account_journal.py:6-80.
 */
import { addDays, formatSiiDate, siiDateParts } from './dates';
import type { SiiDateLike, SiiTaxAgency } from './types';

/** An Odoo domain: tuples, or the `Domain.TRUE` string. */
export type SiiDomain = (readonly [string, string, unknown])[];

export interface SiiJournal {
  readonly id: number;
  readonly type: string;
  readonly countryCode?: string | null;
  readonly companyId: number;
  readonly companyTaxAgency?: SiiTaxAgency | null;
}

/** `sii_journals` filter of `_compute_l10n_es_sii_pending_count`. */
export function isSiiJournal(journal: SiiJournal): boolean {
  return (
    (journal.type === 'sale' || journal.type === 'purchase') &&
    journal.countryCode === 'ES' &&
    Boolean(journal.companyTaxAgency)
  );
}

/** `_check_company_domain` (odoo/orm/models.py:3339-3349): ids plus False. */
export function companyDomain(companyIds: readonly number[]): SiiDomain {
  if (companyIds.length === 0) return [['company_id', '=', false]];
  return [['company_id', 'in', [...companyIds, false]]];
}

export interface SiiPendingDomainInput {
  readonly journalIds: readonly number[];
  readonly companyIds: readonly number[];
  /** `fields.Date.context_today(..., tz='Europe/Madrid')`. */
  readonly today: SiiDateLike;
}

/**
 * `_get_l10n_es_sii_pending_domain`: posted invoices of the last 10 days
 * still to send or cancel. The date value is an ISO date string.
 */
export function siiPendingDomain(input: SiiPendingDomainInput): SiiDomain {
  return [
    ...companyDomain(input.companyIds),
    ['journal_id', 'in', [...input.journalIds]],
    ['date', '>=', addDays(input.today, -10)],
    ['state', '=', 'posted'],
    ['move_type', '!=', 'entry'],
    ['l10n_es_edi_sii_state', 'in', ['to_send', 'to_cancel']],
  ];
}

/**
 * The urgency cutoff `(datetime.now(Europe/Madrid) - 36h).date()`. The caller
 * supplies Madrid wall-clock time; the 36 hours are subtracted without DST
 * handling (Odoo uses ZoneInfo).
 */
export function siiUrgencyDate(nowMadrid: SiiDateLike): string {
  const { year, month, day } = siiDateParts(nowMadrid);
  const time =
    typeof nowMadrid === 'string'
      ? /^\d{4}-\d{2}-\d{2}[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(nowMadrid)
      : null;
  const hours = typeof nowMadrid === 'string' ? Number(time?.[1] ?? 0) : nowMadrid.getUTCHours();
  const minutes =
    typeof nowMadrid === 'string' ? Number(time?.[2] ?? 0) : nowMadrid.getUTCMinutes();
  const seconds =
    typeof nowMadrid === 'string' ? Number(time?.[3] ?? 0) : nowMadrid.getUTCSeconds();
  const shifted = new Date(
    Date.UTC(year, month - 1, day, hours, minutes, seconds) - 36 * 60 * 60 * 1000,
  );
  return shifted.toISOString().slice(0, 10);
}

export type SiiKanbanState = 'urgent' | 'error' | null;

/** `date_min <= urgency_date` wins over an error count; null means no badge. */
export function siiKanbanState(
  errorCount: number,
  dateMin: SiiDateLike | null | undefined,
  urgencyDate: SiiDateLike,
): SiiKanbanState {
  const min = dateMin ? siiDateParts(dateMin) : null;
  const urgency = siiDateParts(urgencyDate);
  const minIso = min
    ? `${min.year}-${String(min.month).padStart(2, '0')}-${String(min.day).padStart(2, '0')}`
    : null;
  const urgencyIso = `${urgency.year}-${String(urgency.month).padStart(2, '0')}-${String(urgency.day).padStart(2, '0')}`;
  if (minIso !== null && minIso <= urgencyIso) return 'urgent';
  if (errorCount > 0) return 'error';
  return null;
}

/** `_fill_sale_purchase_dashboard_data`: the kanban state color. */
export function siiStateColor(state: SiiKanbanState): 'danger' | 'warning' | 'muted' {
  if (state === 'urgent') return 'danger';
  if (state === 'error') return 'warning';
  return 'muted';
}

/** `action_l10n_es_sii_open_pending`. */
export function siiOpenPendingAction(domain: SiiDomain): {
  type: 'ir.actions.act_window';
  name: string;
  res_model: 'account.move';
  view_mode: 'list,form';
  domain: SiiDomain;
  context: { create: false };
} {
  return {
    type: 'ir.actions.act_window',
    name: 'To Send to SII',
    res_model: 'account.move',
    view_mode: 'list,form',
    domain,
    context: { create: false },
  };
}

/** The dashboard data entry of one sale/purchase journal. */
export function siiDashboardData(
  pendingCount: number,
  kanbanState: SiiKanbanState,
): {
  l10n_es_sii_pending_count: number;
  l10n_es_sii_kanban_state: SiiKanbanState;
  l10n_es_sii_state_color: string;
} {
  return {
    l10n_es_sii_pending_count: pendingCount,
    l10n_es_sii_kanban_state: kanbanState,
    l10n_es_sii_state_color: siiStateColor(kanbanState),
  };
}

/** Formats a date the way the SII payload does; re-exported for dashboard consumers. */
export const dashboardDateLabel = formatSiiDate;
