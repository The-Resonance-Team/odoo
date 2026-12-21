// payment.transaction status message for Click & Collect
// (website_sale_collect/models/payment_transaction.py).

/** The order and provider facts read by `_get_status_message` (payment_transaction.py:12-30). */
export interface OnSiteStatusMessageInput {
  readonly orderWebsiteId: number | null;
  readonly providerCustomMode: string | false;
  readonly commitmentDate: Date | null;
  readonly orderDate: Date;
}

/** The status message override; the caller renders and translates it. */
export interface OnSiteStatusMessage {
  readonly code: 'ready-on';
  /** UTC calendar date of the commitment date, as YYYY-MM-DD. */
  readonly commitmentDate: string;
}

const utcDate = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * `_get_status_message` (payment_transaction.py:12-30): for an on-site
 * provider on a website order whose commitment date is on another day than
 * the order date, the message says the order will be ready on that date.
 * Otherwise the super message is kept (`null`). The formatted date and the
 * translated markup are the caller's.
 */
export function getOnSiteStatusMessage(
  input: OnSiteStatusMessageInput,
): OnSiteStatusMessage | null {
  if (
    input.orderWebsiteId == null ||
    input.providerCustomMode !== 'on_site' ||
    input.commitmentDate == null ||
    utcDate(input.commitmentDate) === utcDate(input.orderDate)
  ) {
    return null;
  }
  return { code: 'ready-on', commitmentDate: utcDate(input.commitmentDate) };
}
