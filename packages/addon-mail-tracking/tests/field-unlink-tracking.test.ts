import { describe, expect, test } from 'bun:test';

import type { TrackingFieldDefinition } from '../index';
import { planFieldUnlinkTracking } from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking/models/ir_model_fields.py:
// _unlink_tracking:11-35.

const nameField: TrackingFieldDefinition = {
  id: 10,
  name: 'name',
  description: 'Name',
  type: 'char',
  model: 'res.partner',
  tracking: true,
};

describe('planFieldUnlinkTracking', () => {
  test('no tracked fields is a no-op', () => {
    expect(
      planFieldUnlinkTracking({
        fields: [{ ...nameField, tracking: false }],
        trackingValues: [{ id: 100, fieldId: 10 }],
        availableModels: ['res.partner'],
        fieldsGet: {},
      }),
    ).toEqual([]);
  });

  test('groups tracking values by field and keeps input order', () => {
    const plan = planFieldUnlinkTracking({
      fields: [nameField],
      trackingValues: [
        { id: 100, fieldId: 10 },
        { id: 101, fieldId: 10 },
      ],
      availableModels: ['res.partner'],
      fieldsGet: { 'res.partner': { name: { trackingSequence: 13 } } },
    });
    expect(plan).toEqual([
      {
        trackingValueIds: [100, 101],
        fieldInfo: { desc: 'Name', name: 'name', sequence: 13, type: 'char' },
      },
    ]);
  });

  test('falls back to sequence 100 without fields_get data', () => {
    const plan = planFieldUnlinkTracking({
      fields: [nameField],
      trackingValues: [{ id: 100, fieldId: 10 }],
      availableModels: ['res.partner'],
      fieldsGet: {},
    });
    expect(plan[0].fieldInfo.sequence).toBe(100);
  });

  test('a present null tracking_sequence stays null', () => {
    const plan = planFieldUnlinkTracking({
      fields: [nameField],
      trackingValues: [{ id: 100, fieldId: 10 }],
      availableModels: ['res.partner'],
      fieldsGet: { 'res.partner': { name: { trackingSequence: null } } },
    });
    expect(plan[0].fieldInfo.sequence).toBeNull();
  });

  test('skips a field whose model is deleted', () => {
    expect(
      planFieldUnlinkTracking({
        fields: [nameField],
        trackingValues: [{ id: 100, fieldId: 10 }],
        availableModels: [],
        fieldsGet: {},
      }),
    ).toEqual([]);
  });

  test('ignores tracking values of untracked fields', () => {
    expect(
      planFieldUnlinkTracking({
        fields: [nameField],
        trackingValues: [{ id: 100, fieldId: 20 }],
        availableModels: ['res.partner'],
        fieldsGet: {},
      }),
    ).toEqual([]);
  });

  test('writes one plan per field in first-seen order', () => {
    const emailField: TrackingFieldDefinition = {
      id: 20,
      name: 'email',
      description: 'Email',
      type: 'char',
      model: 'res.partner',
      tracking: true,
    };
    const plan = planFieldUnlinkTracking({
      fields: [nameField, emailField],
      trackingValues: [
        { id: 200, fieldId: 20 },
        { id: 100, fieldId: 10 },
        { id: 201, fieldId: 20 },
      ],
      availableModels: ['res.partner'],
      fieldsGet: {},
    });
    expect(plan.map((write) => write.trackingValueIds)).toEqual([[200, 201], [100]]);
    expect(plan.map((write) => write.fieldInfo.name)).toEqual(['email', 'name']);
  });
});
