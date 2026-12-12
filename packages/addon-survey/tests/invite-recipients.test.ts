import { describe, expect, test } from 'bun:test';

import {
  checkDeadlineAfterSchedule,
  checkPartnerIdsOnchange,
  computeExistingEmails,
  computeExistingPartnerIds,
  computeExistingText,
  computeSendEmail,
  planEmailsOnchange,
  planInviteRecipients,
} from '../invite';

// Odoo 20 source: odoo-old/addons/survey/wizard/survey_invite.py (pinned
// 67611077d3ee)
//   _check_deadline_after_schedule :68-74
//   _compute_send_email           :76-79
//   _compute_existing_partner_ids :84-87
//   _compute_existing_emails      :89-94
//   _compute_existing_text        :96-112
//   _onchange_emails              :124-140
//   _onchange_partner_ids         :142-154
//   _compute_subject              :167-173
//   _prepare_answers              :191-205
//   _get_done_partners_emails     :207-227
//   _send_mail                    :234-267
//   action_invite                 :269-291
// Odoo cases: odoo-old/addons/survey/tests/test_survey_invite.py
//   test_survey_invite            :111-145
//   test_survey_invite_authentication_nosignup :147-172
//   test_survey_invite_public     :219-238
//   test_survey_invite_token      :240-258
//   test_survey_invite_token_internal :260-284
//   test_survey_invite_email_from :200-217

describe('computeSendEmail (_compute_send_email, :76-79)', () => {
  test('only a token survey opens the email composer', () => {
    expect(computeSendEmail('token')).toBe(true);
    expect(computeSendEmail('public')).toBe(false);
  });
});

describe('computeExistingPartnerIds (_compute_existing_partner_ids, :84-87)', () => {
  test('the intersection with the invited partners', () => {
    expect(computeExistingPartnerIds([1, 2], [2, 1, 2, 9])).toEqual([2, 1]);
    expect(computeExistingPartnerIds([], [1])).toEqual([]);
  });
});

describe('computeExistingEmails (_compute_existing_emails, :89-94)', () => {
  test('the already invited emails, newline joined', () => {
    expect(computeExistingEmails('a@x.com\nb@x.com', ['b@x.com'])).toBe('b@x.com');
  });

  test('raw separator spaces are kept, as in Odoo', () => {
    // The wizard text is normally normalized by _onchange_emails first.
    expect(computeExistingEmails('a@x.com, b@x.com', ['b@x.com'])).toBe('');
  });
});

describe('computeExistingText (_compute_existing_text, :96-112)', () => {
  test('the customer warning (test_survey_invite)', () => {
    expect(computeExistingText({ partnerNames: ['Caroline Customer'], existingEmails: '' })).toBe(
      'The following customers have already received an invite: Caroline Customer.',
    );
  });

  test('the email warning follows on a new line', () => {
    expect(
      computeExistingText({
        partnerNames: ['Caroline Customer'],
        existingEmails: 'a@x.com\nb@x.com',
      }),
    ).toBe(
      'The following customers have already received an invite: Caroline Customer.\nThe following emails have already received an invite: a@x.com\nb@x.com.',
    );
    expect(computeExistingText({ partnerNames: [], existingEmails: 'a@x.com' })).toBe(
      'The following emails have already received an invite: a@x.com.',
    );
  });

  test('nobody invited gives null', () => {
    expect(computeExistingText({ partnerNames: [], existingEmails: '' })).toBeNull();
  });
});

describe('checkDeadlineAfterSchedule (_check_deadline_after_schedule, :68-74)', () => {
  const scheduled = new Date('2024-01-01T00:00:00Z');
  const deadline = new Date('2024-01-02T00:00:00Z');

  test('the schedule must not be after the deadline', () => {
    expect(checkDeadlineAfterSchedule({ scheduledDate: scheduled, deadline })).toBeNull();
    expect(checkDeadlineAfterSchedule({ scheduledDate: deadline, deadline: scheduled })).toBe(
      'The answer deadline should be after the email schedule date.',
    );
  });

  test('an unset date is not checked', () => {
    expect(checkDeadlineAfterSchedule({ scheduledDate: null, deadline: scheduled })).toBeNull();
    expect(checkDeadlineAfterSchedule({ scheduledDate: scheduled, deadline: null })).toBeNull();
  });
});

describe('planEmailsOnchange (_onchange_emails, :124-140)', () => {
  const base = { surveyUsersLoginRequired: false, surveyUsersCanSignup: false };

  test('a login-only survey refuses external emails (test_survey_invite_authentication_nosignup)', () => {
    expect(
      planEmailsOnchange({
        ...base,
        surveyUsersLoginRequired: true,
        emailsText: 'test1@example.com',
      }),
    ).toEqual({
      emails: null,
      error:
        'This survey does not allow external people to participate. You should create user accounts or update survey access mode accordingly.',
    });
    expect(
      planEmailsOnchange({
        ...base,
        surveyUsersLoginRequired: true,
        surveyUsersCanSignup: true,
        emailsText: 'test1@example.com',
      }),
    ).toEqual({ emails: 'test1@example.com', error: null });
  });

  test('an empty text is left as is', () => {
    expect(planEmailsOnchange({ ...base, emailsText: null })).toEqual({
      emails: null,
      error: null,
    });
  });

  test('the addresses are formatted and newline joined (test_survey_invite_public)', () => {
    expect(
      planEmailsOnchange({
        ...base,
        emailsText: 'test1@example.com, Raoulette Vignolette <test2@example.com>',
      }),
    ).toEqual({
      emails: 'test1@example.com\n"Raoulette Vignolette" <test2@example.com>',
      error: null,
    });
  });

  test('an invalid address is reported', () => {
    expect(planEmailsOnchange({ ...base, emailsText: 'bad,worse' })).toEqual({
      emails: null,
      error: 'Some emails you just entered are incorrect: bad, worse',
    });
  });

  test('duplicates are collapsed like the set in Odoo', () => {
    expect(planEmailsOnchange({ ...base, emailsText: 'a@x.com,a@x.com' }).emails).toBe('a@x.com');
  });
});

describe('checkPartnerIdsOnchange (_onchange_partner_ids, :142-154)', () => {
  const customer = { id: 2, name: 'Caroline Customer' };
  const employee = { id: 3, name: 'Eglantine Employee' };
  const base = {
    surveyUsersLoginRequired: true,
    surveyUsersCanSignup: false,
    partnerIds: [2],
    partnersWithoutUser: [customer],
  };

  test('a recipient without user account is reported (test_survey_invite_authentication_nosignup)', () => {
    expect(checkPartnerIdsOnchange(base)).toBe(
      'The following recipients have no user account: Caroline Customer. You should create user accounts for them or allow external signup in configuration.',
    );
  });

  test('signup allowed, no login required or no recipient skip the check', () => {
    expect(checkPartnerIdsOnchange({ ...base, surveyUsersCanSignup: true })).toBeNull();
    expect(checkPartnerIdsOnchange({ ...base, surveyUsersLoginRequired: false })).toBeNull();
    expect(checkPartnerIdsOnchange({ ...base, partnerIds: [] })).toBeNull();
  });

  test('only the selected recipients are reported', () => {
    expect(
      checkPartnerIdsOnchange({
        ...base,
        partnerIds: [3],
        partnersWithoutUser: [customer],
      }),
    ).toBeNull();
    expect(
      checkPartnerIdsOnchange({
        ...base,
        partnerIds: [2, 3],
        partnersWithoutUser: [customer, employee],
      }),
    ).toBe(
      'The following recipients have no user account: Caroline Customer, Eglantine Employee. You should create user accounts for them or allow external signup in configuration.',
    );
  });
});

describe('planInviteRecipients (action_invite, :269-291)', () => {
  test('no recipient is an error', () => {
    expect(planInviteRecipients({ partnerIds: [], candidates: [] })).toEqual({
      partnerIds: [],
      emails: [],
      error: 'Please enter at least one valid recipient.',
    });
  });

  test('resolved partners join the selection, other emails stay formatted', () => {
    expect(
      planInviteRecipients({
        partnerIds: [1],
        candidates: [
          {
            raw: 'known@example.com',
            normalized: 'known@example.com',
            partnerId: 2,
            formatted: [],
          },
          {
            raw: 'test1@example.com',
            normalized: 'test1@example.com',
            partnerId: null,
            formatted: ['test1@example.com'],
          },
          {
            raw: 'Raoulette <test2@example.com>',
            normalized: 'test2@example.com',
            partnerId: null,
            formatted: ['"Raoulette" <test2@example.com>'],
          },
        ],
      }),
    ).toEqual({
      partnerIds: [1, 2],
      emails: ['test1@example.com', '"Raoulette" <test2@example.com>'],
      error: null,
    });
  });
});
