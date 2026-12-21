import { describe, expect, test } from 'bun:test';

import { itExonerationIssues, type ItExonerationInput } from '@odoo/addon-l10n-it';

const input = (overrides: Partial<ItExonerationInput> = {}): ItExonerationInput => ({
  countryCode: 'IT',
  amountType: 'percent',
  amount: '0.0',
  exemptReason: null,
  invoiceLegalNotesHtml: null,
  isSplitPayment: false,
  ...overrides,
});

describe('itExonerationIssues (l10n_it account_tax.py:37-48)', () => {
  test('a non-Italian tax has no issue', () => {
    expect(itExonerationIssues(input({ countryCode: 'DE' }))).toEqual([]);
    expect(itExonerationIssues(input({ countryCode: null }))).toEqual([]);
  });

  test('a 0% percent tax needs an exoneration code and legal notes', () => {
    expect(itExonerationIssues(input())).toEqual([
      {
        kind: 'validation',
        code: 'zero_tax_requires_exoneration',
        message:
          'If the tax amount is 0%, you must enter the exoneration code and the related legal notes.',
      },
    ]);
    expect(itExonerationIssues(input({ exemptReason: 'N1' }))).toHaveLength(1);
    expect(itExonerationIssues(input({ invoiceLegalNotesHtml: '<p>Art. 15</p>' }))).toHaveLength(1);
  });

  test('code plus visible legal notes satisfies the 0% check', () => {
    expect(
      itExonerationIssues(
        input({ exemptReason: 'N1', invoiceLegalNotesHtml: '<p>Art. 15 DPR 633/1972</p>' }),
      ),
    ).toEqual([]);
  });

  test('empty HTML has no visible text', () => {
    expect(
      itExonerationIssues(input({ exemptReason: 'N1', invoiceLegalNotesHtml: '<p></p>' })),
    ).toHaveLength(1);
    expect(
      itExonerationIssues(input({ exemptReason: 'N1', invoiceLegalNotesHtml: '&nbsp; ' })),
    ).toHaveLength(1);
    expect(
      itExonerationIssues(input({ exemptReason: 'N1', invoiceLegalNotesHtml: '<p> </p>' })),
    ).toHaveLength(1);
  });

  test('non-zero and non-percent taxes are not checked', () => {
    expect(itExonerationIssues(input({ amount: '22.0' }))).toEqual([]);
    expect(itExonerationIssues(input({ amountType: 'group' }))).toEqual([]);
    expect(itExonerationIssues(input({ amount: '-0.0' }))).toHaveLength(1);
  });

  test("split payment is incompatible with the exact 'N6' code", () => {
    expect(
      itExonerationIssues(input({ amount: '22.0', exemptReason: 'N6', isSplitPayment: true })),
    ).toEqual([
      {
        kind: 'user',
        code: 'split_payment_incompatible_with_n6',
        message: "Split Payment is not compatible with exoneration of kind 'N6'",
      },
    ]);
    expect(
      itExonerationIssues(input({ amount: '22.0', exemptReason: 'N6.1', isSplitPayment: true })),
    ).toEqual([]);
    expect(itExonerationIssues(input({ amount: '22.0', exemptReason: 'N6' }))).toEqual([]);
  });

  test('Odoo raises the validation issue before the user issue', () => {
    const issues = itExonerationIssues(
      input({ exemptReason: 'N6', invoiceLegalNotesHtml: '<p>note</p>', isSplitPayment: true }),
    );
    expect(issues.map((issue) => issue.kind)).toEqual(['user']);
    const both = itExonerationIssues(input({ exemptReason: 'N6', isSplitPayment: true }));
    expect(both.map((issue) => issue.kind)).toEqual(['validation', 'user']);
  });
});
