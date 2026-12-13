// Pure ports of the survey.invite mail preparation.
// Source: odoo-old/addons/survey/wizard/survey_invite.py (pinned
// 67611077d3ee)
//   _compute_subject         :167-173
//   _prepare_answers         :191-205
//   _get_done_partners_emails :207-227
//   _get_answers_values      :229-232
//   _send_mail               :234-267
// The searches, creates, renders and mail creation stay in the caller.

export interface InviteSubjectInput {
  readonly template: { readonly subject: string | null } | null;
  readonly surveyDisplayName: string;
}

/** _compute_subject (:167-173): the template subject, or the survey invitation default. */
export function computeInviteSubject(input: InviteSubjectInput): string {
  if (input.template?.subject) {
    return input.template.subject;
  }
  return `Participate to ${input.surveyDisplayName}`;
}

export interface ExistingAnswer {
  readonly id: number;
  readonly partnerId: number | null;
  readonly email: string | null;
  readonly createDate: Date;
}

export interface DoneAnswersInput {
  readonly existingAnswers: readonly ExistingAnswer[];
  /** survey.invite.existing_mode: 'new' or 'resend'. */
  readonly existingMode: string;
}

export interface DoneAnswersPlan {
  readonly partnerIdsDone: number[];
  readonly emailsDone: (string | null)[];
  /** The last answer per invited partner and email. */
  readonly answerIds: number[];
}

/**
 * _get_done_partners_emails (:207-227): in resend mode the invited partners
 * and emails, and the most recent answer for each of them.
 */
export function planDonePartnersEmails(input: DoneAnswersInput): DoneAnswersPlan {
  const partnerIdsDone: number[] = [];
  const emailsDone: (string | null)[] = [];
  const answerIds: number[] = [];
  const addAnswer = (id: number): void => {
    if (!answerIds.includes(id)) {
      answerIds.push(id);
    }
  };
  if (input.existingAnswers.length > 0 && input.existingMode === 'resend') {
    const sorted = [...input.existingAnswers].sort(
      (left, right) => right.createDate.getTime() - left.createDate.getTime(),
    );
    for (const answer of input.existingAnswers) {
      if (answer.partnerId !== null && !partnerIdsDone.includes(answer.partnerId)) {
        partnerIdsDone.push(answer.partnerId);
      }
    }
    for (const answer of input.existingAnswers) {
      emailsDone.push(answer.email);
    }
    for (const partnerId of partnerIdsDone) {
      const found = sorted.find((answer) => answer.partnerId === partnerId);
      if (found) {
        addAnswer(found.id);
      }
    }
    for (const email of emailsDone) {
      const found = sorted.find((answer) => answer.email === email);
      if (found) {
        addAnswer(found.id);
      }
    }
  }
  return { partnerIdsDone, emailsDone, answerIds };
}

export interface PrepareAnswersInput extends DoneAnswersInput {
  readonly partnerIds: readonly number[];
  readonly emails: readonly string[];
  readonly deadline: Date | null;
}

export interface PrepareAnswersPlan {
  /** Existing answers resent or kept. */
  readonly reusedAnswerIds: number[];
  readonly newPartnerIds: number[];
  readonly newEmails: string[];
  /** The values given to each created answer. */
  readonly answersValues: { readonly deadline: Date | null };
}

/**
 * _prepare_answers (:191-205) with _get_answers_values (:229-232): reuse the
 * existing answers in resend mode, create one per new partner and email.
 */
export function planPrepareAnswers(input: PrepareAnswersInput): PrepareAnswersPlan {
  const done = planDonePartnersEmails(input);
  const donePartners = new Set(done.partnerIdsDone);
  const doneEmails = new Set(done.emailsDone);
  const newPartnerIds = input.partnerIds.filter((id) => !donePartners.has(id));
  const newEmails = input.emails.filter((email) => !doneEmails.has(email));
  return {
    reusedAnswerIds: done.answerIds,
    newPartnerIds,
    newEmails,
    answersValues: { deadline: input.deadline },
  };
}

export interface MailComputeLangInput {
  readonly hasTemplate: boolean;
  readonly subject: string | null;
  readonly body: string | null;
  readonly templateSubject: string | null;
  readonly templateBodyHtml: string | null;
}

/**
 * The compute_lang flag of _send_mail (:241): with a template, the subject and
 * body are still the template's and are rendered in the recipient language.
 */
export function computeMailComputeLang(input: MailComputeLangInput): boolean {
  if (!input.hasTemplate) {
    return false;
  }
  return input.subject === input.templateSubject && input.body === input.templateBodyHtml;
}

export interface MailValuesInput {
  /** mail.template.email_from, null when unset. */
  readonly templateEmailFrom: string | null;
  /** _render_field('email_from', answer.ids)[answer.id] when the template has one. */
  readonly renderedTemplateEmailFrom: string | null;
  /** author_id.email_formatted. */
  readonly authorEmailFormatted: string | null;
  readonly renderedSubject: string;
  readonly renderedBody: string;
  readonly attachmentIds: readonly number[];
  readonly authorId: number | null;
  readonly scheduledDate: Date | null;
  readonly answerPartnerId: number | null;
  readonly answerEmail: string | null;
  /** default_email_layout_xmlid or notif_layout from the context. */
  readonly emailLayoutXmlid: string | null;
}

export interface MailValues {
  readonly attachmentIds: readonly (readonly [number, number])[];
  readonly autoDelete: true;
  readonly authorId: number | null;
  readonly bodyHtml: string;
  readonly emailFrom: string;
  readonly model: null;
  readonly resId: null;
  readonly subject: string;
  readonly scheduledDate: Date | null;
  readonly recipientIds?: readonly (readonly [number, number])[];
  readonly emailTo?: string | null;
}

export interface MailValuesPlan {
  readonly error: string | null;
  readonly emailFrom: string | null;
  readonly values: MailValues | null;
  /** When set, the caller renders the body through this layout first. */
  readonly emailLayoutXmlid: string | null;
}

/**
 * _send_mail (:234-267): the sender resolution and the mail.mail values. The
 * layout encapsulation and the create stay in the caller.
 */
export function planMailValues(input: MailValuesInput): MailValuesPlan {
  const emailFrom = input.templateEmailFrom
    ? input.renderedTemplateEmailFrom
    : input.authorEmailFormatted;
  if (!emailFrom) {
    return {
      error: "Unable to post message, please configure the sender's email address.",
      emailFrom: null,
      values: null,
      emailLayoutXmlid: input.emailLayoutXmlid,
    };
  }
  const values: MailValues = {
    attachmentIds: input.attachmentIds.map((id) => [4, id] as const),
    autoDelete: true,
    authorId: input.authorId,
    bodyHtml: input.renderedBody,
    emailFrom,
    model: null,
    resId: null,
    subject: input.renderedSubject,
    scheduledDate: input.scheduledDate,
    ...(input.answerPartnerId !== null
      ? { recipientIds: [[4, input.answerPartnerId] as const] }
      : { emailTo: input.answerEmail }),
  };
  return { error: null, emailFrom, values, emailLayoutXmlid: input.emailLayoutXmlid };
}
