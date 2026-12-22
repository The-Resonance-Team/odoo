import type { KmFiscalPosition } from './types';

/**
 * `account.fiscal.position` rows of l10n_km's chart templates.
 *
 * Provenance: l10n_km/data/template/account.fiscal.position-km.csv:2-3 and
 * account.fiscal.position-km_syscebnl.csv:2-3. `auto_apply` is true and
 * `vat_required` is the ORM default false where the cell is empty; the
 * `country_id` cell is the base.km ref (`base.` refs resolve to a country by
 * its lowercase code) or empty for the International position.
 */

/** `National` applies to Comoros partners, `International` to everyone else. */
export const KM_FISCAL_POSITIONS: readonly KmFiscalPosition[] = [
  {
    xmlid: 'fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.km',
  },
  {
    xmlid: 'fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
  },
];

/** The `km_syscebnl` chart positions (account.fiscal.position-km_syscebnl.csv:2-3). */
export const KM_SYSCEBNL_FISCAL_POSITIONS: readonly KmFiscalPosition[] = [
  {
    xmlid: 'syscebnl_fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.km',
  },
  {
    xmlid: 'syscebnl_fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
  },
];
