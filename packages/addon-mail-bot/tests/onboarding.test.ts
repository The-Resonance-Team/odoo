// Ports of Odoo 20 mail_bot res_users behavior (res_users.py:11-46).
import { describe, expect, test } from 'bun:test';

import {
  buildOdoobotWelcomeMessage,
  INITIAL_ODOOBOT_STATE,
  ODOOBOT_STATE_SELECTION,
  planOdoobotInit,
  ROOT_ODOOBOT_STATE,
  shouldInitOdoobot,
} from '../index';

describe('odoobot_state selection (res_users.py:11-21)', () => {
  test('keeps Odoo order and English labels', () => {
    expect(ODOOBOT_STATE_SELECTION).toEqual([
      ['not_initialized', 'Not initialized'],
      ['onboarding_emoji', 'Onboarding emoji'],
      ['onboarding_attachement', 'Onboarding attachment'],
      ['onboarding_command', 'Onboarding command'],
      ['onboarding_ping', 'Onboarding ping'],
      ['onboarding_canned', 'Onboarding canned'],
      ['idle', 'Idle'],
      ['disabled', 'Disabled'],
    ]);
  });
});

describe('_on_webclient_bootstrap (res_users.py:24-27)', () => {
  test('initializes an internal user with an unset state', () => {
    expect(shouldInitOdoobot({ isInternal: true, state: false })).toBe(true);
    expect(shouldInitOdoobot({ isInternal: true })).toBe(true);
    expect(shouldInitOdoobot({ isInternal: true, state: null })).toBe(true);
  });

  test('initializes an internal user with not_initialized', () => {
    expect(shouldInitOdoobot({ isInternal: true, state: 'not_initialized' })).toBe(true);
  });

  test('does not initialize any other state', () => {
    for (const state of [
      'onboarding_emoji',
      'onboarding_attachement',
      'onboarding_command',
      'onboarding_ping',
      'onboarding_canned',
      'idle',
      'disabled',
    ] as const) {
      expect(shouldInitOdoobot({ isInternal: true, state })).toBe(false);
    }
  });

  test('does not initialize a portal user', () => {
    expect(shouldInitOdoobot({ isInternal: false, state: false })).toBe(false);
  });
});

describe('_init_odoobot (res_users.py:29-46)', () => {
  test('welcome message is the escaped Markup body', () => {
    expect(buildOdoobotWelcomeMessage()).toBe(
      'Hello 👋<br/>Odoo&#39;s Discuss application helps employees collaborate efficiently. I&#39;m here to help you explore its features.<br/><b>Go ahead - Try sending me an emoji 😊</b>',
    );
  });

  test('plans the chat, body and next state', () => {
    expect(planOdoobotInit({ odoobotPartnerId: 2, userPartnerId: 7 })).toEqual({
      chatPartnerIds: [2, 7],
      body: buildOdoobotWelcomeMessage(),
      nextState: 'onboarding_emoji',
    });
    expect(INITIAL_ODOOBOT_STATE).toBe('onboarding_emoji');
  });
});

describe('mailbot_data.xml:4-6', () => {
  test('the root user starts disabled', () => {
    expect(ROOT_ODOOBOT_STATE).toBe('disabled');
  });
});
