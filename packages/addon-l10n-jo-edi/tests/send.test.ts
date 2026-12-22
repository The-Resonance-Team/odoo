import { describe, expect, test } from 'bun:test';

import {
  joEdiApplicable,
  joExtraEdiLabel,
  joJofotaraHeaders,
  joPlaceholderAttachment,
  joRejectionDecision,
  joSendDecision,
  joValidationAlerts,
} from '@odoo/addon-l10n-jo-edi';

describe('Jordan send applicability', () => {
  test('a needed invoice not yet sent is applicable', () => {
    expect(joEdiApplicable({ isNeeded: true, state: null })).toBe(true);
    expect(joEdiApplicable({ isNeeded: true, state: 'to_send' })).toBe(true);
    expect(joEdiApplicable({ isNeeded: true, state: 'sent' })).toBe(false);
    expect(joEdiApplicable({ isNeeded: true, state: 'demo' })).toBe(false);
    expect(joEdiApplicable({ isNeeded: false, state: null })).toBe(false);
  });

  test('the extra EDI label follows the demo mode', () => {
    expect(joExtraEdiLabel(false)).toBe('To JoFotara');
    expect(joExtraEdiLabel(true)).toBe('To JoFotara (Demo)');
  });

  test('a placeholder is added only for a selected JoFotara EDI without XML', () => {
    expect(
      joPlaceholderAttachment({
        hasXmlAttachment: false,
        extraEdis: ['jo_edi'],
        attachmentName: 'TestEIN022_edi.xml',
      }),
    ).toEqual({
      id: 'placeholder_TestEIN022_edi.xml',
      name: 'TestEIN022_edi.xml',
      mimetype: 'application/xml',
      placeholder: true,
    });
    expect(
      joPlaceholderAttachment({
        hasXmlAttachment: true,
        extraEdis: ['jo_edi'],
        attachmentName: 'TestEIN022_edi.xml',
      }),
    ).toBeNull();
    expect(
      joPlaceholderAttachment({
        hasXmlAttachment: false,
        extraEdis: ['other'],
        attachmentName: 'TestEIN022_edi.xml',
      }),
    ).toBeNull();
  });
});

describe('Jordan submission alerts', () => {
  test('one alert per defect in first-seen order, then the non-eligible alert', () => {
    expect(
      joValidationAlerts([
        { id: 1, extraEdis: ['jo_edi'], isApplicable: true, validationErrors: ['A', 'B'] },
        { id: 2, extraEdis: ['jo_edi'], isApplicable: true, validationErrors: ['A'] },
        { id: 3, extraEdis: ['jo_edi'], isApplicable: false, validationErrors: [] },
        { id: 4, extraEdis: ['other'], isApplicable: true, validationErrors: ['C'] },
      ]),
    ).toEqual([
      {
        key: 'l10n_jo_edi_validation_error_0',
        level: 'danger',
        message: 'A',
        actionText: 'View Invoices',
        moveIds: [1, 2],
      },
      {
        key: 'l10n_jo_edi_validation_error_1',
        level: 'danger',
        message: 'B',
        actionText: 'View Invoices',
        moveIds: [1],
      },
      {
        key: 'l10n_jo_edi_non_eligible_moves',
        level: null,
        message:
          'JoFotara e-invoicing was enabled but some of the selected invoices cannot be e-invoiced.',
        actionText: 'View Invoices',
        moveIds: [3],
      },
    ]);
  });

  test('no alerts when nothing is selected for JoFotara', () => {
    expect(
      joValidationAlerts([
        { id: 1, extraEdis: ['other'], isApplicable: false, validationErrors: [] },
      ]),
    ).toEqual([]);
  });
});

describe('Jordan send decision', () => {
  test('a move that cannot be locked is skipped', () => {
    expect(
      joSendDecision({
        canLock: false,
        validationErrors: ['A'],
        submitError: null,
        demoMode: false,
      }),
    ).toEqual({ outcome: 'skipped' });
  });

  test('the joined validation errors win over the web-service error', () => {
    expect(
      joSendDecision({
        canLock: true,
        validationErrors: ['A', 'B'],
        submitError: 'request failed',
        demoMode: false,
      }),
    ).toEqual({ outcome: 'error', error: 'A\nB' });
  });

  test('a web-service error is the error', () => {
    expect(
      joSendDecision({
        canLock: true,
        validationErrors: [],
        submitError: 'Request timeout! Please try again.',
        demoMode: false,
      }),
    ).toEqual({ outcome: 'error', error: 'Request timeout! Please try again.' });
  });

  test('a successful submission is marked sent or demo', () => {
    expect(
      joSendDecision({ canLock: true, validationErrors: [], submitError: null, demoMode: false }),
    ).toEqual({ outcome: 'sent', state: 'sent' });
    expect(
      joSendDecision({
        canLock: true,
        validationErrors: [],
        submitError: undefined,
        demoMode: true,
      }),
    ).toEqual({ outcome: 'sent', state: 'demo' });
  });
});

describe('Jordan rejection and headers', () => {
  test('a single move with an XML URL raises with the dialog context', () => {
    expect(
      joRejectionDecision({
        allowRaising: true,
        movesCount: 1,
        xmlUrl: '/web/content/?id=1',
      }),
    ).toEqual({
      raise: true,
      context: { l10n_jo_edi: { xml_url: '/web/content/?id=1' } },
    });
    expect(
      joRejectionDecision({ allowRaising: false, movesCount: 1, xmlUrl: '/web/content/?id=1' }),
    ).toEqual({ raise: false });
    expect(
      joRejectionDecision({ allowRaising: true, movesCount: 2, xmlUrl: '/web/content/?id=1' }),
    ).toEqual({ raise: false });
    expect(joRejectionDecision({ allowRaising: true, movesCount: 1, xmlUrl: null })).toEqual({
      raise: false,
    });
  });

  test('the JoFotara headers carry the credentials', () => {
    expect(joJofotaraHeaders({ clientIdentifier: 'id', secretKey: 'secret' })).toEqual({
      'Client-Id': 'id',
      'Secret-Key': 'secret',
    });
  });
});
