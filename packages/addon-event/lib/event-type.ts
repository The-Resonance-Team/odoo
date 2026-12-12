// Pure ports of event.type defaults and computes.
// Source: odoo-old/addons/event/models/event_type.py (pinned 67611077d3ee)
//   _default_event_mail_type_ids :10-28
//   _compute_seats_max           :58-62
// The env, template records and DML stay in the caller.

export interface EventMailTypeValues {
  readonly intervalNbr: number;
  readonly intervalUnit: string;
  readonly intervalType: string;
  readonly templateRef: string;
}

export interface EventMailTypeDefaultsInput {
  /** `event.event_subscription` mail.template id. */
  readonly subscriptionTemplateId: bigint;
  /** `event.event_reminder` mail.template id. */
  readonly reminderTemplateId: bigint;
}

/**
 * `_default_event_mail_type_ids` (event_type.py:10-28): the three default
 * communications, at subscription, one hour and three days before the event.
 */
export function defaultEventMailTypeIds(
  input: EventMailTypeDefaultsInput,
): readonly EventMailTypeValues[] {
  return [
    {
      intervalNbr: 0,
      intervalUnit: 'now',
      intervalType: 'after_sub',
      templateRef: `mail.template, ${input.subscriptionTemplateId}`,
    },
    {
      intervalNbr: 1,
      intervalUnit: 'hours',
      intervalType: 'before_event',
      templateRef: `mail.template, ${input.reminderTemplateId}`,
    },
    {
      intervalNbr: 3,
      intervalUnit: 'days',
      intervalType: 'before_event',
      templateRef: `mail.template, ${input.reminderTemplateId}`,
    },
  ];
}

export interface EventTypeSeatsMaxInput {
  readonly hasSeatsLimitation: boolean;
  readonly seatsMax: number;
}

/**
 * `_compute_seats_max` (event_type.py:58-62): without the limitation the
 * maximum is reset to zero, otherwise the current value is kept.
 */
export function computeEventTypeSeatsMax(input: EventTypeSeatsMaxInput): number {
  return input.hasSeatsLimitation ? input.seatsMax : 0;
}
