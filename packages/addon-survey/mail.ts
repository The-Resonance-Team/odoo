// Public entry point: pure ports of the survey user input mail decisions.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/survey.md maps every method.

export type {
  MarkDonePlan,
  MarkDoneRow,
  MarkDoneRowPlan,
  ParticipationInput,
  ParticipationMessage,
  ParticipationRow,
  ResendInput,
  ResendPlan,
} from './lib/mail';
export { planMarkDone, planParticipationMessages, planResend } from './lib/mail';
