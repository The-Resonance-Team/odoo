import { describe, expect, test } from 'bun:test';

import {
  backStep,
  eventSteps,
  isBackVisible,
  isNextEnabled,
  nextStep,
  onStepClicked,
  type EventStepId,
} from '../event-page';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee)
//   steps :55-64, isBackVisible :75-77, isNextEnabled :265-277,
//   onStepClicked :279-285, next :287-292, back :293-300
// Odoo case: static/tests/unit/pages/event_page.test.js `onStepClicked`.

interface State {
  selectedSlot: number | null;
  ticketQuantities: Record<number, number>;
}

const nextEnabled = (stepId: EventStepId, state: State): boolean =>
  isNextEnabled({
    stepId,
    selectedSlot: state.selectedSlot,
    ticketQuantities: state.ticketQuantities,
    answersValid: false,
  });

describe('event page steps', () => {
  test('a multi-slot event has the slot step first (:55-64)', () => {
    expect(eventSteps(2).map((step) => step.id)).toEqual(['slot', 'ticket', 'info']);
    expect(eventSteps(0).map((step) => step.id)).toEqual(['ticket', 'info']);
    expect(eventSteps(0)[0].name).toBe('Ticket selection');
    expect(eventSteps(0)[1].name).toBe('Fill information');
  });

  test('the back button is hidden on the first step (:75-77)', () => {
    expect(isBackVisible(eventSteps(1), 'slot')).toBe(false);
    expect(isBackVisible(eventSteps(1), 'ticket')).toBe(true);
    expect(isBackVisible(eventSteps(0), 'ticket')).toBe(false);
  });

  test('isNextEnabled reads the step (:265-277)', () => {
    expect(
      isNextEnabled({
        stepId: 'slot',
        selectedSlot: null,
        ticketQuantities: {},
        answersValid: false,
      }),
    ).toBe(false);
    expect(
      isNextEnabled({
        stepId: 'slot',
        selectedSlot: 3,
        ticketQuantities: {},
        answersValid: false,
      }),
    ).toBe(true);
    expect(
      isNextEnabled({
        stepId: 'ticket',
        selectedSlot: null,
        ticketQuantities: { 1: 0, 2: 1 },
        answersValid: false,
      }),
    ).toBe(true);
    expect(
      isNextEnabled({
        stepId: 'ticket',
        selectedSlot: null,
        ticketQuantities: { 1: 0 },
        answersValid: false,
      }),
    ).toBe(false);
    expect(
      isNextEnabled({
        stepId: 'info',
        selectedSlot: null,
        ticketQuantities: {},
        answersValid: true,
      }),
    ).toBe(true);
  });

  test('the Odoo onStepClicked scenario', () => {
    let steps = eventSteps(1);
    let [firstStep, secondStep, thirdStep] = steps;
    let selectedStep: EventStepId = firstStep.id;
    const state: State = { selectedSlot: null, ticketQuantities: {} };
    const click = (stepIdx: number): void => {
      selectedStep = onStepClicked({
        steps,
        selectedStepId: selectedStep,
        stepIdx,
        nextEnabled: nextEnabled(selectedStep, state),
      });
    };
    const next = (): void => {
      selectedStep = nextStep({
        steps,
        selectedStepId: selectedStep,
        nextEnabled: nextEnabled(selectedStep, state),
      });
    };

    state.selectedSlot = 1;
    next();
    expect(selectedStep).toBe(secondStep.id);

    const back = backStep({ steps, selectedStepId: selectedStep });
    expect(back).toEqual({ action: 'select', stepId: firstStep.id });
    selectedStep = firstStep.id;

    state.selectedSlot = null;
    selectedStep = firstStep.id;
    click(1);
    expect(selectedStep).toBe(firstStep.id);

    state.selectedSlot = 1;
    click(1);
    expect(selectedStep).toBe(secondStep.id);

    state.ticketQuantities = { 10: 1 };
    next();
    expect(selectedStep).toBe(thirdStep.id);

    state.ticketQuantities = {};
    selectedStep = secondStep.id;
    click(2);
    expect(selectedStep).toBe(secondStep.id);

    state.ticketQuantities = { 10: 1 };
    click(2);
    expect(selectedStep).toBe(thirdStep.id);

    // Event without multiple slots.
    steps = eventSteps(0);
    [firstStep, secondStep] = steps;
    selectedStep = firstStep.id;

    state.ticketQuantities = { 10: 1 };
    next();
    expect(selectedStep).toBe(secondStep.id);

    const backToFirst = backStep({ steps, selectedStepId: selectedStep });
    expect(backToFirst).toEqual({ action: 'select', stepId: firstStep.id });
    selectedStep = firstStep.id;

    state.ticketQuantities = {};
    selectedStep = firstStep.id;
    click(1);
    expect(selectedStep).toBe(firstStep.id);

    state.ticketQuantities = { 10: 1 };
    click(1);
    expect(selectedStep).toBe(secondStep.id);
  });

  test('back on the first step goes to the product list (:293-300)', () => {
    expect(backStep({ steps: eventSteps(0), selectedStepId: 'ticket' })).toEqual({
      action: 'go-back',
    });
    expect(backStep({ steps: eventSteps(1), selectedStepId: 'info' })).toEqual({
      action: 'select',
      stepId: 'ticket',
    });
  });

  test('next stays on the last step', () => {
    expect(nextStep({ steps: eventSteps(0), selectedStepId: 'info', nextEnabled: true })).toBe(
      'info',
    );
  });
});
