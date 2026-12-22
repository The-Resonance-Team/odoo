// Party values for the Facturae payload: names, phones, residence type,
// person type and administrative centers.
//
// Source: odoo-old/addons/l10n_es_edi_facturae (Odoo 20 @ 67611077d3ee),
// models/account_move.py, models/res_partner.py, models/certificate.py and
// data/facturae_templates.xml. Recordsets and ORM fields stay in the caller:
// the functions here take and return plain values.

import { checkBarcodeEncoding } from '@odoo/addon-barcodes';

import { EU_COUNTRY_CODES, PHONE_CLEAN_CHARS } from './constants';
import { countryCodeToIso3 } from './country-codes';

/** One name part of <Individual>, as the template writes it. */
export interface PartyName {
  readonly firstname: string;
  readonly surname: string;
  readonly surname2: string;
}

/** The partner fields extract_party_name reads. */
export interface PartyRef {
  readonly name: string;
  readonly isCompany: boolean;
}

/**
 * extract_party_name (account_move.py:398-409): split a non-company name into
 * first name and one or two surnames. A company, a one-word name, or an empty
 * name keeps Odoo's UNKNOWN/UNKNOWN defaults.
 */
export function extractPartyName(party: PartyRef): PartyName {
  const name: { firstname: string; surname: string; surname2: string } = {
    firstname: 'UNKNOWN',
    surname: 'UNKNOWN',
    surname2: '',
  };
  if (!party.isCompany) {
    const nameSplit = party.name.replaceAll(', ', ' ').split(' ').filter(Boolean);
    if (nameSplit.length > 2) {
      name.firstname = nameSplit.slice(0, -2).join(' ');
      name.surname = nameSplit.at(-2) as string;
      name.surname2 = nameSplit.at(-1) as string;
    } else if (nameSplit.length === 2) {
      name.firstname = nameSplit.slice(0, -1).join(' ');
      name.surname = nameSplit.at(-1) as string;
    }
  }
  return name;
}

/**
 * `phone.translate(PHONE_CLEAN_TABLE)` (account_move.py:19, 271, 537): drop
 * spaces, dashes, parentheses and plus signs. An empty phone is the caller's
 * null, not this function's.
 */
export function cleanPhone(phone: string): string {
  let cleaned = '';
  for (const char of phone) {
    if (!PHONE_CLEAN_CHARS.includes(char)) cleaned += char;
  }
  return cleaned;
}

/**
 * <PersonTypeCode> (data/facturae_templates.xml:58): 'J' for a company,
 * 'F' for an individual.
 */
export function personTypeCode(isCompany: boolean): 'J' | 'F' {
  return isCompany ? 'J' : 'F';
}

/**
 * _compute_l10n_es_edi_facturae_residence_type (res_partner.py:67-75):
 * 'R' for Spain, 'U' for a country of the base.europe group, 'E' otherwise.
 * An unset country behaves like Odoo's empty recordset: 'E'.
 */
export function residenceType(countryCode: string | null | undefined): 'R' | 'U' | 'E' {
  if (!countryCode) return 'E';
  if (countryCode === 'ES') return 'R';
  return EU_COUNTRY_CODES.includes(countryCode) ? 'U' : 'E';
}

const ISSUER_KEY_PRIORITY: Readonly<Record<string, number>> = Object.freeze({
  CN: 0,
  OU: 1,
  O: 2,
  C: 3,
});

/**
 * _l10n_es_edi_facturae_get_issuer (certificate.py:15-28): sort the certificate
 * issuer RDNs by CN, OU, O, C then everything else, and join with ', '.
 * Odoo's sort is stable, and so is Array.prototype.sort.
 */
export function issuerDescription(rdns: readonly string[]): string {
  const priority = (item: string): number => {
    const separator = item.indexOf('=');
    const key = separator === -1 ? item : item.slice(0, separator);
    return ISSUER_KEY_PRIORITY[key] ?? 99;
  };
  return [...rdns].sort((left, right) => priority(left) - priority(right)).join(', ');
}

/** One child partner of the customer/vendor that acts as a FACe center. */
export interface AdministrativeCenterPartner {
  readonly type?: string | null;
  readonly centerCode?: string | null;
  readonly name?: string | null;
  readonly countryCode?: string | null;
  readonly phone?: string | null;
  readonly physicalGln?: string | null;
  readonly logicalOperationalPoint?: string | null;
  readonly roleCodes?: readonly string[] | null;
}

/** One <AdministrativeCentre> value; `partner` is the source center. */
export interface AdministrativeCenter {
  readonly centerCode: string | null;
  readonly name: string | null;
  readonly partner: AdministrativeCenterPartner;
  readonly partnerCountryCode: string;
  readonly partnerPhone: string | null;
  readonly physicalGln: string | null;
  readonly logicalOperationalPoint: string | null;
  readonly roleTypeCode: string | null;
}

/**
 * _l10n_es_edi_facturae_get_administrative_centers (account_move.py:265-284):
 * map every child of type 'facturae_ac' to the template values, once per role
 * (a center without roles still produces one entry with no role code).
 * Odoo indexes COUNTRY_CODE_MAP directly, so an unknown country raises.
 */
export function administrativeCenters(
  children: readonly AdministrativeCenterPartner[],
): AdministrativeCenter[] {
  const centers: AdministrativeCenter[] = [];
  for (const child of children) {
    if (child.type !== 'facturae_ac') continue;
    const partnerCountryCode = countryCodeToIso3(child.countryCode);
    const partnerPhone = child.phone ? cleanPhone(child.phone) : null;
    const roles: readonly (string | null)[] = child.roleCodes?.length ? child.roleCodes : [null];
    for (const roleCode of roles) {
      centers.push({
        centerCode: child.centerCode ?? null,
        name: child.name ?? null,
        partner: child,
        partnerCountryCode,
        partnerPhone,
        physicalGln: child.physicalGln ?? null,
        logicalOperationalPoint: child.logicalOperationalPoint ?? null,
        roleTypeCode: roleCode,
      });
    }
  }
  return centers;
}

/**
 * _validate_l10n_es_edi_facturae_ac_physical_gln (res_partner.py:50-57): Odoo
 * validates the 14-position field as an EAN-13 barcode. An empty value is
 * skipped; otherwise the Odoo EAN-13 rule applies (13 digits, valid check
 * digit, no leading zero).
 */
export function checkPhysicalGln(value: string | null | undefined): string | null {
  if (!value) return null;
  return checkBarcodeEncoding(value, 'ean13') ? null : 'The Physical GLN entered is not valid.';
}

/**
 * _validate_l10n_es_edi_facturae_ac_logical_operational_point
 * (res_partner.py:59-65): the same EAN-13 validation for the logical
 * operational point.
 */
export function checkLogicalOperationalPoint(value: string | null | undefined): string | null {
  if (!value) return null;
  return checkBarcodeEncoding(value, 'ean13')
    ? null
    : 'The Logical Operational Point entered is not valid.';
}
