import { describe, expect, test } from 'bun:test';

import {
  defaultStepValues,
  defaultTourValues,
  STEP_DEFAULT_TOOLTIP_POSITION,
  STEP_ORDER,
  TOOLTIP_SELECTION,
  TOUR_DEFAULT_SEQUENCE,
  TOUR_DEFAULT_URL,
  TOUR_ORDER,
  TOUR_RAINBOW_MAN_MESSAGE,
} from '../index';

// Odoo source: odoo-old/addons/web_tour/models/tour.py:8-18 and :85-97.

describe('defaultTourValues', () => {
  test('matches the field defaults of web_tour.tour', () => {
    expect(defaultTourValues()).toEqual({
      active: true,
      url: '/odoo',
      rainbowManMessage: TOUR_RAINBOW_MAN_MESSAGE,
      sequence: 1000,
      custom: false,
    });
  });

  test('the starting URL and sequence defaults', () => {
    expect(TOUR_DEFAULT_URL).toBe('/odoo');
    expect(TOUR_DEFAULT_SEQUENCE).toBe(1000);
  });

  test('the translatable rainbow man HTML default', () => {
    expect(TOUR_RAINBOW_MAN_MESSAGE).toBe(
      '<b>Good job!</b> You went through all steps of this tour.',
    );
  });

  test('the model order is sequence, name, id', () => {
    expect(TOUR_ORDER).toBe('sequence, name, id');
  });
});

describe('defaultStepValues', () => {
  test('the tooltip position defaults to bottom', () => {
    expect(defaultStepValues()).toEqual({ tooltipPosition: 'bottom' });
    expect(STEP_DEFAULT_TOOLTIP_POSITION).toBe('bottom');
  });

  test('the step order is sequence, id', () => {
    expect(STEP_ORDER).toBe('sequence, id');
  });
});

describe('TOOLTIP_SELECTION', () => {
  test('declares bottom, top, right and left in order', () => {
    expect(TOOLTIP_SELECTION.map((entry) => entry.value)).toEqual([
      'bottom',
      'top',
      'right',
      'left',
    ]);
  });

  test('keeps the lower-case left label of the Odoo source', () => {
    expect(TOOLTIP_SELECTION.map((entry) => entry.label)).toEqual([
      'Bottom',
      'Top',
      'Right',
      'left',
    ]);
  });
});
