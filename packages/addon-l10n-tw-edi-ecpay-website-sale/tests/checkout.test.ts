import { describe, expect, test } from 'bun:test';

import {
  INVOICING_INFO_STEP_HREF,
  addInvoicingInfoBreadcrumbDomain,
  checkInvoicingInfoCompletion,
  shouldExcludeInvoicingInfoStep,
  validateCheckoutStepCompletion,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

const enabled = { merchantId: '1234', hashKey: 'aaBBccDDeeFFggHH', hashIv: 'bbCCDDeeFFggHHaa' };

describe('checkInvoicingInfoCompletion', () => {
  test('an enabled company without a carrier or a paper copy keeps the step incomplete', () => {
    expect(checkInvoicingInfoCompletion({ company: enabled })).toBe(INVOICING_INFO_STEP_HREF);
  });

  test('a carrier type or a love code completes the step', () => {
    expect(checkInvoicingInfoCompletion({ company: enabled, carrierType: '4' })).toBeUndefined();
    expect(checkInvoicingInfoCompletion({ company: enabled, loveCode: '123' })).toBeUndefined();
  });

  test('a required paper copy completes the step', () => {
    expect(
      checkInvoicingInfoCompletion({ company: enabled, requirePaperFormat: true }),
    ).toBeUndefined();
  });

  test('the step check ignores the fiscal country, unlike the address checks', () => {
    // website_checkout_step.py:16 calls only _is_ecpay_enabled().
    expect(checkInvoicingInfoCompletion({ company: { ...enabled, fiscalCountryCode: 'VN' } })).toBe(
      INVOICING_INFO_STEP_HREF,
    );
  });

  test('incomplete credentials never require the step', () => {
    expect(checkInvoicingInfoCompletion({ company: { merchantId: '1234' } })).toBeUndefined();
    expect(checkInvoicingInfoCompletion({ company: {} })).toBeUndefined();
  });
});

describe('validateCheckoutStepCompletion', () => {
  test('dispatches only the invoicing-info href to its check', () => {
    expect(
      validateCheckoutStepCompletion({ stepHref: INVOICING_INFO_STEP_HREF, company: enabled }),
    ).toBe(INVOICING_INFO_STEP_HREF);
    expect(
      validateCheckoutStepCompletion({
        stepHref: INVOICING_INFO_STEP_HREF,
        company: enabled,
        carrierType: '3',
      }),
    ).toBeUndefined();
  });

  test('other steps fall through to super', () => {
    expect(
      validateCheckoutStepCompletion({ stepHref: '/shop/address', company: enabled }),
    ).toBeUndefined();
  });
});

describe('invoicing info breadcrumb domain', () => {
  const base = [
    ['website_id', '=', 1],
    ['is_published', '=', true],
  ] as const;

  test('an enabled company without a paper copy keeps the step in the breadcrumb', () => {
    expect(shouldExcludeInvoicingInfoStep({ company: enabled })).toBe(false);
    expect(addInvoicingInfoBreadcrumbDomain(base, { company: enabled })).toEqual([...base]);
  });

  test('a paper copy excludes the step', () => {
    expect(shouldExcludeInvoicingInfoStep({ company: enabled, requirePaperFormat: true })).toBe(
      true,
    );
    expect(
      addInvoicingInfoBreadcrumbDomain(base, { company: enabled, requirePaperFormat: true }),
    ).toEqual([...base, ['step_href', '!=', INVOICING_INFO_STEP_HREF]]);
  });

  test('a company without complete credentials excludes the step', () => {
    expect(shouldExcludeInvoicingInfoStep({ company: {} })).toBe(true);
    expect(addInvoicingInfoBreadcrumbDomain([], { company: {} })).toEqual([
      ['step_href', '!=', INVOICING_INFO_STEP_HREF],
    ]);
  });

  test('the base domain is not mutated', () => {
    const original = [['website_id', '=', 1]] as const;
    addInvoicingInfoBreadcrumbDomain(original, { company: {} });
    expect(original).toEqual([['website_id', '=', 1]]);
  });
});
