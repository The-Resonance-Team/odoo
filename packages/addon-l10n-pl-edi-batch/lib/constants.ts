// Constants of the KSeF batch download, ported from Odoo 20's
// l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   STATES (:19-25)
//   KSEF_FIRST_DAY (:28)
//   KSEF_IN_PROGRESS, KSEF_READY, KSEF_AFTER_HWM, ODOO_ERROR (:31-34)
//   CRON_REQUEST_TODAY .. CRON_IMPORT (:36-40)
//   MAX_RETRIES (:45), IMPORT_SECONDS (:48), KSEF_WINDOW (:51)
//   HISTORIC_REQUEST_DELAY, TODAY_REQUEST_DELAY (:54-55)

/** The l10n_pl_edi_batch.download state selection, in Odoo's order (batch_download.py:19-25). */
export const BATCH_STATES = ['requested', 'downloading', 'downloaded', 'done', 'failed'] as const;

export type BatchState = (typeof BATCH_STATES)[number];

/** The kind selection values (batch_download.py:97-101). */
export const BATCH_KINDS = ['today', 'historic'] as const;

export type BatchKind = (typeof BATCH_KINDS)[number];

/** The day KSeF became mandatory: the historic download goes back to it (batch_download.py:28). */
export const KSEF_FIRST_DAY = new Date(Date.UTC(2026, 0, 31));

/** KSeF export status codes (batch_download.py:31-34). */
export const KSEF_IN_PROGRESS = 100;
export const KSEF_READY = 200;
export const KSEF_AFTER_HWM = 420;
export const ODOO_ERROR = 999;

/** The cron external ids the decisions trigger (batch_download.py:36-40). */
export const CRON_XMLIDS = {
  requestToday: 'l10n_pl_edi_batch.ir_cron_request_today',
  requestHistoric: 'l10n_pl_edi_batch.ir_cron_request_historic',
  checkStatus: 'l10n_pl_edi_batch.ir_cron_check_status',
  download: 'l10n_pl_edi_batch.ir_cron_download',
  import: 'l10n_pl_edi_batch.ir_cron_import',
} as const;

/** Status checks and downloads tried before a batch fails (batch_download.py:45). */
export const MAX_RETRIES = 9;

/** Time budget of one import run, in seconds (batch_download.py:48). */
export const IMPORT_SECONDS = 60;

/** Days in each historic window (batch_download.py:51). */
export const KSEF_WINDOW = 7;

/** Pause before running a cron again, in milliseconds (batch_download.py:54-55). */
export const HISTORIC_REQUEST_DELAY_MS = 5 * 60 * 1000;
export const TODAY_REQUEST_DELAY_MS = 15 * 60 * 1000;

/** Days a finished batch is kept before the autovacuum deletes it (batch_download.py:208-215). */
export const GC_BATCH_AGE_DAYS = 30;

/** The description Odoo writes when a download fails for good (batch_download.py:578-581). */
export const ODOO_ERROR_DESCRIPTION = 'Odoo Error';
