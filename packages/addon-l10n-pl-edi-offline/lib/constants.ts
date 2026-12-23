// Fixed values of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   OFFLINE_BATCH_SIZE (:24), the status selection (:30-33), the queue order
//   (:411), the retry delays (:424, :450, :454, :461) and the blocking Latarnia
//   statuses (:420); data/ir_cron_data.xml for the cron xmlid;
//   tools/ksef_latarnia_service.py (:9-15, :34-43) for the Latarnia endpoint.

/** The l10n_pl_edi_status values added by the offline addon (account_move.py:30-33). */
export const OFFLINE_STATUSES = ['offline_pending', 'offline_failed'] as const;
export type OfflineStatus = (typeof OFFLINE_STATUSES)[number];

/** OFFLINE_BATCH_SIZE (account_move.py:24): invoices submitted per company and cron run. */
export const OFFLINE_BATCH_SIZE = 10;

/** The queue order (account_move.py:411): earliest deadline first, then invoice date and id. */
export const OFFLINE_QUEUE_ORDER = 'l10n_pl_edi_offline_deadline ASC, invoice_date, id';

/** data/ir_cron_data.xml: the cron that submits the Offline24 queue. */
export const OFFLINE_CRON_XMLID = 'l10n_pl_edi_offline.cron_l10n_pl_edi_send_offline';

/** l10n_pl_edi's status-check cron, triggered after a submission (account_move.py:403). */
export const KSEF_STATUS_CRON_XMLID = 'l10n_pl_edi.cron_auto_checks_the_polish_invoice_status';

/** account_move.py:454: a failed submission is retried in one hour. */
export const FAILURE_RETRY_MS = 60 * 60 * 1000;

/** account_move.py:461: a company's next batch runs ten minutes after a successful one. */
export const NEXT_BATCH_DELAY_MS = 10 * 60 * 1000;

/** account_move.py:424: an outage without an end announcement is rechecked in 20 minutes. */
export const LATARNIA_RECHECK_MS = 20 * 60 * 1000;

/** account_move.py:450: KSeF's default rate-limit delay when Retry-After is absent. */
export const DEFAULT_RATE_LIMIT_SECONDS = 3600;

/** The Latarnia statuses that pause the queue (account_move.py:420). */
export const LATARNIA_BLOCKING_STATUSES = ['MAINTENANCE', 'FAILURE', 'TOTAL_FAILURE'] as const;

/** The 'l10n_pl_edi_ksef.mode' value stubbed as available (ksef_latarnia_service.py:13-15). */
export const LATARNIA_TEST_MODE = 'test';

/** The Latarnia API host (ksef_latarnia_service.py:16); the HTTP calls are out of scope. */
export const LATARNIA_API_URL = 'https://api-latarnia.ksef.mf.gov.pl';
