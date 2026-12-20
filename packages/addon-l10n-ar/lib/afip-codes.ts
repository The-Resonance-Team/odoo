/**
 * AFIP/ARCA identification constants of l10n_ar.
 *
 * Transcribed from tools/partner_identifiers.py:8-53. AFIP document codes
 * are catalogue A4; the state map is the code a provincial identity card
 * (CI) reports, derived from the province that issued it
 * (models/res_partner.py:49-63).
 */

/** The AFIP code of a CUIT (models/res_partner.py:56-63). */
export const AR_CUIT_AFIP_CODE = '80';

/** The AFIP code of a foreign identity document (CI extranjera). */
export const AR_FOREIGN_ID_AFIP_CODE = '91';

/** The AFIP code of "Sin identificar / venta global diaria". */
export const AR_SIGD_AFIP_CODE = '99';

/** AFIP identification codes (catálogo A4) per identifier key. */
export const AR_AFIP_CODES: Readonly<Record<string, string>> = {
  AR_AN: '93',
  AR_CDI: '87',
  AR_CDM: '30',
  AR_CIBAR: '95',
  AR_CPF: '0',
  AR_CUIL: '86',
  AR_DNI: '96',
  AR_ET: '92',
  AR_LC: '90',
  AR_LE: '89',
  AR_SIGD: AR_SIGD_AFIP_CODE,
  AR_UPAPP: '88',
  PASSPORT: '94',
};

/** Province code (ISO 3166-2:AR) to the AFIP code of a provincial CI. */
export const AR_STATE_TO_CI_AFIP_CODE: Readonly<Record<string, string>> = {
  B: '1', // Buenos Aires
  K: '2', // Catamarca
  X: '3', // Córdoba
  W: '4', // Corrientes
  E: '5', // Entre Ríos
  Y: '6', // Jujuy
  M: '7', // Mendoza
  F: '8', // La Rioja
  A: '9', // Salta
  J: '10', // San Juan
  D: '11', // San Luis
  S: '12', // Santa Fe
  G: '13', // Santiago del Estero
  T: '14', // Tucumán
  H: '16', // Chaco
  U: '17', // Chubut
  P: '18', // Formosa
  N: '19', // Misiones
  Q: '20', // Neuquén
  L: '21', // La Pampa
  R: '22', // Río Negro
  Z: '23', // Santa Cruz
  V: '24', // Tierra del Fuego
};
