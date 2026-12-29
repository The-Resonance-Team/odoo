import { describe, expect, test } from 'bun:test';

import { formatTwilioNumberDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/sms_twilio/models/sms_twilio_number.py:18-20.

describe('formatTwilioNumberDisplayName (_compute_display_name, :18-20)', () => {
  test('number and country name', () => {
    expect(formatTwilioNumberDisplayName('+32455998877', 'Belgium')).toBe('+32455998877 (Belgium)');
    expect(formatTwilioNumberDisplayName('+15056998877', 'United States')).toBe(
      '+15056998877 (United States)',
    );
  });
});
