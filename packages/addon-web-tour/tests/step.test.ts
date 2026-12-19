import { describe, expect, test } from 'bun:test';

import {
  describeStep,
  editionFromServerVersion,
  getStepContent,
  hasAction,
  isStepActive,
  parseRunCommands,
  stepActions,
  stringifyStep,
  type StepActiveInput,
} from '../index';

// Odoo source: odoo-old/addons/web_tour/static/src/tour_step.js:27-76,
// :194-196, :242-292 and tour_interactive/tour_step_interactive.js:19-76.

describe('editionFromServerVersion', () => {
  test('the last version element decides', () => {
    expect(editionFromServerVersion([20, 0, 0, 'final', 'e'])).toBe('enterprise');
    expect(editionFromServerVersion([20, 0, 0, 'final', 'c'])).toBe('community');
    expect(editionFromServerVersion([20, 0])).toBe('community');
  });

  test('a string version uses its last character', () => {
    expect(editionFromServerVersion('20.0+e')).toBe('enterprise');
    expect(editionFromServerVersion('saas~20.1')).toBe('community');
  });

  test('an absent version is community', () => {
    expect(editionFromServerVersion(null)).toBe('community');
    expect(editionFromServerVersion(undefined)).toBe('community');
  });
});

describe('isStepActive', () => {
  const active = (overrides: Partial<StepActiveInput> = {}) =>
    isStepActive({
      mode: 'manual',
      isSmall: false,
      edition: 'community',
      robot: false,
      hasSelector: () => true,
      ...overrides,
    });

  test('an absent or empty isActive is active', () => {
    expect(active()).toBe(true);
    expect(active({ isActive: [] })).toBe(true);
    expect(active({ isActive: null })).toBe(true);
  });

  test('mobile only on small screens and desktop only on large ones', () => {
    expect(active({ isActive: ['mobile'], isSmall: true })).toBe(true);
    expect(active({ isActive: ['mobile'], isSmall: false })).toBe(false);
    expect(active({ isActive: ['desktop'], isSmall: false })).toBe(true);
    expect(active({ isActive: ['desktop'], isSmall: true })).toBe(false);
  });

  test('edition keywords', () => {
    expect(active({ isActive: ['enterprise'], edition: 'enterprise' })).toBe(true);
    expect(active({ isActive: ['enterprise'], edition: 'community' })).toBe(false);
    expect(active({ isActive: ['community'], edition: 'community' })).toBe(true);
    expect(active({ isActive: ['community'], edition: 'enterprise' })).toBe(false);
  });

  test('mode keywords: auto and manual', () => {
    expect(active({ isActive: ['auto'], mode: 'auto' })).toBe(true);
    expect(active({ isActive: ['auto'], mode: 'manual' })).toBe(false);
    expect(active({ isActive: ['manual'], mode: 'manual' })).toBe(true);
    expect(active({ isActive: ['manual'], mode: 'auto' })).toBe(false);
  });

  test('robot needs robot config in manual mode but not in auto mode', () => {
    expect(active({ isActive: ['robot'], mode: 'manual', robot: false })).toBe(false);
    expect(active({ isActive: ['robot'], mode: 'manual', robot: true })).toBe(true);
    expect(active({ isActive: ['robot'], mode: 'auto', robot: false })).toBe(true);
  });

  test('non-standard keywords are selectors and all must be found', () => {
    const found = new Set(['.o_app', 'button']);
    const hasSelector = (selector: string) => found.has(selector);
    expect(active({ isActive: ['.o_app'], hasSelector })).toBe(true);
    expect(active({ isActive: ['.missing'], hasSelector })).toBe(false);
    expect(active({ isActive: ['.o_app', 'button'], hasSelector })).toBe(true);
    expect(active({ isActive: ['.o_app', '.missing'], hasSelector })).toBe(false);
  });

  test('a missing selector wins over a matching keyword', () => {
    expect(active({ isActive: ['desktop', '.missing'], hasSelector: () => false })).toBe(false);
  });

  test('standard keywords are never queried as selectors', () => {
    const queried: string[] = [];
    active({
      isActive: ['enterprise', 'mobile', 'auto', 'manual', 'robot', 'desktop', 'community'],
      edition: 'enterprise',
      isSmall: true,
      mode: 'auto',
      robot: true,
      hasSelector: (selector) => {
        queried.push(selector);
        return true;
      },
    });
    expect(queried).toEqual([]);
  });
});

describe('parseRunCommands', () => {
  test('a bare action has no arguments', () => {
    expect(parseRunCommands('click')).toEqual([{ action: 'click', arguments: '' }]);
  });

  test('arguments keep their text', () => {
    expect(parseRunCommands('edit 5')).toEqual([{ action: 'edit', arguments: '5' }]);
    expect(parseRunCommands('drag_and_drop .target')).toEqual([
      { action: 'drag_and_drop', arguments: '.target' },
    ]);
  });

  test('parentheses are optional', () => {
    expect(parseRunCommands('click(button)')).toEqual([{ action: 'click', arguments: 'button' }]);
  });

  test('&& chains are split and trimmed', () => {
    expect(parseRunCommands(' click && edit foo && press Enter ')).toEqual([
      { action: 'click', arguments: '' },
      { action: 'edit', arguments: 'foo' },
      { action: 'press', arguments: 'Enter' },
    ]);
  });
});

describe('getStepContent', () => {
  test('the known actions', () => {
    expect(getStepContent('click', 'x')).toBe('Click on element');
    expect(getStepContent('edit', 'x')).toBe('Edit element');
    expect(getStepContent('drag_and_drop', 'x')).toBe('Drag element');
    expect(getStepContent('press', 'Enter')).toBe('Press Enter');
    expect(getStepContent('hover', 'x')).toBe('Hover element');
  });

  test('an unknown action has no content', () => {
    expect(getStepContent('warn', 'x')).toBe('');
  });
});

describe('stepActions', () => {
  test('no run or a function run gives one warn action', () => {
    expect(stepActions({ trigger: 'button' })).toEqual([{ event: 'warn', anchor: 'button' }]);
    expect(stepActions({ trigger: 'button', run: () => undefined })).toEqual([
      { event: 'warn', anchor: 'button' },
    ]);
  });

  test('a click action carries the default content', () => {
    expect(stepActions({ trigger: 'button', run: 'click', tooltipPosition: 'top' })).toEqual([
      { event: 'click', anchor: 'button', content: 'Click on element', tooltipPosition: 'top' },
    ]);
  });

  test('the anchor is the argument, except for edit and editor', () => {
    expect(stepActions({ trigger: 'input', run: 'press Enter' })[0]!.anchor).toBe('Enter');
    expect(stepActions({ trigger: 'input', run: 'edit 5' })[0]!.anchor).toBe('input');
    expect(stepActions({ trigger: 'input', run: 'editor 5' })[0]!.anchor).toBe('input');
  });

  test('drag_and_drop expands to drag then drop, both with drag content', () => {
    expect(stepActions({ trigger: '.source', run: 'drag_and_drop .target' })).toEqual([
      {
        event: 'drag',
        anchor: '.source',
        content: 'Drag element',
        tooltipPosition: undefined,
      },
      {
        event: 'drop',
        anchor: '.target',
        content: 'Drag element',
        tooltipPosition: undefined,
      },
    ]);
  });

  test('a step content overrides the default content', () => {
    const actions = stepActions({ trigger: 'button', run: 'click', content: 'Do it' });
    expect(actions.map((action) => action.content)).toEqual(['Do it']);
  });

  test('a chained run gives one action per command', () => {
    expect(stepActions({ trigger: 'button', run: 'click && edit 5' }).map((a) => a.event)).toEqual([
      'click',
      'edit',
    ]);
  });
});

describe('hasAction', () => {
  test('a string or function run, unless skipped', () => {
    expect(hasAction('click')).toBe(true);
    expect(hasAction('')).toBe(true);
    expect(hasAction(() => undefined)).toBe(true);
    expect(hasAction(null)).toBe(false);
    expect(hasAction(undefined)).toBe(false);
    expect(hasAction('click', true)).toBe(false);
  });
});

describe('describeStep', () => {
  const base = { index: 1, total: 5, tourName: 'my_tour', trigger: 'button' };

  test('with content', () => {
    expect(describeStep({ ...base, content: 'Click here' })).toBe(
      '[2/5] Tour my_tour → Step Click here (trigger: button)',
    );
  });

  test('without content', () => {
    expect(describeStep(base)).toBe('[2/5] Tour my_tour → Step button');
    expect(describeStep({ ...base, content: '' })).toBe('[2/5] Tour my_tour → Step button');
  });
});

describe('stringifyStep', () => {
  test('picks the fields in Odoo order and appends a comma', () => {
    expect(stringifyStep({ trigger: 'button', run: 'click', tooltipPosition: 'bottom' })).toBe(
      [
        '{',
        '  "trigger": "button",',
        '  "run": "click",',
        '  "tooltipPosition": "bottom"',
        '},',
      ].join('\n'),
    );
  });

  test('a function run becomes [function]', () => {
    expect(stringifyStep({ run: () => undefined })).toContain('"run": "[function]"');
  });

  test('absent fields are not picked', () => {
    const text = stringifyStep({ trigger: 'button' });
    expect(text).not.toContain('isActive');
    expect(text).not.toContain('timeout');
    expect(text).not.toContain('expectUnloadPage');
  });

  test('all picked fields, including falsy values', () => {
    const text = stringifyStep({
      isActive: ['mobile'],
      content: '',
      trigger: '',
      run: '',
      tooltipPosition: 'left',
      timeout: 0,
      expectUnloadPage: false,
    });
    expect(text).toContain('"isActive": [');
    expect(text).toContain('"content": ""');
    expect(text).toContain('"trigger": ""');
    expect(text).toContain('"run": ""');
    expect(text).toContain('"tooltipPosition": "left"');
    expect(text).toContain('"timeout": 0');
    expect(text).toContain('"expectUnloadPage": false');
  });
});
