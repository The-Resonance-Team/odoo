// Pure constants ported from Odoo 20's barcodes_gs1_nomenclature addon.
// Sources: odoo-old/addons/barcodes_gs1_nomenclature/static/src/js/barcode_parser.js
//   FNC1_CHAR :4
//   barcodeNomenclatureFields patch :7-12
//   barcodeRuleFields patch       :13-18
// odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_rule.py
//   encoding selection_add        :12-13
//   type selection_add            :14-26
//   gs1_content_type              :27-36
// odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py
//   gs1_separator_fnc1 default    :13-14

/** FNC1 separator character (ASCII 29). */
export const FNC1_CHAR = String.fromCharCode(29);

/** The `barcode.nomenclature` fields the GS1 parser reads in addition to the base ones. */
export const BARCODE_NOMENCLATURE_FIELDS: readonly string[] = [
  'is_gs1_nomenclature',
  'gs1_separator_fnc1',
];

/** The `barcode.rule` fields the GS1 parser reads in addition to the base ones. */
export const BARCODE_RULE_FIELDS: readonly string[] = [
  'gs1_content_type',
  'gs1_decimal_usage',
  'associated_uom_id',
];

/** `barcode.rule.encoding` selection value added by the GS1 addon. */
export const GS1_ENCODING = 'gs1-128' as const;

/** `barcode.rule.type` selection values added by the GS1 addon. */
export const GS1_RULE_TYPES = [
  'quantity',
  'location',
  'location_dest',
  'lot',
  'package',
  'use_date',
  'expiration_date',
  'package_type',
  'pack_date',
] as const;

/** `barcode.rule.gs1_content_type` selection. */
export const GS1_CONTENT_TYPES = [
  'date',
  'measure',
  'identifier',
  'alpha',
] as const;
export type Gs1ContentType = (typeof GS1_CONTENT_TYPES)[number];

/** `barcode.nomenclature.gs1_separator_fnc1` field default. */
export const DEFAULT_GS1_SEPARATOR_FNC1 = '(Alt029|#|\x1D)';

/** `barcode.rule` field defaults contributed by the GS1 addon. */
export const GS1_RULE_DEFAULTS = {
  encoding: GS1_ENCODING,
  gs1ContentType: 'alpha' as Gs1ContentType,
  gs1DecimalUsage: false,
} as const;
