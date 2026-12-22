// SistemaInformatico block and AEAT endpoints.
import type { PartnerIdValues } from './types';

export const VERIFACTU_VERSION = '1.0';

/** Inputs of `_render_vals_SistemaInformatico` (verifactu_document.py:878-905). */
export interface SistemaInformaticoInput {
  /** Companies with fiscal country ES, counted with limit 2 (only whether it is above 1 matters). */
  spanishCompaniesOnDbCount: number;
  /** `odoo.release.version`. */
  version: string;
  /** `_get_db_identifier()`: the SHA-256 of `database.uuid`. */
  databaseIdentifier: string;
}

export interface SistemaInformatico {
  NombreRazon: string;
  IDOtro: { CodigoPais: string; IDType: string; ID: string };
  NombreSistemaInformatico: string;
  IdSistemaInformatico: string;
  Version: string;
  NumeroInstalacion: string;
  TipoUsoPosibleSoloVerifactu: 'S';
  TipoUsoPosibleMultiOT: 'S';
  IndicadorMultiplesOT: 'S' | 'N';
}

/**
 * `_render_vals_SistemaInformatico` (verifactu_document.py:878-905): the self-certified
 * software declaration. `IndicadorMultiplesOT` is `S` when more than one Spanish company
 * exists. The company count, release version and installation number are supplied.
 */
export function renderSistemaInformatico(input: SistemaInformaticoInput): {
  SistemaInformatico: SistemaInformatico;
} {
  return {
    SistemaInformatico: {
      NombreRazon: 'Odoo SA',
      IDOtro: { CodigoPais: 'BE', IDType: '02', ID: 'BE0477472701' },
      NombreSistemaInformatico: 'Odoo',
      IdSistemaInformatico: '00',
      Version: input.version,
      NumeroInstalacion: input.databaseIdentifier,
      TipoUsoPosibleSoloVerifactu: 'S',
      TipoUsoPosibleMultiOT: 'S',
      IndicadorMultiplesOT: input.spanishCompaniesOnDbCount > 1 ? 'S' : 'N',
    },
  };
}

export interface VerifactuEndpoints {
  wsdl: { url: string; service: string; registration: string; port: string | null };
  verifactu: string;
  QR: string;
}

/**
 * `_l10n_es_edi_verifactu_get_endpoints` (res_company.py:23-47): the test environment
 * defaults to true (res_company.py:20-21) and switches both the WSDL port and the SOAP/QR
 * hosts.
 */
export function verifactuEndpoints(testEnvironment: boolean): VerifactuEndpoints {
  const wsdlBase = {
    url: 'https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SistemaFacturacion.wsdl',
    service: 'sfVerifactu',
    registration: 'RegFactuSistemaFacturacion',
    port: null,
  };
  if (testEnvironment) {
    return {
      wsdl: { ...wsdlBase, port: 'SistemaVerifactuPruebas' },
      verifactu: 'https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
      QR: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR',
    };
  }
  return {
    wsdl: { ...wsdlBase, port: 'SistemaVerifactu' },
    verifactu:
      'https://www1.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
    QR: 'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR',
  };
}

/** `_l10n_es_edi_verifactu_get_obligado_partner` on a document (verifactu_document.py:958-969). */
export function documentObligadoPartner(input: {
  moveObligadoPartner: PartnerIdValues | null;
  companyPartner: PartnerIdValues;
}): PartnerIdValues {
  return input.moveObligadoPartner ?? input.companyPartner;
}
