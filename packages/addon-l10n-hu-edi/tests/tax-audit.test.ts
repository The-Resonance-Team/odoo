import { describe, expect, test } from 'bun:test';

import {
  digestMoveDomain,
  receiveBillsIntervalError,
  receiveBillsNotification,
  taxAuditBaseDomain,
  taxAuditExportDomain,
  taxAuditExportFilename,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/wizard/l10n_hu_edi_tax_audit_export.py:46-105,
// wizard/l10n_hu_edi_receive_bills_wizard.py:16-44 and
// models/account_move.py:1078-1111 (Odoo 20).

describe('tax audit export', () => {
  test('base domain is posted Hungarian customer documents (wizard:47-51,73-77)', () => {
    expect(taxAuditBaseDomain()).toEqual([
      ['move_type', 'in', ['out_invoice', 'out_refund']],
      ['state', '=', 'posted'],
      ['country_code', '=', 'HU'],
    ]);
  });

  test('date selection appends the range (wizard:78-83)', () => {
    expect(
      taxAuditExportDomain({ selectionMode: 'date', dateFrom: '2024-02-01', dateTo: '2024-02-29' }),
    ).toEqual([
      ...taxAuditBaseDomain(),
      ['date', '>=', '2024-02-01'],
      ['date', '<=', '2024-02-29'],
    ]);
    expect(taxAuditExportDomain({ selectionMode: 'date' })).toEqual(taxAuditBaseDomain());
  });

  test('name selection appends the serial range (wizard:84-95)', () => {
    expect(
      taxAuditExportDomain({
        selectionMode: 'name',
        nameFrom: 'INV/2024/00001',
        nameTo: 'INV/2024/00009',
      }),
    ).toEqual([
      ...taxAuditBaseDomain(),
      ['name', '>=', 'INV/2024/00001'],
      ['name', '<=', 'INV/2024/00009'],
    ]);
  });

  test('file name fills missing bounds (wizard:46-69)', () => {
    expect(
      taxAuditExportFilename({
        selectionMode: 'date',
        dateFrom: '2024-02-01',
        dateTo: '2024-02-29',
        today: '2024-03-01',
      }),
    ).toBe('export_2024-02-01_2024-02-29.zip');
    expect(
      taxAuditExportFilename({
        selectionMode: 'date',
        today: '2024-03-01',
        firstInvoiceDate: '2024-01-05',
      }),
    ).toBe('export_2024-01-05_2024-03-01.zip');
    expect(
      taxAuditExportFilename({
        selectionMode: 'name',
        nameFrom: 'INV/2024/00001',
        nameTo: 'INV/2024/00009',
        today: '2024-03-01',
      }),
    ).toBe('export_INV202400001_INV202400009.zip');
    expect(
      taxAuditExportFilename({
        selectionMode: 'name',
        today: '2024-03-01',
        firstInvoiceName: 'RINV/2024/00001',
        lastInvoiceName: 'INV/2024/00009',
      }),
    ).toBe('export_RINV202400001_INV202400009.zip');
  });
});

describe('receive bills wizard', () => {
  test('35-day interval guard (receive_bills_wizard.py:20-21)', () => {
    expect(
      receiveBillsIntervalError(new Date('2024-01-01T00:00:00Z'), new Date('2024-02-05T00:00:00Z')),
    ).toBeNull();
    expect(
      receiveBillsIntervalError(new Date('2024-01-01T00:00:00Z'), new Date('2024-02-06T00:00:00Z')),
    ).toBe('The length of the interval specified by the query parameter can be up to 35 days.');
  });

  test('notification message (receive_bills_wizard.py:29-41)', () => {
    expect(receiveBillsNotification(2)).toEqual({
      type: 'success',
      message: 'Bills were successfully received from NAV.',
    });
    expect(receiveBillsNotification(0)).toEqual({
      type: 'success',
      message: 'No bills received from NAV.',
    });
  });
});

describe('_l10n_hu_edi_parse_digest_response move domain (account_move.py:1085-1094)', () => {
  test('company consistency, purchase types, ref and VAT prefix', () => {
    expect(
      digestMoveDomain({ companyIds: [7], ref: 'INV/2024/00001-1', taxpayerId: '27470217' }),
    ).toEqual([
      ['company_id', 'in', [7, false]],
      ['move_type', 'in', ['in_invoice', 'in_refund']],
      ['ref', '=', 'INV/2024/00001-1'],
      ['partner_id.vat', '=ilike', '27470217%'],
    ]);
  });

  test('no company falls back to company_id = false', () => {
    expect(digestMoveDomain({ companyIds: [], ref: 'R', taxpayerId: '1' })[0]).toEqual([
      'company_id',
      '=',
      false,
    ]);
  });
});
