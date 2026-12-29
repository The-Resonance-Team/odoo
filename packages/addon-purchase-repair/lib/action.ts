// Shared action dictionary shape for the purchase_repair view actions.

/** The pure part of an ir.actions.act_window dictionary. */
export interface ActionPlanRecord {
  readonly resModel: string;
  readonly type: 'ir.actions.act_window';
  readonly viewMode: string;
  readonly resId?: bigint;
  readonly name?: string;
  readonly domain?: readonly (readonly [string, string, readonly bigint[]])[];
}
