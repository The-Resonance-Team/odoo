// Shared data from Odoo 20 l10n_es_edi_facturae, kept verbatim.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py (Odoo 20
// @ 67611077d3ee). These are the untranslated codes the Facturae XML carries,
// so they are not the translatable selection labels.

/** account_move.py:19: characters removed from a phone number before export. */
export const PHONE_CLEAN_CHARS = ' -()+';

/**
 * account_move.py:53-77: the exact Spanish reason text written to
 * <Corrective><ReasonDescription>, keyed by the reason code. Odoo keeps its
 * own copy because a translated selection label would change the XML.
 */
export const SPANISH_CREDIT_REASON_TYPE: Readonly<Record<string, string>> = Object.freeze({
  '01': 'Número de la factura',
  '02': 'Serie de la factura',
  '03': 'Fecha expedición',
  '04': 'Nombre y apellidos/Razón Social-Emisor',
  '05': 'Nombre y apellidos/Razón Social-Receptor',
  '06': 'Identificación fiscal Emisor/obligado',
  '07': 'Identificación fiscal Receptor',
  '08': 'Domicilio Emisor/Obligado',
  '09': 'Domicilio Receptor',
  '10': 'Detalle Operación',
  '11': 'Porcentaje impositivo a aplicar',
  '12': 'Cuota tributaria a aplicar',
  '13': 'Fecha/Periodo a aplicar',
  '14': 'Clase de factura',
  '15': 'Literales legales',
  '16': 'Base imponible',
  '80': 'Cálculo de cuotas repercutidas',
  '81': 'Cálculo de cuotas retenidas',
  '82': 'Base imponible modificada por devolución de envases / embalajes',
  '83': 'Base imponible modificada por descuentos y bonificaciones',
  '84': 'Base imponible modificada por resolución firme, judicial o administrativa',
  '85': 'Base imponible modificada cuotas repercutidas no satisfechas. Auto de declaración de concurso',
});

/** account_move.py:158-166: default reason code for a Spanish move. */
export const DEFAULT_REASON_CODE = '10';

/** account_move.py:163-168: default payment means for a Spanish move. */
export const DEFAULT_PAYMENT_MEANS = '04';

/**
 * Country codes of the Odoo 20 `base.europe` country group ("European
 * Union"), in the order of odoo/addons/base/data/res_country_data.xml:1714-1724.
 * res_partner.py:67-75 uses membership of this group for ResidenceTypeCode 'U'.
 */
export const EU_COUNTRY_CODES: readonly string[] = Object.freeze([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
]);

/**
 * account_move.py:871-877: the XAdES signature policy URL and description
 * written to the signature template.
 */
export const SIGNATURE_POLICY = Object.freeze({
  url: 'http://www.facturae.es/politica_de_firma_formato_facturae/politica_de_firma_formato_facturae_v3_1.pdf',
  description: 'Política de firma electrónica para facturación electrónica con formato Facturae',
});
