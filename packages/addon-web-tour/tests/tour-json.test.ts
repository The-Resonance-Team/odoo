import { describe, expect, test } from 'bun:test';

import { exportTourJsFile, sharingUrl, stepJson, stepsJson, tourJson } from '../index';

// Odoo source: odoo-old/addons/web_tour/models/tour.py:25-28, :49-59, :61-79
// and :99-111. The expected tour payload is the one of
// tests/test_tours.py:test_get_tour_json_by_name.

describe('stepJson', () => {
  test('renames tooltip_position and keeps the read field order', () => {
    const json = stepJson({
      trigger: 'button',
      content: 'Click here',
      run: 'click',
      tooltip_position: 'bottom',
    });
    expect(json).toEqual({
      trigger: 'button',
      content: 'Click here',
      run: 'click',
      tooltipPosition: 'bottom',
    });
    expect(Object.keys(json)).toEqual(['trigger', 'content', 'run', 'tooltipPosition']);
  });

  test('drops an empty content but keeps run and tooltipPosition', () => {
    const json = stepJson({ trigger: 'input', content: '', run: null, tooltip_position: null });
    expect(json).toEqual({ trigger: 'input', run: null, tooltipPosition: null });
    expect('content' in json).toBe(false);
  });

  test('keeps a non-empty content', () => {
    expect(stepJson({ trigger: 'button', content: 'Edit here' }).content).toBe('Edit here');
  });
});

describe('stepsJson', () => {
  test('maps every step in recordset order', () => {
    expect(
      stepsJson([
        { trigger: 'button', content: 'Click here', run: 'click', tooltip_position: 'bottom' },
        { trigger: 'input', content: 'Edit here', run: 'edit 5', tooltip_position: 'top' },
      ]),
    ).toEqual([
      { trigger: 'button', content: 'Click here', run: 'click', tooltipPosition: 'bottom' },
      { trigger: 'input', content: 'Edit here', run: 'edit 5', tooltipPosition: 'top' },
    ]);
  });

  test('an empty recordset gives an empty list', () => {
    expect(stepsJson([])).toEqual([]);
  });
});

describe('tourJson', () => {
  test('matches the Odoo test payload of my_tour', () => {
    expect(
      tourJson({
        name: 'my_tour',
        url: 'my_url',
        custom: false,
        rainbow_man_message: '<b>Good job!</b> You went through all steps of this tour.',
        steps: [
          { trigger: 'button', content: 'Click here', run: 'click', tooltip_position: 'bottom' },
        ],
      }),
    ).toEqual({
      name: 'my_tour',
      url: 'my_url',
      custom: false,
      steps: [
        { trigger: 'button', content: 'Click here', run: 'click', tooltipPosition: 'bottom' },
      ],
      rainbowManMessage: '<b>Good job!</b> You went through all steps of this tour.',
    });
  });

  test('an unset custom is false and unset values are null', () => {
    expect(tourJson({ name: 'their_tour', steps: [] })).toEqual({
      name: 'their_tour',
      url: null,
      custom: false,
      steps: [],
      rainbowManMessage: null,
    });
  });
});

describe('sharingUrl', () => {
  test('appends the odoo tour query to the base URL', () => {
    expect(sharingUrl('http://localhost:8069', 'my_tour')).toBe(
      'http://localhost:8069/odoo?tour=my_tour',
    );
  });

  test('does not strip a trailing slash, like the Odoo f-string', () => {
    expect(sharingUrl('https://example.com/', 'my_tour')).toBe(
      'https://example.com//odoo?tour=my_tour',
    );
  });
});

describe('exportTourJsFile', () => {
  test('writes the registry entry with a four-space steps dump', () => {
    const expected = [
      "import { registry } from '@web/core/registry';",
      '',
      'registry.category("web_tour.tours").add("my_tour", {',
      '    steps: () => [',
      '    {',
      '        "trigger": "button",',
      '        "content": "Click here",',
      '        "run": "click",',
      '        "tooltipPosition": "bottom"',
      '    }',
      ']',
      '})',
    ].join('\n');
    expect(
      exportTourJsFile('my_tour', [
        { trigger: 'button', content: 'Click here', run: 'click', tooltip_position: 'bottom' },
      ]),
    ).toBe(expected);
  });

  test('an empty step list dumps an empty array', () => {
    expect(exportTourJsFile('empty_tour', [])).toContain('steps: () => []');
  });
});
