// Pure ports of the mail.thread.phone mixin.
// Source: odoo-old/addons/phone_validation/models/mail_thread_phone.py
//   PHONE_REGEX_PATTERN                 :10
//   _phone_get_phone_mobile_search_fields :54-66
//   _search_phone_mobile_search         :92-146
//   _compute_phone_sanitized           :148-157
//   _compute_phone_formatted           :159-162
//   _compute_blacklisted               :164-180
//   _search_phone_sanitized_blacklisted :182-204
//   _assert_phone_field                :206-210
//   _phone_get_sanitize_triggers       :212-220
// SQL execution, indexes, DML, access rights and the UI action stay in the
// caller; the search functions return the shape of the decision.

import { type CountryPhoneInfo, type PhoneNumberProvider, formatPhoneForDisplay } from './format';

/** `[s\\./\(\)\-]`: whitespace, backslash, dot, slash, parentheses, hyphen. */
const PHONE_REGEX_PATTERN = /[\s\\./()-]/g;

/** Remove the characters Odoo strips before comparing phone numbers. */
export function stripPhoneFormatting(value: string): string {
  return value.replace(PHONE_REGEX_PATTERN, '');
}

/**
 * `_phone_get_phone_mobile_search_fields` (mail_thread_phone.py:54-66):
 * stored number fields plus `phone_sanitized`.
 */
export function getPhoneMobileSearchFields(
  numberFields: readonly string[],
  storedFields: ReadonlySet<string>,
): string[] {
  const phoneFields = numberFields.filter((fname) => storedFields.has(fname));
  phoneFields.push('phone_sanitized');
  return phoneFields;
}

export type PhoneMobileSearchPlan =
  | { readonly kind: 'or'; readonly plans: readonly PhoneMobileSearchPlan[] }
  | { readonly kind: 'not-implemented' }
  | { readonly kind: 'true' }
  | { readonly kind: 'error'; readonly code: 'missing-fields' | 'min-length' }
  | {
      readonly kind: 'empty-fields';
      readonly fields: readonly string[];
      readonly negate: boolean;
    }
  | {
      readonly kind: 'sql';
      readonly fields: readonly string[];
      readonly sqlOperator: '=' | 'LIKE' | 'ILIKE';
      readonly terms: readonly string[];
    };

export interface PhoneMobileSearchInput {
  readonly operator: string;
  readonly value: string | boolean | readonly string[] | null;
  readonly phoneFields: readonly string[];
  readonly minLength?: number;
}

const NEGATIVE_OPERATORS = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

/**
 * `_search_phone_mobile_search` (mail_thread_phone.py:92-146): the sanitized
 * value is matched against the phone fields with a regexp-replace SQL
 * expression. The plan keeps Odoo's branches; the caller builds the domain or
 * SQL from it.
 */
export function planPhoneMobileSearch(input: PhoneMobileSearchInput): PhoneMobileSearchPlan {
  const { operator, phoneFields, minLength = 0 } = input;
  let value = input.value;

  if (operator === 'in') {
    const values = Array.isArray(value) ? value : [];
    return {
      kind: 'or',
      plans: values.map((item) => planPhoneMobileSearch({ ...input, operator: '=', value: item })),
    };
  }
  if (NEGATIVE_OPERATORS.has(operator)) {
    return { kind: 'not-implemented' };
  }
  if (typeof value === 'string') {
    value = value.trim();
  }
  if (phoneFields.length === 0) {
    return { kind: 'error', code: 'missing-fields' };
  }

  // search if phone/mobile is set or not
  if ((value === true || !value) && operator === '=') {
    return { kind: 'empty-fields', fields: phoneFields, negate: Boolean(value) };
  }
  if (!value) {
    return { kind: 'true' };
  }
  if (minLength && typeof value === 'string' && value.length < minLength) {
    return { kind: 'error', code: 'min-length' };
  }

  let sqlOperator: '=' | 'LIKE' | 'ILIKE';
  if (operator === '=') {
    sqlOperator = '=';
  } else if (operator === 'like' || operator === '=like') {
    sqlOperator = 'LIKE';
  } else if (operator === 'ilike' || operator === '=ilike') {
    sqlOperator = 'ILIKE';
  } else {
    return { kind: 'not-implemented' };
  }

  const text = String(value);
  if (text.startsWith('+') || text.startsWith('00')) {
    // searching on +32485112233 should also find 0032485112233 (and vice versa)
    const term = stripPhoneFormatting(text.slice(text.startsWith('+') ? 1 : 2));
    const suffix = operator === '=' ? '' : '%';
    return {
      kind: 'sql',
      fields: phoneFields,
      sqlOperator,
      terms: [`00${term}${suffix}`, `+${term}${suffix}`],
    };
  }
  const stripped = stripPhoneFormatting(text);
  const term = operator === '=' ? stripped : `%${stripped}%`;
  return { kind: 'sql', fields: phoneFields, sqlOperator, terms: [term] };
}

/**
 * `_compute_phone_sanitized` (mail_thread_phone.py:148-157): the first
 * formattable number field wins. Odoo leaves the value unbound with no number
 * field; the port returns null.
 */
export function computePhoneSanitized(
  numberFields: readonly string[],
  formattedByField: Readonly<Record<string, string | null>>,
): string | null {
  let sanitized: string | null = null;
  for (const fname of numberFields) {
    sanitized = formattedByField[fname] ?? null;
    if (sanitized) {
      break;
    }
  }
  return sanitized;
}

/**
 * `_compute_phone_formatted` (mail_thread_phone.py:159-162): the
 * INTERNATIONAL display of the sanitized number.
 */
export function computePhoneFormatted<Parsed>(
  phoneSanitized: string | null,
  country: CountryPhoneInfo | null,
  provider: PhoneNumberProvider<Parsed>,
): string | null {
  return formatPhoneForDisplay(phoneSanitized, country, provider);
}

export interface BlacklistedInput {
  readonly phoneSanitized: string | null;
  /** Numbers of the active phone.blacklist entries. */
  readonly blacklist: ReadonlySet<string>;
  readonly numberFields: readonly string[];
  /** `record._phone_format(fname=field)` by field. */
  readonly formattedByField: Readonly<Record<string, string | null>>;
}

export interface BlacklistedState {
  readonly phoneSanitizedBlacklisted: boolean;
  readonly phoneBlacklisted: boolean;
}

/**
 * `_compute_blacklisted` (mail_thread_phone.py:164-180): the sanitized number
 * is blacklisted when it is in the blacklist, and it is the record's phone when
 * the last number field formats to it (Odoo reassigns in the loop, so the last
 * field wins).
 */
export function computeBlacklisted(input: BlacklistedInput): BlacklistedState {
  const phoneSanitizedBlacklisted =
    input.phoneSanitized !== null && input.blacklist.has(input.phoneSanitized);
  let phoneBlacklisted = false;
  for (const fname of input.numberFields) {
    phoneBlacklisted =
      phoneSanitizedBlacklisted && (input.formattedByField[fname] ?? null) === input.phoneSanitized;
  }
  return { phoneSanitizedBlacklisted, phoneBlacklisted };
}

export type BlacklistedSearchKind = 'in' | 'not-in' | 'not-implemented';

/**
 * `_search_phone_sanitized_blacklisted` (mail_thread_phone.py:182-204): only
 * `in` and `not in` are implemented; they select records joined to an active
 * blacklist entry, or records with no active entry.
 */
export function planSearchSanitizedBlacklisted(operator: string): BlacklistedSearchKind {
  if (operator === 'in') {
    return 'in';
  }
  if (operator === 'not in') {
    return 'not-in';
  }
  return 'not-implemented';
}

export type PhoneFieldCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

/**
 * `_assert_phone_field` (mail_thread_phone.py:206-210): a model must expose at
 * least one char number field.
 */
export function checkPhoneField(
  modelName: string,
  numberFields: readonly string[],
  fieldTypes: Readonly<Record<string, string>>,
): PhoneFieldCheck {
  if (numberFields.length === 0 || !numberFields.some((fname) => fieldTypes[fname] === 'char')) {
    return { ok: false, message: `Invalid primary phone field on model ${modelName}` };
  }
  return { ok: true };
}

/**
 * `_phone_get_sanitize_triggers` (mail_thread_phone.py:212-220): the number
 * fields, the country field and the stored partner fields.
 */
export function getSanitizeTriggers(
  numberFields: readonly string[],
  countryField: string | null,
  storedPartnerFields: readonly string[],
): string[] {
  if (numberFields.length === 0) {
    return [];
  }
  const triggers = [...numberFields];
  if (countryField) {
    triggers.push(countryField);
  }
  triggers.push(...storedPartnerFields);
  return triggers;
}
