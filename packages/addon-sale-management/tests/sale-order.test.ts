// Odoo 20 source: odoo-old/addons/sale_management/models/sale_order.py.
// Odoo cases: addons/sale_management/tests/test_sale_order.py
// test_01_template_without_pricelist applies a template, and
// test_save_as_template_does_not_alter_origingal_so saves an order as template.
import { describe, expect, test } from 'bun:test';

import type { ComparableOrderLine } from '../index';

import {
  areTemplateLinesEquivalent,
  computeTemplateFieldOverrides,
  computeTemplateNote,
  computeTemplateValidityDate,
  getConfirmationTemplate,
  planTemplateOrderLines,
  prepareTemplateOrderValues,
  shouldSendTemplateMail,
} from '../index';

describe('computeTemplateNote (_compute_note, :31-36)', () => {
  test('a non-empty template note wins, an empty one keeps the order note', () => {
    expect(
      computeTemplateNote({
        currentNote: 'order',
        templateNote: 'template',
        templateNoteIsEmpty: false,
      }),
    ).toBe('template');
    expect(
      computeTemplateNote({ currentNote: 'order', templateNote: '', templateNoteIsEmpty: true }),
    ).toBe('order');
  });
});

describe('computeTemplateFieldOverrides (:38-62)', () => {
  const base = {
    hasTemplate: true,
    requireSignature: false,
    prepaymentPercent: 0,
    journalId: null,
    templateRequireSignature: true,
    templatePrepaymentPercent: 0.25,
    templateJournalId: 7n,
  };

  test('the template values replace the order ones', () => {
    expect(computeTemplateFieldOverrides(base)).toEqual({
      requireSignature: true,
      prepaymentPercent: 0.25,
      journalId: 7n,
    });
  });

  test('without a template the order values are kept', () => {
    expect(computeTemplateFieldOverrides({ ...base, hasTemplate: false })).toEqual({
      requireSignature: false,
      prepaymentPercent: 0,
      journalId: null,
    });
  });
});

describe('computeTemplateValidityDate (_compute_validity_date, :50-56)', () => {
  test('a positive duration sets today plus the days', () => {
    expect(
      computeTemplateValidityDate({
        currentValidityDate: null,
        today: '2026-01-30',
        numberOfDays: 3,
      }),
    ).toBe('2026-02-02');
  });

  test('a zero or negative duration keeps the current date', () => {
    expect(
      computeTemplateValidityDate({
        currentValidityDate: '2026-01-01',
        today: '2026-01-30',
        numberOfDays: 0,
      }),
    ).toBe('2026-01-01');
    expect(
      computeTemplateValidityDate({
        currentValidityDate: null,
        today: '2026-01-30',
        numberOfDays: -2,
      }),
    ).toBeNull();
  });
});

describe('planTemplateOrderLines (_onchange_sale_order_template_id, :66-88)', () => {
  test('no template line leaves a clear command only', () => {
    expect(planTemplateOrderLines([])).toEqual([[5]]);
  });

  test('the first created line gets sequence -99', () => {
    expect(
      planTemplateOrderLines([
        { name: 'A', sequence: 10 },
        { name: 'B', sequence: 10 },
      ]),
    ).toEqual([[5], [0, 0, { name: 'A', sequence: -99 }], [0, 0, { name: 'B', sequence: 10 }]]);
  });

  test('the input values are not mutated', () => {
    const values = [{ name: 'A', sequence: 10 }];
    planTemplateOrderLines(values);
    expect(values).toEqual([{ name: 'A', sequence: 10 }]);
  });
});

describe('areTemplateLinesEquivalent (_onchange_partner_id, :90-114)', () => {
  const line: ComparableOrderLine = {
    productId: 1n,
    productUomId: 2n,
    productUomQty: 3,
    displayType: false,
  };

  test('identical lines are equivalent', () => {
    expect(areTemplateLinesEquivalent([line], [{ ...line }])).toBe(true);
  });

  test('a different quantity, product, UoM or display type is not', () => {
    expect(areTemplateLinesEquivalent([line], [{ ...line, productUomQty: 4 }])).toBe(false);
    expect(areTemplateLinesEquivalent([line], [{ ...line, productId: 9n }])).toBe(false);
    expect(areTemplateLinesEquivalent([line], [{ ...line, productUomId: 9n }])).toBe(false);
    expect(areTemplateLinesEquivalent([line], [{ ...line, displayType: 'line_note' }])).toBe(false);
  });

  test('a different number of lines is not equivalent', () => {
    expect(areTemplateLinesEquivalent([line], [])).toBe(false);
    expect(areTemplateLinesEquivalent([], [line])).toBe(false);
    expect(areTemplateLinesEquivalent([], [])).toBe(true);
  });

  test('False and null display types are the same Odoo value', () => {
    expect(areTemplateLinesEquivalent([line], [{ ...line, displayType: null }])).toBe(true);
  });
});

describe('getConfirmationTemplate and shouldSendTemplateMail (:118-134)', () => {
  test('the template mail wins over the base one', () => {
    expect(getConfirmationTemplate(5n, 6n)).toBe(5n);
    expect(getConfirmationTemplate(null, 6n)).toBe(6n);
  });

  test('the template mail is sent only when the confirmation did not send mail', () => {
    expect(shouldSendTemplateMail({ sendEmailContext: false, templateMailTemplateId: 5n })).toBe(
      true,
    );
    expect(shouldSendTemplateMail({ sendEmailContext: true, templateMailTemplateId: 5n })).toBe(
      false,
    );
    expect(shouldSendTemplateMail({ sendEmailContext: false, templateMailTemplateId: null })).toBe(
      false,
    );
  });
});

describe('prepareTemplateOrderValues (_prepare_template_order_values, :150-173)', () => {
  test('the template create values include the copied lines', () => {
    expect(
      prepareTemplateOrderValues({
        orderName: 'S00001',
        companyId: 1n,
        currencyId: 2n,
        journalId: 3n,
        note: '<p>Terms</p>',
        requireSignature: true,
        prepaymentPercent: 0.5,
        templateLineCommands: [[0, 0, { name: 'A', sequence: -99 }]],
      }),
    ).toEqual({
      name: 'Template from S00001',
      company_id: 1n,
      currency_id: 2n,
      journal_id: 3n,
      note: '<p>Terms</p>',
      require_signature: true,
      prepayment_percent: 0.5,
      sale_order_template_line_ids: [[0, 0, { name: 'A', sequence: -99 }]],
    });
  });
});
