// Minimal phonenumbers test double for the pure decisions. It implements the
// PhoneNumberProvider surface with Belgian and US metadata only; the real
// library's metadata patches (Brazil, Mexico, Ivory Coast, ...) are out of
// scope for this package (see docs/diff/phone-validation.md).

import type { PhoneNumberFormat, PhoneNumberProvider, PossibleNumberReason } from '../index';

export interface FakeParsedPhone {
  readonly countryCode: number;
  readonly nationalNumber: string;
  readonly region: string | null;
}

const REGION_CODES: Readonly<Record<string, number>> = {
  BE: 32,
  US: 1,
  FR: 33,
  IN: 91,
  BR: 55,
  MX: 52,
  CI: 225,
  KE: 254,
  MU: 230,
};

const CODE_REGIONS: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(REGION_CODES).map(([region, code]) => [code, region]),
);

const CODES_LONGEST_FIRST = Object.entries(REGION_CODES).sort(
  (left, right) => String(right[1]).length - String(left[1]).length,
);

function parseNational(digits: string, region: string): FakeParsedPhone {
  const countryCode = REGION_CODES[region];
  if (!countryCode) {
    throw new Error(`Unknown region ${region}`);
  }
  const nationalNumber = digits.replace(/^0/, '');
  return { countryCode, nationalNumber, region };
}

export function createFakeProvider(): PhoneNumberProvider<FakeParsedPhone> {
  return {
    parse(number, region) {
      const digits = number.replace(/[^\d+]/g, '');
      if (!digits || digits === '+') {
        throw new Error(`The string supplied is not a phone number: ${number}`);
      }
      if (digits.startsWith('+')) {
        const rest = digits.slice(1);
        for (const [candidate, code] of CODES_LONGEST_FIRST) {
          if (rest.startsWith(String(code))) {
            return {
              countryCode: Number(code),
              nationalNumber: rest.slice(String(code).length),
              region: candidate,
            };
          }
        }
        return { countryCode: 0, nationalNumber: rest, region: null };
      }
      if (!region) {
        throw new Error('Missing or invalid region');
      }
      return parseNational(digits, region);
    },
    format(parsed, format: PhoneNumberFormat) {
      if (format === 'E164') {
        return `+${parsed.countryCode}${parsed.nationalNumber}`;
      }
      if (format === 'INTERNATIONAL') {
        return `+${parsed.countryCode} ${parsed.nationalNumber}`;
      }
      if (format === 'RFC3966') {
        return `tel:+${parsed.countryCode}-${parsed.nationalNumber}`;
      }
      return parsed.nationalNumber;
    },
    possibleReason(parsed): PossibleNumberReason {
      if (!parsed.countryCode) {
        return 'invalid-country-code';
      }
      if (parsed.nationalNumber.length < 6) {
        return 'too-short';
      }
      if (parsed.nationalNumber.length > 11) {
        return 'too-long';
      }
      return 'possible';
    },
    isValid(parsed) {
      return (
        Boolean(CODE_REGIONS[parsed.countryCode]) &&
        parsed.nationalNumber.length >= 8 &&
        parsed.nationalNumber.length <= 10
      );
    },
    countryCode(parsed) {
      return parsed.countryCode;
    },
    regionCode(parsed) {
      return parsed.region ?? '';
    },
    nationalNumber(parsed) {
      return parsed.nationalNumber;
    },
  };
}
