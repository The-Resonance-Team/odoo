import { describe, expect, test } from 'bun:test';

import {
  latamCheckJournalTemplateValues,
  latamCheckOutstandingAccountTemplateValues,
  thirdPartyChecksCountryCodes,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_chart_template.py.

describe('chart template fragments', () => {
  test('third party checks are only created for Argentina', () => {
    expect(thirdPartyChecksCountryCodes()).toEqual(['AR']);
  });

  test('Argentina gets the two check journals', () => {
    const values = latamCheckJournalTemplateValues('AR');
    expect(values?.thirdPartyCheck).toEqual({
      name: 'Third Party Checks',
      type: 'cash',
      outboundPaymentMethodLines: [
        {
          paymentMethodCode: 'out_third_party_checks',
          paymentAccountKey: 'base_outstanding_payments',
        },
      ],
      inboundPaymentMethodLines: [
        {
          paymentMethodCode: 'new_third_party_checks',
          paymentAccountKey: 'base_outstanding_receipts',
        },
        {
          paymentMethodCode: 'in_third_party_checks',
          paymentAccountKey: 'base_outstanding_receipts',
        },
      ],
    });
    expect(values?.rejectedThirdPartyCheck.name).toBe('Rejected Third Party Checks');
    expect(values?.rejectedThirdPartyCheck.outboundPaymentMethodLines).toEqual(
      values?.thirdPartyCheck.outboundPaymentMethodLines,
    );
  });

  test('other countries get no check journals', () => {
    expect(latamCheckJournalTemplateValues('PE')).toBeNull();
    expect(latamCheckJournalTemplateValues(null)).toBeNull();
  });

  test('Argentina gets the two outstanding accounts', () => {
    const values = latamCheckOutstandingAccountTemplateValues('AR');
    expect(values?.baseOutstandingReceipts).toEqual({
      name: 'Outstanding Receipts',
      parentPrefix: '1.1.1.02.',
      code: '1.1.1.02.003',
      reconcile: true,
      accountType: 'asset_current',
    });
    expect(values?.baseOutstandingPayments.code).toBe('1.1.1.02.004');
  });

  test('other countries get no outstanding accounts', () => {
    expect(latamCheckOutstandingAccountTemplateValues('CL')).toBeNull();
    expect(latamCheckOutstandingAccountTemplateValues(null)).toBeNull();
  });
});
