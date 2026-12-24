// Pure parts of pos_stock's JavaScript lot handling: pack-lot editing,
// validity, merge and quantity rules, tracking predicates and the small
// component state helpers. Browser services, records and translations stay
// with the caller.

export interface PackLotLine {
  id: number;
  lotName: string | null;
}

export interface EditedPackLotLine {
  id?: number;
  text: string;
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_value, index) => index);
}

/**
 * `getPackLotLinesToEdit`: one editable row per unit (at least one), reusing
 * the existing pack lots, or only the first row for single-lot products.
 */
export function getPackLotLinesToEdit(input: {
  packLotLines: readonly PackLotLine[];
  qty: number;
  isAllowOnlyOneLot: boolean;
}): EditedPackLotLine[] {
  const extra = Math.max(1, Math.ceil(Math.abs(input.qty) - input.packLotLines.length));
  const tempLines: EditedPackLotLine[] = input.packLotLines
    .map((lotLine): EditedPackLotLine => ({ id: lotLine.id, text: lotLine.lotName ?? '' }))
    .concat(range(extra).map(() => ({ text: '' })));
  return input.isAllowOnlyOneLot ? [tempLines[0]] : tempLines;
}

/**
 * `hasValidProductLot`: serial-tracked lines need one lot per unit, lot-tracked
 * lines need one.
 */
export function hasValidProductLot(input: {
  tracking: string;
  qty: number;
  packLotCount: number;
}): boolean {
  const lotsRequired = input.tracking === 'serial' ? Math.abs(input.qty) : 1;
  return lotsRequired === input.packLotCount;
}

/** `isLotTracked`: lot tracking with at least one lot entry mode enabled. */
export function isLotTracked(input: {
  tracking: string;
  useCreateLots: boolean;
  useExistingLots: boolean;
}): boolean {
  return input.tracking === 'lot' && (input.useCreateLots || input.useExistingLots);
}

/** `isAllowOnlyOneLot`: lots, missing UoM or a non-groupable UoM. */
export function isAllowOnlyOneLot(input: {
  tracking: string;
  hasUom: boolean;
  uomIsPosGroupable: boolean;
}): boolean {
  return input.tracking === 'lot' || !input.hasUom || !input.uomIsPosGroupable;
}

/** `isTracked`: lot or serial tracking with a lot entry mode enabled. */
export function isTracked(input: {
  tracking: string;
  useCreateLots: boolean;
  useExistingLots: boolean;
}): boolean {
  return (
    (input.tracking === 'lot' || input.tracking === 'serial') &&
    (input.useCreateLots || input.useExistingLots)
  );
}

/** `canBeMergedWith`: lot tracked lines merge only with the same first lot. */
export function canBeMergedWith(input: {
  baseCanMerge: boolean;
  isLotTracked: boolean;
  lotName: string | null | undefined;
  otherLotName: string | null | undefined;
}): boolean {
  return input.baseCanMerge && (!input.isLotTracked || input.lotName === input.otherLotName);
}

/** `setQuantityByLot`: quantity is the pack lot count, sign kept. */
export function computeQuantityByLot(input: { qty: number; packLotCount: number }): number {
  return input.qty < 0 ? -input.packLotCount : input.packLotCount;
}

/** `merge`: only pack lots whose name is not already on the line. */
export function mergePackLots<T extends { lotName: string | null }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
  const existingNames = new Set(existing.map((lot) => lot.lotName));
  return incoming.filter((lot) => !existingNames.has(lot.lotName));
}

export interface LotLabels {
  lot: string;
  serial: string;
}

const DEFAULT_LOT_LABELS: LotLabels = { lot: 'Lot', serial: 'SN' };

function trackingLabel(tracking: string, labels: LotLabels): string {
  return tracking === 'lot' ? labels.lot : labels.serial;
}

/** `packLotLines`: "Lot NAME" / "SN NAME" entries. */
export function formatPackLotLines(
  lotNames: readonly (string | null)[],
  tracking: string,
  labels: LotLabels = DEFAULT_LOT_LABELS,
): string[] {
  return lotNames.map((name) => `${trackingLabel(tracking, labels)} ${name ?? ''}`);
}

/** `dataMaker`: "Lot: NAME" / "SN: NAME" receipt entries. */
export function formatPackLotLineData(
  lotNames: readonly (string | null)[],
  tracking: string,
  labels: LotLabels = DEFAULT_LOT_LABELS,
): string[] {
  return lotNames.map((name) => `${trackingLabel(tracking, labels)}: ${name ?? ''}`);
}

/** `infoListClasses`: tighter spacing as soon as there is a pack lot line. */
export function computeInfoListClasses(base: string, packLotLineCount: number): string {
  return packLotLineCount ? 'gap-2 mt-1' : base;
}

/**
 * `lineScreenValues`: only non-empty values get the lot lines entry; it is
 * false for untracked products and a list otherwise.
 */
export function computeLineScreenValues(
  values: Record<string, unknown>,
  tracking: string,
  packLotLines: readonly string[] | null | undefined,
): Record<string, unknown> {
  if (!Object.keys(values).length) {
    return values;
  }
  const lotLines = tracking === 'lot' || tracking === 'serial' ? (packLotLines ?? []) : false;
  return { ...values, lotLines };
}

/** `data_service_options`: pack lots are dynamic and cascade-deleted. */
export function extendDataServiceOptions(input: {
  dynamicModels: readonly string[];
  cascadeDeleteModels: readonly string[];
}): { dynamicModels: string[]; cascadeDeleteModels: string[] } {
  return {
    dynamicModels: ['pos.pack.operation.lot', ...input.dynamicModels],
    cascadeDeleteModels: ['pos.pack.operation.lot', ...input.cascadeDeleteModels],
  };
}

export interface SetPackLotLinesPlan {
  updates: Array<{ id: number; lotName: string }>;
  removals: number[];
  creations: Array<{ lotName: string }>;
  setQuantityByLot: boolean;
}

/**
 * `setPackLotLines`: rename edited lots, drop the rest, create the new ones,
 * and recompute the quantity for serial lines when asked.
 */
export function planSetPackLotLines(input: {
  currentPackLots: readonly PackLotLine[];
  modifiedPackLotLines: Readonly<Record<number, string | undefined>>;
  newPackLotLines: readonly { lotName: string }[];
  productToWeight: boolean;
  setQuantity: boolean;
  tracking: string;
}): SetPackLotLinesPlan {
  const updates: SetPackLotLinesPlan['updates'] = [];
  const removals: number[] = [];
  for (const lotLine of input.currentPackLots) {
    const modifiedLotName = input.modifiedPackLotLines[lotLine.id];
    if (modifiedLotName) {
      updates.push({ id: lotLine.id, lotName: modifiedLotName });
    } else {
      removals.push(lotLine.id);
    }
  }
  return {
    updates,
    removals,
    creations: input.newPackLotLines.map((lot) => ({ lotName: lot.lotName })),
    setQuantityByLot: !input.productToWeight && input.setQuantity && input.tracking === 'serial',
  };
}

export interface LotTrackedPriceInput {
  originalLineIsLotTracked: boolean;
  variantId: number | null;
  quantity: number;
  orderLines: readonly { productId: number; quantity: number }[];
  relatedLines: readonly { productId: number; quantity: number }[];
}

/**
 * `getPrice` on lot-tracked lines: the price quantity is the total of every
 * line of the same product, related lines included.
 */
export function planLotTrackedPrice(input: LotTrackedPriceInput): {
  quantity: number;
  relatedLines: Array<{ productId: number; quantity: number }>;
} {
  if (!input.originalLineIsLotTracked || input.variantId === null) {
    return { quantity: input.quantity, relatedLines: [...input.relatedLines] };
  }
  const relatedLines = [
    ...input.relatedLines,
    ...input.orderLines.filter((line) => line.productId === input.variantId),
  ];
  return {
    quantity: relatedLines.reduce((sum, line) => sum + line.quantity, 0),
    relatedLines,
  };
}

/** `editPackLotLines` on the order summary: refunds edit the refunded lots. */
export function planEditPackLotLines(input: {
  isRefunded: boolean;
}): { source: 'refund' } | { source: 'edit' } {
  return input.isRefunded ? { source: 'refund' } : { source: 'edit' };
}

/**
 * `pay`: tracked lines without a valid lot need a confirmation before paying
 * while the operation type handles lots.
 */
export function needsMissingLotConfirmation(input: {
  lines: readonly { tracking: string; hasValidLot: boolean }[];
  useCreateLots: boolean;
  useExistingLots: boolean;
}): boolean {
  const hasInvalidTrackedLine = input.lines.some(
    (line) => (line.tracking === 'lot' || line.tracking === 'serial') && !line.hasValidLot,
  );
  return hasInvalidTrackedLine && (input.useCreateLots || input.useExistingLots);
}

/** `pickingType`: the first loaded operation type, or null. */
export function computePickingTypeFirst<T>(pickingTypes: readonly T[]): T | null {
  return pickingTypes[0] ?? null;
}

/** `handleOrderLineConfiguration`: tracked lines with a config/code are configured first. */
export function planHandleOrderLineConfiguration(input: {
  configure: boolean;
  hasCode: boolean;
  isTracked: boolean;
}): 'configure' | 'base' {
  return (input.configure || input.hasCode) && input.isTracked ? 'configure' : 'base';
}

/**
 * `processOrderlineConfiguration`: lot products recompute their price, serial
 * products set their pack lots, everything else goes to the base implementation.
 */
export function selectOrderlineConfigurationBranch(
  tracking: string,
): 'lot-price' | 'serial-lots' | 'base' {
  if (tracking === 'lot') {
    return 'lot-price';
  }
  if (tracking === 'serial') {
    return 'serial-lots';
  }
  return 'base';
}
