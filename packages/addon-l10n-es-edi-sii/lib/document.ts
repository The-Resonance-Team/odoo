/**
 * SII document helpers: web-service header, attachment name, agency endpoints.
 *
 * Port of l10n_es_edi_sii/models/l10n_es_edi_sii_document.py:10-27 (constants),
 * :178-195 (`_get_attachment_name`, `_get_web_service_header`) and :160-176
 * (`_get_agency_urls`), plus the communication type of
 * models/account_move.py:311.
 */
import type { SiiCompany, SiiTaxAgency } from './types';

export const AEAT_BASE_URL =
  'https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/ssii_1_1/fact/ws';
export const AEAT_TEST_BASE_URL = 'https://prewww1.aeat.es/wlpl/SSII-FACT/ws';
export const BIZKAIA_BASE_URL = 'https://www.bizkaia.eus/ogasuna/sii/documentos';
export const BIZKAIA_TEST_BASE_URL = 'https://pruapps.bizkaia.eus/SSII-FACT/ws';
export const GIPUZKOA_BASE_URL = 'https://egoitza.gipuzkoa.eus/ogasuna/sii/ficheros/v1.1';
export const GIPUZKOA_TEST_BASE_URL = 'https://sii-prep.egoitza.gipuzkoa.eus/JBS/HACI/SSII-FACT/ws';
export const NAVARRA_BASE_URL = AEAT_BASE_URL;
export const NAVARRA_ADDRESS =
  'https://siihacienda.navarra.es/SII_PRODUCCION.proxy/SiiMensajesXsdHandlet.ashx';
export const NAVARRA_TEST_ADDRESS =
  'https://siihacienda.navarra.es/SII_PRUEBAS.proxy/SiiMensajesXsdHandlet.ashx';

/** `A1` when a previous document already has a CSV and this is not a cancellation. */
export function communicationType(hasRegistrationCsv: boolean, cancel: boolean): 'A0' | 'A1' {
  return hasRegistrationCsv && !cancel ? 'A1' : 'A0';
}

export interface SiiWebServiceHeader {
  IDVersionSii: '1.1';
  Titular: { NombreRazon: string; NIF: string | null };
  TipoComunicacion: 'A0' | 'A1';
}

/** `_get_web_service_header`: the common `Cabecera` of every SII payload. */
export function webServiceHeader(
  company: Pick<SiiCompany, 'name' | 'vat'>,
  communication: 'A0' | 'A1',
): SiiWebServiceHeader {
  const vat = company.vat ?? null;
  return {
    IDVersionSii: '1.1',
    Titular: {
      NombreRazon: company.name ? company.name.slice(0, 120) : '',
      NIF: vat && vat.startsWith('ES') ? vat.slice(2) : vat,
    },
    TipoComunicacion: communication,
  };
}

/** `_get_attachment_name`: `sii_<move name with / -> _>_<document id>.json`. */
export function attachmentName(moveName: string, documentId: number): string {
  return `sii_${moveName.replaceAll('/', '_')}_${documentId}.json`;
}

export interface SiiAgencyConnection {
  /** WSDL url. */
  readonly url: string;
  /** Production SOAP address, when it differs from the WSDL location. */
  readonly address?: string;
  /** Test SOAP address. */
  readonly testUrl?: string;
  /** Navarra needs the `sum`/`sum1` XML namespaces on the header. */
  readonly customNavarra?: boolean;
}

/** `_get_agency_urls`: the WSDL and addresses per tax agency and document direction. */
export function agencyConnection(
  agency: SiiTaxAgency | null | undefined,
  isSale: boolean,
): SiiAgencyConnection | null {
  const suffix = isSale ? 'Emitidas' : 'Recibidas';

  if (agency === 'navarra') {
    return {
      url: `${NAVARRA_BASE_URL}/SuministroFact${suffix}.wsdl`,
      address: NAVARRA_ADDRESS,
      testUrl: NAVARRA_TEST_ADDRESS,
      customNavarra: true,
    };
  }

  const baseUrls: Record<string, readonly [string, string]> = {
    aeat: [AEAT_BASE_URL, AEAT_TEST_BASE_URL],
    bizkaia: [BIZKAIA_BASE_URL, BIZKAIA_TEST_BASE_URL],
    gipuzkoa: [GIPUZKOA_BASE_URL, GIPUZKOA_TEST_BASE_URL],
  };
  const urls = agency ? baseUrls[agency] : undefined;
  if (!urls) return null;

  const [baseUrl, testBaseUrl] = urls;
  const testPath = isSale ? 'fe/SiiFactFEV1SOAP' : 'fr/SiiFactFRV1SOAP';
  return {
    url: `${baseUrl}/SuministroFact${suffix}.wsdl`,
    testUrl: `${testBaseUrl}/${testPath}`,
  };
}

/**
 * The SOAP address `_get_zeep_operation` binds: the test address in test
 * mode, the production address otherwise; undefined keeps the WSDL location.
 */
export function agencyAddress(
  connection: SiiAgencyConnection,
  testEnvironment: boolean,
): string | undefined {
  if (testEnvironment) return connection.testUrl;
  return connection.address;
}
