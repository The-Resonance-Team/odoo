// Pure ports of the phone behavior added to mail.activity and
// mail.activity.mixin.
// Sources: odoo-old/addons/phone_validation/models
//   mail_activity.py
//     _get_phone_number_from_record :9-14
//   mail_activity_mixin.py
//     _activity_schedule_postprocess :9-25
// Recordsets, partners, access checks and writes stay in the caller.

/**
 * `_get_phone_number_from_record` (mail_activity.py:9-14): the formatted
 * number wins, then the first non-empty number field.
 */
export function getPhoneNumberFromRecord(input: {
  readonly phoneFormatted: string | null;
  readonly numberFields: readonly string[];
  readonly values: Readonly<Record<string, string | null>>;
}): string | null {
  if (input.phoneFormatted) {
    return input.phoneFormatted;
  }
  for (const fieldName of input.numberFields) {
    const phone = input.values[fieldName];
    if (phone) {
      return phone;
    }
  }
  return null;
}

export interface SchedulePhonePartner {
  readonly id: number;
  readonly hasWriteAccess: boolean;
  readonly phone: string | null;
}

export interface SchedulePhonePair {
  readonly recordId: number;
  readonly activityCategory: string | null;
  readonly activityPhone: string | null;
  /** `_mail_get_partners()[record.id]`. */
  readonly partners: readonly SchedulePhonePartner[];
}

export interface SchedulePhoneAssignment {
  readonly recordId: number;
  readonly partnerId: number;
  readonly phone: string;
}

/**
 * `_activity_schedule_postprocess` (mail_activity_mixin.py:9-25): only
 * phonecall activities with a phone are considered, and the phone fills a
 * single writable partner that has none.
 */
export function planActivitySchedulePhone(
  pairs: readonly SchedulePhonePair[],
): SchedulePhoneAssignment[] {
  const assignments: SchedulePhoneAssignment[] = [];
  for (const pair of pairs) {
    if (pair.activityCategory !== 'phonecall' || !pair.activityPhone) {
      continue;
    }
    if (pair.partners.length !== 1) {
      continue;
    }
    const partner = pair.partners[0];
    if (!partner.hasWriteAccess || partner.phone) {
      continue;
    }
    assignments.push({
      recordId: pair.recordId,
      partnerId: partner.id,
      phone: pair.activityPhone,
    });
  }
  return assignments;
}
