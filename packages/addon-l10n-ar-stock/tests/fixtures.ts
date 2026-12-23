import type { PickingRef } from '@odoo/addon-l10n-ar-stock';

/** A stock.picking projection with the addon's defaults, overridable per test. */
export function picking(overrides: Partial<PickingRef> = {}): PickingRef {
  return {
    id: 1,
    name: 'WH/OUT/00001',
    state: 'done',
    deliveryGuideNumber: false,
    partnerEmail: 'customer@example.com',
    cronUserId: false,
    ...overrides,
    pickingType: { code: 'outgoing', documentTypeId: 91, ...overrides.pickingType },
  };
}
