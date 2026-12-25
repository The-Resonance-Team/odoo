// Pure ports of the event page step navigation.
// Source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee):
//   steps         :55-64
//   isBackVisible :75-77
//   isNextEnabled :265-277
//   onStepClicked :279-285
//   next          :287-292
//   back          :293-300
// The router stays with the caller.

import type { TicketQuantities } from './types';

export type EventStepId = 'slot' | 'ticket' | 'info';

export interface EventStep {
  readonly id: EventStepId;
  readonly name: string;
}

/** `steps` (:55-64), names in English; translations are the caller's. */
export function eventSteps(slotCount: number): EventStep[] {
  return [
    ...(slotCount ? [{ id: 'slot' as const, name: 'Slot Selection' }] : []),
    { id: 'ticket', name: 'Ticket selection' },
    { id: 'info', name: 'Fill information' },
  ];
}

/** `isBackVisible` (:75-77). */
export function isBackVisible(steps: readonly EventStep[], selectedStepId: EventStepId): boolean {
  return selectedStepId !== steps[0]?.id;
}

export interface NextEnabledInput {
  readonly stepId: EventStepId;
  readonly selectedSlot: number | null;
  readonly ticketQuantities: TicketQuantities;
  /** The `validateAnswers()` result, computed by the caller. */
  readonly answersValid: boolean;
}

/** `isNextEnabled` (:265-277). */
export function isNextEnabled(input: NextEnabledInput): boolean {
  if (input.stepId === 'slot') {
    return Boolean(input.selectedSlot);
  }
  if (input.stepId === 'ticket') {
    return Object.values(input.ticketQuantities).some((quantity) => quantity > 0);
  }
  if (input.stepId === 'info') {
    return input.answersValid;
  }
  return false;
}

export interface StepNavigationInput {
  readonly steps: readonly EventStep[];
  readonly selectedStepId: EventStepId;
}

export interface StepClickInput extends StepNavigationInput {
  readonly stepIdx: number;
  /** `isNextEnabled()` for the current step, as Odoo checks it at :281. */
  readonly nextEnabled: boolean;
}

/** `onStepClicked` (:279-285); an out-of-range index keeps the step. */
export function onStepClicked(input: StepClickInput): EventStepId {
  const step = input.steps[input.stepIdx];
  if (!step) {
    return input.selectedStepId;
  }
  if ((step.id === 'ticket' || step.id === 'info') && !input.nextEnabled) {
    return input.selectedStepId;
  }
  return step.id;
}

/** `next` (:287-292). */
export function nextStep(
  input: StepNavigationInput & { readonly nextEnabled: boolean },
): EventStepId {
  const idx = input.steps.findIndex((step) => step.id === input.selectedStepId);
  if (input.nextEnabled && idx >= 0 && idx < input.steps.length - 1) {
    return input.steps[idx + 1].id;
  }
  return input.selectedStepId;
}

export type BackStepPlan =
  | { readonly action: 'select'; readonly stepId: EventStepId }
  | { readonly action: 'go-back' };

/** `back` (:293-300): the previous step, or the product list from the first one. */
export function backStep(input: StepNavigationInput): BackStepPlan {
  const idx = input.steps.findIndex((step) => step.id === input.selectedStepId);
  if (idx > 0) {
    return { action: 'select', stepId: input.steps[idx - 1].id };
  }
  return { action: 'go-back' };
}
