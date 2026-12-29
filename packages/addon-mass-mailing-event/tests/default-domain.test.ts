import { describe, expect, test } from 'bun:test';

import { MAILING_ENABLED, getDefaultMailingDomain } from '../index';

// Odoo source: odoo-old/addons/mass_mailing_event/models/event_registration.py:8-18.

describe('MAILING_ENABLED', () => {
  test('event.registration._mailing_enabled', () => {
    expect(MAILING_ENABLED).toBe(true);
  });
});

describe('getDefaultMailingDomain', () => {
  test('uses parsed default domain when model matches', () => {
    expect(
      getDefaultMailingDomain({
        defaultMailingModelId: 5,
        mailingModelId: 5,
        defaultMailingDomain:
          "[('event_id', 'in', [10]), ('state', 'not in', ['cancel', 'draft'])]",
      }),
    ).toEqual([
      ['event_id', 'in', [10]],
      ['state', 'not in', ['cancel', 'draft']],
    ]);
  });

  test('falls back when model differs', () => {
    expect(
      getDefaultMailingDomain({
        defaultMailingModelId: 5,
        mailingModelId: 6,
        defaultMailingDomain: "[('event_id', 'in', [10])]",
      }),
    ).toEqual([['state', 'not in', ['cancel', 'draft']]]);
  });

  test('falls back when no default model id', () => {
    expect(
      getDefaultMailingDomain({
        defaultMailingModelId: null,
        mailingModelId: 5,
        defaultMailingDomain: "[('event_id', 'in', [10])]",
      }),
    ).toEqual([['state', 'not in', ['cancel', 'draft']]]);
  });

  test('falls back when no default domain', () => {
    expect(
      getDefaultMailingDomain({
        defaultMailingModelId: 5,
        mailingModelId: 5,
        defaultMailingDomain: null,
      }),
    ).toEqual([['state', 'not in', ['cancel', 'draft']]]);
  });

  test('falls back when default domain empty', () => {
    expect(
      getDefaultMailingDomain({
        defaultMailingModelId: 5,
        mailingModelId: 5,
        defaultMailingDomain: '',
      }),
    ).toEqual([['state', 'not in', ['cancel', 'draft']]]);
  });
});
