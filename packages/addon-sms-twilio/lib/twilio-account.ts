// Pure ports of the Twilio SMS account wizard decisions.
// Source: odoo-old/addons/sms_twilio/wizard/sms_twilio_account_manage.py
// (pinned 67611077d3ee):
//   action_reload_numbers :23-72 (response and import decisions)
//   action_send_test      :74-100 (notification decision)
// The HTTP calls, the country record search, unlink/create and the SMS sending
// stay in the caller.

import { getRegionData, type PhoneNumberProvider } from '@odoo/addon-phone-validation';

import { buildDisplayNotification, type ClientNotificationAction } from './actions';
import { getTwilioSmsErrorMessage } from './sms-api';

/** One entry of the Twilio IncomingPhoneNumbers response. */
export interface TwilioIncomingPhoneNumber {
  readonly phone_number?: string | null;
}

export interface TwilioNumbersJson {
  readonly message?: string | null;
  readonly incoming_phone_numbers?: readonly TwilioIncomingPhoneNumber[];
}

/** The Twilio numbers HTTP response reduced to what the decision needs. */
export interface TwilioIncomingNumbersResponse {
  readonly ok: boolean;
  readonly json: TwilioNumbersJson;
}

export type TwilioReloadPlan =
  | { readonly kind: 'notification'; readonly notification: ClientNotificationAction }
  | { readonly kind: 'import'; readonly phoneNumbers: readonly string[] };

/**
 * `action_reload_numbers` response decisions (wizard:26-45): a request error
 * notifies "An error occurred while fetching the numbers.", a non-ok response
 * notifies "Error: <message>", and a successful one yields the numbers to
 * import. Entries without a phone number are skipped (the source would pass
 * None on).
 */
export function planTwilioReload(response: TwilioIncomingNumbersResponse | null): TwilioReloadPlan {
  if (response === null) {
    return {
      kind: 'notification',
      notification: buildDisplayNotification(
        'danger',
        'An error occurred while fetching the numbers.',
      ),
    };
  }
  if (!response.ok) {
    return {
      kind: 'notification',
      notification: buildDisplayNotification('danger', `Error: ${response.json.message ?? ''}`),
    };
  }
  const phoneNumbers = (response.json.incoming_phone_numbers ?? [])
    .map((entry) => entry.phone_number)
    .filter((number): number is string => Boolean(number));
  return { kind: 'import', phoneNumbers };
}

/** A Twilio number to create, with its resolved country code. */
export interface TwilioNumberToCreate {
  readonly number: string;
  readonly countryCode: string;
}

export interface TwilioNumberImportPlan {
  /** The source unlinks every current number before importing. */
  readonly unlinkAll: true;
  readonly toCreate: readonly TwilioNumberToCreate[];
}

/**
 * `action_reload_numbers` import loop (wizard:47-62): the existing numbers are
 * unlinked first, so they never block a create; only a duplicate inside the
 * response (same number and country code) is skipped. The country code is
 * phone_get_country_code_for_number, i.e. the region code of the parsed number
 * ('' when it cannot be parsed). The country record resolution and the creates
 * stay in the caller.
 */
export function planTwilioNumberImport<Parsed>(
  incomingNumbers: readonly string[],
  phoneProvider: PhoneNumberProvider<Parsed>,
): TwilioNumberImportPlan {
  const seen = new Set<string>();
  const toCreate: TwilioNumberToCreate[] = [];
  for (const number of incomingNumbers) {
    const countryCode = getRegionData(number, phoneProvider).code;
    const key = JSON.stringify([number, countryCode]);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    toCreate.push({ number, countryCode });
  }
  return { unlinkAll: true, toCreate };
}

/** `action_send_test` (:75-76): the test number is required. */
export const TEST_SMS_NUMBER_REQUIRED =
  'Please set the number to which you want to send a test SMS.';

export function assertTestSmsNumber(
  testNumber: string | null | undefined,
): asserts testNumber is string {
  if (!testNumber) {
    throw new Error(TEST_SMS_NUMBER_REQUIRED);
  }
}

export interface TestSmsNotificationInput {
  /** sms.sms.failure_type after the send, null on success. */
  readonly failureType: string | null;
  /** get_twilio_from_number(...).display_name, a string when a number exists. */
  readonly fromNumberDisplayName: string;
  /** The sms.sms failure_type selection label, when the caller resolved it. */
  readonly failureTypeLabel?: string | null;
}

/**
 * `action_send_test` notification (wizard:85-100): success says which number
 * sent the SMS; a known failure prints "<label>: <reason>" with the Twilio
 * error message falling back to the label; 'unknown' prints "Error: unknown".
 * The notification is a danger one on any failure.
 */
export function planTestSmsNotification(input: TestSmsNotificationInput): ClientNotificationAction {
  if (!input.failureType) {
    return buildDisplayNotification(
      'success',
      `The SMS has been sent from ${input.fromNumberDisplayName}`,
    );
  }
  if (input.failureType !== 'unknown') {
    const label = input.failureTypeLabel || input.failureType;
    const reason = getTwilioSmsErrorMessage(input.failureType) ?? label;
    return buildDisplayNotification('danger', `${label}: ${reason}`);
  }
  return buildDisplayNotification('danger', `Error: ${input.failureType}`);
}
