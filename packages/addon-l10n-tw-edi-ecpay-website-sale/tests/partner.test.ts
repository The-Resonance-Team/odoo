import { describe, expect, test } from 'bun:test';

import {
  REQUIRE_PAPER_FORMAT_FIELD,
  addRequirePaperFormatCommercialField,
  planAddressEcpayValues,
  prepareAddressFormEcpayValues,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

const company = {
  merchantId: '1234',
  hashKey: 'aaBBccDDeeFFggHH',
  hashIv: 'bbCCDDeeFFggHHaa',
  fiscalCountryCode: 'TW',
};

describe('addRequirePaperFormatCommercialField', () => {
  test('appends the paper format field to the super list', () => {
    expect(addRequirePaperFormatCommercialField(['name', 'vat'])).toEqual([
      'name',
      'vat',
      REQUIRE_PAPER_FORMAT_FIELD,
    ]);
  });

  test('the base list is not mutated and duplicates are not removed', () => {
    const base = ['name'];
    addRequirePaperFormatCommercialField(base);
    expect(base).toEqual(['name']);
    expect(addRequirePaperFormatCommercialField([REQUIRE_PAPER_FORMAT_FIELD])).toEqual([
      REQUIRE_PAPER_FORMAT_FIELD,
      REQUIRE_PAPER_FORMAT_FIELD,
    ]);
  });
});

describe('prepareAddressFormEcpayValues', () => {
  test('adds the partner flag for a TW ECPay company', () => {
    expect(
      prepareAddressFormEcpayValues({
        hasPartner: true,
        company,
        requirePaperFormat: true,
      }),
    ).toEqual({ l10n_tw_edi_require_paper_format: true });
    expect(
      prepareAddressFormEcpayValues({ hasPartner: true, company, requirePaperFormat: false }),
    ).toEqual({ l10n_tw_edi_require_paper_format: false });
  });

  test('no partner, no TW fiscal country or no credentials adds nothing', () => {
    expect(
      prepareAddressFormEcpayValues({ hasPartner: false, company, requirePaperFormat: true }),
    ).toEqual({});
    expect(
      prepareAddressFormEcpayValues({
        hasPartner: true,
        company: { ...company, fiscalCountryCode: 'VN' },
      }),
    ).toEqual({});
    expect(
      prepareAddressFormEcpayValues({ hasPartner: true, company: { merchantId: '1234' } }),
    ).toEqual({});
  });
});

describe('planAddressEcpayValues', () => {
  test('a B2B address always requires a paper copy and writes the parent contact', () => {
    expect(
      planAddressEcpayValues({
        company,
        parentName: 'Test Company',
        vat: '24153791',
        requirePaperFormatOption: '0',
        partnerHasParent: true,
      }),
    ).toEqual({
      isPrint: true,
      companyContact: {
        action: 'write',
        name: 'Test Company',
        vat: '24153791',
        requirePaperFormat: true,
      },
      orderIsPrint: true,
    });
  });

  test('a missing parent contact is created', () => {
    expect(
      planAddressEcpayValues({
        company,
        parentName: 'Test Company',
        partnerHasParent: false,
      })?.companyContact?.action,
    ).toBe('create');
  });

  test('a B2C address follows the paper format option', () => {
    expect(
      planAddressEcpayValues({ company, requirePaperFormatOption: '1', partnerHasParent: false }),
    ).toEqual({
      isPrint: true,
      partnerRequirePaperFormat: true,
      orderIsPrint: true,
    });
    expect(
      planAddressEcpayValues({ company, requirePaperFormatOption: '0', partnerHasParent: false }),
    ).toEqual({
      isPrint: false,
      partnerRequirePaperFormat: false,
      orderIsPrint: false,
    });
  });

  test('a non TW ECPay company plans nothing', () => {
    expect(
      planAddressEcpayValues({
        company: { ...company, fiscalCountryCode: 'VN' },
        parentName: 'Test Company',
        partnerHasParent: true,
      }),
    ).toBeUndefined();
  });
});
