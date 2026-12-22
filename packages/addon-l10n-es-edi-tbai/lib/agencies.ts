// TicketBAI tax-agency metadata: the URL and XSD tables plus the key lookup.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_agencies.py:1-79.

export type TbaiAgency = 'araba' | 'bizkaia' | 'gipuzkoa';

export interface TbaiAgencyUrls {
  readonly sigpolicy_url: string;
  readonly sigpolicy_digest: string;
  readonly xsd_url: string | { readonly post: string; readonly cancel: string };
  readonly xsd_name: { readonly post: string; readonly cancel: string };
  readonly post_url_test: string;
  readonly post_url_prod: string;
  readonly qr_url_test: string;
  readonly qr_url_prod: string;
  readonly cancel_url_test: string;
  readonly cancel_url_prod: string;
}

/** `URLS_ARABA` (l10n_es_edi_tbai_agencies.py:27-41). */
export const URLS_ARABA: TbaiAgencyUrls = {
  sigpolicy_url: 'https://ticketbai.araba.eus/tbai/sinadura/',
  sigpolicy_digest: '4Vk3uExj7tGn9DyUCPDsV9HRmK6KZfYdRiW3StOjcQA=',
  xsd_url: 'https://web.araba.eus/documents/105044/5608600/TicketBai12+%282%29.zip',
  xsd_name: { post: 'ticketBaiV1-2.xsd', cancel: 'Anula_ticketBaiV1-2.xsd' },
  post_url_test: 'https://pruebas-ticketbai.araba.eus/TicketBAI/v1/facturas/',
  post_url_prod: 'https://ticketbai.araba.eus/TicketBAI/v1/facturas/',
  qr_url_test: 'https://pruebas-ticketbai.araba.eus/tbai/qrtbai/',
  qr_url_prod: 'https://ticketbai.araba.eus/tbai/qrtbai/',
  cancel_url_test: 'https://pruebas-ticketbai.araba.eus/TicketBAI/v1/anulaciones/',
  cancel_url_prod: 'https://ticketbai.araba.eus/TicketBAI/v1/anulaciones/',
};

/** `URLS_BIZKAIA` (l10n_es_edi_tbai_agencies.py:43-60). */
export const URLS_BIZKAIA: TbaiAgencyUrls = {
  sigpolicy_url:
    'https://www.batuz.eus/fitxategiak/batuz/ticketbai/sinadura_elektronikoaren_zehaztapenak_especificaciones_de_la_firma_electronica_v1_0.pdf',
  sigpolicy_digest: 'Quzn98x3PMbSHwbUzaj5f5KOpiH0u8bvmwbbbNkO9Es=',
  xsd_url: {
    post: 'https://www.batuz.eus/fitxategiak/batuz/ticketbai/ticketBaiV1-2-1.xsd',
    cancel: 'https://www.batuz.eus/fitxategiak/batuz/ticketbai/Anula_ticketBaiV1-2-1.xsd',
  },
  xsd_name: { post: 'ticketBaiV1-2-1.xsd', cancel: 'Anula_ticketBaiV1-2-1.xsd' },
  post_url_test: 'https://pruesarrerak.bizkaia.eus/N3B4000M/aurkezpena',
  post_url_prod: 'https://sarrerak.bizkaia.eus/N3B4000M/aurkezpena',
  qr_url_test: 'https://batuz.eus/QRTBAI/',
  qr_url_prod: 'https://batuz.eus/QRTBAI/',
  cancel_url_test: 'https://pruesarrerak.bizkaia.eus/N3B4000M/aurkezpena',
  cancel_url_prod: 'https://sarrerak.bizkaia.eus/N3B4000M/aurkezpena',
};

/** `URLS_GIPUZKOA` (l10n_es_edi_tbai_agencies.py:62-79). */
export const URLS_GIPUZKOA: TbaiAgencyUrls = {
  sigpolicy_url: 'https://www.gipuzkoa.eus/TicketBAI/signature',
  sigpolicy_digest: '6NrKAm60o7u62FUQwzZew24ra2ve9PRQYwC21AM6In0=',
  xsd_url:
    'https://www.gipuzkoa.eus/documents/2456431/13761107/Esquemas+de+archivos+XSD+de+env%C3%ADo+y+anulaci%C3%B3n+de+factura_1_2.zip/2d116f8e-4d3a-bff0-7b03-df1cbb07ec52',
  xsd_name: { post: 'ticketBaiV1-2-1.xsd', cancel: 'Anula_ticketBaiV1-2-1.xsd' },
  post_url_test:
    'https://tbai-prep.egoitza.gipuzkoa.eus/WAS/HACI/HTBRecepcionFacturasWEB/rest/recepcionFacturas/alta',
  post_url_prod: 'https://tbai-z.egoitza.gipuzkoa.eus/sarrerak/alta',
  qr_url_test: 'https://tbai.prep.gipuzkoa.eus/qr/',
  qr_url_prod: 'https://tbai.egoitza.gipuzkoa.eus/qr/',
  cancel_url_test:
    'https://tbai-prep.egoitza.gipuzkoa.eus/WAS/HACI/HTBRecepcionFacturasWEB/rest/recepcionFacturas/anulacion',
  cancel_url_prod: 'https://tbai-z.egoitza.gipuzkoa.eus/sarrerak/baja',
};

const AGENCIES: Record<TbaiAgency, TbaiAgencyUrls> = {
  araba: URLS_ARABA,
  bizkaia: URLS_BIZKAIA,
  gipuzkoa: URLS_GIPUZKOA,
};

/** Keys that resolve to a string; keys ending with `_` gain `test`/`prod`. */
export type TbaiStringAgencyKey =
  | 'sigpolicy_url'
  | 'sigpolicy_digest'
  | 'post_url_'
  | 'qr_url_'
  | 'cancel_url_';

/**
 * `get_key` (l10n_es_edi_tbai_agencies.py:7-25): a key ending with `_` has a
 * `test` and a `prod` variant selected by `isTestEnv`; any other key is read
 * as-is. An unknown agency or key raises like Odoo's dict lookup.
 */
export function getKey(agency: TbaiAgency, key: 'xsd_url'): TbaiAgencyUrls['xsd_url'];
export function getKey(agency: TbaiAgency, key: 'xsd_name'): TbaiAgencyUrls['xsd_name'];
export function getKey(agency: TbaiAgency, key: TbaiStringAgencyKey, isTestEnv?: boolean): string;
export function getKey(agency: TbaiAgency, key: string, isTestEnv = true): unknown {
  const urls = AGENCIES[agency];
  if (!urls) throw new Error(`Unknown TicketBAI agency: ${agency}`);
  const resolved = key.endsWith('_') ? `${key}${isTestEnv ? 'test' : 'prod'}` : key;
  const value = (urls as unknown as Record<string, unknown>)[resolved];
  if (value === undefined) throw new Error(`Unknown TicketBAI agency key: ${resolved}`);
  return value;
}
