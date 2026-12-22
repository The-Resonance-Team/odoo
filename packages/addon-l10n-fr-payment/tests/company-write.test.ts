import { describe, expect, test } from 'bun:test';

import {
  changedFranceCompanies,
  companyWriteBranding,
  selectRebrandProviders,
  worldlineCompanyProviderDomain,
  type CompanyRef,
  type ImageFileReader,
  type PaymentProviderRef,
} from '@odoo/addon-l10n-fr-payment';

// Source: odoo-old/addons/l10n_fr_payment/models/res_company.py (Odoo 20 @
// 67611077d3ee).

const PNG = new Uint8Array([137, 80, 78, 71]);

function company(id: number, countryCode: string | null): CompanyRef {
  return { id, countryCode };
}

function provider(id: number, companyRef: CompanyRef | null): PaymentProviderRef {
  return { id, code: 'worldline', company: companyRef };
}

const readPng: ImageFileReader = () => PNG;

describe('the France membership difference (res_company.py:10-13)', () => {
  test('a company that left France', () => {
    expect(changedFranceCompanies([company(1, 'FR')], [company(1, 'BE')])).toEqual([
      company(1, 'FR'),
    ]);
  });

  test('a company that entered France', () => {
    expect(changedFranceCompanies([company(1, 'BE')], [company(1, 'GP')])).toEqual([
      company(1, 'GP'),
    ]);
  });

  test('an unchanged membership is not updated', () => {
    expect(changedFranceCompanies([company(1, 'FR')], [company(1, 'FR')])).toEqual([]);
    expect(changedFranceCompanies([company(1, 'BE')], [company(1, 'DE')])).toEqual([]);
  });

  test('leavers come first, then entrants, like recordset difference', () => {
    const result = changedFranceCompanies(
      [company(1, 'FR'), company(2, 'FR'), company(3, 'BE')],
      [company(1, 'BE'), company(2, 'FR'), company(3, 'FR')],
    );
    expect(result.map((entry) => entry.id)).toEqual([1, 3]);
  });
});

describe('the provider domain (res_company.py:15-18)', () => {
  test('the Worldline code and the updated company ids', () => {
    expect(worldlineCompanyProviderDomain([3, 1])).toEqual({
      code: 'worldline',
      companyIdIn: [3, 1],
    });
  });
});

describe('provider selection (res_company.py:14-22)', () => {
  const searched = provider(5, company(50, 'FR'));
  const fallback = provider(6, company(1, 'BE'));

  test('a non-empty search wins over the fallback', () => {
    expect(
      selectRebrandProviders({
        updatedCompanyIds: [1],
        searchedProviders: [searched],
        fallbackProviders: [fallback],
      }),
    ).toEqual([searched]);
  });

  test('an empty search falls back to the providers of the updated companies', () => {
    expect(
      selectRebrandProviders({
        updatedCompanyIds: [1, 2],
        searchedProviders: [],
        fallbackProviders: [fallback, provider(7, company(3, 'FR'))],
      }),
    ).toEqual([fallback]);
  });

  test('a fallback provider without a company is not selected', () => {
    expect(
      selectRebrandProviders({
        updatedCompanyIds: [1],
        searchedProviders: [],
        fallbackProviders: [provider(8, null)],
      }),
    ).toEqual([]);
  });
});

describe('the whole write decision (res_company.py:9-29)', () => {
  test('no France membership change writes nothing', () => {
    let calls = 0;
    const writes = companyWriteBranding({
      before: [company(1, 'FR')],
      after: [company(1, 'FR')],
      searchedProviders: [provider(5, company(50, 'FR'))],
      fallbackProviders: [],
      readImage: () => {
        calls += 1;
        return PNG;
      },
    });
    expect(writes).toEqual([]);
    expect(calls).toBe(0);
  });

  test('the searched providers are rebranded by their company country', () => {
    const writes = companyWriteBranding({
      before: [company(1, 'FR')],
      after: [company(1, 'BE')],
      searchedProviders: [provider(5, company(50, 'FR')), provider(6, company(60, 'BE'))],
      fallbackProviders: [],
      readImage: readPng,
    });
    expect(writes).toHaveLength(2);
    expect(writes[0].providerIds).toEqual([5]);
    expect(writes[0].values.name).toBe('CAWL (Worldline)');
    expect(writes[1].providerIds).toEqual([6]);
    expect(writes[1].values.name).toBe('Worldline');
  });

  test('the xmlid fallback is used when the search is empty', () => {
    const writes = companyWriteBranding({
      before: [company(1, 'BE')],
      after: [company(1, 'FR')],
      searchedProviders: [],
      fallbackProviders: [provider(6, company(1, 'FR'))],
      readImage: readPng,
    });
    expect(writes).toHaveLength(1);
    expect(writes[0].providerIds).toEqual([6]);
    expect(writes[0].values.name).toBe('CAWL (Worldline)');
  });

  test('an unmatched fallback writes nothing', () => {
    const writes = companyWriteBranding({
      before: [company(1, 'BE')],
      after: [company(1, 'FR')],
      searchedProviders: [],
      fallbackProviders: [provider(6, company(2, 'FR'))],
      readImage: readPng,
    });
    expect(writes).toEqual([]);
  });
});
