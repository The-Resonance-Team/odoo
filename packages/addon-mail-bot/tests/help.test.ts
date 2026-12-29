// Ports of Odoo 20 mail_bot _is_help_requested (mail_bot.py:330-334).
import { describe, expect, test } from 'bun:test';

import { isHelpRequested } from '../index';

describe('isHelpRequested (mail_bot.py:330-334)', () => {
  test('a body containing help', () => {
    expect(isHelpRequested('help')).toBe(true);
    expect(isHelpRequested('please help me')).toBe(true);
    expect(isHelpRequested('/help')).toBe(true);
  });

  test('a body containing a question mark', () => {
    expect(isHelpRequested('?')).toBe(true);
    expect(isHelpRequested('what now?')).toBe(true);
  });

  test('a failed previous answer counts as a help request', () => {
    expect(isHelpRequested('nothing relevant', true)).toBe(true);
    expect(isHelpRequested('nothing relevant', false)).toBe(false);
  });

  test('otherwise no help is requested', () => {
    expect(isHelpRequested('')).toBe(false);
    expect(isHelpRequested('hello')).toBe(false);
    // Case is significant: _apply_logic lowercases the body first.
    expect(isHelpRequested('HELP')).toBe(false);
  });
});
