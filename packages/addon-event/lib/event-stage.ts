// Field defaults of event.stage.
// Source: odoo-old/addons/event/models/event_stage.py (pinned 67611077d3ee):14-18
// The model has no computes or checks: only these defaults are behavior.

export interface EventStageDefaults {
  readonly sequence: number;
  readonly fold: boolean;
  readonly pipeEnd: boolean;
}

/** event_stage.py:14-18: sequence 1, not folded, not an end stage. */
export const EVENT_STAGE_DEFAULTS: EventStageDefaults = Object.freeze({
  sequence: 1,
  fold: false,
  pipeEnd: false,
});
