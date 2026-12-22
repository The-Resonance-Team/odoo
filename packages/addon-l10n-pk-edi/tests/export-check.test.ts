import { describe, expect, test } from 'bun:test';

import {
  collectPkExportAlerts,
  groupPkAlerts,
  hasPkExtraEdi,
  mergePkAlerts,
  pkCompanyExportCheck,
  pkMoveExportCheck,
  pkPartnerExportCheck,
  pkProductExportCheck,
  pkUomExportCheck,
  type PkAlert,
} from '@odoo/addon-l10n-pk-edi';

// The _l10n_pk_edi_export_check methods and account_move_send.py:38-52
// (Odoo 20 @ 67611077d3ee). The records action is not built here: the alert
// carries its record ids and an action descriptor.

describe('groupPkAlerts', () => {
  test('records sharing an error are one alert, in first-seen order', () => {
    const alerts = groupPkAlerts(
      [
        { id: 1, error: { message: 'm', errorCode: 'b', level: 'danger' } },
        { id: 2, error: { message: 'm', errorCode: 'a', level: 'warning' } },
        { id: 3, error: { message: 'm', errorCode: 'b', level: 'danger' } },
        { id: 4, error: null },
      ],
      'View X',
    );
    expect(alerts.map((alert) => alert.errorCode)).toEqual(['b', 'a']);
    expect(alerts[0]?.recordIds).toEqual([1, 3]);
    expect(alerts[0]?.actionText).toBe('View X');
    expect(alerts[0]?.level).toBe('danger');
    expect(alerts[0]?.action).toEqual({ kind: 'records' });
  });

  test('a later group with the same code replaces the earlier alert', () => {
    const alerts = groupPkAlerts(
      [
        { id: 1, error: { message: 'first', errorCode: 'x', level: 'danger' } },
        { id: 2, error: { message: 'second', errorCode: 'x', level: 'warning' } },
      ],
      'View X',
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.message).toBe('second');
    expect(alerts[0]?.recordIds).toEqual([2]);
  });
});

describe('per-model export checks', () => {
  test('account.move alerts carry the invalid ids', () => {
    const alerts = pkMoveExportCheck([
      { id: 1, moveType: 'out_invoice', hasDebitOrigin: true },
      { id: 2, moveType: 'out_invoice', hasDebitOrigin: true },
      { id: 3, moveType: 'out_invoice', hasDebitOrigin: false },
    ]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.errorCode).toBe('l10n_pk_edi_cancel_reason_missing');
    expect(alerts[0]?.recordIds).toEqual([1, 2]);
    expect(alerts[0]?.actionText).toBe('View Invoice(s)');
  });

  test('a missing company token opens the settings, other company errors the records', () => {
    const base = {
      vat: '1',
      street: 's',
      city: 'c',
      stateId: 1,
      countryId: 1,
      testMode: false,
      testToken: 't',
      productionToken: 'p',
    };
    const token = pkCompanyExportCheck([{ ...base, id: 1, productionToken: '' }]);
    expect(token[0]?.action).toEqual({ kind: 'settings', context: { module: 'account' } });
    expect(token[0]?.actionText).toBe('View Company/ies');

    const vat = pkCompanyExportCheck([{ ...base, id: 2, vat: false }]);
    expect(vat[0]?.action).toEqual({ kind: 'records' });
  });

  test('partner, product and UoM alerts use their own labels', () => {
    const partner = pkPartnerExportCheck([
      {
        id: 1,
        street: 's',
        city: 'c',
        stateId: 1,
        countryId: 1,
        fbrStatus: 'not_checked',
        displayName: 'P',
      },
    ]);
    expect(partner[0]?.actionText).toBe('View Partner(s)');

    const product = pkProductExportCheck([{ id: 1, hsCode: false, saleType: '75' }]);
    expect(product[0]?.actionText).toBe('View Product(s)');

    const uom = pkUomExportCheck([{ id: 1, uomCode: false }]);
    expect(uom[0]?.actionText).toBe('View UOM(s)');
  });
});

describe('mergePkAlerts and collectPkExportAlerts', () => {
  const alert = (errorCode: string, message: string): PkAlert => ({
    errorCode,
    message,
    level: 'danger',
    actionText: 'View',
    recordIds: [1],
    action: { kind: 'records' },
  });

  test('later lists win per error code', () => {
    expect(
      mergePkAlerts([alert('a', 'first'), alert('b', 'keep')], [alert('a', 'second')]),
    ).toEqual({
      a: alert('a', 'second'),
      b: alert('b', 'keep'),
    });
  });

  test('all five checks are merged', () => {
    const alerts = collectPkExportAlerts({
      moves: [{ id: 1, moveType: 'out_invoice', hasDebitOrigin: true }],
      companies: [
        {
          id: 2,
          vat: false,
          street: false,
          city: false,
          stateId: false,
          countryId: false,
          testMode: false,
          testToken: '',
          productionToken: '',
        },
      ],
      partners: [
        {
          id: 3,
          street: 's',
          city: 'c',
          stateId: 1,
          countryId: 1,
          fbrStatus: 'not_checked',
          displayName: 'P',
        },
      ],
      products: [{ id: 4, hsCode: false, saleType: '75' }],
      uoms: [{ id: 5, uomCode: false }],
    });
    expect(Object.keys(alerts).sort()).toEqual([
      'l10n_pk_edi_cancel_reason_missing',
      'l10n_pk_edi_company_vat_missing',
      'l10n_pk_edi_partner_fbr_status_not_checked',
      'product_value_missing',
      'uom_fbr_code_missing',
    ]);
  });

  test('a move is checked when one PK EDI option is selected', () => {
    expect(hasPkExtraEdi(['l10n_pk_edi'])).toBe(true);
    expect(hasPkExtraEdi(['l10n_pk_edi_test'])).toBe(true);
    expect(hasPkExtraEdi(['other'])).toBe(false);
    expect(hasPkExtraEdi([])).toBe(false);
  });
});
