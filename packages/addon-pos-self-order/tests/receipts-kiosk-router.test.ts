import { describe, expect, test } from 'bun:test';

import {
  applyPreparationReceiptSelfOrder,
  applySelfOrderReceiptCondition,
  base64CanvasWidth,
  buildRouteDefinition,
  buildRoutePath,
  customLinkIsAbsolute,
  expandHexColor,
  generateKioskCss,
  getKioskLuminance,
  getTicketSelfOrderStatus,
  getTicketTableTag,
  hexToRgbString,
  hideOpenUiButtonForKiosk,
  isLightKioskBackground,
  kioskPrintingLanguageReset,
  matchRoutePath,
  mixHexColors,
  parseRouteParams,
  posSelfDataDatabaseName,
  posSelfUsesIndexedDb,
  printOrderChangesUsesServer,
  selfOrderTrackerCounts,
  selfOrderTrackerIsChecked,
  serverReceiptImagesNeedFallback,
  shadeHexColor,
  shouldSubmitQrStandsForm,
  showDynamicQrButton,
  splitPrintersForServer,
  updateSelfCountdownValue,
} from '../pages';
import { shouldPrintOrderChanges } from '../storefront';

describe('receipts, kiosk style and router', () => {
  test('receipt conditions and preparation metadata', () => {
    expect(applySelfOrderReceiptCondition({ partner: true }, 'mobile')).toEqual({
      partner: true,
      from_self: true,
    });
    expect(applySelfOrderReceiptCondition({}, 'pos')).toEqual({ from_self: false });
    expect(
      applyPreparationReceiptSelfOrder({
        extra_data: { existing: 1 },
        order: {
          source: 'mobile',
          table_stand_number: 12,
          table_id: 1,
          floating_order_name: 'Name',
        },
      }),
    ).toEqual({
      extra_data: { existing: 1, prefix: 'Self Order', order_label: 'Table Tracker 12' },
      order: {
        source: 'mobile',
        table_stand_number: 12,
        table_id: 1,
        floating_order_name: 'Name',
      },
    });
    const kioskReceipt = applyPreparationReceiptSelfOrder({
      extra_data: {},
      order: { source: 'kiosk', table_id: false, floating_order_name: 'Kiosk Order 1' },
    });
    expect(kioskReceipt.extra_data).toEqual({
      prefix: 'Kiosk Order',
      order_label: 'Kiosk Order 1',
    });
    expect(
      applyPreparationReceiptSelfOrder({
        extra_data: { keep: true },
        order: { source: 'pos', table_id: 1 },
      }).extra_data,
    ).toEqual({ keep: true });
    expect(printOrderChangesUsesServer('en_US', 'en_US')).toBe(false);
    expect(printOrderChangesUsesServer('fr_FR', 'en_US')).toBe(true);
    const split = splitPrintersForServer([
      { id: 1, paper_size: '80' },
      { id: 2, paper_size: '58' },
    ]);
    expect(split).toEqual({
      serverPrinters: [{ id: 1, paper_size: '80' }],
      kioskPrinters: [{ id: 2, paper_size: '58' }],
    });
    expect(serverReceiptImagesNeedFallback([])).toBe(true);
    expect(serverReceiptImagesNeedFallback(null)).toBe(false);
    expect(base64CanvasWidth(37)).toBe(32);
    expect(base64CanvasWidth(40)).toBe(40);
    expect(shouldPrintOrderChanges('mobile')).toBe(false);
    expect(shouldPrintOrderChanges('kiosk')).toBe(true);
  });

  test('ticket, tracker and QR helper decisions', () => {
    const order = { source: 'mobile', state: 'draft', finalized: false, hasAccountMove: false };
    expect(getTicketSelfOrderStatus(order, 'Ongoing')).toBe('Ongoing');
    expect(getTicketSelfOrderStatus({ ...order, source: 'pos' }, 'Paid')).toBe('Paid');
    expect(getTicketSelfOrderStatus({ ...order, state: 'cancel' }, 'Ongoing')).toBe('Cancelled');
    expect(
      getTicketSelfOrderStatus({ ...order, finalized: true, hasAccountMove: false }, 'x'),
    ).toBe('Paid');
    expect(getTicketSelfOrderStatus({ ...order, finalized: true, hasAccountMove: true }, 'x')).toBe(
      'Invoiced',
    );
    expect(getTicketTableTag(false, 7)).toBe(7);
    expect(getTicketTableTag(3, 7)).toBe(3);
    expect(
      selfOrderTrackerCounts([
        { source: 'mobile', state: 'draft' },
        { source: 'mobile', state: 'paid' },
        { source: 'kiosk', state: 'done' },
      ]),
    ).toEqual({ ongoing: 1, done: 1 });
    expect(selfOrderTrackerIsChecked(undefined)).toBe(true);
    expect(selfOrderTrackerIsChecked(4)).toBe(false);
    expect(updateSelfCountdownValue('01:02:03')).toBe('01:02');
    expect(
      showDynamicQrButton({ modulePosRestaurant: true, mode: 'mobile', serviceMode: 'dynamic_qr' }),
    ).toBe(true);
    expect(
      showDynamicQrButton({
        modulePosRestaurant: false,
        mode: 'mobile',
        serviceMode: 'dynamic_qr',
      }),
    ).toBe(false);
    expect(hideOpenUiButtonForKiosk('kiosk')).toBe(true);
    expect(hideOpenUiButtonForKiosk('mobile')).toBe(false);
    expect(shouldSubmitQrStandsForm({ success: true, redirect_url: '/x' })).toBe(true);
    expect(shouldSubmitQrStandsForm({ success: false, redirect_url: '/x' })).toBe(false);
    expect(
      kioskPrintingLanguageReset({
        defaultLanguageCode: 'en_US',
        currentLanguageCode: 'fr_FR',
        mode: 'kiosk',
      }),
    ).toBe(true);
    expect(
      kioskPrintingLanguageReset({
        defaultLanguageCode: 'en_US',
        currentLanguageCode: 'fr_FR',
        mode: 'mobile',
      }),
    ).toBe(false);
  });

  test('kiosk CSS and router helpers', () => {
    expect(expandHexColor('#abc')).toBe('aabbcc');
    expect(expandHexColor('ab')).toBe('ab0000');
    expect(hexToRgbString('#112233')).toBe('17, 34, 51');
    expect(getKioskLuminance('#ffffff')).toBe(1);
    expect(getKioskLuminance('#000000')).toBe(0);
    expect(mixHexColors('#ff0000', '#0000ff', 0.5)).toBe('#800080');
    expect(shadeHexColor('#ffffff', 0.5)).toBe('#808080');
    expect(isLightKioskBackground('#ffffff')).toBe(true);
    expect(generateKioskCss(null)).toContain('--primary: #714B67');
    expect(generateKioskCss('#875A7B')).toContain('--primary: #714B67');
    expect(generateKioskCss('#112233')).toContain('--primary: #112233');
    const route = buildRouteDefinition('product', '/product/{int:id}');
    expect(matchRoutePath('/product/5', [route])).toEqual({
      activeSlot: 'product',
      matched: true,
      slotProps: { id: 5 },
    });
    expect(matchRoutePath('/fr/product/9', [route]).slotProps).toEqual({ id: 9 });
    expect(matchRoutePath('/other', [route])).toEqual({
      activeSlot: 'default',
      matched: false,
      slotProps: {},
    });
    expect(
      parseRouteParams(
        ['abc', '7'],
        [
          { type: 'string', name: 'slug' },
          { type: 'int', name: 'id' },
        ],
      ),
    ).toEqual({ slug: 'abc', id: 7 });
    expect(() => parseRouteParams(['1'], [{ type: 'date', name: 'd' }])).toThrow(
      'Unknown type date',
    );
    expect(buildRoutePath('/product/{int:id}', { id: 4 })).toBe('/product/4');
    expect(customLinkIsAbsolute('https://example.com')).toBe(true);
    expect(customLinkIsAbsolute('/pos-self/1/products')).toBe(false);
    expect(posSelfDataDatabaseName('tok')).toBe('pos-self-order-tok');
    expect(posSelfUsesIndexedDb('mobile')).toBe(true);
    expect(posSelfUsesIndexedDb('kiosk')).toBe(false);
  });
});
