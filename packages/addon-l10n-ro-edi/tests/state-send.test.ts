import { describe, expect, test } from 'bun:test';

import {
  PRE_SEND_ERROR_MESSAGES,
  applyRoEdiFormatBeforeRender,
  checkFetchInvoicesStartDate,
  computeExtraEdiCheckboxes,
  computeFetchInvoicesNbDays,
  computeRoEdiState,
  computeShowFetchStatusButton,
  computeShowResetToDraftButton,
  downloadAttachmentAction,
  fetchInvoicesFromDateAction,
  generateTokenAction,
  getDefaultExtraEdis,
  getPreSendErrors,
  getWaitingMovesAlert,
  isRoEdiApplicable,
  openFetchInvoicesWizardAction,
  planSendInvoiceResult,
  selectInvoiceXmlData,
} from '../index';

// Odoo 20 sources: l10n_ro_edi/models/{account_move,ciusro_document,account_move_send}.py
// and wizard/{account_move_fetch_invoices_wizard,account_move_send_wizard}.py.

describe('E-Factura state computes', () => {
  test('the last document by datetime DESC, id DESC gives the state', () => {
    expect(
      computeRoEdiState([
        { id: 1, datetime: '2025-01-01 10:00:00', state: 'invoice_sent' },
        { id: 2, datetime: '2025-01-02 10:00:00', state: 'invoice_validated' },
      ]),
    ).toBe('invoice_validated');
    expect(
      computeRoEdiState([
        { id: 1, datetime: '2025-01-01 10:00:00', state: 'invoice_sent' },
        { id: 2, datetime: '2025-01-01 10:00:00', state: 'invoice_refused' },
      ]),
    ).toBe('invoice_refused');
    expect(computeRoEdiState([])).toBe(false);
  });

  test('a sent or validated sale document cannot be reset to draft', () => {
    expect(
      computeShowResetToDraftButton({
        moveType: 'out_invoice',
        ediState: 'invoice_sent',
        showResetToDraftButton: true,
      }),
    ).toBe(false);
    expect(
      computeShowResetToDraftButton({
        moveType: 'out_refund',
        ediState: 'invoice_validated',
        showResetToDraftButton: true,
      }),
    ).toBe(false);
    expect(
      computeShowResetToDraftButton({
        moveType: 'out_invoice',
        ediState: 'invoice_refused',
        showResetToDraftButton: true,
      }),
    ).toBe(true);
    expect(
      computeShowResetToDraftButton({
        moveType: 'in_invoice',
        ediState: 'invoice_sent',
        showResetToDraftButton: true,
      }),
    ).toBe(true);
  });

  test('fetch status shows only while document and move are sent', () => {
    expect(
      computeShowFetchStatusButton({ documentState: 'invoice_sent', moveState: 'invoice_sent' }),
    ).toBe(true);
    expect(
      computeShowFetchStatusButton({ documentState: 'invoice_sent', moveState: 'invoice_refused' }),
    ).toBe(false);
    expect(
      computeShowFetchStatusButton({
        documentState: 'invoice_validated',
        moveState: 'invoice_sent',
      }),
    ).toBe(false);
  });
});

describe('pre-send checks (account_move.py:86-97)', () => {
  test('nothing blocks a posted invoice with token, XML and no sent state', () => {
    expect(
      getPreSendErrors({
        state: 'posted',
        hasAccessToken: true,
        hasXmlData: true,
        ediState: false,
      }),
    ).toEqual([]);
  });

  test('all four errors are reported in Odoo order', () => {
    expect(
      getPreSendErrors({
        state: 'draft',
        hasAccessToken: false,
        hasXmlData: false,
        ediState: 'invoice_sent',
      }),
    ).toEqual(['not-posted', 'missing-access-token', 'missing-xml', 'already-sent']);
    expect(
      getPreSendErrors({
        state: 'posted',
        hasAccessToken: true,
        hasXmlData: true,
        ediState: 'invoice_validated',
      }),
    ).toEqual(['already-sent']);
    expect(PRE_SEND_ERROR_MESSAGES['already-sent']).toBe(
      'The invoice has already been sent to the SPV.',
    );
  });
});

describe('send result plan (account_move.py:127-158)', () => {
  test('an index creates a sent document and stores the index', () => {
    expect(planSendInvoiceResult({ keyLoading: 'AA' })).toEqual({
      documentState: 'invoice_sent',
      index: 'AA',
      moveState: null,
      message: 'sent',
    });
  });

  test('a missing index marks the move not indexed', () => {
    expect(planSendInvoiceResult({ keyLoading: false })).toEqual({
      documentState: 'invoice_sent',
      index: null,
      moveState: 'invoice_not_indexed',
      message: 'not-indexed',
    });
  });

  test('an error creates no document', () => {
    expect(planSendInvoiceResult({ error: 'SPV down' })).toEqual({ error: 'SPV down' });
  });
});

describe('send model decisions (account_move_send.py:8-79)', () => {
  test('applicability needs a Romanian customer and no active document', () => {
    const base = { needsUblCiiXml: true, hasUblCiiXml: false, countryCode: 'RO' };
    expect(isRoEdiApplicable(base)).toBe(true);
    expect(isRoEdiApplicable({ ...base, countryCode: 'SA' })).toBe(false);
    expect(isRoEdiApplicable({ ...base, ediState: 'invoice_validated' })).toBe(false);
    expect(isRoEdiApplicable({ ...base, ediState: 'invoice_refused' })).toBe(true);
    expect(isRoEdiApplicable({ ...base, needsUblCiiXml: false, hasUblCiiXml: true })).toBe(true);
  });

  test('ro_edi is not checked by default for a foreign customer', () => {
    expect(getDefaultExtraEdis(['ro_edi', 'peppol'], 'SA')).toEqual(['peppol']);
    expect(getDefaultExtraEdis(['ro_edi', 'peppol'], 'RO')).toEqual(['ro_edi', 'peppol']);
    expect(getDefaultExtraEdis(['ro_edi'], null)).toEqual(['ro_edi']);
  });

  test('waiting moves produce the SPV alert', () => {
    expect(getWaitingMovesAlert(['INV/1', 'INV/2'])).toEqual({
      key: 'l10n_ro_edi_warning_waiting_moves',
      message:
        "The following invoice(s) are waiting for answer from the Romanian SPV: INV/1, INV/2.We won't send them again.",
      actionText: 'View Invoice(s)',
    });
    expect(getWaitingMovesAlert([])).toBeNull();
  });

  test('the SPV checkbox forces the ciusro format', () => {
    expect(applyRoEdiFormatBeforeRender(['ro_edi'], 'ubl_bis3')).toBe('ciusro');
    expect(applyRoEdiFormatBeforeRender([], 'ubl_bis3')).toBe('ubl_bis3');
    expect(applyRoEdiFormatBeforeRender([], undefined)).toBeUndefined();
  });

  test('the fresh XML attachment wins, then the stored one, else an error', () => {
    expect(
      selectInvoiceXmlData({ ublCiiXmlAttachmentRaw: 'fresh', existingXmlRaw: 'old' }),
    ).toEqual({
      xmlData: 'fresh',
    });
    expect(selectInvoiceXmlData({ existingXmlRaw: 'old' })).toEqual({ xmlData: 'old' });
    expect(selectInvoiceXmlData({})).toEqual({
      errorTitle: 'The CIUS-RO E-Factura could not be found',
    });
  });
});

describe('send wizard checkboxes (account_move_send_wizard.py:7-20)', () => {
  test('an applicable move gets the optional ro_edi checkbox', () => {
    expect(
      computeExtraEdiCheckboxes({
        checkboxes: {},
        isApplicable: true,
        moveState: false,
        roEdiLabel: 'Send E-Factura to SPV',
      }),
    ).toEqual({ ro_edi: { checked: false, label: 'Send E-Factura to SPV' } });
  });

  test('a sent move gets the read-only ro_spv checkbox', () => {
    expect(
      computeExtraEdiCheckboxes({
        checkboxes: {},
        isApplicable: false,
        moveState: 'invoice_sent',
        roEdiLabel: 'Send E-Factura to SPV',
      }),
    ).toEqual({
      ro_spv: {
        checked: false,
        readonly: true,
        label: 'Send E-Factura to SPV',
        questionCircle: "You can't send now. Invoice is waiting for an answer.",
      },
    });
  });

  test('the sent branch replaces the applicable branch, as in Odoo', () => {
    const result = computeExtraEdiCheckboxes({
      checkboxes: {},
      isApplicable: true,
      moveState: 'invoice_sent',
      roEdiLabel: 'Send E-Factura to SPV',
    });
    expect(Object.keys(result)).toEqual(['ro_spv']);
  });

  test('an existing ro_edi checkbox is left untouched', () => {
    const checkboxes = { ro_edi: { checked: true, label: 'custom' } };
    expect(
      computeExtraEdiCheckboxes({
        checkboxes,
        isApplicable: true,
        moveState: 'invoice_sent',
        roEdiLabel: 'Send E-Factura to SPV',
      }),
    ).toEqual(checkboxes);
  });
});

describe('fetch invoices wizard', () => {
  const today = new Date(Date.UTC(2025, 5, 15));

  test('nb_days counts inclusively from the start date', () => {
    expect(computeFetchInvoicesNbDays(today, today)).toBe(1);
    expect(computeFetchInvoicesNbDays(new Date(Date.UTC(2025, 3, 17)), today)).toBe(60);
    expect(computeFetchInvoicesNbDays(new Date(Date.UTC(2025, 3, 16)), today)).toBe(61);
    expect(computeFetchInvoicesNbDays(new Date(Date.UTC(2025, 5, 16)), today)).toBe(0);
  });

  test('the ANAF window is 1 to 60 days', () => {
    expect(checkFetchInvoicesStartDate(1)).toBeNull();
    expect(checkFetchInvoicesStartDate(60)).toBeNull();
    expect(checkFetchInvoicesStartDate(0)).toBe(
      'You cannot synchronize invoices that are older than 60 days',
    );
    expect(checkFetchInvoicesStartDate(61)).toBe(
      'You cannot synchronize invoices that are older than 60 days',
    );
  });

  test('actions keep their Odoo shape', () => {
    expect(fetchInvoicesFromDateAction()).toEqual({ type: 'ir.actions.client', tag: 'reload' });
    expect(openFetchInvoicesWizardAction()).toEqual({
      name: 'Period selection',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'l10n_ro_edi.account_move_fetch_invoices.wizard',
      target: 'new',
    });
    expect(downloadAttachmentAction(42)).toEqual({
      type: 'ir.actions.act_url',
      url: '/web/content/42?download=true',
    });
    expect(generateTokenAction(4)).toEqual({
      type: 'ir.actions.act_url',
      url: '/l10n_ro_edi/authorize/4',
      target: 'new',
    });
  });
});
