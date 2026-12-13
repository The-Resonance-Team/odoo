import { describe, expect, test } from 'bun:test';

import {
  computeInviteSubject,
  computeMailComputeLang,
  planDonePartnersEmails,
  planMailValues,
  planPrepareAnswers,
} from '../invite';

// Odoo 20 source: odoo-old/addons/survey/wizard/survey_invite.py (pinned
// 67611077d3ee)
//   _compute_subject              :167-173
//   _prepare_answers              :191-205
//   _get_done_partners_emails     :207-227
//   _send_mail                    :234-267
// Odoo cases: odoo-old/addons/survey/tests/test_survey_invite.py
//   test_survey_invite            :111-145
//   test_survey_invite_email_from :200-217
describe('computeInviteSubject (_compute_subject, :167-173)', () => {
  test('the template subject wins over the default', () => {
    expect(
      computeInviteSubject({ template: { subject: 'Hello' }, surveyDisplayName: 'Test Survey' }),
    ).toBe('Hello');
    expect(computeInviteSubject({ template: null, surveyDisplayName: 'Test Survey' })).toBe(
      'Participate to Test Survey',
    );
    expect(
      computeInviteSubject({ template: { subject: null }, surveyDisplayName: 'Test Survey' }),
    ).toBe('Participate to Test Survey');
  });
});

describe('planDonePartnersEmails (_get_done_partners_emails, :207-227)', () => {
  const answers = [
    { id: 1, partnerId: 10, email: 'a@x.com', createDate: new Date('2024-01-01T00:00:00Z') },
    { id: 2, partnerId: 10, email: 'a@x.com', createDate: new Date('2024-02-01T00:00:00Z') },
    { id: 3, partnerId: null, email: 'b@x.com', createDate: new Date('2024-01-15T00:00:00Z') },
  ];

  test('the most recent answer per invited partner and email', () => {
    expect(planDonePartnersEmails({ existingAnswers: answers, existingMode: 'resend' })).toEqual({
      partnerIdsDone: [10],
      emailsDone: ['a@x.com', 'a@x.com', 'b@x.com'],
      answerIds: [2, 3],
    });
  });

  test('new invite mode reuses nothing', () => {
    expect(planDonePartnersEmails({ existingAnswers: answers, existingMode: 'new' })).toEqual({
      partnerIdsDone: [],
      emailsDone: [],
      answerIds: [],
    });
  });
});

describe('planPrepareAnswers (_prepare_answers, :191-205)', () => {
  test('known partners and emails are reused, the others created', () => {
    const deadline = new Date('2024-03-01T00:00:00Z');
    expect(
      planPrepareAnswers({
        existingAnswers: [
          { id: 1, partnerId: 10, email: 'a@x.com', createDate: new Date('2024-01-01T00:00:00Z') },
        ],
        existingMode: 'resend',
        partnerIds: [10, 11],
        emails: ['a@x.com', 'c@x.com'],
        deadline,
      }),
    ).toEqual({
      reusedAnswerIds: [1],
      newPartnerIds: [11],
      newEmails: ['c@x.com'],
      answersValues: { deadline },
    });
  });
});

describe('computeMailComputeLang (:241)', () => {
  const base = {
    hasTemplate: true,
    subject: 'S',
    body: '<p>B</p>',
    templateSubject: 'S',
    templateBodyHtml: '<p>B</p>',
  };

  test('unchanged subject and body are rendered in the recipient language', () => {
    expect(computeMailComputeLang(base)).toBe(true);
    expect(computeMailComputeLang({ ...base, subject: 'Modified' })).toBe(false);
    expect(computeMailComputeLang({ ...base, hasTemplate: false })).toBe(false);
  });
});

describe('planMailValues (_send_mail, :234-267)', () => {
  const base = {
    templateEmailFrom: null,
    renderedTemplateEmailFrom: null,
    authorEmailFormatted: 'Gustave Doré <survey.manager@example.com>',
    renderedSubject: 'Subject',
    renderedBody: '<p>Body</p>',
    attachmentIds: [3],
    authorId: 5,
    scheduledDate: null,
    answerPartnerId: 7,
    answerEmail: 'customer@example.com',
    emailLayoutXmlid: null,
  };

  test('a partner recipient uses recipient_ids', () => {
    expect(planMailValues(base)).toEqual({
      error: null,
      emailFrom: 'Gustave Doré <survey.manager@example.com>',
      values: {
        attachmentIds: [[4, 3]],
        autoDelete: true,
        authorId: 5,
        bodyHtml: '<p>Body</p>',
        emailFrom: 'Gustave Doré <survey.manager@example.com>',
        model: null,
        resId: null,
        subject: 'Subject',
        scheduledDate: null,
        recipientIds: [[4, 7]],
      },
      emailLayoutXmlid: null,
    });
  });

  test('an email recipient uses email_to (test_survey_invite_public)', () => {
    const plan = planMailValues({
      ...base,
      answerPartnerId: null,
      answerEmail: 'test1@example.com',
    });
    expect(plan.values?.emailTo).toBe('test1@example.com');
    expect(plan.values?.recipientIds).toBeUndefined();
  });

  test('the template email_from is rendered when set (test_survey_invite_email_from)', () => {
    expect(
      planMailValues({
        ...base,
        templateEmailFrom: '{{ object.partner_id.email_formatted }}',
        renderedTemplateEmailFrom: 'Caroline Customer <customer@example.com>',
      }).emailFrom,
    ).toBe('Caroline Customer <customer@example.com>');
  });

  test('a missing sender is an error', () => {
    expect(planMailValues({ ...base, authorEmailFormatted: null })).toEqual({
      error: "Unable to post message, please configure the sender's email address.",
      emailFrom: null,
      values: null,
      emailLayoutXmlid: null,
    });
  });

  test('the layout xmlid is handed back to the caller', () => {
    expect(
      planMailValues({ ...base, emailLayoutXmlid: 'mail.mail_notification_light' })
        .emailLayoutXmlid,
    ).toBe('mail.mail_notification_light');
  });
});
