import { describe, expect, test } from 'bun:test';

import {
  EWayBillError,
  IRN_MISSING_TOKEN_MESSAGE,
  IRN_WAITING_MESSAGE,
  UNKNOWN_ERROR_MESSAGE,
  classifyEwaybillByIrnResponse,
  defaultHelpMessage,
  getEdiIrnNumber,
  iapBuyCreditsMessage,
  missingIrnTokenError,
  type EwaybillErrorJson,
} from '@odoo/addon-l10n-in-ewaybill-irn';

// Source: odoo-old/addons/l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py
// (Odoo 20) and odoo-old/addons/l10n_in_ewaybill/tools/ewaybill_api.py:16-40.

function errorResponse(...codes: string[]): EwaybillErrorJson {
  return { error: codes.map((code) => ({ code })) };
}

describe('EWayBillError', () => {
  test('fills a missing message from the table, then the generic one', () => {
    const error = new EWayBillError(errorResponse('4002', '9999'), {
      '4002': 'IRN already generated',
    });
    expect(error.errorJson.error[0]?.message).toBe('IRN already generated');
    expect(error.errorJson.error[1]?.message).toBe(UNKNOWN_ERROR_MESSAGE);
    expect(error.errorJson.odoo_warning).toEqual([]);
  });

  test('keeps an existing message', () => {
    const error = new EWayBillError({
      error: [{ code: '4002', message: 'from the server' }],
    });
    expect(error.errorJson.error[0]?.message).toBe('from the server');
  });

  test('exposes codes and the joined message', () => {
    const error = new EWayBillError({
      error: [
        { code: '4002', message: 'first' },
        { code: '4026', message: 'second' },
      ],
    });
    expect(error.errorCodes).toEqual(['4002', '4026']);
    expect(error.getAllErrorMessage()).toBe('[4002] first<br/>[4026] second');
  });

  test('a missing code renders like Python None', () => {
    const error = new EWayBillError({ error: [{ message: 'no code' }] });
    expect(error.errorCodes).toEqual([null]);
    expect(error.getAllErrorMessage()).toBe('[None] no code');
  });
});

describe('getEdiIrnNumber', () => {
  test('returns the stored IRN', () => {
    expect(getEdiIrnNumber({ Irn: '1234567890' })).toBe('1234567890');
  });

  test('an empty response waits for IRN generation', () => {
    for (const response of [{}, null, undefined]) {
      try {
        getEdiIrnNumber(response);
        throw new Error('expected a throw');
      } catch (thrown) {
        expect(thrown).toBeInstanceOf(EWayBillError);
        const error = thrown as EWayBillError;
        expect(error.errorJson.error).toEqual([{ code: 'waiting', message: IRN_WAITING_MESSAGE }]);
      }
    }
  });

  test('a response without Irn is a KeyError in Odoo', () => {
    expect(() => getEdiIrnNumber({ EwbNo: '1' })).toThrow('Irn');
  });
});

describe('missingIrnTokenError', () => {
  test('has Odoo concatenated message', () => {
    const error = missingIrnTokenError();
    expect(error.errorCodes).toEqual(['0']);
    expect(error.errorJson.error[0]?.message).toBe(IRN_MISSING_TOKEN_MESSAGE);
    expect(IRN_MISSING_TOKEN_MESSAGE).toBe(
      'Unable to send E-waybill by IRN.Ensure GST Number set on company setting and EDI and Ewaybilll credentials are Verified.',
    );
  });
});

describe('classifyEwaybillByIrnResponse', () => {
  test('a successful response has nothing to do', () => {
    expect(classifyEwaybillByIrnResponse({ data: { EwbNo: '1' } })).toEqual({
      errorCodes: [],
      warnings: [],
      retryGetByIrn: null,
      raiseError: null,
    });
  });

  test('4002 and 4026 retry get_ewaybill_by_irn with the IRN', () => {
    for (const code of ['4002', '4026']) {
      expect(
        classifyEwaybillByIrnResponse(errorResponse(code), {
          irnResponseJson: { Irn: '1234567890' },
        }),
      ).toEqual({
        errorCodes: [code],
        warnings: [{ message: defaultHelpMessage('generated'), messagePost: true }],
        retryGetByIrn: { irn: '1234567890' },
        raiseError: null,
      });
    }
  });

  test('the retry drops the no-credit warning, as Odoo replaces the response', () => {
    const result = classifyEwaybillByIrnResponse(errorResponse('no-credit', '4002'), {
      irnResponseJson: { Irn: '1234567890' },
      creditsUrl: 'https://iap.example/credits',
    });
    expect(result.warnings).toEqual([
      { message: defaultHelpMessage('generated'), messagePost: true },
    ]);
    expect(result.retryGetByIrn).toEqual({ irn: '1234567890' });
  });

  test('a retry without a stored IRN waits', () => {
    expect(() =>
      classifyEwaybillByIrnResponse(errorResponse('4002'), { irnResponseJson: {} }),
    ).toThrow();
  });

  test('no-credit adds the IAP warning and still raises', () => {
    const credits = iapBuyCreditsMessage('https://iap.example/credits');
    const result = classifyEwaybillByIrnResponse(errorResponse('no-credit'), {
      creditsUrl: 'https://iap.example/credits',
    });
    expect(result.errorCodes).toEqual(['no-credit']);
    expect(result.warnings).toEqual([{ message: credits }]);
    expect(result.retryGetByIrn).toBeNull();
    expect(result.raiseError?.errorJson.odoo_warning).toEqual([{ message: credits }]);
  });

  test('any other error raises it', () => {
    const result = classifyEwaybillByIrnResponse(errorResponse('604'));
    expect(result.errorCodes).toEqual(['604']);
    expect(result.warnings).toEqual([]);
    expect(result.retryGetByIrn).toBeNull();
    expect(result.raiseError?.errorCodes).toEqual(['604']);
  });
});

describe('message builders', () => {
  test('iapBuyCreditsMessage keeps both spaces after the colon', () => {
    expect(iapBuyCreditsMessage('https://iap.example/credits')).toBe(
      '<p><b>You have insufficient credits to send this document!</b></p>' +
        '<p>Please buy more credits and retry:  <a href="https://iap.example/credits">Buy Credits</a></p>',
    );
  });

  test('defaultHelpMessage names the status and the portal', () => {
    expect(defaultHelpMessage('generated')).toBe(
      'Somehow this E-waybill has been generated in the government portal before. ' +
        'You can verify by checking the details into the government ' +
        '(https://ewaybillgst.gov.in/Others/EBPrintnew.aspx)',
    );
  });
});
