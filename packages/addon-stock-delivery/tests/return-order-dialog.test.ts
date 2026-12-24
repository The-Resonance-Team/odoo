import { describe, expect, test } from 'bun:test';

import {
  getShippingLabelUrl,
  planReturnLabelDialogProps,
  planReturnLabelInfoProps,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/static/src/return_order_dialog/
// return_order_dialog.js (pinned 67611077d3ee).

describe('getShippingLabelUrl (_getShippingLabelUrl)', () => {
  test('all lines of one picking return its label url', () => {
    expect(
      getShippingLabelUrl([
        { pickingId: 1n, shippingLabelUrl: 'https://label' },
        { pickingId: 1n, shippingLabelUrl: null },
      ]),
    ).toBe('https://label');
  });

  test('lines of different pickings return none', () => {
    expect(
      getShippingLabelUrl([
        { pickingId: 1n, shippingLabelUrl: 'https://label' },
        { pickingId: 2n, shippingLabelUrl: 'https://other' },
      ]),
    ).toBeNull();
  });

  test('an empty selection or a picking without label returns none', () => {
    expect(getShippingLabelUrl([])).toBeNull();
    expect(getShippingLabelUrl([{ pickingId: 1n, shippingLabelUrl: null }])).toBeNull();
  });
});

describe('planReturnLabelDialogProps (_getReturnLabelDialogProps)', () => {
  const baseProps = { title: 'Return', cancelLabel: 'Cancel', cancel: null };

  test('a label turns cancel into a download that opens the url', () => {
    expect(
      planReturnLabelDialogProps(baseProps, 'https://label', 'Download Shipping Label'),
    ).toEqual({
      title: 'Return',
      cancelLabel: 'Download Shipping Label',
      cancel: { kind: 'openUrl', url: 'https://label' },
    });
  });

  test('without a label the props are unchanged', () => {
    expect(planReturnLabelDialogProps(baseProps, null, 'Download Shipping Label')).toEqual(
      baseProps,
    );
  });
});

describe('planReturnLabelInfoProps (_getReturnLabelInfoProps)', () => {
  test('the label availability is added to the info props', () => {
    expect(planReturnLabelInfoProps({ count: 2 }, 'https://label')).toEqual({
      count: 2,
      hasShippingLabel: true,
    });
    expect(planReturnLabelInfoProps({ count: 2 }, null)).toEqual({
      count: 2,
      hasShippingLabel: false,
    });
  });
});
