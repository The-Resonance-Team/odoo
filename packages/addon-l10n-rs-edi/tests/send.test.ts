import { describe, expect, test } from 'bun:test';

import {
  applyRsEdiCheckboxOnchange,
  getRsExtraEdiOptions,
  isRsEdiApplicable,
  planRsEdiSubmission,
  rsEdiApiKeyMissingError,
  rsEdiSubmissionError,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/account_move_send.py and
// odoo-old/addons/l10n_rs_edi/wizard/account_move_send_wizard.py.

describe('_is_rs_edi_applicable (account_move_send.py:7-9)', () => {
  test('is the move eligibility flag', () => {
    expect(isRsEdiApplicable(true)).toBe(true);
    expect(isRsEdiApplicable(false)).toBe(false);
  });
});

describe('_get_all_extra_edis (account_move_send.py:11-16)', () => {
  test('adds eFaktura and CIR with the same applicability', () => {
    expect(getRsExtraEdiOptions(true)).toEqual({
      rs_edi: {
        label: 'eFaktura',
        help: 'Send the E-Invoice to Government via eFaktura',
        isApplicable: true,
      },
      rs_cir_checkbox: {
        label: 'Send to CIR',
        help: 'Send to Central Invoice Register(For B2G and the public sector)',
        isApplicable: true,
      },
    });
    const notApplicable = getRsExtraEdiOptions(false);
    expect(notApplicable.rs_edi.isApplicable).toBe(false);
    expect(notApplicable.rs_cir_checkbox.isApplicable).toBe(false);
  });
});

describe('_call_web_service_after_invoice_pdf_render (account_move_send.py:23-44)', () => {
  test('an invoice without the eFaktura box is skipped', () => {
    expect(planRsEdiSubmission({ extraEdis: [], apiKey: 'key' })).toEqual({ action: 'skip' });
    expect(planRsEdiSubmission({ extraEdis: ['rs_cir_checkbox'], apiKey: 'key' })).toEqual({
      action: 'skip',
    });
  });

  test('a missing API key is an error before sending', () => {
    expect(planRsEdiSubmission({ extraEdis: ['rs_edi'], apiKey: null })).toEqual({
      action: 'error',
      error: {
        error_title: 'eFaktura API Key is missing.',
        errors: ['Please configure the eFaktura API Key in the company settings.'],
      },
    });
    expect(planRsEdiSubmission({ extraEdis: ['rs_edi'], apiKey: '' })).toEqual({
      action: 'error',
      error: rsEdiApiKeyMissingError(),
    });
  });

  test('the CIR box decides sendToCir', () => {
    expect(planRsEdiSubmission({ extraEdis: ['rs_edi'], apiKey: 'key' })).toEqual({
      action: 'send',
      sendToCir: false,
    });
    expect(
      planRsEdiSubmission({ extraEdis: ['rs_edi', 'rs_cir_checkbox'], apiKey: 'key' }),
    ).toEqual({ action: 'send', sendToCir: true });
  });

  test('the submission error wraps the eFaktura error', () => {
    expect(rsEdiSubmissionError('boom')).toEqual({
      error_title: 'Errors when submitting the e-invoice to eFaktura:',
      errors: ['boom'],
    });
  });
});

describe('_onchange_extra_edi_checkboxes (account_move_send_wizard.py:7-16)', () => {
  test('checking eFaktura unlocks CIR without checking it', () => {
    const input = {
      rs_edi: { checked: true },
      rs_cir_checkbox: { checked: false, readonly: true },
    };
    expect(applyRsEdiCheckboxOnchange(input)).toEqual({
      rs_edi: { checked: true },
      rs_cir_checkbox: { checked: false, readonly: false },
    });
    expect(input.rs_cir_checkbox.readonly).toBe(true);
  });

  test('unchecking eFaktura clears and locks CIR', () => {
    expect(
      applyRsEdiCheckboxOnchange({
        rs_edi: { checked: false },
        rs_cir_checkbox: { checked: true, readonly: false },
      }),
    ).toEqual({
      rs_edi: { checked: false },
      rs_cir_checkbox: { checked: false, readonly: true },
    });
  });

  test('without the eFaktura box nothing changes', () => {
    const input = { rs_cir_checkbox: { checked: true, readonly: false } };
    expect(applyRsEdiCheckboxOnchange(input)).toEqual(input);
  });
});
