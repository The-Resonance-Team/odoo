// Pure helpers of the public interaction and the website builder option.
// Sources: odoo-old/addons/website_crm_partner_assign/static/src/
//   interactions/crm_partner_assign.js  dynamicContent and handlers
//   website_builder/website_crm_partner_assign_option.js  onWillStart
// The DOM, ORM service calls, navigation, luxon date math and the service
// registry stay in the browser.

/**
 * The opportunity title input (crm_partner_assign.js:22): the contact name
 * only fills an empty title.
 */
export function computeOpportunityTitle(contactName: string, currentValue: string): string {
  return contactName && !currentValue.trim() ? `${contactName}'s Opportunity` : '';
}

/**
 * The state select visibility (crm_partner_assign.js:24-28): the state is
 * shown only for the selected country. Odoo compares the string attribute
 * with the numeric id using the loose `!=`; the numeric coercion models it.
 */
export function computeStateVisibility(
  countryAttribute: string | null,
  countryId: number,
): 'none' | 'block' {
  if (countryAttribute === null) {
    return 'none';
  }
  return Number(countryAttribute) === countryId ? 'block' : 'none';
}

/** The interested form error style (crm_partner_assign.js:29-33). */
export function computeInterestedErrorDisplay(confirmationFailed: boolean): 'block' | '' {
  return confirmationFailed ? 'block' : '';
}

/**
 * The interested confirmation guard (crm_partner_assign.js:139-146): both a
 * comment and the contacted checkbox are required before the ORM call.
 */
export function canConfirmInterestedPartner(comment: string, contacted: boolean): boolean {
  return Boolean(comment && contacted);
}

export interface DateLike {
  readonly isValid: boolean;
  readonly year: number;
}

/**
 * `checkAndParseDate` (crm_partner_assign.js:105-112): an invalid date or one
 * before 1900 becomes false, otherwise the serialized date is sent. The
 * locale parsing and serialization are caller-supplied.
 */
export function checkAndParseDate<DateValue extends DateLike>(
  value: string,
  parseDate: (value: string) => DateValue,
  serializeDate: (date: DateValue) => string,
): string | false {
  const date = parseDate(value);
  if (!date.isValid || date.year < 1900) {
    return false;
  }
  return serializeDate(date);
}

export interface NextActivityInput {
  readonly activitySummary: string | null;
  readonly delayCount: number | null;
  readonly delayUnit: string | null;
}

export interface NextActivityDecision {
  /** The summary copied into the form when the activity type has one. */
  readonly summary?: string;
  /** The delay to add to now; the date math itself is luxon's. */
  readonly delay?: { readonly unit: string; readonly count: number };
}

/**
 * `onNextActivityChange` (crm_partner_assign.js:152-162): the selected
 * activity type may fill the summary field and set a next activity date from
 * its delay.
 */
export function decideNextActivity(input: NextActivityInput): NextActivityDecision {
  const decision: { summary?: string; delay?: { unit: string; count: number } } = {};
  if (input.activitySummary) {
    decision.summary = input.activitySummary;
  }
  if (input.delayCount !== null && input.delayUnit !== null) {
    decision.delay = { unit: input.delayUnit, count: input.delayCount };
  }
  return decision;
}

/**
 * The website builder option state
 * (website_crm_partner_assign_option.js:17-19): the Google Maps API key is
 * truthy. Fetching it through the service is the caller's.
 */
export function hasGoogleMapsApiKey(apiKey: string | false | null | undefined): boolean {
  return Boolean(apiKey);
}
