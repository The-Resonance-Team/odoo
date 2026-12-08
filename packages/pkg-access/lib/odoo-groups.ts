import type { Capability } from './capabilities';

/** The four Odoo accounting groups named by ADR 0016. */
export type OdooAccountingGroup =
  | 'group_account_invoice'
  | 'group_account_readonly'
  | 'group_account_user'
  | 'group_account_manager';

/**
 * ADR 0016's Odoo group table as data: the capabilities each group grants.
 *
 * Odoo's groups imply one another (account_security.xml), and this table keeps
 * each group's own grant exactly as the ADR states it (`adds` for the higher
 * groups). A caller resolving a user's groups unions the rows of the group and
 * of every group it implies; the table is data so that resolution can change
 * without touching decision code.
 */
export const ODOO_ACCOUNTING_GROUP_CAPABILITIES: Readonly<
  Record<OdooAccountingGroup, readonly Capability[]>
> = {
  group_account_invoice: ['accounting.createInvoice', 'accounting.registerPayment'],
  group_account_readonly: ['accounting.readLedger'],
  group_account_user: ['accounting.postEntry'],
  group_account_manager: [
    'accounting.reverseEntry',
    'accounting.resetToDraft',
    'accounting.lockDates',
    'accounting.manageSettings',
  ],
};
