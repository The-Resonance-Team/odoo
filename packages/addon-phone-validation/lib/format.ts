// Pure ports of the phone number parsing and formatting decisions.
// Sources: odoo-old/addons/phone_validation
//   tools/phone_validation.py
//     phone_parse                     :20-70
//     phone_format                    :72-111
//     phone_get_region_data_for_number :113-131
//   models/models.py
//     _phone_format_number           :98-116
//     _phone_get_formatted           :118-131
//     _phone_update_companion_fields :133-145
// The real phonenumbers library stays behind PhoneNumberProvider: this module
// only decides when to parse, retry, reject or which format to ask for. ORM
// records, translations and writes stay in the caller.

export type PhoneNumberFormat = 'E164' | 'INTERNATIONAL' | 'NATIONAL' | 'RFC3966';

/** Odoo's branches of phonenumbers.ValidationResult plus the possible case. */
export type PossibleNumberReason =
  | 'possible'
  | 'invalid-country-code'
  | 'too-short'
  | 'too-long'
  | 'invalid';

export interface PhoneRegionData {
  readonly code: string;
  readonly nationalNumber: string;
  readonly phoneCode: string;
}

/**
 * The phonenumbers operations the pure decisions need, supplied by the caller.
 * Parsed numbers are opaque to this package.
 */
export interface PhoneNumberProvider<Parsed> {
  /** `phonenumbers.parse(number, region=region, keep_raw_input=True)`; throws on a parse error. */
  parse(number: string, region: string | null): Parsed;
  /** `phonenumbers.format_number(number, format)`. */
  format(number: Parsed, format: PhoneNumberFormat): string;
  /** `is_possible_number` / `is_possible_number_with_reason`, collapsed to Odoo's branches. */
  possibleReason(number: Parsed): PossibleNumberReason;
  /** `phonenumbers.is_valid_number`. */
  isValid(number: Parsed): boolean;
  /** `number.country_code`. */
  countryCode(number: Parsed): number;
  /** `phonenumberutil.region_code_for_number`. */
  regionCode(number: Parsed): string;
  /** `number.national_number`, as a string. */
  nationalNumber(number: Parsed): string;
}

export type PhoneValidationErrorCode =
  | 'parse'
  | 'invalid-country-code'
  | 'too-short'
  | 'too-long'
  | 'invalid'
  | 'invalid-prefix';

/**
 * The `UserError` Odoo raises from the phone helpers, as a typed error. The
 * message text is the English source text; callers translate it.
 */
export class PhoneValidationError extends Error {
  readonly code: PhoneValidationErrorCode;

  constructor(code: PhoneValidationErrorCode, message: string) {
    super(message);
    this.name = 'PhoneValidationError';
    this.code = code;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * `phone_parse` (tools/phone_validation.py:20-70): parse, re-parse the
 * INTERNATIONAL form (so metadata patches apply), reject impossible numbers
 * with Odoo's messages, retry a too-long number with a `+` or without its
 * `00` prefix, then reject invalid numbers.
 */
export function parsePhone<Parsed>(
  number: string,
  countryCode: string | null,
  provider: PhoneNumberProvider<Parsed>,
): Parsed {
  let phoneNumber: Parsed;
  try {
    const first = provider.parse(number, countryCode || null);
    const formattedIntl = provider.format(first, 'INTERNATIONAL');
    phoneNumber = provider.parse(formattedIntl, countryCode || null);
  } catch (error) {
    throw new PhoneValidationError('parse', `Unable to parse ${number}: ${errorMessage(error)}`);
  }

  const reason = provider.possibleReason(phoneNumber);
  if (reason !== 'possible') {
    if (reason === 'invalid-country-code') {
      throw new PhoneValidationError(
        'invalid-country-code',
        `Impossible number ${number}: not a valid country prefix.`,
      );
    }
    if (reason === 'too-short') {
      throw new PhoneValidationError(
        'too-short',
        `Impossible number ${number}: not enough digits.`,
      );
    }
    if (reason === 'too-long') {
      // people may enter 0033... instead of +33..., or 33... instead of +33...
      const retry = number.startsWith('00')
        ? `+${number.slice(2)}`
        : number.startsWith('+')
          ? null
          : `+${number}`;
      if (retry === null) {
        throw new PhoneValidationError('too-long', `Impossible number ${number}: too many digits.`);
      }
      try {
        phoneNumber = parsePhone(retry, countryCode, provider);
      } catch {
        throw new PhoneValidationError('too-long', `Impossible number ${number}: too many digits.`);
      }
    } else {
      throw new PhoneValidationError(
        'invalid',
        `The phone number ${number} is invalid! Let's fix it - you are not dialing aliens.`,
      );
    }
  }
  if (!provider.isValid(phoneNumber)) {
    throw new PhoneValidationError(
      'invalid-prefix',
      `Invalid number ${number}: probably incorrect prefix.`,
    );
  }
  return phoneNumber;
}

export interface FormatPhoneOptions {
  readonly forceFormat?: PhoneNumberFormat;
  readonly raiseException?: boolean;
}

/**
 * `phone_format` (tools/phone_validation.py:72-111): E164 and RFC3966 are
 * explicit; INTERNATIONAL is forced when asked or when the number belongs to
 * another country than `countryPhoneCode`; NATIONAL otherwise. A parse failure
 * returns `number` unchanged unless `raiseException` is set.
 */
export function formatPhone<Parsed>(
  number: string,
  countryCode: string | null,
  countryPhoneCode: number | null,
  provider: PhoneNumberProvider<Parsed>,
  options: FormatPhoneOptions = {},
): string {
  const { forceFormat = 'INTERNATIONAL', raiseException = true } = options;
  let phoneNumber: Parsed;
  try {
    phoneNumber = parsePhone(number, countryCode, provider);
  } catch (error) {
    if (raiseException) {
      throw error;
    }
    return number;
  }
  let format: PhoneNumberFormat;
  if (forceFormat === 'E164') {
    format = 'E164';
  } else if (forceFormat === 'RFC3966') {
    format = 'RFC3966';
  } else if (
    forceFormat === 'INTERNATIONAL' ||
    provider.countryCode(phoneNumber) !== countryPhoneCode
  ) {
    format = 'INTERNATIONAL';
  } else {
    format = 'NATIONAL';
  }
  return provider.format(phoneNumber, format);
}

export interface CountryPhoneInfo {
  /** `country.code`, the ISO region used to parse national numbers. */
  readonly code: string | null;
  /** `country.phone_code`, the dialing code used to decide INTERNATIONAL vs NATIONAL. */
  readonly phoneCode: number | null;
}

/**
 * `_phone_format_number` (models.py:98-116): an empty number stays empty; a
 * formatting failure returns null unless `raiseException` is set.
 */
export function formatPhoneNumber<Parsed>(
  number: string | null,
  country: CountryPhoneInfo | null,
  provider: PhoneNumberProvider<Parsed>,
  options: FormatPhoneOptions = {},
): string | null {
  if (!number) {
    return null;
  }
  const { forceFormat = 'E164', raiseException = false } = options;
  try {
    return formatPhone(number, country?.code ?? null, country?.phoneCode ?? null, provider, {
      forceFormat,
      raiseException: true,
    });
  } catch (error) {
    if (raiseException) {
      throw error;
    }
    return null;
  }
}

/**
 * `_phone_get_formatted` (models.py:118-131): INTERNATIONAL display, falling
 * back to the number itself when it cannot be formatted.
 */
export function formatPhoneForDisplay<Parsed>(
  number: string | null,
  country: CountryPhoneInfo | null,
  provider: PhoneNumberProvider<Parsed>,
): string | null {
  if (!number) {
    return null;
  }
  return (
    formatPhoneNumber(number, country, provider, {
      forceFormat: 'INTERNATIONAL',
      raiseException: false,
    }) || number
  );
}

/**
 * `phone_get_region_data_for_number` (tools/phone_validation.py:113-131): the
 * region, national number and dialing code, or the empty record on failure.
 */
export function getRegionData<Parsed>(
  number: string,
  provider: PhoneNumberProvider<Parsed>,
): PhoneRegionData {
  try {
    const phoneNumber = parsePhone(number, null, provider);
    return {
      code: provider.regionCode(phoneNumber),
      nationalNumber: provider.nationalNumber(phoneNumber),
      phoneCode: String(provider.countryCode(phoneNumber)),
    };
  } catch {
    return { code: '', nationalNumber: '', phoneCode: '' };
  }
}

export interface CompanionPhoneFields {
  readonly sanitized: string;
  readonly formatted: string;
}

/**
 * `_phone_update_companion_fields` (models.py:133-145): the
 * `<fname>_sanitized` / `<fname>_formatted` companion field names. The values
 * are computed by the caller with formatPhoneNumber and formatPhoneForDisplay.
 */
export function companionPhoneFields(fieldNames: readonly string[]): CompanionPhoneFields[] {
  return fieldNames.map((fname) => ({
    sanitized: `${fname}_sanitized`,
    formatted: `${fname}_formatted`,
  }));
}
