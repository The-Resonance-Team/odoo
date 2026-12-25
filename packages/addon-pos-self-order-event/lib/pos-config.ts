// Pure port of the pos_self_order_event pos.config extension.
// Source: odoo-old/addons/pos_self_order_event/models/pos_config.py
// (pinned 67611077d3ee): _load_self_data_models :9-11
// The model registry and the loading itself stay with the caller.

/** The models the self-order front end loads for event products. */
export const POS_SELF_EVENT_DATA_MODELS = [
  'event.event.ticket',
  'event.event',
  'event.slot',
  'event.registration',
  'event.question',
  'event.question.answer',
  'event.registration.answer',
] as const;

/** `_load_self_data_models` (:9-11): append the event models to the super list. */
export function extendSelfDataModels(baseModels: readonly string[]): string[] {
  return [...baseModels, ...POS_SELF_EVENT_DATA_MODELS];
}
