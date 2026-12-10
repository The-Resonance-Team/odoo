// Pure port of mail.activity phone computes.
// Sources:
//   mail_activity.py:194-204  _compute_phone
//   mail_activity.py:206-229  _get_phone_numbers_by_activity
//   mail_activity.py:231-233  _get_phone_number_from_record
// The related record and its recipient partner are ORM lookups; the caller
// supplies their phone values.

export interface PhoneInput {
  /** `activity.id`; a saved record has a truthy id. */
  readonly id: number | null;
  readonly resModel: string | null;
  readonly resId: number | null;
  /** `activity_category`, related to activity_type_id.category. */
  readonly activityCategory: string | null;
  /** Phone of the related record, from the model's `phone` field. */
  readonly recordPhone?: string | null;
  /** Phone of the first `_mail_get_partners` recipient, when one exists. */
  readonly recipientPhone?: string | null;
  /** True when the related record was cascade-deleted (MissingError). */
  readonly recordMissing?: boolean;
}

/**
 * `_compute_phone` (mail_activity.py:194-204) over
 * `_get_phone_numbers_by_activity` (:206-229): only saved phonecall activities
 * attached to a document get a phone, taken from the record and falling back
 * to its first recipient partner. A missing record yields no phone.
 */
export function computePhone(input: PhoneInput): string | null {
  const isCall =
    Boolean(input.id) &&
    Boolean(input.resModel) &&
    Boolean(input.resId) &&
    input.activityCategory === 'phonecall';
  if (!isCall || input.recordMissing) {
    return null;
  }
  return input.recordPhone || input.recipientPhone || null;
}
