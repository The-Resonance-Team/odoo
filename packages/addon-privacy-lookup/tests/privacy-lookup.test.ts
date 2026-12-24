import { describe, expect, test } from 'bun:test';

import {
  InvalidPrivacyEmailError,
  anonymizeEmail,
  anonymizeName,
  formatExecutionDetail,
  formatRecordsDescription,
  getQueryModelsBlacklist,
} from '../index';

// Odoo source cases:
//   odoo-old/addons/privacy_lookup/tests/test_privacy_wizard.py (test_wizard)
//   odoo-old/addons/privacy_lookup/models/privacy_log.py (_anonymize_name, _anonymize_email)
//   odoo-old/addons/privacy_lookup/wizard/privacy_lookup_wizard.py
//     (_get_query_models_blacklist, _compute_records_description, line execution details)

describe('anonymizeName', () => {
  // test_wizard: log.anonymized_name == 'R***** T**' for name 'Rintin Tin'
  test('masks each space-separated token keeping the first character', () => {
    expect(anonymizeName('Rintin Tin')).toBe('R***** T**');
  });

  test('returns empty string for falsy input', () => {
    expect(anonymizeName('')).toBe('');
  });

  test('delegates email-shaped names to email anonymization', () => {
    expect(anonymizeName('rintin.tin@gmail.com')).toBe('r*****.t**@gmail.com');
  });
});

describe('anonymizeEmail', () => {
  // test_wizard: log.anonymized_email == 'r*****.t**@gmail.com'
  test('masks local-part segments and keeps known public domains', () => {
    expect(anonymizeEmail('rintin.tin@gmail.com')).toBe('r*****.t**@gmail.com');
  });

  test('keeps gmail.com, hotmail.com and yahoo.com as-is', () => {
    expect(anonymizeEmail('john.doe@gmail.com')).toBe('j***.d**@gmail.com');
    expect(anonymizeEmail('john.doe@hotmail.com')).toBe('j***.d**@hotmail.com');
    expect(anonymizeEmail('john.doe@yahoo.com')).toBe('j***.d**@yahoo.com');
  });

  test('masks non-public domains except the TLD', () => {
    expect(anonymizeEmail('john.doe@example.co.uk')).toBe('j***.d**@e******.c*.uk');
  });

  test('throws for an invalid email address', () => {
    expect(() => anonymizeEmail('not-an-email')).toThrow(InvalidPrivacyEmailError);
    expect(() => anonymizeEmail('')).toThrow(InvalidPrivacyEmailError);
  });
});

describe('getQueryModelsBlacklist', () => {
  // wizard._get_query_models_blacklist: fixed model list
  test('returns the Odoo blacklist models in order', () => {
    expect(getQueryModelsBlacklist()).toEqual([
      'res.partner',
      'res.users',
      'mail.notification',
      'mail.followers',
      'discuss.channel.member',
      'mail.message',
      'account.return.type',
      'account.report',
    ]);
  });
});

describe('formatExecutionDetail', () => {
  // test_wizard: 'Archived Contact #<id>' / 'Deleted Contact #<id>'
  test('formats archive and delete execution details', () => {
    expect(formatExecutionDetail('Archived', 'Contact', 42)).toBe('Archived Contact #42');
    expect(formatExecutionDetail('Deleted', 'Contact', 42)).toBe('Deleted Contact #42');
    expect(formatExecutionDetail('Unarchived', 'Contact', 42)).toBe('Unarchived Contact #42');
  });
});

describe('formatRecordsDescription', () => {
  // test_wizard: 'Contact (1): #<id>'
  test('formats one line per model with count and ids', () => {
    expect(
      formatRecordsDescription(
        [{ modelName: 'Contact', modelTechnicalName: 'res.partner', resIds: [7] }],
        false,
      ),
    ).toBe('Contact (1): #7');
  });

  test('includes the technical model name when requested (group_no_one)', () => {
    expect(
      formatRecordsDescription(
        [{ modelName: 'Contact', modelTechnicalName: 'res.partner', resIds: [7, 9] }],
        true,
      ),
    ).toBe('Contact - res.partner (2): #7, #9');
  });
});
