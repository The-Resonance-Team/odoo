// Selection maps, defaults and shared constants of pos_self_order.
// Sources: pos_config.py:29-101,244-248; pos_preset.py:4-7,13-19,43-47;
// pos_self_order_custom_link.py:23-39; pos_order.py:19-22; pos_snooze.py:9.

export const SELF_ORDERING_MODES = ['nothing', 'consultation', 'mobile', 'kiosk'] as const;
export type SelfOrderingMode = (typeof SELF_ORDERING_MODES)[number];

export const SELF_ORDERING_MODE_SELECTION: Readonly<Record<SelfOrderingMode, string>> = {
  nothing: 'Disable',
  consultation: 'QR menu',
  mobile: 'QR menu + Ordering',
  kiosk: 'Kiosk',
};

export const SELF_ORDERING_SERVICE_MODES = ['counter', 'table', 'dynamic_qr'] as const;
export type SelfOrderingServiceMode = (typeof SELF_ORDERING_SERVICE_MODES)[number];

export const SELF_ORDERING_SERVICE_MODE_SELECTION: Readonly<
  Record<SelfOrderingServiceMode, string>
> = {
  counter: 'Pickup zone',
  table: 'Table',
  dynamic_qr: 'Dynamic QR',
};

export const SELF_ORDERING_PAY_AFTER_SELECTION = {
  meal: 'Meal',
  each: 'Each Order',
} as const;

export const SELF_ORDERING_STATUS_SELECTION = { inactive: 'Inactive', active: 'Active' } as const;

export const PRESET_SERVICE_AT_SELECTION = {
  counter: 'Pickup zone',
  table: 'Table',
  delivery: 'Delivery',
} as const;
export type PresetServiceAt = keyof typeof PRESET_SERVICE_AT_SELECTION;

export const CUSTOM_LINK_STYLES = [
  'primary',
  'secondary',
  'success',
  'warning',
  'danger',
  'info',
  'light',
  'dark',
] as const;
export type CustomLinkStyle = (typeof CUSTOM_LINK_STYLES)[number];

export const ORDER_SOURCES = ['mobile', 'kiosk'] as const;
export const SNOOZE_SELF_ORDERING_TYPE = 'self-ordering';

export const DEFAULTS = {
  selfOrderingMode: 'nothing',
  selfOrderingServiceMode: 'counter',
  selfOrderingPayAfter: 'meal',
  hasPaper: true,
  presetServiceAt: 'counter',
  customLinkStyle: 'primary',
  customLinkSequence: 1,
  deliveryMaxDistanceKm: 10,
  selfOrderAvailable: true,
} as const;
