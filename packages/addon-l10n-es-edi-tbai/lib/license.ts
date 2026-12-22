// TicketBAI software licence values.
// Source: odoo-old/addons/l10n_es_edi_tbai/models/res_company.py:13-46,147-157.

import type { TbaiAgency } from './agencies';

/** The licence block rendered in `HuellaTBAI/Software` (template_invoice.xml:45-53). */
export interface TbaiLicense {
  readonly licenseName: string;
  readonly licenseNumber: string;
  readonly licenseNif: string;
  readonly softwareName: string;
  readonly softwareVersion: string;
}

/**
 * `L10N_ES_TBAI_LICENSE_DICT` (res_company.py:13-46). Translations are not
 * ported: the English source strings are kept. `release.version` is supplied
 * by the caller as `odooVersion`.
 */
export function l10nEsTbaiLicenseDict(
  odooVersion: string,
): Record<'production' | TbaiAgency, TbaiLicense> {
  return {
    production: {
      licenseName: 'Production license',
      licenseNumber: 'TBAIGI5A266A7CCDE1EC',
      licenseNif: 'N0251909H',
      softwareName: 'Odoo SA',
      softwareVersion: odooVersion,
    },
    araba: {
      licenseName: 'Test license (Araba)',
      licenseNumber: 'TBAIARbjjMClHKH00849',
      licenseNif: 'N0251909H',
      softwareName: 'Odoo SA',
      softwareVersion: odooVersion,
    },
    bizkaia: {
      licenseName: 'Test license (Bizkaia)',
      licenseNumber: 'TBAIBI00000000PRUEBA',
      licenseNif: 'A99800005',
      softwareName: 'SOFTWARE GARANTE TICKETBAI PRUEBA',
      softwareVersion: '1.0',
    },
    gipuzkoa: {
      licenseName: 'Test license (Gipuzkoa)',
      licenseNumber: 'TBAIGIPRE00000000965',
      licenseNif: 'N0251909H',
      softwareName: 'Odoo SA',
      softwareVersion: odooVersion,
    },
  };
}

/**
 * `_get_l10n_es_tbai_license_dict` (res_company.py:147-157): no licence when
 * TicketBAI is not enabled; in the test environment each agency has its own
 * test licence, in production there is a single one.
 */
export function getL10nEsTbaiLicenseDict(input: {
  isEnabled: boolean;
  isTestEnv: boolean;
  taxAgency: TbaiAgency | null;
  odooVersion: string;
}): TbaiLicense | Record<string, never> {
  if (!input.isEnabled) return {};
  const licenses = l10nEsTbaiLicenseDict(input.odooVersion);
  const key = input.isTestEnv ? input.taxAgency : 'production';
  if (!key || !(key in licenses)) {
    throw new Error(`No TicketBAI licence for agency ${String(key)}`);
  }
  return licenses[key as 'production' | TbaiAgency];
}
