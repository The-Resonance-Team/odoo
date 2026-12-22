import { describe, expect, test } from 'bun:test';

import {
  CANCEL_REASON_LABELS,
  cancelPayload,
  cancelWizardContext,
  connectParams,
  ediAttachmentName,
  exportContentAction,
  getIrnDocDetailsParams,
  gspDeprecationWarning,
  journalDashboardApplies,
  pendingInvoicesAction,
  shouldRetryWithNewToken,
  unlinkAttachmentBlocked,
} from '@odoo/addon-l10n-in-edi';

// Ported from odoo-old/addons/l10n_in_edi/models/account_move.py:81-141,
// 231-243, 359-437, 789-848, models/account_journal.py:8-34,
// models/ir_attachment.py:9-23, models/res_config_settings.py:25-51 and
// wizard/l10n_in_edi_cancel.py:20-26 (Odoo 20 @ 67611077d3ee).

test('CANCEL_REASON_LABELS is EDI_CANCEL_REASON', () => {
  expect(CANCEL_REASON_LABELS).toEqual({
    '1': 'Duplicate',
    '2': 'Data Entry Mistake',
    '3': 'Order Cancelled',
    '4': 'Others',
  });
});

test('exportContentAction is the content URL action', () => {
  expect(exportContentAction(7)).toEqual({
    type: 'ir.actions.act_url',
    url: '/web/content/account.move/7/l10n_in_edi_content',
  });
});

test('cancelWizardContext passes the move as default', () => {
  expect(cancelWizardContext(7)).toEqual({ default_move_id: 7 });
});

test('pendingInvoicesAction builds the journal window', () => {
  expect(pendingInvoicesAction({ journalId: 3, listViewId: 11, formViewId: 12 })).toEqual({
    type: 'ir.actions.act_window',
    name: 'Invoices to send for E-Invoicing',
    res_model: 'account.move',
    view_mode: 'list,form',
    views: [
      [11, 'list'],
      [12, 'form'],
    ],
    domain: [
      ['journal_id', '=', 3],
      ['l10n_in_edi_status', '=', 'to_send'],
    ],
    context: { create: false },
  });
});

test('journalDashboardApplies only for sale journals of feature companies', () => {
  expect(journalDashboardApplies({ companyFeature: true, journalType: 'sale' })).toBe(true);
  expect(journalDashboardApplies({ companyFeature: false, journalType: 'sale' })).toBe(false);
  expect(journalDashboardApplies({ companyFeature: true, journalType: 'purchase' })).toBe(false);
});

test('ediAttachmentName escapes slashes and picks the suffix', () => {
  expect(ediAttachmentName('INV/18-19/0001', 'einvoice')).toBe('INV_18-19_0001_einvoice.json');
  expect(ediAttachmentName('INV/18-19/0001', 'request')).toBe('INV_18-19_0001_request.json');
  expect(ediAttachmentName('INV/1', 'cancelEinvoice')).toBe('INV_1_cancel_einvoice.json');
  expect(ediAttachmentName('INV/1', 'cancelRequest')).toBe('INV_1_cancel_request.json');
});

describe('unlinkAttachmentBlocked', () => {
  const government = {
    resModel: 'account.move',
    mimetype: 'application/json',
    resField: 'l10n_in_edi_attachment_file',
  };

  test('government e-invoice JSON is protected', () => {
    expect(unlinkAttachmentBlocked([government])).toBe(
      "You can't unlink an attachment that you received from the government",
    );
  });

  test('anything else may be unlinked', () => {
    expect(unlinkAttachmentBlocked([])).toBeNull();
    expect(unlinkAttachmentBlocked([{ ...government, resField: 'other' }])).toBeNull();
    expect(unlinkAttachmentBlocked([{ ...government, mimetype: 'application/pdf' }])).toBeNull();
    expect(unlinkAttachmentBlocked([{ ...government, resModel: 'res.partner' }])).toBeNull();
  });

  test('one protected attachment blocks the whole unlink', () => {
    expect(
      unlinkAttachmentBlocked([
        { resModel: 'account.move', mimetype: 'text/plain', resField: null },
        government,
      ]),
    ).not.toBeNull();
  });
});

describe('gspDeprecationWarning', () => {
  test('the default tera provider warns admins without the extra line', () => {
    const warning = gspDeprecationWarning({ isAdmin: true })!;
    expect(warning.actionText).toBe('Documentation');
    expect(warning.message).toContain('GSP Deprecation');
    expect(warning.message).not.toContain('system administrator');
    expect(warning.action.url).toContain('india.html#gsp-configuration');
  });

  test('non-admins get the extra line', () => {
    expect(gspDeprecationWarning({ isAdmin: false })!.message).toContain(
      'You must contact your system administrator to update the GSP.',
    );
  });

  test('another provider means no warning', () => {
    expect(gspDeprecationWarning({ gspProvider: 'bvm', isAdmin: true })).toBeNull();
  });
});

test('cancelPayload carries IRN, reason and remarks', () => {
  expect(cancelPayload({ irn: 'abc', reason: '1', remarks: 'wrong' })).toEqual({
    Irn: 'abc',
    CnlRsn: '1',
    CnlRem: 'wrong',
  });
  expect(cancelPayload({ irn: undefined, reason: null, remarks: null })).toEqual({
    Irn: null,
    CnlRsn: null,
    CnlRem: null,
  });
});

describe('connectParams', () => {
  const defaults = { auth_token: 't', username: 'u', gstin: '24AAGCC7144L6ZE' };
  const credentials = { token: 't', username: 'u', gstin: '24AAGCC7144L6ZE' };

  test('with explicit params the defaults are merged in', () => {
    expect(connectParams({ ...credentials, params: { doc_type: 'INV' } })).toEqual({
      doc_type: 'INV',
      ...defaults,
    });
  });

  test('otherwise the JSON payload is included', () => {
    expect(connectParams({ ...credentials, jsonPayload: { a: 1 } })).toEqual({
      ...defaults,
      json_payload: { a: 1 },
    });
  });
});

test('getIrnDocDetailsParams picks CRN, DBN or INV', () => {
  const date = '2024-02-03';
  expect(
    getIrnDocDetailsParams({
      moveType: 'out_invoice',
      debitOriginId: null,
      name: 'INV/1',
      invoiceDate: date,
    }),
  ).toEqual({
    doc_type: 'INV',
    doc_num: 'INV/1',
    doc_date: '03/02/2024',
  });
  expect(
    getIrnDocDetailsParams({
      moveType: 'out_refund',
      debitOriginId: null,
      name: 'RINV/1',
      invoiceDate: date,
    }).doc_type,
  ).toBe('CRN');
  expect(
    getIrnDocDetailsParams({
      moveType: 'out_invoice',
      debitOriginId: 5,
      name: 'DBN/1',
      invoiceDate: null,
    }),
  ).toEqual({
    doc_type: 'DBN',
    doc_num: 'DBN/1',
    doc_date: null,
  });
});

test('shouldRetryWithNewToken only for code 1005', () => {
  expect(shouldRetryWithNewToken({ error: [{ code: '1005' }] })).toBe(true);
  expect(shouldRetryWithNewToken({ error: [{ code: '404' }] })).toBe(false);
  expect(shouldRetryWithNewToken({})).toBe(false);
});
