// Pure pos.config routes, dynamic QR, QR data and payment/session decisions.
// Sources: odoo-old/addons/pos_self_order/models/pos_config.py:262-455,505-554.

import type { SelfOrderingMode, SelfOrderingServiceMode } from './selections';

export function selfOrderProductsUrl(configId: number): string {
  return `/pos-self/${configId}/products`;
}

/** `_prepare_self_order_custom_btn` (:155-167). */
export function planCustomOrderLink(
  configId: number,
  existingUrls: readonly string[],
): {
  readonly name: string;
  readonly url: string;
  readonly pos_config_ids: readonly [number, number][];
} | null {
  const url = selfOrderProductsUrl(configId);
  if (existingUrls.includes(url)) return null;
  return { name: 'Order Now', url, pos_config_ids: [[4, configId]] };
}

/** `_get_self_order_route` (:296-312). */
export function getSelfOrderRoute(input: {
  readonly configId: number;
  readonly mode: SelfOrderingMode;
  readonly accessToken: string;
  readonly orderAccessToken?: string | null;
  readonly tableIdentifier?: string | null;
}): string {
  const baseRoute = `/pos-self/${input.configId}`;
  if (input.mode === 'consultation') return baseRoute;
  let extra = '';
  if (input.mode === 'mobile') {
    if (input.orderAccessToken) extra += `&order_identifier=${input.orderAccessToken}`;
    if (input.tableIdentifier) extra += `&table_identifier=${input.tableIdentifier}`;
  }
  return `${baseRoute}?access_token=${input.accessToken}${extra}`;
}

/** `_compute_self_ordering_url` (:399-401). */
export function computeSelfOrderingUrl(baseUrl: string, route: string): string {
  return `${baseUrl}${route}`;
}

/** `_get_self_order_url` title decision (:314-320), link tracker creation stays out. */
export function selfOrderLinkTitle(configName: string, tableId?: number | null): string {
  return tableId ? `Self Order ${configName} - Table id ${tableId}` : `Self Order ${configName}`;
}

export interface DynamicQrOrderFacts {
  readonly mode: SelfOrderingMode;
  readonly serviceMode: SelfOrderingServiceMode;
  readonly payAfter: 'meal' | 'each';
  readonly orderExists: boolean;
  readonly orderConfigId: number | null;
  readonly configId: number;
  readonly orderState: string;
  readonly hasTable: boolean;
  readonly presetServiceAt: string | null | false;
}

/** `get_dynamic_qr_url` eligibility (:322-337); route building is in getSelfOrderRoute. */
export function isDynamicQrUrlEligible(facts: DynamicQrOrderFacts): boolean {
  return (
    facts.mode === 'mobile' &&
    facts.serviceMode === 'dynamic_qr' &&
    facts.payAfter === 'meal' &&
    facts.orderExists &&
    facts.orderConfigId === facts.configId &&
    facts.orderState === 'draft' &&
    facts.hasTable &&
    (!facts.presetServiceAt || facts.presetServiceAt === 'table')
  );
}

export function getDynamicQrUrl(input: {
  readonly facts: DynamicQrOrderFacts;
  readonly baseUrl: string;
  readonly configAccessToken: string;
  readonly orderAccessToken: string | null;
}): string | null {
  if (!isDynamicQrUrlEligible(input.facts)) return null;
  const route = getSelfOrderRoute({
    configId: input.facts.configId,
    mode: input.facts.mode,
    accessToken: input.configAccessToken,
    orderAccessToken: input.orderAccessToken,
  });
  return computeSelfOrderingUrl(input.baseUrl, route);
}

export interface QrFloor {
  readonly name: string;
  readonly tables: readonly {
    readonly id: number;
    readonly identifier: string;
    readonly name: string | number;
    readonly active?: boolean;
  }[];
}

/** `_get_qr_code_data` (:262-294). */
export function buildQrCodeData(input: {
  readonly mode: SelfOrderingMode;
  readonly modulePosRestaurant: boolean;
  readonly serviceMode: SelfOrderingServiceMode;
  readonly floors: readonly QrFloor[];
  readonly getUrl: (tableId?: number) => string;
}) {
  if (input.mode === 'mobile' && input.modulePosRestaurant && input.serviceMode === 'table') {
    return input.floors.map((floor) => ({
      name: floor.name,
      type: 'table',
      tables: floor.tables
        .filter((table) => table.active !== false)
        .map((table) => ({
          identifier: table.identifier,
          id: table.id,
          name: table.name,
          url: input.getUrl(table.id),
        })),
    }));
  }
  return [
    {
      name: 'Generic',
      type: 'default',
      tables: Array.from({ length: 6 }, (_, id) => ({ id, url: input.getUrl() })),
    },
  ];
}

export function previewSelfOrderAppAction(route: string) {
  return { type: 'ir.actions.act_url', url: route, target: 'new' };
}

export interface CashPaymentMethodFacts {
  readonly provider: string | false | null;
  readonly configIds: readonly {
    readonly id: number;
    readonly selfOrderingMode: SelfOrderingMode;
  }[];
}

/** `_can_use_cash_payment_method` (:403-412); the super decision is caller-supplied. */
export function canUseCashPaymentMethod(input: {
  readonly configId: number;
  readonly mode: SelfOrderingMode;
  readonly cashMethod: CashPaymentMethodFacts;
  readonly baseAllowed: boolean;
}): boolean {
  const otherNonKiosk = input.cashMethod.configIds.some(
    (config) => config.id !== input.configId && config.selfOrderingMode !== 'kiosk',
  );
  const own = !input.cashMethod.provider && (input.mode === 'kiosk' || !otherNonKiosk);
  return own || input.baseAllowed;
}

export function isKioskMode(mode: SelfOrderingMode): boolean {
  return mode === 'kiosk';
}

/** `close_ui` (:414-417) and draft cleanup of `action_close_kiosk_session` (:419-424). */
export function closeUiTarget(mode: SelfOrderingMode): 'close_kiosk_session' | 'default' {
  return mode === 'kiosk' ? 'close_kiosk_session' : 'default';
}
export function draftOrderIdsForKioskClose(
  orders: readonly { readonly id: number; readonly state: string }[],
): number[] {
  return orders.filter((order) => order.state === 'draft').map((order) => order.id);
}

export interface SelfPaymentMethod {
  readonly id: number;
  readonly type: string;
  readonly paymentProvider: string | false | null;
}

/** `pos_payment_method._load_pos_self_data_domain` and the caller's filtered_domain. */
export function filterSelfPaymentMethods(
  mode: SelfOrderingMode,
  methods: readonly SelfPaymentMethod[],
): SelfPaymentMethod[] {
  if (mode !== 'kiosk') return [];
  return methods.filter((method) => method.type === 'cash' || Boolean(method.paymentProvider));
}

/** `has_valid_self_payment_method` (:451-455). */
export function hasValidSelfPaymentMethod(
  mode: SelfOrderingMode,
  methods: readonly SelfPaymentMethod[],
): boolean {
  return filterSelfPaymentMethods(mode, methods).length > 0;
}

/** `notify_session_state_changed` (:551-554). */
export function shouldNotifySessionStateChanged(mode: SelfOrderingMode): boolean {
  return mode === 'mobile';
}

/** `get_pos_qr_order_data` mode/table selection (:505-549); zip rendering stays out. */
export function buildPosQrOrderTableData(input: {
  readonly mode: SelfOrderingMode;
  readonly modulePosRestaurant: boolean;
  readonly tables: readonly {
    readonly id: number;
    readonly floorName: string;
    readonly tableNumber: string | number;
  }[];
  readonly getUrl: (tableId?: number) => string;
}):
  | { readonly success: false; readonly error: 'INVALID_SELF_ORDERING_MODE' }
  | {
      readonly success: true;
      readonly self_ordering_mode: SelfOrderingMode;
      readonly table_data: readonly { readonly url: string; readonly name: string }[];
    } {
  if (!['mobile', 'consultation'].includes(input.mode)) {
    return { success: false, error: 'INVALID_SELF_ORDERING_MODE' };
  }
  const tableData =
    input.modulePosRestaurant && input.mode === 'mobile' && input.tables.length > 0
      ? input.tables.map((table) => ({
          url: input.getUrl(table.id),
          name: `${table.floorName} - ${table.tableNumber}`,
        }))
      : [{ url: input.getUrl(), name: 'generic' }];
  return { success: true, self_ordering_mode: input.mode, table_data: tableData };
}

export function qrArchiveName(tableName: string, index: number, extension: 'png' | 'svg'): string {
  return `${tableName} (${index}).${extension}`;
}

/** `get_kiosk_url` (:448-449) and `preview_self_order_app` (:339-345). */
export function getKioskUrl(selfOrderingUrl: string): string {
  return selfOrderingUrl;
}

/** `load_onboarding_kiosk_scenario` (:457-483): only when the company has a chart template. */
export function onboardingKioskScenarioAllowed(hasChartTemplate: boolean): boolean {
  return hasChartTemplate;
}
