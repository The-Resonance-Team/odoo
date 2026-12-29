// Pure ports of snailmail_account/res.partner and portal labels.
// Source: odoo-old/addons/snailmail_account/models/res_partner.py:7-12,
//         controllers/portal.py:10-18 (Odoo 20 @ 67611077d3ee).

/** account_move_send / portal: the snailmail sending method key. */
export const SNAILMAIL_SENDING_METHOD = 'snailmail' as const;

/** res.partner selection label and portal invoice_sending_methods value. */
export const SNAILMAIL_SENDING_LABEL = 'by Post' as const;

/**
 * res.partner `invoice_sending_method` selection_add (:9-11): the snailmail
 * option added to the selection. The caller merges it into the base selection.
 */
export function getSnailmailSendingMethodSelection(): readonly [
  typeof SNAILMAIL_SENDING_METHOD,
  typeof SNAILMAIL_SENDING_LABEL,
] {
  return [SNAILMAIL_SENDING_METHOD, SNAILMAIL_SENDING_LABEL];
}

/**
 * portal._prepare_my_account_rendering_values (:14-17): the snailmail entry
 * added to `invoice_sending_methods`. The caller merges it into the dict.
 */
export function getPortalInvoiceSendingMethods(): Readonly<
  Record<typeof SNAILMAIL_SENDING_METHOD, typeof SNAILMAIL_SENDING_LABEL>
> {
  return { [SNAILMAIL_SENDING_METHOD]: SNAILMAIL_SENDING_LABEL };
}
