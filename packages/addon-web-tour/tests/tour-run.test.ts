import { describe, expect, test } from 'bun:test';

import {
  automaticDebugMode,
  describeWhereIFailed,
  failureWindow,
  normalizeTourSteps,
  planTourStart,
  remainingMacroSteps,
  resolveTourConfig,
  resolveTourSteps,
  shouldEnableToursOnStart,
  shouldResumeTour,
  stepSchemaKind,
  TOUR_CONFIG_DEFAULTS,
  validateStepMode,
} from '../index';

// Odoo source: odoo-old/addons/web_tour/static/src/tour_plugin.js:75-103,
// :128-163, :247-304 and tour_automatic/tour_automatic.js:27-37, :109-127.

describe('resolveTourConfig', () => {
  test('the startTour defaults', () => {
    expect(TOUR_CONFIG_DEFAULTS).toEqual({
      stepDelay: 0,
      mode: 'auto',
      showPointerDuration: 0,
      debug: false,
      redirect: true,
      robot: false,
    });
    expect(resolveTourConfig()).toEqual({ ...TOUR_CONFIG_DEFAULTS });
  });

  test('options override the defaults', () => {
    const config = resolveTourConfig({
      mode: 'manual',
      robot: true,
      url: '/odoo/sales',
      rainbowManMessage: 'Done',
    });
    expect(config.mode).toBe('manual');
    expect(config.robot).toBe(true);
    expect(config.url).toBe('/odoo/sales');
    expect(config.rainbowManMessage).toBe('Done');
    expect(config.redirect).toBe(true);
  });

  test('the spread keeps an explicitly undefined option, like Odoo', () => {
    expect(resolveTourConfig({ mode: undefined }).mode).toBeUndefined();
  });
});

describe('shouldResumeTour', () => {
  test('resumes an automatic or robot tour', () => {
    expect(shouldResumeTour({ config: { mode: 'auto' }, toursEnabled: false })).toBe(true);
    expect(shouldResumeTour({ config: { robot: true }, toursEnabled: false })).toBe(true);
  });

  test('resumes a saved tour when onboarding is enabled', () => {
    expect(shouldResumeTour({ config: { mode: 'manual' }, toursEnabled: true })).toBe(true);
  });

  test('clears a saved manual tour when onboarding is disabled', () => {
    expect(shouldResumeTour({ config: { mode: 'manual' }, toursEnabled: false })).toBe(false);
    expect(shouldResumeTour({ config: {}, toursEnabled: null })).toBe(false);
  });
});

describe('normalizeTourSteps', () => {
  test('keeps an array, calls a function and rejects absence', () => {
    expect(normalizeTourSteps(['a', 'b'])).toEqual(['a', 'b']);
    expect(normalizeTourSteps(() => ['a'])).toEqual(['a']);
    expect(normalizeTourSteps(null)).toEqual([]);
    expect(normalizeTourSteps(undefined)).toEqual([]);
  });
});

describe('resolveTourSteps', () => {
  test('a non-empty tour keeps its steps', () => {
    expect(resolveTourSteps(['db'], ['registry'])).toEqual(['db']);
  });

  test('an empty tour falls back to the registry steps', () => {
    expect(resolveTourSteps([], ['registry'])).toEqual(['registry']);
  });

  test('without registry steps an empty tour stays empty', () => {
    expect(resolveTourSteps([])).toEqual([]);
  });

  test('a function steps value has length 0, so the registry wins', () => {
    expect(resolveTourSteps(() => ['db'], ['registry'])).toEqual(['registry']);
  });

  test('a function registry steps value is called', () => {
    expect(resolveTourSteps([], () => ['registry'])).toEqual(['registry']);
  });
});

describe('validateStepMode', () => {
  test('isActive auto then manual win over the tour mode', () => {
    expect(validateStepMode({ isActive: ['auto'], tourMode: 'manual' })).toBe('auto');
    expect(validateStepMode({ isActive: ['manual'], tourMode: 'auto' })).toBe('manual');
    expect(validateStepMode({ isActive: ['auto', 'manual'], tourMode: 'manual' })).toBe('auto');
  });

  test('otherwise the saved tour mode', () => {
    expect(validateStepMode({ isActive: [], tourMode: 'manual' })).toBe('manual');
    expect(validateStepMode({ isActive: null, tourMode: 'auto' })).toBe('auto');
    expect(validateStepMode({ isActive: ['.o_app'], tourMode: 'manual' })).toBe('manual');
  });
});

describe('stepSchemaKind', () => {
  test('debug first, then auto, else onboarding', () => {
    expect(stepSchemaKind({ debug: true, mode: 'manual' })).toBe('debug');
    expect(stepSchemaKind({ debug: true, mode: 'auto' })).toBe('debug');
    expect(stepSchemaKind({ debug: false, mode: 'auto' })).toBe('auto');
    expect(stepSchemaKind({ debug: false, mode: 'manual' })).toBe('onboarding');
    expect(stepSchemaKind({ debug: false, mode: '' })).toBe('onboarding');
  });
});

describe('automaticDebugMode', () => {
  test('debug unless explicitly false', () => {
    expect(automaticDebugMode({})).toBe(true);
    expect(automaticDebugMode({ debug: true })).toBe(true);
    expect(automaticDebugMode({ debug: false })).toBe(false);
  });
});

describe('planTourStart', () => {
  test('writes the state and redirects when a URL is given', () => {
    expect(planTourStart('my_tour', { url: '/odoo/sales' })).toEqual({
      config: { ...TOUR_CONFIG_DEFAULTS, url: '/odoo/sales' },
      tourName: 'my_tour',
      index: 0,
      redirect: true,
    });
  });

  test('does not redirect without a URL or with redirect off', () => {
    expect(planTourStart('my_tour').redirect).toBe(false);
    expect(planTourStart('my_tour', { url: '/odoo', redirect: false }).redirect).toBe(false);
  });
});

describe('shouldEnableToursOnStart', () => {
  const input = { isPublic: false, toursEnabled: false, mode: 'manual', robot: false };

  test('a manual start enables onboarding when it is off', () => {
    expect(shouldEnableToursOnStart(input)).toBe(true);
  });

  test('each condition blocks the switch', () => {
    expect(shouldEnableToursOnStart({ ...input, isPublic: true })).toBe(false);
    expect(shouldEnableToursOnStart({ ...input, toursEnabled: true })).toBe(false);
    expect(shouldEnableToursOnStart({ ...input, mode: 'auto' })).toBe(false);
    expect(shouldEnableToursOnStart({ ...input, mode: undefined })).toBe(false);
    expect(shouldEnableToursOnStart({ ...input, robot: true })).toBe(false);
  });
});

describe('remainingMacroSteps', () => {
  const steps = [
    { index: 0, actions: ['a0', 'a1'] },
    { index: 1, actions: ['b0'] },
    { index: 2, actions: ['c0'] },
  ];

  test('flattens the actions from the current index on', () => {
    expect(remainingMacroSteps(steps, 1, (step) => step.actions)).toEqual(['b0', 'c0']);
    expect(remainingMacroSteps(steps, 0, (step) => step.actions)).toEqual(['a0', 'a1', 'b0', 'c0']);
    expect(remainingMacroSteps(steps, 3, (step) => step.actions)).toEqual([]);
  });
});

describe('failureWindow', () => {
  test('clamps to the first and last step', () => {
    expect(failureWindow({ currentIndex: 0, stepCount: 10 })).toEqual({ start: 0, end: 3 });
    expect(failureWindow({ currentIndex: 5, stepCount: 10 })).toEqual({ start: 2, end: 8 });
    expect(failureWindow({ currentIndex: 9, stepCount: 10 })).toEqual({ start: 6, end: 9 });
  });

  test('a custom offset and an empty tour', () => {
    expect(failureWindow({ currentIndex: 5, stepCount: 10, offset: 1 })).toEqual({
      start: 4,
      end: 6,
    });
    expect(failureWindow({ currentIndex: 0, stepCount: 0 })).toEqual({ start: 0, end: -1 });
  });
});

describe('describeWhereIFailed', () => {
  const steps = [
    { stringify: 'a,', describeMe: 'A' },
    { stringify: 'b,', describeMe: 'B' },
    { stringify: 'c,', describeMe: 'C' },
  ];

  test('frames the failing step with a FAILED line and underline', () => {
    expect(describeWhereIFailed({ currentIndex: 1, steps, offset: 1 })).toBe(
      ['a,', '---------- FAILED: B ----------', 'b,', '-------------------------------', 'c,'].join(
        '\n',
      ),
    );
  });

  test('an empty tour gives an empty report', () => {
    expect(describeWhereIFailed({ currentIndex: 0, steps: [] })).toBe('');
  });

  test('an index past the end gives an empty report, like the Odoo loop', () => {
    expect(describeWhereIFailed({ currentIndex: 5, steps, offset: 1 })).toBe('');
  });
});
