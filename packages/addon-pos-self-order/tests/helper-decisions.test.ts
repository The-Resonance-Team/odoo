import { describe, expect, test } from 'bun:test';

import {
  closeUiTarget,
  computeSelfOrderingUrl,
  customLinkAction,
  decodeUrl,
  draftOrderIdsForKioskClose,
  getKioskUrl,
  getPosQrStandsAction,
  getViewXmlIdsToLoad,
  parseEntryConfigId,
  posCloseUiTarget,
  previewSelfOrderAppAction,
  qrArchiveName,
  scopedAppIconPngTarget,
  selfOrderingServiceModeSelection,
  shouldNotifySessionStateChanged,
  splitEvery,
  unquotePath,
  validateQrGenerationMode,
} from '../index';
import { hasNegativeSubtotalLine, returnValuesModeAdjustments } from '../orders';
import {
  canPrintKioskReceipt,
  confirmationOrderRedirectDecision,
  defaultLanguageReloadDecision,
  formatSortableDateTime,
  getPendingQtyDeltaForLine,
  isOrderAvailable,
  kioskBackgroundImageUrl,
  matchesPendingPaymentProvider,
  paymentAutoSelectsFirstMethod,
  paymentCashMethod,
  paymentShowQrCode,
  productListBackTarget,
  productListCheckoutDisabled,
  productListShowBackButton,
  showDownloadButton,
  syncedOrderSnapshot,
} from '../storefront';
import { getTicketSelfOrderStatus, productPageFormatName } from '../pages';

describe('remaining pure helper decisions', () => {
  test('config, settings and web small helpers', () => {
    expect(computeSelfOrderingUrl('https://shop', '/pos-self/1')).toBe('https://shop/pos-self/1');
    expect(previewSelfOrderAppAction('/r')).toEqual({
      type: 'ir.actions.act_url',
      url: '/r',
      target: 'new',
    });
    expect(getKioskUrl('/kiosk')).toBe('/kiosk');
    expect(shouldNotifySessionStateChanged('mobile')).toBe(true);
    expect(shouldNotifySessionStateChanged('kiosk')).toBe(false);
    expect(closeUiTarget('kiosk')).toBe('close_kiosk_session');
    expect(closeUiTarget('mobile')).toBe('default');
    expect(
      draftOrderIdsForKioskClose([
        { id: 1, state: 'draft' },
        { id: 2, state: 'paid' },
      ]),
    ).toEqual([1]);
    expect(customLinkAction(5)).toEqual({
      type: 'ir.actions.act_window',
      res_model: 'pos_self_order.custom_link',
      views: [[false, 'list']],
      domain: ['|', ['pos_config_ids', 'in', 5], ['pos_config_ids', '=', false]],
    });
    expect(posCloseUiTarget({ mode: 'kiosk', contextPosConfigId: 4 })).toEqual({
      closeKioskSession: true,
      configId: 4,
    });
    expect(posCloseUiTarget({ mode: 'mobile', contextPosConfigId: 4 })).toEqual({
      closeKioskSession: false,
      configId: null,
    });
    expect(scopedAppIconPngTarget('pos_self_order', true)).toBe('point_of_sale');
    expect(scopedAppIconPngTarget('pos_self_order', false)).toBe('pos_self_order');
    expect(parseEntryConfigId('12')).toBe(12);
    expect(parseEntryConfigId('abc')).toBeNull();
    expect(parseEntryConfigId('')).toBeNull();
    expect(unquotePath('%2Fpos-self%2F1')).toBe('/pos-self/1');
    expect(unquotePath('%E0%A4%A')).toBe('%E0%A4%A');
    expect(getViewXmlIdsToLoad(['base'])).toEqual(['base', 'pos_self_order.DynamicQrReceipt']);
    expect(selfOrderingServiceModeSelection().map((entry) => entry.value)).toEqual([
      'counter',
      'table',
      'dynamic_qr',
    ]);
  });

  test('QR helpers', () => {
    expect(splitEvery(3, [1, 2, 3, 4, 5])).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(decodeUrl('/a%20b')).toBe('/a b');
    expect(decodeUrl('%')).toBe('%');
    expect(getPosQrStandsAction({ success: true })).toEqual({
      type: 'ir.actions.client',
      tag: 'pos_qr_stands',
      params: { data: { success: true } },
    });
    expect(qrArchiveName('Main - 1', 2, 'png')).toBe('Main - 1 (2).png');
    expect(qrArchiveName('generic', 1, 'svg')).toBe('generic (1).svg');
    expect(() => validateQrGenerationMode('kiosk')).toThrow(
      'QR codes can only be generated in mobile or consultation mode.',
    );
    expect(() => validateQrGenerationMode('mobile')).not.toThrow();
  });

  test('order/controller small helpers', () => {
    expect(hasNegativeSubtotalLine([{ price_subtotal_incl: 0 }])).toBe(false);
    expect(hasNegativeSubtotalLine([{ price_subtotal_incl: -0.01 }])).toBe(true);
    expect(returnValuesModeAdjustments('kiosk')).toEqual({
      omitEmailMobile: false,
      includePaymentMethod: false,
    });
    expect(returnValuesModeAdjustments('mobile')).toEqual({
      omitEmailMobile: true,
      includePaymentMethod: true,
    });
  });

  test('storefront helper decisions', () => {
    expect(
      getPendingQtyDeltaForLine({ uuid: 'u', qty: 4, isTipLine: false }, { u: { qty: 2 } }),
    ).toBe(2);
    expect(
      getPendingQtyDeltaForLine({ uuid: 'u', qty: 4, isTipLine: false }, { u: { qty: 2 } }),
    ).toBe(2);
    const snapshot = syncedOrderSnapshot({
      state: 'draft',
      generalCustomerNote: 'note',
      lines: [
        { isSynced: true, id: 10, productId: 2, qty: 1, priceUnit: 5 },
        { isSynced: false, id: 11, productId: 3, qty: 1, priceUnit: 6 },
        { isSynced: true, id: 2, productId: 1, qty: 3, priceUnit: 7 },
      ],
    });
    expect(JSON.parse(snapshot)).toEqual([
      'draft',
      'note',
      [
        [2, 1, 3, 7],
        [10, 2, 1, 5],
      ],
    ]);
    expect(
      isOrderAvailable({ state: 'paid', amountTotal: 0, mode: 'kiosk', activeSlot: null }),
    ).toBe(true);
    expect(matchesPendingPaymentProvider('stripe', 'stripe')).toBe(true);
    expect(matchesPendingPaymentProvider(false, 'stripe')).toBe(false);
    expect(showDownloadButton('mobile', 'paid')).toBe(true);
    expect(showDownloadButton('kiosk', 'paid')).toBe(false);
    expect(kioskBackgroundImageUrl(9)).toBe("url('/web/image/ir.attachment/9/raw')");
    expect(kioskBackgroundImageUrl(null)).toBe('none');
    expect(formatSortableDateTime('2026-01-05T09:00')).toBe('2026-01-05 09:00:00');
    expect(formatSortableDateTime('not a date')).toBe('not a date');
  });

  test('page helper decisions', () => {
    expect(paymentAutoSelectsFirstMethod(1)).toBe(true);
    expect(paymentAutoSelectsFirstMethod(2)).toBe(false);
    expect(paymentShowQrCode('external_qr', 'qr')).toBe(true);
    expect(paymentShowQrCode('external_qr', null)).toBe(false);
    expect(
      paymentCashMethod('kiosk', [
        { id: 1, type: 'cash', paymentProvider: false },
        { id: 2, type: 'cash', paymentProvider: 'cashdro' },
      ]),
    ).toEqual({ id: 1, type: 'cash', paymentProvider: false });
    expect(paymentCashMethod('mobile', [{ id: 1, type: 'cash' }])).toBe(false);
    expect(
      confirmationOrderRedirectDecision({
        orderExists: false,
        hasPaymentMethod: true,
        mode: 'mobile',
        payAfter: 'each',
      }),
    ).toBe(true);
    expect(
      confirmationOrderRedirectDecision({
        orderExists: true,
        hasPaymentMethod: true,
        mode: 'mobile',
        payAfter: 'each',
        orderState: 'paid',
      }),
    ).toBe(false);
    expect(
      defaultLanguageReloadDecision({
        defaultLanguageCode: 'en_US',
        currentLanguageCode: 'fr_FR',
        onReload: false,
        mode: 'kiosk',
      }),
    ).toEqual({ redirect: true, cookieCode: 'en_US', onReload: true });
    expect(
      defaultLanguageReloadDecision({
        defaultLanguageCode: 'en_US',
        currentLanguageCode: 'en_US',
        onReload: false,
        mode: 'kiosk',
      }),
    ).toEqual({ redirect: false, cookieCode: null, onReload: false });
    expect(canPrintKioskReceipt({ isPrinting: false, hasConfirmedOrder: true, nbPrint: 0 })).toBe(
      true,
    );
    expect(canPrintKioskReceipt({ isPrinting: false, hasConfirmedOrder: true, nbPrint: 1 })).toBe(
      false,
    );
    expect(productListShowBackButton({ changesCount: 0, lineCount: 2 })).toBe(true);
    expect(productListShowBackButton({ changesCount: 1, lineCount: 2 })).toBe(false);
    expect(productListBackTarget({ hasPresets: true, payAfter: 'meal', lineChangesCount: 1 })).toBe(
      'default',
    );
    expect(productListBackTarget({ hasPresets: true, payAfter: 'meal', lineChangesCount: 0 })).toBe(
      'location',
    );
    expect(productListCheckoutDisabled({ lineCount: 0, unsentLineCount: 1 })).toBe(true);
    expect(productListCheckoutDisabled({ lineCount: 1, unsentLineCount: 1 })).toBe(false);
    expect(productPageFormatName({ name: 'Desk' })).toBe('Desk');
    expect(
      getTicketSelfOrderStatus(
        { source: 'mobile', state: 'draft', finalized: false, hasAccountMove: false },
        'base',
      ),
    ).toBe('Ongoing');
  });
});
