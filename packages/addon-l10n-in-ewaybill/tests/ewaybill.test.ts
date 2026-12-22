import { describe, expect, test } from 'bun:test';

import {
  CANCEL_REASON_LABELS,
  computeVehicleType,
  displayName,
  exportContentAction,
  extractAttachmentData,
  getCancellationRequestVals,
  getDefaultHelpMessage,
  handleZeroDistanceAlertIfPresent,
} from '@odoo/addon-l10n-in-ewaybill';

describe('getCancellationRequestVals', () => {
  test('Odoo vector without remarks', () => {
    expect(
      getCancellationRequestVals({ name: '123456789012', cancelReason: '1', cancelRemarks: null }),
    ).toEqual({ ewbNo: 123456789012, cancelRsnCode: 1 });
  });

  test('Odoo vector with remarks', () => {
    expect(
      getCancellationRequestVals({
        name: '123456789012',
        cancelReason: '1',
        cancelRemarks: 'Test Cancel Remarks',
      }),
    ).toEqual({ ewbNo: 123456789012, cancelRsnCode: 1, cancelRmrk: 'Test Cancel Remarks' });
  });

  test('the reason labels match EDI_CANCEL_REASON', () => {
    expect(CANCEL_REASON_LABELS).toEqual({
      '1': 'Duplicate',
      '2': 'Data Entry Mistake',
      '3': 'Order Cancelled',
      '4': 'Others',
    });
  });
});

describe('handleZeroDistanceAlertIfPresent', () => {
  test('extracts the distance from an alert with surrounding text', () => {
    expect(
      handleZeroDistanceAlertIfPresent(0, {
        alert: ', Distance between these two pincodes is 118, ',
      }),
    ).toEqual({ distance: 118 });
  });

  test('extracts the distance from a single alert', () => {
    expect(
      handleZeroDistanceAlertIfPresent(0, { alert: 'Distance between these two pincodes is 222' }),
    ).toEqual({ distance: 222 });
  });

  test('does nothing for a non-zero distance, no alert or a zero distance', () => {
    expect(
      handleZeroDistanceAlertIfPresent(20, { alert: 'Distance between these two pincodes is 118' }),
    ).toEqual({});
    expect(handleZeroDistanceAlertIfPresent(0, {})).toEqual({});
    expect(handleZeroDistanceAlertIfPresent(0, null)).toEqual({});
    expect(
      handleZeroDistanceAlertIfPresent(0, { alert: 'Distance between these two pincodes is 0' }),
    ).toEqual({});
  });
});

describe('displayName', () => {
  test('Pending until a number exists', () => {
    expect(displayName('pending', null)).toBe('Pending');
    expect(displayName('generated', '123456789012')).toBe('123456789012');
    expect(displayName('cancel', null)).toBeNull();
  });
});

describe('computeVehicleType', () => {
  test('ship transport is ODC for a pending e-waybill and keeps the value otherwise', () => {
    expect(computeVehicleType('pending', '4', 'R')).toBe('O');
    expect(computeVehicleType('pending', '1', 'R')).toBe('R');
    expect(computeVehicleType('generated', '4', 'R')).toBe('R');
  });
});

describe('exportContentAction', () => {
  test('builds the download URL', () => {
    expect(exportContentAction(42)).toEqual({
      type: 'ir.actions.act_url',
      url: '/web/content/l10n.in.ewaybill/42/content',
    });
  });
});

describe('getDefaultHelpMessage', () => {
  test('names the status and the government portal', () => {
    expect(getDefaultHelpMessage('cancelled')).toBe(
      'Somehow this E-waybill has been cancelled in the government portal before. ' +
        'You can verify by checking the details into the government ' +
        '(https://ewaybillgst.gov.in/Others/EBPrintnew.aspx)',
    );
  });
});

describe('extractAttachmentData', () => {
  test('reads the number and dates from the new keys', () => {
    expect(
      extractAttachmentData({
        ewayBillNo: 123456789012,
        ewayBillDate: '26/02/2024 12:09:43 PM',
        validUpto: '27/02/2024 12:09:43 PM',
      }),
    ).toEqual({
      name: '123456789012',
      ewaybillDate: '2024-02-26',
      ewaybillExpiryDate: '2024-02-27',
    });
  });

  test('reads the legacy keys', () => {
    expect(
      extractAttachmentData({
        EwbNo: '987654321012',
        EwbDt: '2024-04-26 10:00:00',
        EwbValidTill: '2024-04-27 10:00:00',
      }),
    ).toEqual({
      name: '987654321012',
      ewaybillDate: '2024-04-26',
      ewaybillExpiryDate: '2024-04-27',
    });
  });

  test('returns null without a number or content', () => {
    expect(extractAttachmentData({ ewayBillDate: '2024-04-26' })).toBeNull();
    expect(extractAttachmentData(null)).toBeNull();
    expect(extractAttachmentData('not json')).toBeNull();
  });
});
