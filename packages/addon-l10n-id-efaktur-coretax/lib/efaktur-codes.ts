// Product/UoM e-Faktur code defaults.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/product_template.py:7-25
// (_compute_l10n_id_product_code), models/product_code.py:14-25 (display name
// and search), models/uom_code.py:11-16 (display name) and the data files
// data/l10n_id_efaktur_coretax.product.code.csv,
// data/l10n_id_efaktur_coretax.uom.code.csv and data/uom.uom.csv.
//
// The product-code catalog has 1968 rows; it is data loaded by the ORM, so only
// the entries the Python code names are represented here. The 39 UoM codes are
// small enough to keep whole, which makes the uom.uom.csv mapping resolvable.

/** One E-Faktur UoM code record (l10n_id_efaktur_coretax.uom.code). */
export interface UomCodeEntry {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
}

/** The default product code shared by goods and services (000000). */
export const DEFAULT_PRODUCT_CODE = '000000';

/** The two default product-code records (product_code_000000_goods / _service). */
export const DEFAULT_PRODUCT_CODES = {
  goods: {
    xmlid: 'l10n_id_efaktur_coretax.product_code_000000_goods',
    code: '000000',
    description: 'Barang',
  },
  service: {
    xmlid: 'l10n_id_efaktur_coretax.product_code_000000_service',
    code: '000000',
    description: 'Jasa',
  },
} as const;

/** The fallback UoM code (uom_code_0018, Unit). */
export const DEFAULT_UOM_CODE = 'UM.0018';

/** `l10n_id_efaktur_coretax.uom.code` rows, in the CSV's order. */
export const UOM_CODES: readonly UomCodeEntry[] = [
  { xmlid: 'uom_code_0003', code: 'UM.0003', name: 'Kilogram' },
  { xmlid: 'uom_code_0004', code: 'UM.0004', name: 'Gram' },
  { xmlid: 'uom_code_0005', code: 'UM.0005', name: 'Karat' },
  { xmlid: 'uom_code_0001', code: 'UM.0001', name: 'Metrik Ton' },
  { xmlid: 'uom_code_0002', code: 'UM.0002', name: 'Wet Ton' },
  { xmlid: 'uom_code_0006', code: 'UM.0006', name: 'Kiloliter' },
  { xmlid: 'uom_code_0007', code: 'UM.0007', name: 'Liter' },
  { xmlid: 'uom_code_0008', code: 'UM.0008', name: 'Barrel' },
  { xmlid: 'uom_code_0009', code: 'UM.0009', name: 'MMBTU' },
  { xmlid: 'uom_code_0010', code: 'UM.0010', name: 'Ampere' },
  { xmlid: 'uom_code_0011', code: 'UM.0011', name: 'Sentimeter Kubik' },
  { xmlid: 'uom_code_0012', code: 'UM.0012', name: 'Meter Persegi' },
  { xmlid: 'uom_code_0013', code: 'UM.0013', name: 'Meter' },
  { xmlid: 'uom_code_0014', code: 'UM.0014', name: 'Inches' },
  { xmlid: 'uom_code_0015', code: 'UM.0015', name: 'Sentimeter' },
  { xmlid: 'uom_code_0016', code: 'UM.0016', name: 'Yard' },
  { xmlid: 'uom_code_0017', code: 'UM.0017', name: 'Lusin' },
  { xmlid: 'uom_code_0018', code: 'UM.0018', name: 'Unit' },
  { xmlid: 'uom_code_0019', code: 'UM.0019', name: 'Set' },
  { xmlid: 'uom_code_0020', code: 'UM.0020', name: 'Lembar' },
  { xmlid: 'uom_code_0021', code: 'UM.0021', name: 'Piece' },
  { xmlid: 'uom_code_0022', code: 'UM.0022', name: 'Boks' },
  { xmlid: 'uom_code_0023', code: 'UM.0023', name: 'Tahun' },
  { xmlid: 'uom_code_0024', code: 'UM.0024', name: 'Bulan' },
  { xmlid: 'uom_code_0025', code: 'UM.0025', name: 'Minggu' },
  { xmlid: 'uom_code_0026', code: 'UM.0026', name: 'Hari' },
  { xmlid: 'uom_code_0027', code: 'UM.0027', name: 'Jam' },
  { xmlid: 'uom_code_0028', code: 'UM.0028', name: 'Menit' },
  { xmlid: 'uom_code_0029', code: 'UM.0029', name: 'Persen' },
  { xmlid: 'uom_code_0030', code: 'UM.0030', name: 'Kegiatan' },
  { xmlid: 'uom_code_0031', code: 'UM.0031', name: 'Laporan' },
  { xmlid: 'uom_code_0032', code: 'UM.0032', name: 'Bahan' },
  { xmlid: 'uom_code_0033', code: 'UM.0033', name: 'Lainnya' },
  { xmlid: 'uom_code_0034', code: 'UM.0034', name: 'Meter Kubik' },
  { xmlid: 'uom_code_0035', code: 'UM.0035', name: 'Sentimeter Persegi' },
  { xmlid: 'uom_code_0036', code: 'UM.0036', name: 'Drum' },
  { xmlid: 'uom_code_0037', code: 'UM.0037', name: 'Karton' },
  { xmlid: 'uom_code_0038', code: 'UM.0038', name: 'Kwh' },
  { xmlid: 'uom_code_0039', code: 'UM.0039', name: 'Roll' },
];

/** `uom.uom` xmlid -> `l10n_id_efaktur_coretax.uom.code` xmlid (data/uom.uom.csv). */
export const UOM_CODE_BY_UOM_XMLID: Readonly<Record<string, string>> = {
  'uom.product_uom_unit': 'uom_code_0018',
  'uom.product_uom_kgm': 'uom_code_0003',
  'uom.product_uom_gram': 'uom_code_0004',
  'uom.product_uom_ton': 'uom_code_0001',
  'uom.product_uom_litre': 'uom_code_0007',
  'uom.product_uom_square_meter': 'uom_code_0012',
  'uom.product_uom_meter': 'uom_code_0013',
  'uom.product_uom_inch': 'uom_code_0014',
  'uom.product_uom_cm': 'uom_code_0015',
  'uom.product_uom_yard': 'uom_code_0016',
  'uom.product_uom_dozen': 'uom_code_0017',
  'uom.product_uom_day': 'uom_code_0026',
  'uom.product_uom_hour': 'uom_code_0027',
};

/**
 * `_compute_l10n_id_product_code` (product_template.py:18-25): the default
 * product-code xmlid depends on `product.template.type`; a service product
 * gets the service record, everything else the goods record.
 */
export function defaultProductCodeXmlid(productType: string): string {
  return productType === 'service'
    ? DEFAULT_PRODUCT_CODES.service.xmlid
    : DEFAULT_PRODUCT_CODES.goods.xmlid;
}

/**
 * The code of the default product-code record: both records have the value
 * 000000, the fallback used by the line payload builder (account_move_line.py:39).
 */
export function defaultProductCode(productType: string): string {
  return productType === 'service'
    ? DEFAULT_PRODUCT_CODES.service.code
    : DEFAULT_PRODUCT_CODES.goods.code;
}

/**
 * `l10n_id_uom_code` of a `uom.uom` given by xmlid, resolved through the
 * uom.uom.csv mapping and the uom.code catalog. Undefined when the UoM has no
 * e-Faktur code, where the payload builder falls back to UM.0018.
 */
export function efakturUomCode(uomXmlid: string | null | undefined): string | undefined {
  const codeXmlid = uomXmlid ? UOM_CODE_BY_UOM_XMLID[uomXmlid] : undefined;
  return codeXmlid ? UOM_CODES.find((entry) => entry.xmlid === codeXmlid)?.code : undefined;
}

/** `EfakturProductCode._compute_display_name` (product_code.py:14-18): "code - description". */
export function productCodeDisplayName(code: string, description: string): string {
  return `${code} - ${description}`;
}

/**
 * `EfakturProductCode._search_display_name` (product_code.py:20-25): a
 * "code - description" value reverses to two domain terms; anything else is
 * undefined, meaning the ORM's super() search applies.
 */
export function productCodeSearchDomain(
  operator: string,
  value: string,
): [string, string, string][] | undefined {
  const parts = value.split(' - ');
  if (parts.length !== 2) return undefined;
  return [
    ['code', operator, parts[0]],
    ['description', operator, parts[1]],
  ];
}

/** `EfakturUomCode._compute_display_name` (uom_code.py:11-16): "name (code)". */
export function uomCodeDisplayName(name: string, code: string): string {
  return `${name} (${code})`;
}
