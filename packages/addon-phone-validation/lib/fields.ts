// Pure ports of the Base phone field helpers.
// Source: odoo-old/addons/phone_validation/models/models.py
//   _phone_get_number_fields   :16-21
//   _phone_get_country         :23-46
//   _phone_get_country_field   :48-51
//   _phone_format              :53-96
//   _phone_get_recipients_info :147-251
// Recordsets, ORM fields, the company fallback and formatting provider stay in
// the caller; these functions take plain values.

import {
  type CountryPhoneInfo,
  type PhoneNumberFormat,
  type PhoneNumberProvider,
  formatPhoneNumber,
} from './format';

export interface CountryRef extends CountryPhoneInfo {
  readonly id: number;
}

/**
 * `_phone_get_number_fields` (models.py:16-21): the phone fields present on
 * the model, mobile first.
 */
export function getNumberFields(availableFields: Iterable<string>): string[] {
  const fields = new Set(availableFields);
  return ['mobile', 'phone'].filter((fname) => fields.has(fname));
}

/**
 * `_phone_get_country_field` (models.py:48-51): `country_id` when the model
 * has it.
 */
export function getCountryField(availableFields: Iterable<string>): string | null {
  return new Set(availableFields).has('country_id') ? 'country_id' : null;
}

export interface PhoneCountryRecord {
  readonly id: number;
  /** `record[country_field]`, null when the field is absent or unset. */
  readonly country: CountryRef | null;
  /**
   * For each `_mail_get_partner_fields()` entry, `record[field].country_id`
   * in recordset order. An empty list means no partner had a country.
   */
  readonly partnerCountries: readonly (readonly CountryRef[])[];
}

/**
 * `_phone_get_country` (models.py:23-46): the record's own country wins;
 * otherwise the first country of each partner field is taken in order, the
 * last non-empty partner field winning as in Odoo's loop.
 */
export function getCountryByRecord(
  records: readonly PhoneCountryRecord[],
): Map<number, CountryRef> {
  const byRecord = new Map<number, CountryRef>();
  for (const record of records) {
    if (record.country) {
      byRecord.set(record.id, record.country);
      continue;
    }
    for (const countries of record.partnerCountries) {
      if (countries.length > 0) {
        byRecord.set(record.id, countries[0]);
      }
    }
  }
  return byRecord;
}

export interface PhoneNumberResolutionInput {
  readonly fname: string | null;
  readonly number: string | null;
  /** `_phone_get_number_fields()`. */
  readonly numberFields: readonly string[];
  /** Raw record values by field name. */
  readonly recordValues: Readonly<Record<string, string | null>>;
}

/**
 * `_phone_format` (models.py:53-96), number part: an explicit number wins,
 * then the named field, then the first non-empty number field.
 */
export function resolvePhoneNumber(input: PhoneNumberResolutionInput): string | null {
  if (input.number) {
    return input.number;
  }
  const fieldNames = input.fname ? [input.fname] : input.numberFields;
  for (const fname of fieldNames) {
    const value = input.recordValues[fname];
    if (fname in input.recordValues && value) {
      return value;
    }
  }
  return null;
}

export interface PhoneCountryResolutionInput {
  readonly country: CountryRef | null;
  /** `_phone_get_country().get(record.id)`. */
  readonly recordCountry: CountryRef | null;
  /** `env.company.country_id`. */
  readonly companyCountry: CountryRef | null;
}

/**
 * `_phone_format` (models.py:53-96), country part: an explicit country wins,
 * then the record's resolved country, then the company country.
 */
export function resolvePhoneCountry(input: PhoneCountryResolutionInput): CountryRef | null {
  if (input.country) {
    return input.country;
  }
  return input.recordCountry ?? input.companyCountry;
}

export interface PhoneFormatInput extends PhoneNumberResolutionInput, PhoneCountryResolutionInput {
  readonly forceFormat?: PhoneNumberFormat;
  readonly raiseException?: boolean;
}

/**
 * `_phone_format` (models.py:53-96): resolve the number and its country, then
 * format. The default E164 format and the non-raising failure are Odoo's.
 */
export function formatRecordPhone<Parsed>(
  input: PhoneFormatInput,
  provider: PhoneNumberProvider<Parsed>,
): string | null {
  const number = resolvePhoneNumber(input);
  if (!number) {
    return null;
  }
  const country = resolvePhoneCountry(input);
  return formatPhoneNumber(number, country, provider, {
    forceFormat: input.forceFormat ?? 'E164',
    raiseException: input.raiseException ?? false,
  });
}

export interface RecipientFieldValue {
  readonly field: string;
  readonly raw: string | null;
  /** `record._phone_format(fname=field)`, null when formatting failed. */
  readonly formatted: string | null;
}

export interface RecipientPartnerInput {
  readonly id: number;
  /** Partner number fields in `_phone_get_number_fields()` order. */
  readonly fields: readonly RecipientFieldValue[];
}

export interface RecipientRecordInput {
  readonly id: number;
  /** Record number fields in `_phone_get_number_fields()` order. */
  readonly fields: readonly RecipientFieldValue[];
  /** `_mail_get_partners()[record.id]`, in order. */
  readonly partners: readonly RecipientPartnerInput[];
}

export interface RecipientInfo {
  /** Index into `partners`, null for the empty res.partner. */
  readonly partnerIndex: number | null;
  readonly sanitized: string | null;
  readonly number: string | null;
  readonly partnerStore: boolean;
  readonly fieldStore: string | null;
}

export interface RecipientsInfoOptions {
  readonly forceField?: string | null;
  readonly partnerFallback?: boolean;
}

/**
 * `_phone_get_recipients_info` (models.py:147-251): the first formattable
 * record number wins; otherwise the first formattable partner number; otherwise
 * the first non-empty raw value. The recipient partner is returned by index.
 *
 * Intentional difference: Odoo zips the filtered raw numbers with the
 * unfiltered field list, so a missing earlier field shifts `field_store`; the
 * port keeps each value paired with its actual field.
 */
export function getRecipientsInfo(
  records: readonly RecipientRecordInput[],
  numberFields: readonly string[],
  options: RecipientsInfoOptions = {},
): Map<number, RecipientInfo> {
  const { forceField = null, partnerFallback = true } = options;
  const tocheckFields = forceField ? [forceField] : [...numberFields];
  const result = new Map<number, RecipientInfo>();

  for (const record of records) {
    const fields = tocheckFields
      .map((fname) => record.fields.find((field) => field.field === fname))
      .filter((field): field is RecipientFieldValue => field !== undefined);

    let validNumber: string | null = null;
    let fname: string | null = null;
    for (const field of fields) {
      validNumber = field.formatted;
      fname = field.field;
      if (validNumber) {
        break;
      }
    }

    if (validNumber) {
      result.set(record.id, {
        partnerIndex: record.partners.length > 0 ? 0 : null,
        sanitized: validNumber,
        number: fields.find((field) => field.field === fname)?.raw ?? null,
        partnerStore: false,
        fieldStore: fname,
      });
      continue;
    }

    if (record.partners.length > 0 && partnerFallback) {
      let foundPartner: number | null = null;
      let foundField: RecipientFieldValue | null = null;
      for (let index = 0; index < record.partners.length && !foundField; index += 1) {
        for (const field of record.partners[index].fields) {
          if (field.formatted) {
            foundPartner = index;
            foundField = field;
            break;
          }
        }
      }
      if (foundField) {
        result.set(record.id, {
          partnerIndex: foundPartner,
          sanitized: foundField.formatted,
          number: foundField.raw,
          partnerStore: true,
          fieldStore: foundField.field,
        });
      } else {
        const lastPartner = record.partners[record.partners.length - 1];
        result.set(record.id, {
          partnerIndex: record.partners.length - 1,
          sanitized: null,
          number: lastPartner.fields.find((field) => field.field === 'phone')?.raw ?? null,
          partnerStore: true,
          fieldStore: 'phone',
        });
      }
      continue;
    }

    let value: string | null = null;
    let fallbackField: string | null = tocheckFields[0] ?? null;
    for (let index = 0; index < fields.length; index += 1) {
      if (fields[index].raw) {
        value = fields[index].raw;
        fallbackField = fields[index].field;
        break;
      }
    }
    result.set(record.id, {
      partnerIndex: null,
      sanitized: null,
      number: value,
      partnerStore: false,
      fieldStore: fallbackField,
    });
  }
  return result;
}
