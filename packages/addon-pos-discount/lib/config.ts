// Pure port of Odoo 20 pos_discount Python decisions
// (models/pos_config.py, res_config_settings.py, product_template.py,
// account_move_line.py, report_sale_details.py, __init__.py and
// data/pos_discount_data.xml). Recordsets, ORM searches, views and the
// default record creation stay with the caller.

export const DEFAULT_DISCOUNT_PRODUCT_XMLID = 'pos_discount.product_product_consumable';

/** `domain=[('sale_ok', '=', True)]` of `pos.config.discount_product_id`. */
export const DISCOUNT_PRODUCT_DOMAIN = [['sale_ok', '=', true]] as const;

/** `pos.config` discount field list and defaults (`models/pos_config.py:10-13`). */
export const POS_CONFIG_DISCOUNT_DEFAULTS = {
  ifaceDiscount: false,
  discountPc: 10.0,
  discountProductId: null,
} as const;

/** Field values of `pos_discount.product_product_consumable` (`data/pos_discount_data.xml`). */
export const DEFAULT_DISCOUNT_PRODUCT_VALUES = {
  name: 'Discount',
  availableInPos: false,
  standardPrice: 0,
  listPrice: 0,
  weight: 0,
  type: 'consu',
  categXmlid: 'product.product_category_services',
  uomXmlid: 'uom.product_uom_unit',
  defaultCode: 'DISC',
  purchaseOk: false,
} as const;

export const DISCOUNT_PRODUCT_REQUIRED_MESSAGE =
  'A discount product is needed to use the Global Discount feature. ' +
  'Go to Point of Sale > Configuration > Settings to set it.';

export class DiscountProductRequiredError extends Error {
  constructor() {
    super(DISCOUNT_PRODUCT_REQUIRED_MESSAGE);
    this.name = 'DiscountProductRequiredError';
  }
}

export interface DiscountProductRef {
  readonly id: number;
  readonly companyId: number | null;
}

export interface ConfigDiscountRef {
  readonly id: number;
  readonly modulePosDiscount: boolean;
  readonly companyId: number | null;
}

/** `not product.company_id or product.company_id == conf.company_id`. */
export function discountProductAllowedForCompany(
  product: DiscountProductRef | null | undefined,
  companyId: number | null,
): boolean {
  return Boolean(product) && (product!.companyId === null || product!.companyId === companyId);
}

export interface InstallDiscountDecision {
  readonly configId: number;
  readonly discountProductId: number | null;
}

/** `pos.config._default_discount_value_on_module_install`. */
export function planInstallDiscountProduct(
  configs: readonly ConfigDiscountRef[],
  product: DiscountProductRef | null | undefined,
): InstallDiscountDecision[] {
  return configs.map((config) => ({
    configId: config.id,
    discountProductId:
      config.modulePosDiscount &&
      product &&
      discountProductAllowedForCompany(product, config.companyId)
        ? product.id
        : null,
  }));
}

export interface OpenUiDiscountInput {
  readonly hasCurrentSession: boolean;
  readonly modulePosDiscount: boolean;
  readonly discountProductId: number | null;
}

/** `pos.config.open_ui` guard (`models/pos_config.py:25-29`). */
export function checkOpenUiDiscountProduct(config: OpenUiDiscountInput): void {
  if (!config.hasCurrentSession && config.modulePosDiscount && !config.discountProductId) {
    throw new DiscountProductRequiredError();
  }
}

/** `pos.config._get_special_products`: recordset union order, duplicates dropped. */
export function collectSpecialProducts(
  baseProductIds: readonly number[],
  configs: readonly { readonly discountProductId: number | null }[],
  defaultDiscountProductId: number | null | undefined,
): number[] {
  const ids = new Set(baseProductIds);
  for (const config of configs) {
    if (config.discountProductId !== null) ids.add(config.discountProductId);
  }
  if (defaultDiscountProductId !== null && defaultDiscountProductId !== undefined) {
    ids.add(defaultDiscountProductId);
  }
  return [...ids];
}

/** `product.template._get_special_products_to_archive`. */
export function collectSpecialProductTemplatesToArchive(
  baseTemplateIds: readonly number[],
  defaultDiscountProductTemplateId: number | null | undefined,
): number[] {
  const ids = new Set(baseTemplateIds);
  if (defaultDiscountProductTemplateId !== null && defaultDiscountProductTemplateId !== undefined) {
    ids.add(defaultDiscountProductTemplateId);
  }
  return [...ids];
}

export interface PosMetadataDiscountInput {
  readonly modulePosDiscount: boolean;
  readonly discountProductTemplateId: number | null;
  readonly canReadDiscountTemplate: boolean;
}

/** `product.template._load_pos_metadata`: whether the discount template joins the payload. */
export function selectDiscountTemplateToLoad(input: PosMetadataDiscountInput): number | null {
  if (!input.modulePosDiscount || !input.canReadDiscountTemplate) return null;
  return input.discountProductTemplateId;
}

/** `pos_discount.uninstall_hook`: configs whose `module_pos_discount` is set true. */
export function configsToDisableOnUninstall(configs: readonly ConfigDiscountRef[]): number[] {
  return configs.filter((config) => config.modulePosDiscount).map((config) => config.id);
}

export interface ResConfigDiscountSettingsInput {
  readonly companyId: number | null;
  readonly posModulePosDiscount: boolean;
  readonly posConfigDiscountProduct: DiscountProductRef | null;
}

/** `res.config.settings._compute_pos_discount_product_id`. */
export function computePosDiscountProductId(
  settings: ResConfigDiscountSettingsInput,
  defaultProduct: DiscountProductRef | null | undefined,
): number | null {
  const discountProduct = settings.posConfigDiscountProduct ?? defaultProduct ?? null;
  if (
    !settings.posModulePosDiscount ||
    !discountProduct ||
    !discountProductAllowedForCompany(discountProduct, settings.companyId)
  ) {
    return null;
  }
  return discountProduct.id;
}

export interface GlobalDiscountOrderLine {
  readonly productId: number | null;
  readonly orderId: number;
  readonly orderDiscountProductId: number | null;
  readonly priceSubtotalIncl: number;
}

/** `l.product_id.id == l.order_id.config_id.discount_product_id.id`. */
export function isGlobalDiscountOrderLine(line: GlobalDiscountOrderLine): boolean {
  return line.productId === line.orderDiscountProductId;
}

export interface GlobalDiscountSummary {
  readonly globalDiscountNumber: number;
  readonly globalDiscountAmount: number;
}

/** `report.point_of_sale.report_saledetails.get_sale_details` additions. */
export function computeGlobalDiscountSummary(
  lines: readonly GlobalDiscountOrderLine[],
): GlobalDiscountSummary {
  const discountLines = lines.filter(isGlobalDiscountOrderLine);
  const orderIds = new Set(discountLines.map((line) => line.orderId));
  const total = discountLines.reduce((sum, line) => sum + line.priceSubtotalIncl, 0);
  return {
    globalDiscountNumber: orderIds.size,
    globalDiscountAmount: total === 0 ? 0 : -total,
  };
}

export interface DiscountMoveLine {
  readonly id: number;
  readonly productId: number | null;
  readonly posOrders: readonly { readonly configDiscountProductId: number | null }[];
}

/** `account.move.line._get_discount_lines` membership test. */
export function isPosDiscountInvoiceLine(line: DiscountMoveLine): boolean {
  return (
    line.productId !== null &&
    line.posOrders.length > 0 &&
    line.posOrders.some((order) => order.configDiscountProductId === line.productId)
  );
}

/** `account.move.line._get_discount_lines`: base ids plus matching POS discount lines. */
export function collectDiscountLines(
  baseLineIds: readonly number[],
  lines: readonly DiscountMoveLine[],
): number[] {
  const result = [...baseLineIds];
  const seen = new Set(baseLineIds);
  for (const line of lines) {
    if (isPosDiscountInvoiceLine(line) && !seen.has(line.id)) {
      seen.add(line.id);
      result.push(line.id);
    }
  }
  return result;
}
