import { describe, expect, test } from 'bun:test';

import { defaultReportFooter } from '@odoo/addon-l10n-fr-account';

/** odoo-old/addons/l10n_fr_account/models/base_document_layout.py:8-14. */
describe('document layout footer', () => {
  test('a French company with a SIRET appends it to the base footer', () => {
    expect(
      defaultReportFooter({
        baseFooter: 'My company',
        companyCountryCode: 'FR',
        siret: '78467169500087',
      }),
    ).toBe('My company<br/>SIRET: 78467169500087');
  });

  test('no SIRET, no French country or no base footer keeps the base footer', () => {
    expect(
      defaultReportFooter({ baseFooter: 'My company', companyCountryCode: 'FR', siret: null }),
    ).toBe('My company');
    expect(
      defaultReportFooter({
        baseFooter: 'My company',
        companyCountryCode: 'DE',
        siret: '78467169500087',
      }),
    ).toBe('My company');
    expect(
      defaultReportFooter({ baseFooter: '', companyCountryCode: 'FR', siret: '78467169500087' }),
    ).toBe('<br/>SIRET: 78467169500087');
  });
});
