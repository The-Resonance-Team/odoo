// Token expiry arithmetic from addons/payment_razorpay/models/
// payment_transaction.py:149-152 (Odoo 20 @ 67611077d3ee):
// `time.mktime((datetime.today() + relativedelta(years=10)).timetuple())`.

/**
 * The epoch seconds of `now` plus 10 years, as mktime of a naive local
 * datetime: relativedelta clamps a Feb 29 to Feb 28, and milliseconds are
 * dropped by timetuple().
 */
export function tokenExpireAt(now: Date): number {
  const year = now.getFullYear() + 10;
  const month = now.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const expiry = new Date(
    year,
    month,
    Math.min(now.getDate(), lastDayOfMonth),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  );
  return Math.floor(expiry.getTime() / 1000);
}
