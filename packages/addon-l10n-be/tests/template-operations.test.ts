import { describe, expect, test } from 'bun:test';

import {
  assertBeCashRoundingTargets,
  BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID,
  beCashRoundingDefault,
  beCashRoundingResetPlan,
  bePostLoadNonDeductibleAccount,
  beReconcileModelDefaults,
  beTemplateAccounts,
  BeDataError,
} from '@odoo/addon-l10n-be';

const thrown = (run: () => unknown): BeDataError => {
  try {
    run();
  } catch (error) {
    return error as BeDataError;
  }
  throw new Error('expected the call to throw');
};

describe('beReconcileModelDefaults (template_be.py:56-76)', () => {
  test('pins the cash discount model', () => {
    expect(beReconcileModelDefaults()).toEqual([
      {
        xmlid: 'escompte_template',
        name: {
          en_US: 'Cash Discount',
          fr: 'Escompte',
          nl: 'Betalingskorting',
          de: 'Skonto',
        },
        lines: [
          {
            account_id: { kind: 'ref', model: 'account.account', xmlid: 'a653' },
            amount_type: { kind: 'literal', value: 'percentage' },
            amount_string: { kind: 'literal', value: '100' },
            label: { kind: 'literal', value: 'Cash Discount Granted' },
          },
        ],
      },
    ]);
  });
});

describe('beCashRoundingDefault (template_be_comp.py:9-27, template_be_asso.py:9-27)', () => {
  test('company rounding', () => {
    expect(beCashRoundingDefault('be_comp')).toEqual({
      xmlid: 'cash_rounding_be_comp_05',
      name: {
        en_US: 'Round to 0.05',
        fr: 'Arrondi à 0.05',
        nl: 'Afronding tot 0.05',
        de: 'Rundung auf 0,05',
      },
      rounding: 0.05,
      strategy: 'add_invoice_line',
      roundingMethod: 'HALF-UP',
      profitAccountXmlid: 'a743',
      lossAccountXmlid: 'a643',
    });
  });

  test('association rounding uses a644 as loss account', () => {
    const rounding = beCashRoundingDefault('be_asso');
    expect(rounding.xmlid).toBe('cash_rounding_be_asso_05');
    expect(rounding.profitAccountXmlid).toBe('a743');
    expect(rounding.lossAccountXmlid).toBe('a644');
  });

  test('rounding accounts resolve in the template accounts', () => {
    expect(() => assertBeCashRoundingTargets('be_comp')).not.toThrow();
    expect(() => assertBeCashRoundingTargets('be_asso')).not.toThrow();
    const withoutA743 = beTemplateAccounts('be_comp').filter((row) => row.xmlid !== 'a743');
    const error = thrown(() => assertBeCashRoundingTargets('be_comp', withoutA743));
    expect(error).toBeInstanceOf(BeDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('cash_rounding.profitAccountXmlid');
    expect(error.message).toContain('account.account a743');
  });
});

describe('beCashRoundingResetPlan (template_be.py:84-96)', () => {
  test('clears both accounts when the rounding has one', () => {
    expect(
      beCashRoundingResetPlan('be_comp', { profitAccountId: 'p', lossAccountId: null }),
    ).toEqual({
      xmlid: 'cash_rounding_be_comp_05',
      clearProfitAccount: true,
      clearLossAccount: true,
    });
    expect(
      beCashRoundingResetPlan('be_asso', { profitAccountId: null, lossAccountId: 'l' }),
    ).toEqual({
      xmlid: 'cash_rounding_be_asso_05',
      clearProfitAccount: true,
      clearLossAccount: true,
    });
  });

  test('does nothing for the base template or an empty rounding', () => {
    expect(beCashRoundingResetPlan('be', { profitAccountId: 'p', lossAccountId: 'l' })).toBeNull();
    expect(beCashRoundingResetPlan('be_comp', null)).toBeNull();
    expect(
      beCashRoundingResetPlan('be_comp', { profitAccountId: null, lossAccountId: null }),
    ).toBeNull();
  });
});

describe('post-load and bank fees (template_be.py:78-104)', () => {
  test('only child templates assign the non-deductible account', () => {
    expect(bePostLoadNonDeductibleAccount('be')).toBeNull();
    expect(bePostLoadNonDeductibleAccount('be_comp')).toBe('a416');
    expect(bePostLoadNonDeductibleAccount('be_asso')).toBe('a416');
  });

  test('the bank fees account is the Belgian a6560', () => {
    expect(BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID).toBe('a6560');
    const xmlids = new Set(beTemplateAccounts('be').map((row) => row.xmlid));
    expect(xmlids.has(BE_BANK_FEES_RECONCILIATION_ACCOUNT_XMLID)).toBe(true);
  });
});
