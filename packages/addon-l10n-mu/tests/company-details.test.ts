import { describe, expect, test } from 'bun:test';

import { additionalIdentifier, companyDetailsWithBrn } from '@odoo/addon-l10n-mu';

describe('company details BRN (l10n_mu_account base_document_layout.py:10-17)', () => {
  test('a MU company with an MU_BRN appends it after a line break', () => {
    expect(companyDetailsWithBrn('<div>Port Louis</div>', 'MU', { MU_BRN: 'C12345678' })).toBe(
      '<div>Port Louis</div><br/> C12345678',
    );
  });

  test('no BRN or another country leaves the details unchanged', () => {
    expect(companyDetailsWithBrn('<div>Port Louis</div>', 'MU', {})).toBe('<div>Port Louis</div>');
    expect(companyDetailsWithBrn('<div>Port Louis</div>', 'MU', null)).toBe(
      '<div>Port Louis</div>',
    );
    expect(companyDetailsWithBrn('<div>Port Louis</div>', 'MU', { MU_BRN: '' })).toBe(
      '<div>Port Louis</div>',
    );
    expect(companyDetailsWithBrn('<div>Paris</div>', 'FR', { MU_BRN: 'C12345678' })).toBe(
      '<div>Paris</div>',
    );
    expect(companyDetailsWithBrn('<div>Paris</div>', null, { MU_BRN: 'C12345678' })).toBe(
      '<div>Paris</div>',
    );
  });

  test('the BRN is HTML-escaped like Markup % interpolation', () => {
    expect(companyDetailsWithBrn('', 'MU', { MU_BRN: `A & B <C> "D" 'E'` })).toBe(
      '<br/> A &amp; B &lt;C&gt; &#34;D&#34; &#39;E&#39;',
    );
  });

  test('additionalIdentifier is the additional_identifiers JSON lookup', () => {
    expect(additionalIdentifier({ MU_BRN: 'C1', OTHER: 'x' }, 'MU_BRN')).toBe('C1');
    expect(additionalIdentifier({ MU_BRN: 'C1' }, 'VAT')).toBeNull();
    expect(additionalIdentifier({}, 'MU_BRN')).toBeNull();
    expect(additionalIdentifier(null, 'MU_BRN')).toBeNull();
    expect(additionalIdentifier(undefined, 'MU_BRN')).toBeNull();
  });
});
