import { describe, expect, test } from 'bun:test';

import {
  computeAbTestingIsWinnerMailing,
  computeCalendarDateDefaults,
  computeDefaultContactListIds,
  computeEmailFrom,
  computeMailingModelReal,
  computeMailingOnMailingList,
  computeMailingTypeDescription,
  computeMediumIdXmlId,
  computeReplyTo,
  computeReplyToMode,
  computeSourceIdXmlId,
  computeUseExclusionList,
  computeMailServerOnchange,
  computeWarningMessage,
  EMAIL_FROM_WARNING,
  filterMailingEnabledModels,
  isEmailFromConstraintSatisfied,
  isMailingEnabledModel,
  isTemplateMailingTypeValid,
} from '../index';

describe('mailing model mapping (mailing.py:450-463)', () => {
  test('mailing.list targets mailing.contact', () => {
    expect(computeMailingModelReal('mailing.list')).toBe('mailing.contact');
    expect(computeMailingModelReal('res.partner')).toBe('res.partner');
  });

  test('on mailing list is a model comparison', () => {
    expect(computeMailingOnMailingList('mailing.list')).toBe(true);
    expect(computeMailingOnMailingList('res.partner')).toBe(false);
  });
});

describe('reply-to computes (mailing.py:429-448)', () => {
  test('email-based models get a new reply-to, others update the thread', () => {
    for (const model of ['res.partner', 'mailing.list', 'mailing.contact']) {
      expect(computeReplyToMode(model)).toBe('new');
    }
    expect(computeReplyToMode('discuss.channel')).toBe('update');
  });

  test('a new mode fills the user email, update clears it', () => {
    expect(computeReplyTo({ mode: 'new', replyTo: false, userEmail: 'me@x.com' })).toBe('me@x.com');
    expect(computeReplyTo({ mode: 'new', replyTo: 'other@x.com', userEmail: 'me@x.com' })).toBe(
      'other@x.com',
    );
    expect(computeReplyTo({ mode: 'update', replyTo: 'other@x.com', userEmail: 'me@x.com' })).toBe(
      false,
    );
  });
});

describe('_compute_use_exclusion_list (mailing.py:475-482)', () => {
  test('only mailing lists and contacts are reset to true', () => {
    expect(computeUseExclusionList('mailing.list', false)).toBe(true);
    expect(computeUseExclusionList('mailing.contact', false)).toBe(true);
    expect(computeUseExclusionList('res.partner', false)).toBe(false);
    expect(computeUseExclusionList('res.partner', true)).toBe(true);
  });
});

describe('description and UTM defaults', () => {
  test('the mailing type label (mailing.py:521-524)', () => {
    expect(computeMailingTypeDescription('mail')).toBe('Email');
    expect(computeMailingTypeDescription('sms')).toBe(false);
  });

  test('default medium and source xml ids (mailing.py:417-426)', () => {
    expect(computeMediumIdXmlId('mail', false)).toBe('utm.utm_medium_email');
    expect(computeMediumIdXmlId('mail', 3)).toBeNull();
    expect(computeMediumIdXmlId('sms', false)).toBeNull();
    expect(computeSourceIdXmlId('mail', false)).toBe('utm.utm_source_mailing');
    expect(computeSourceIdXmlId('mail', 3)).toBeNull();
  });

  test('winner mailing comparison (mailing.py:281-283)', () => {
    expect(computeAbTestingIsWinnerMailing(4, 4)).toBe(true);
    expect(computeAbTestingIsWinnerMailing(4, 5)).toBe(false);
    expect(computeAbTestingIsWinnerMailing(false, 5)).toBe(false);
  });
});

describe('_compute_email_from (mailing.py:286-301)', () => {
  const matches = (email: string, filter: string): boolean => email.endsWith(filter);

  test('without a server keep the value or fall back to the user', () => {
    const base = {
      userEmail: 'me@x.com',
      notificationEmail: 'n@x.com',
      serverFromFilter: null,
      matchesFromFilter: matches,
    };
    expect(computeEmailFrom({ ...base, emailFrom: 'keep@x.com' })).toBe('keep@x.com');
    expect(computeEmailFrom({ ...base, emailFrom: false })).toBe('me@x.com');
  });

  test('with a server prefer the current, then user, then notification', () => {
    const base = {
      userEmail: 'me@ok.com',
      notificationEmail: 'n@ok.com',
      serverFromFilter: '@ok.com',
      matchesFromFilter: matches,
    };
    expect(computeEmailFrom({ ...base, emailFrom: 'keep@ok.com' })).toBe('keep@ok.com');
    expect(computeEmailFrom({ ...base, emailFrom: 'bad@x.com' })).toBe('me@ok.com');
    expect(computeEmailFrom({ ...base, userEmail: 'bad@x.com', emailFrom: 'bad@x.com' })).toBe(
      'n@ok.com',
    );
    expect(
      computeEmailFrom({
        ...base,
        userEmail: 'bad@x.com',
        notificationEmail: 'bad@x.com',
        emailFrom: 'bad@x.com',
      }),
    ).toBe('bad@x.com');
  });
});

describe('_compute_warning_message (mailing.py:404-414)', () => {
  const matches = (email: string, filter: string): boolean => email.endsWith(filter);

  test('warns when the email does not match the server filter', () => {
    expect(
      computeWarningMessage({
        mailingType: 'mail',
        emailFrom: 'me@x.com',
        serverFromFilter: '@ok.com',
        matchesFromFilter: matches,
      }),
    ).toBe(EMAIL_FROM_WARNING);
    expect(
      computeWarningMessage({
        mailingType: 'mail',
        emailFrom: 'me@ok.com',
        serverFromFilter: '@ok.com',
        matchesFromFilter: matches,
      }),
    ).toBe(false);
    expect(
      computeWarningMessage({
        mailingType: 'other',
        emailFrom: 'me@x.com',
        serverFromFilter: '@ok.com',
        matchesFromFilter: matches,
      }),
    ).toBe(false);
  });
});

describe('default_get (mailing.py:53-71)', () => {
  test('a future calendar date schedules the mailing', () => {
    expect(
      computeCalendarDateDefaults({
        defaultCalendarDate: new Date(Date.UTC(2026, 0, 2)),
        requestedFields: ['schedule_type', 'schedule_date'],
        now: new Date(Date.UTC(2026, 0, 1)),
      }),
    ).toEqual({ scheduleType: 'scheduled', scheduleDate: new Date(Date.UTC(2026, 0, 2)) });
    expect(
      computeCalendarDateDefaults({
        defaultCalendarDate: new Date(Date.UTC(2025, 0, 2)),
        requestedFields: ['schedule_type', 'schedule_date'],
        now: new Date(Date.UTC(2026, 0, 1)),
      }),
    ).toBeNull();
    expect(
      computeCalendarDateDefaults({
        defaultCalendarDate: new Date(Date.UTC(2026, 0, 2)),
        requestedFields: ['schedule_type'],
        now: new Date(Date.UTC(2026, 0, 1)),
      }),
    ).toBeNull();
  });

  test('a single existing mailing list is preselected', () => {
    expect(
      computeDefaultContactListIds({
        requestedFields: ['contact_list_ids'],
        currentContactListIds: [],
        mailingModelName: 'mailing.list',
        existingListIds: [3],
      }),
    ).toEqual([3]);
    expect(
      computeDefaultContactListIds({
        requestedFields: ['contact_list_ids'],
        currentContactListIds: [2],
        mailingModelName: 'mailing.list',
        existingListIds: [3],
      }),
    ).toBeNull();
    expect(
      computeDefaultContactListIds({
        requestedFields: ['contact_list_ids'],
        currentContactListIds: [],
        mailingModelName: 'res.partner',
        existingListIds: [3],
      }),
    ).toBeNull();
  });
});

describe('constraints and registry decisions', () => {
  test('templates are email only (mailing.py:244-248)', () => {
    expect(isTemplateMailingTypeValid(true, 'mail')).toBe(true);
    expect(isTemplateMailingTypeValid(true, 'sms')).toBe(false);
    expect(isTemplateMailingTypeValid(false, 'sms')).toBe(true);
  });

  test('the email_from CHECK (mailing.py:239-242)', () => {
    expect(
      isEmailFromConstraintSatisfied({
        isTemplate: false,
        emailFrom: 'a@x.com',
        mailingType: 'mail',
      }),
    ).toBe(true);
    expect(
      isEmailFromConstraintSatisfied({ isTemplate: false, emailFrom: false, mailingType: 'mail' }),
    ).toBe(false);
    expect(
      isEmailFromConstraintSatisfied({ isTemplate: true, emailFrom: false, mailingType: 'mail' }),
    ).toBe(true);
    expect(
      isEmailFromConstraintSatisfied({ isTemplate: false, emailFrom: false, mailingType: 'sms' }),
    ).toBe(true);
  });

  test('the settings onchange clears the server (res_config_settings.py:40-43)', () => {
    expect(computeMailServerOnchange({ outgoingMailServer: false, mailServerId: 3 })).toBe(false);
    expect(computeMailServerOnchange({ outgoingMailServer: true, mailServerId: 3 })).toBe(3);
    expect(computeMailServerOnchange({ outgoingMailServer: true, mailServerId: null })).toBe(false);
  });

  test('is_mailing_enabled needs a non-transient mailing model (ir_model.py:18-37)', () => {
    expect(isMailingEnabledModel({ isTransient: false, mailingEnabled: true })).toBe(true);
    expect(isMailingEnabledModel({ isTransient: true, mailingEnabled: true })).toBe(false);
    expect(isMailingEnabledModel({ isTransient: false, mailingEnabled: false })).toBe(false);
    expect(
      filterMailingEnabledModels([
        { model: 'mailing.contact', inRegistry: true, isTransient: false, mailingEnabled: true },
        { model: 'gone.model', inRegistry: false, isTransient: false, mailingEnabled: true },
        { model: 'transient.model', inRegistry: true, isTransient: true, mailingEnabled: true },
        { model: 'plain.model', inRegistry: true, isTransient: false, mailingEnabled: false },
      ]),
    ).toEqual(['mailing.contact']);
  });
});
