/**
 * Phone number cleanup shared by the ECPay payloads and their validators.
 *
 * l10n_tw_edi_ecpay/models/account_move.py:381-411 `_reformat_phone_number`.
 * A leading `+` and everything up to the first space are dropped and replaced
 * by `0` (so `+886 123 456 789` becomes `0123456789`); then every character
 * that is not a digit or `+` is removed. The `+` is kept on purpose: the
 * caller's `re.fullmatch(r'[\d]+')` validation is what rejects it.
 */
export function reformatPhoneNumber(phone: string): string {
  let cleanedNumber = phone;
  if (phone.startsWith('+')) {
    if (phone.includes(' ')) {
      // Python's split(' ', 1): split at the first space only, keeping the rest.
      cleanedNumber = '0' + phone.slice(phone.indexOf(' ') + 1);
    } else {
      cleanedNumber = '0' + phone.slice(1);
    }
  }
  return cleanedNumber.replace(/[^\d+]/g, '');
}
