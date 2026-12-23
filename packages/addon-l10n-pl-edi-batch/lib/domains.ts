// Search domains of the KSeF batch download, ported from Odoo 20's
// l10n_pl_edi_batch/models/batch_download.py and account_move.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _search_kind (:147-151), _search_state (:179-183)
//   _gc_batch_downloads (:207-215)
//   _get_company_batches (:226-228)
//   _run_for_all_companies (:250-291), the company search
//   _get_today_in_progress (:297-303)
//   _cron_request_historic (:346-353), the pending companies
//   _cron_import (:440-554), the bill searches
// and odoo-old/addons/l10n_pl_edi_batch/models/account_move.py:9-36.
//
// A domain is Odoo's list of (field, operator, value) leaves. The ORM that
// evaluates it is out of scope: the builders return plain arrays.

import {
  GC_BATCH_AGE_DAYS,
  KSEF_FIRST_DAY,
  TODAY_REQUEST_DELAY_MS,
  type BatchState,
} from './constants';
import { IN_PROGRESS_STATES } from './state';

export type DomainLeaf = readonly [string, string, unknown];
export type Domain = readonly DomainLeaf[];

const MS_PER_DAY = 86_400_000;

/** _search_kind / _search_state (batch_download.py:147-151, 179-183). */
export function inSearchDomain(operator: string, matchedIds: readonly number[]): Domain | null {
  if (operator === 'in') {
    return [['id', 'in', matchedIds]];
  }
  if (operator === 'not in') {
    // Odoo's search method returns NotImplemented for 'not in'; the ORM
    // evaluates the negation of the 'in' branch (test_state_field searches
    // ('state', 'not in', ...) and finds the complement).
    return [['id', 'not in', matchedIds]];
  }
  return null;
}

/** _get_company_batches (batch_download.py:226-228). */
export function companyBatchesDomain(companyId: number, state: BatchState): Domain {
  return [
    ['company_id', '=', companyId],
    ['state', '=', state],
  ];
}

/** _get_today_in_progress (batch_download.py:297-303). */
export function todayInProgressDomain(companyId: number): Domain {
  return [
    ['company_id', '=', companyId],
    ['kind', '=', 'today'],
    ['state', 'in', [...IN_PROGRESS_STATES]],
  ];
}

/** account_move.py:28-32: the recent request cooldown. */
export function recentlyRequestedDomain(companyId: number, now: Date): Domain {
  return [
    ['company_id', '=', companyId],
    ['date_to', '>', new Date(now.getTime() - TODAY_REQUEST_DELAY_MS)],
  ];
}

/** _cron_request_historic (batch_download.py:349-353): companies with a historic batch in progress. */
export function pendingHistoricDomain(): Domain {
  return [
    ['kind', '=', 'historic'],
    ['state', 'in', [...IN_PROGRESS_STATES]],
  ];
}

/** _cron_request_historic (batch_download.py:380-383): the companies to walk. */
export function historicCompaniesDomain(pendingCompanyIds: readonly number[]): Domain {
  return [
    ['id', 'not in', [...pendingCompanyIds]],
    ['l10n_pl_edi_batch_historic_date', '>=', KSEF_FIRST_DAY],
  ];
}

/** _run_for_all_companies (batch_download.py:264-267): companies with a KSeF token. */
export function companiesToDownloadDomain(companyDomain: Domain = []): Domain {
  return [['l10n_pl_edi_access_token', '!=', false], ...companyDomain];
}

/** _gc_batch_downloads (batch_download.py:211-214). */
export function gcBatchesDomain(now: Date): Domain {
  return [
    ['write_date', '<', new Date(now.getTime() - GC_BATCH_AGE_DAYS * MS_PER_DAY)],
    ['state', 'in', ['done', 'failed']],
  ];
}

/** _cron_import (batch_download.py:477-483): bills already imported. */
export function importedBillNumbersDomain(numbers: readonly string[], companyId: number): Domain {
  return [
    ['l10n_pl_edi_number', 'in', [...numbers]],
    ['company_id', '=', companyId],
    ['move_type', '=', 'in_invoice'],
    ['l10n_pl_edi_status', 'not in', ['fetch_ready', 'fetch_failed']],
  ];
}

/** _cron_import (batch_download.py:486-490): bills left half-fetched by the single download. */
export function halfFetchedBillsDomain(numbers: readonly string[], companyId: number): Domain {
  return [
    ['l10n_pl_edi_number', 'in', [...numbers]],
    ['company_id', '=', companyId],
    ['move_type', '=', 'in_invoice'],
  ];
}
