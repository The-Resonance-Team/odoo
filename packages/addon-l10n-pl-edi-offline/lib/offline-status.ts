// The Offline24 status values shared by the ported decisions.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py:30-33
import { OFFLINE_STATUSES } from './constants';

/** True for the two l10n_pl_edi_status values added by the offline addon. */
export function isOfflineStatus(status: string | null | undefined): boolean {
  return (OFFLINE_STATUSES as readonly string[]).includes(status ?? '');
}
