import { describe, expect, test } from 'bun:test';

import { computeEcpayTabInvisible, type TwEcpayCompany } from '@odoo/addon-l10n-tw-edi-ecpay-sale';

const twEnabled: TwEcpayCompany = {
  countryCode: 'TW',
  ecpay: { merchantId: '2000132', hashKey: 'key', hashIv: 'iv' },
};

describe('computeEcpayTabInvisible', () => {
  test('the tab is visible for a non-company partner of a TW ECPay company', () => {
    expect(
      computeEcpayTabInvisible({ commercialPartnerIsCompany: false, company: twEnabled }),
    ).toBe(false);
  });

  test('a company partner hides the tab', () => {
    expect(computeEcpayTabInvisible({ commercialPartnerIsCompany: true, company: twEnabled })).toBe(
      true,
    );
  });

  test('a non-TW company hides the tab', () => {
    expect(
      computeEcpayTabInvisible({
        commercialPartnerIsCompany: false,
        company: { ...twEnabled, countryCode: 'VN' },
      }),
    ).toBe(true);
    expect(
      computeEcpayTabInvisible({
        commercialPartnerIsCompany: false,
        company: { ...twEnabled, countryCode: false },
      }),
    ).toBe(true);
  });

  test('a TW company without complete ECPay credentials hides the tab', () => {
    expect(
      computeEcpayTabInvisible({
        commercialPartnerIsCompany: false,
        company: { countryCode: 'TW', ecpay: { merchantId: '2000132' } },
      }),
    ).toBe(true);
    expect(
      computeEcpayTabInvisible({
        commercialPartnerIsCompany: false,
        company: { countryCode: 'TW', ecpay: {} },
      }),
    ).toBe(true);
  });
});
