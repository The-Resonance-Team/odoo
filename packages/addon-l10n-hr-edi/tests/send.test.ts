import { describe, expect, test } from 'bun:test';

import {
  hrDefaultInvoiceEdiFormat,
  hrMojeracunApplicableToCompany,
  hrMojeracunApplicableToMove,
  hrMoveConstraintError,
  hrMovesFailedFileGeneration,
  hrPostFiscalUserId,
  type HrMoveConstraintInput,
} from '@odoo/addon-l10n-hr-edi';

const validLine = {
  displayType: 'product',
  kpdCategoryId: '01.11.11',
  taxes: [{ taxExigibility: 'on_invoice' as const }],
};

const valid: HrMoveConstraintInput = {
  countryCode: 'HR',
  operatorName: 'Operator',
  operatorOib: '01234567896',
  processType: 'P1',
  customerDefinedProcessName: null,
  lines: [validLine],
};

describe('HR sending constraints', () => {
  test('a complete Croatian invoice passes', () => {
    expect(hrMoveConstraintError(valid)).toBeNull();
  });

  test('a move outside Croatia skips every HR check', () => {
    expect(
      hrMoveConstraintError({
        countryCode: 'BE',
        lines: [{ displayType: 'product', taxes: [] }],
      }),
    ).toBeNull();
  });

  test('the operator label is required first', () => {
    expect(hrMoveConstraintError({ ...valid, operatorName: null })).toEqual({
      message: 'Operator label is required for sending invoices in Croatia.',
      kind: 'user',
    });
  });

  test('the operator OIB is required next', () => {
    expect(hrMoveConstraintError({ ...valid, operatorOib: null })).toEqual({
      message: 'Operator OIB is required for sending invoices in Croatia.',
      kind: 'user',
    });
  });

  test('KPD is required on every product line except for P4', () => {
    const missingKpd = { ...valid, lines: [{ ...validLine, kpdCategoryId: null }] };
    expect(hrMoveConstraintError(missingKpd)?.message).toBe(
      'KPD categories must be defined on every invoice line for any Business Process Type other than P4.',
    );
    expect(hrMoveConstraintError({ ...missingKpd, processType: 'P4' })).toBeNull();
  });

  test('P99 requires the custom process name', () => {
    expect(
      hrMoveConstraintError({ ...valid, processType: 'P99', customerDefinedProcessName: null })
        ?.message,
    ).toBe('Name of custom business process is required for Business Process Type P99.');
  });

  test('all taxes must agree on cash basis', () => {
    const error = hrMoveConstraintError({
      ...valid,
      lines: [
        validLine,
        {
          displayType: 'product',
          kpdCategoryId: '01.11.11',
          taxes: [{ taxExigibility: 'on_payment', invoiceLegalNotes: 'note' }],
        },
      ],
    });
    expect(error).toEqual({
      message: 'For Croatia, all VAT taxes on an invoice should either be cash basis or not.',
      kind: 'validation',
    });
  });

  test('cash-basis taxes need legal notes', () => {
    expect(
      hrMoveConstraintError({
        ...valid,
        lines: [
          {
            displayType: 'product',
            kpdCategoryId: '01.11.11',
            taxes: [{ taxExigibility: 'on_payment', invoiceLegalNotes: null }],
          },
        ],
      }),
    ).toEqual({
      message: 'For Croatia, Legal Notes should be provided for all cash basis taxes.',
      kind: 'validation',
    });
  });

  test('a move without product lines fails the exigibility set check like Odoo', () => {
    expect(
      hrMoveConstraintError({
        ...valid,
        lines: [{ displayType: 'tax', taxes: [] }],
      })?.message,
    ).toBe('For Croatia, all VAT taxes on an invoice should either be cash basis or not.');
  });
});

describe('HR MojEracun applicability', () => {
  test('a company must be connected and Croatian', () => {
    expect(hrMojeracunApplicableToCompany({ connectionState: 'active', countryCode: 'HR' })).toBe(
      true,
    );
    expect(hrMojeracunApplicableToCompany({ connectionState: 'active', countryCode: 'BE' })).toBe(
      false,
    );
    expect(hrMojeracunApplicableToCompany({ connectionState: 'inactive', countryCode: 'HR' })).toBe(
      false,
    );
  });

  test('a move needs a partner VAT and either a new or resendable XML', () => {
    const company = { connectionState: 'active', countryCode: 'HR' };
    expect(
      hrMojeracunApplicableToMove({
        company,
        partnerVat: 'HR68139364755',
        needUblCiiXml: true,
        hasUblCiiXml: false,
      }),
    ).toBe(true);
    expect(
      hrMojeracunApplicableToMove({
        company,
        partnerVat: 'HR68139364755',
        needUblCiiXml: false,
        hasUblCiiXml: true,
        merDocumentStatus: '50',
      }),
    ).toBe(true);
    expect(
      hrMojeracunApplicableToMove({
        company,
        partnerVat: 'HR68139364755',
        needUblCiiXml: false,
        hasUblCiiXml: true,
        merDocumentStatus: '20',
      }),
    ).toBe(false);
    expect(
      hrMojeracunApplicableToMove({
        company,
        partnerVat: null,
        needUblCiiXml: true,
        hasUblCiiXml: false,
      }),
    ).toBe(false);
  });

  test('sending through MojEracun forces ubl_hr', () => {
    expect(hrDefaultInvoiceEdiFormat(['mojeracun', 'email'], 'ubl_bis3')).toBe('ubl_hr');
    expect(hrDefaultInvoiceEdiFormat(['email'], 'ubl_bis3')).toBe('ubl_bis3');
  });

  test('only moves blocked while generating a MojEracun file are marked 50', () => {
    const moves = new Map([
      ['a', { sendingMethods: ['mojeracun'], blockingError: 'boom' }],
      ['b', { sendingMethods: ['mojeracun'] }],
      ['c', { sendingMethods: ['email'], blockingError: 'boom' }],
    ]);
    expect(hrMovesFailedFileGeneration(moves)).toEqual(['a']);
  });
});

describe('HR posting fiscal user', () => {
  test('a Croatian sales document without a fiscal user takes the current partner', () => {
    expect(
      hrPostFiscalUserId({
        countryCode: 'HR',
        moveType: 'out_invoice',
        isSaleDocument: true,
        fiscalUserId: null,
        currentUserPartnerId: 7,
      }),
    ).toBe(7);
    expect(
      hrPostFiscalUserId({
        countryCode: 'HR',
        moveType: 'out_invoice',
        isSaleDocument: true,
        fiscalUserId: 3,
        currentUserPartnerId: 7,
      }),
    ).toBe(3);
    expect(
      hrPostFiscalUserId({
        countryCode: 'BE',
        moveType: 'out_invoice',
        isSaleDocument: true,
        fiscalUserId: null,
        currentUserPartnerId: 7,
      }),
    ).toBeNull();
  });
});
