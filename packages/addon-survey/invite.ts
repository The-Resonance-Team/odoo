// Public entry point: pure ports of the survey.invite wizard decisions.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/survey.md maps every method.

export type {
  DeadlineAfterScheduleInput,
  EmailsOnchangeInput,
  EmailsOnchangePlan,
  ExistingTextInput,
  InviteEmailCandidate,
  InviteRecipientsInput,
  InviteRecipientsPlan,
  PartnerOnchangeInput,
} from './lib/invite-recipients';
export {
  checkDeadlineAfterSchedule,
  checkPartnerIdsOnchange,
  computeExistingEmails,
  computeExistingPartnerIds,
  computeExistingText,
  computeSendEmail,
  planEmailsOnchange,
  planInviteRecipients,
} from './lib/invite-recipients';

export type {
  DoneAnswersInput,
  DoneAnswersPlan,
  ExistingAnswer,
  InviteSubjectInput,
  MailComputeLangInput,
  MailValues,
  MailValuesInput,
  MailValuesPlan,
  PrepareAnswersInput,
  PrepareAnswersPlan,
} from './lib/invite-mail';
export {
  computeInviteSubject,
  computeMailComputeLang,
  planDonePartnersEmails,
  planMailValues,
  planPrepareAnswers,
} from './lib/invite-mail';
