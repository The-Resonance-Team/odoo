// Ecuadorian identification vocabulary shared by the partner and validation
// ports (addons/l10n_ec/models/res_partner.py:7-30).

/**
 * ATS and SRI codes keyed by move direction and identification type
 * (res_partner.py:7-20). 'foreign' has no direction prefix.
 */
export const EC_PARTNER_ID_CODES: Readonly<Record<string, string>> = {
  in_ruc: '01', // includes final consumer
  in_cedula: '02',
  in_passport: '03',
  in_foreign: '03',
  out_ruc: '04', // includes final consumer
  out_cedula: '05',
  out_passport: '06',
  out_foreign: '06',
  final_consumer: '07',
  foreign: '08',
};

/** Preferred-identifier key to Ecuadorian identification type (res_partner.py:21-26). */
export const EC_IDENTIFICATION_TYPES: Readonly<Record<string, string>> = {
  EC_RUC: 'ruc',
  EC_DNI: 'cedula',
  PASSPORT: 'passport',
};

export type EcIdentificationType = 'ruc' | 'cedula' | 'passport' | 'foreign';

/** Final consumer is identified with 9999999999999 (res_partner.py:29-30). */
export function isFinalConsumer(vat: string | null | undefined): boolean {
  return vat === '9'.repeat(13);
}

/**
 * The mapping half of _l10n_ec_get_identification_type (res_partner.py:78-83):
 * an identifier absent from EC_IDENTIFICATION_TYPES is foreign.
 */
export function ecIdentificationType(
  preferredIdentifierKey: string | null | undefined,
): EcIdentificationType {
  const type = EC_IDENTIFICATION_TYPES[preferredIdentifierKey ?? ''];
  return (type as EcIdentificationType | undefined) ?? 'foreign';
}
