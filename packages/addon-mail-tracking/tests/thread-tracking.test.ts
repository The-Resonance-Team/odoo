import { describe, expect, test } from 'bun:test';

import {
  checkCanUpdateMessageContent,
  computeMessageRenderParameters,
  getLogValidParameters,
  getMessageCreateValidFieldNames,
  MESSAGE_TRACKING_UPDATE_ERROR,
  planMessageCreateTracking,
} from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking/models/mail_thread.py:
// _get_message_create_valid_field_names:12-17, _get_log_valid_parameters:19-23,
// _get_message_parameters_updated_for_rendering:25-43,
// _check_can_update_message_content:45-51, _message_create:53-58.

describe('getMessageCreateValidFieldNames', () => {
  test('adds the tracking fields to the base names', () => {
    const names = getMessageCreateValidFieldNames(['body']);
    expect([...names].sort()).toEqual(
      ['body', 'source_template_id', 'source_view_id', 'tracking_value_ids'].sort(),
    );
  });

  test('does not duplicate a name already in the base', () => {
    const names = getMessageCreateValidFieldNames(['source_view_id', 'body']);
    expect(names.size).toBe(4);
  });

  test('does not mutate the base', () => {
    const base = ['body'];
    getMessageCreateValidFieldNames(base);
    expect(base).toEqual(['body']);
  });
});

describe('getLogValidParameters', () => {
  test('adds only the source fields', () => {
    const names = getLogValidParameters(['subtype_id']);
    expect([...names].sort()).toEqual(['source_template_id', 'source_view_id', 'subtype_id']);
  });
});

describe('computeMessageRenderParameters', () => {
  test('a template source adds template_id', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'mail.template_x',
      sourceTemplateId: 3,
      sourceViewId: null,
      renderValues: { lang: 'en_US' },
      kwargs: { body: 'hi' },
    });
    expect(result.kwargs).toEqual({ body: 'hi', template_id: 3 });
    expect(result.warning).toBeNull();
    expect(result.renderValues).toEqual({ lang: 'en_US' });
  });

  test('a tagged view source adds source_view_id without a warning', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'view_x',
      sourceTemplateId: null,
      sourceViewId: 4,
      sourceViewTechnicalUsage: 'mail_post_source',
      renderValues: null,
      kwargs: {},
    });
    expect(result.kwargs).toEqual({ source_view_id: 4 });
    expect(result.warning).toBeNull();
  });

  test('an untagged view source warns', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'view_x',
      sourceTemplateId: null,
      sourceViewId: 4,
      sourceViewTechnicalUsage: 'other_usage',
      renderValues: null,
      kwargs: {},
    });
    expect(result.warning).toBe('Using an untagged view view_x for rendering');
  });

  test('a view without technical_usage warns', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'view_y',
      sourceTemplateId: null,
      sourceViewId: 5,
      renderValues: null,
      kwargs: {},
    });
    expect(result.warning).toBe('Using an untagged view view_y for rendering');
  });

  test('no source leaves kwargs and warning untouched', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'view_x',
      sourceTemplateId: null,
      sourceViewId: null,
      renderValues: 0,
      kwargs: { body: 'hi' },
    });
    expect(result.kwargs).toEqual({ body: 'hi' });
    expect(result.warning).toBeNull();
    expect(result.renderValues).toBe(0);
  });

  test('existing kwargs are kept and template_id is overwritten', () => {
    const result = computeMessageRenderParameters({
      sourceRef: 'mail.template_x',
      sourceTemplateId: 3,
      sourceViewId: 4,
      sourceViewTechnicalUsage: 'mail_post_source',
      renderValues: null,
      kwargs: { template_id: 99, body: 'hi' },
    });
    expect(result.kwargs).toEqual({ template_id: 3, body: 'hi', source_view_id: 4 });
  });

  test('does not mutate the kwargs input', () => {
    const kwargs = { body: 'hi' };
    computeMessageRenderParameters({
      sourceRef: 'mail.template_x',
      sourceTemplateId: 3,
      sourceViewId: null,
      renderValues: null,
      kwargs,
    });
    expect(kwargs).toEqual({ body: 'hi' });
  });
});

describe('checkCanUpdateMessageContent', () => {
  test('tracking values block the update with the UserError message', () => {
    expect(checkCanUpdateMessageContent(true)).toBe(MESSAGE_TRACKING_UPDATE_ERROR);
  });

  test('no tracking values allow it', () => {
    expect(checkCanUpdateMessageContent(false)).toBeNull();
  });
});

describe('planMessageCreateTracking', () => {
  test('tracking_values becomes tracking_value_ids create commands', () => {
    const plan = planMessageCreateTracking([
      { body: 'hi', tracking_values: [{ old_value_char: 'A' }] },
      { body: 'plain' },
    ]);
    expect(plan).toEqual([
      {
        body: 'hi',
        tracking_values: [{ old_value_char: 'A' }],
        tracking_value_ids: [[0, 0, { old_value_char: 'A' }]],
      },
      { body: 'plain', tracking_value_ids: [] },
    ]);
  });

  test('a null tracking_values is an empty command list', () => {
    expect(planMessageCreateTracking([{ tracking_values: null }])).toEqual([
      { tracking_values: null, tracking_value_ids: [] },
    ]);
  });

  test('does not mutate the input values', () => {
    const values = { body: 'hi', tracking_values: [{ old_value_char: 'A' }] };
    planMessageCreateTracking([values]);
    expect(values).toEqual({ body: 'hi', tracking_values: [{ old_value_char: 'A' }] });
  });
});
