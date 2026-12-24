// Pure ports of the Odoo 20 pos_sale_stock extensions of the PoS store
// service. Source:
// odoo-old/addons/pos_sale_stock/static/src/app/services/pos_store.js (pinned
// 67611077d3ee). The dialog, translations, model create/set methods and the
// super() calls stay in the caller; these functions decide the plan.

// ---------------------------------------------------------------------------
// initLoadState (pos_store.js:87-93)
// ---------------------------------------------------------------------------

export interface PosLoadState {
  readonly useLoadedLots: boolean;
  readonly userWasAskedAboutLoadedLots: boolean;
}

export const POS_LOAD_STATE_DEFAULTS: PosLoadState = {
  useLoadedLots: false,
  userWasAskedAboutLoadedLots: false,
};

/**
 * initLoadState (pos_store.js:87-93): the load state keeps the super state
 * and always starts with both lot flags false.
 */
export function initPosLoadState(
  base: Readonly<Record<string, unknown>> = {},
): Readonly<Record<string, unknown>> & PosLoadState {
  return { ...base, ...POS_LOAD_STATE_DEFAULTS };
}

// ---------------------------------------------------------------------------
// updateSOLines (pos_store.js:7-31)
// ---------------------------------------------------------------------------

export interface PackLotLine {
  readonly lot_name: string;
}

export interface LoadedLotsInput {
  /** newLine.getProduct().tracking. */
  readonly tracking: string;
  /** this.pickingType.use_create_lots. */
  readonly useCreateLots: boolean;
  /** this.pickingType.use_existing_lots. */
  readonly useExistingLots: boolean;
  /** convertedLine.lot_names. */
  readonly lotNames: readonly string[];
  readonly state: PosLoadState;
  /** The SN/Lots dialog answer; undefined while it has not been answered. */
  readonly dialogAnswer?: boolean;
}

export interface LoadedLotsPlan {
  /** The caller must ask the SN/Lots dialog and call again with the answer. */
  readonly askDialog: boolean;
  readonly state: PosLoadState;
  /** setPackLotLines newPackLotLines, null when no pack lots are set. */
  readonly newPackLotLines: readonly PackLotLine[] | null;
}

/**
 * updateSOLines (pos_store.js:8-29): for a lot or serial product on a picking
 * type that handles lots, with lots linked to the sale order, the user is
 * asked once whether to load them. Odoo awaits the dialog, stores the answer
 * and marks the question asked; here an unanswered question returns
 * askDialog true with the state unchanged, and the caller asks before passing
 * the answer back. When loaded, every lot name becomes a pack lot line.
 */
export function planLoadedLots(input: LoadedLotsInput): LoadedLotsPlan {
  const applicable =
    (input.tracking === 'lot' || input.tracking === 'serial') &&
    (input.useCreateLots || input.useExistingLots) &&
    input.lotNames.length > 0;
  if (!applicable) {
    return { askDialog: false, state: input.state, newPackLotLines: null };
  }
  let state = input.state;
  if (!state.useLoadedLots && !state.userWasAskedAboutLoadedLots) {
    if (input.dialogAnswer === undefined) {
      return { askDialog: true, state, newPackLotLines: null };
    }
    state = {
      useLoadedLots: input.dialogAnswer,
      userWasAskedAboutLoadedLots: true,
    };
  }
  return {
    askDialog: false,
    state,
    newPackLotLines: state.useLoadedLots ? input.lotNames.map((lot_name) => ({ lot_name })) : null,
  };
}

// ---------------------------------------------------------------------------
// splitSOLine (pos_store.js:32-86)
// ---------------------------------------------------------------------------

export interface SplittedPosLine {
  /** splitted_line.product_id.tracking. */
  readonly tracking: string;
  readonly qty: number;
}

export interface SplitPlanInput {
  /** line.product_id.tracking. */
  readonly tracking: string;
  /** convertedLine.lot_names. */
  readonly lotNames: readonly string[];
  /** convertedLine.lot_qty_by_name. */
  readonly lotQtyByName: Readonly<Record<string, number>>;
  /** state.useLoadedLots. */
  readonly useLoadedLots: boolean;
  /** newLineValues.qty. */
  readonly newLineQty: number;
  /** newLine.price_unit. */
  readonly newLinePriceUnit: number;
  /** line.discount. */
  readonly discount: number;
  /** The lines super.splitSOLine produced, in order. */
  readonly splitLines: readonly SplittedPosLine[];
}

export interface LotAssignment {
  /** Index in SplitPlanInput.splitLines. */
  readonly splitLineIndex: number;
  readonly lotName: string;
}

export interface CreatedSplitLine {
  readonly qty: number;
  readonly priceUnit: number;
  readonly discount: number;
  /** null for the leftover line that carries no lot. */
  readonly lotName: string | null;
}

export interface SplitPlan {
  /** newLine.delete() runs before the lots are assigned. */
  readonly deleteNewLine: boolean;
  readonly assignments: readonly LotAssignment[];
  readonly createdLines: readonly CreatedSplitLine[];
}

/**
 * splitSOLine (pos_store.js:32-86): an order line holds one lot, so the lines
 * split from a lot tracked line get one lot each. The lot quantities are
 * consumed in order; any lot quantity left when no split line remains creates
 * a line, and a final leftover creates a line without a lot. Odoo mutates the
 * lines through setQuantity/setUnitPrice/setDiscount/setPackLotLines; this
 * plan names the same operations. Only lot tracked products are split here.
 */
export function planSplitSaleOrderLine(input: SplitPlanInput): SplitPlan {
  const empty: SplitPlan = { deleteNewLine: false, assignments: [], createdLines: [] };
  if (input.tracking !== 'lot') return empty;
  const lotSplitLines = input.splitLines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.tracking === 'lot');
  if (input.lotNames.length === 0 || !input.useLoadedLots) return empty;

  const assignments: LotAssignment[] = [];
  const createdLines: CreatedSplitLine[] = [];
  let pointer = 0;
  let totalLotQuantity = 0;
  for (const lotName of input.lotNames) {
    let lotRemaining = input.lotQtyByName[lotName] ?? 0;
    while (pointer < lotSplitLines.length && lotRemaining > 0) {
      const { line, index } = lotSplitLines[pointer];
      pointer += 1;
      assignments.push({ splitLineIndex: index, lotName });
      totalLotQuantity += line.qty;
      lotRemaining -= line.qty;
    }
    if (lotRemaining > 0 && pointer >= lotSplitLines.length) {
      createdLines.push({
        qty: lotRemaining,
        priceUnit: input.newLinePriceUnit,
        discount: input.discount,
        lotName,
      });
      totalLotQuantity += lotRemaining;
    }
  }
  if (totalLotQuantity < input.newLineQty && pointer >= lotSplitLines.length) {
    createdLines.push({
      qty: input.newLineQty - totalLotQuantity,
      priceUnit: input.newLinePriceUnit,
      discount: input.discount,
      lotName: null,
    });
  }
  return { deleteNewLine: true, assignments, createdLines };
}
