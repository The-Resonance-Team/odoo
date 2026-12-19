/** The `ir.actions.act_window` payload subset the base_setup actions build. */
export interface WindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name?: string;
  readonly view_mode: string;
  readonly res_model: string;
  readonly res_id?: number;
  readonly views?: ReadonlyArray<readonly [number, string]>;
  readonly target?: string;
}
