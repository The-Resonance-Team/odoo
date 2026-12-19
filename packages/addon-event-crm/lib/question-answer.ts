// Pure port of the "add rule" button of event.question.answer.
// Source: odoo-old/addons/event_crm/models/event_question_answer.py (pinned
// 67611077d3ee): action_add_rule_button (:7-20).
// The _for_xml_id lookup and the action write stay in the caller.

export interface QuestionAnswerRuleContextInput {
  readonly name: string | null;
  /** `env.user.id`. */
  readonly userId: bigint;
  /** `self.question_id.ids`. */
  readonly questionIds: readonly bigint[];
  /** `self.ids`. */
  readonly answerIds: readonly bigint[];
}

export interface QuestionAnswerRuleAction {
  readonly context: {
    readonly default_name: string | null;
    readonly default_lead_user_id: bigint;
    readonly default_event_registration_filter: readonly unknown[];
  };
  readonly target: 'new';
}

/**
 * `action_add_rule_button` (event_question_answer.py:7-20): the new rule is
 * named after the answer, assigned to the current user, and filtered on
 * registrations that answered this question with this answer.
 */
export function prepareQuestionAnswerRuleAction(
  input: QuestionAnswerRuleContextInput,
): QuestionAnswerRuleAction {
  return {
    context: {
      default_name: input.name,
      default_lead_user_id: input.userId,
      default_event_registration_filter: [
        '&',
        ['registration_answer_ids.question_id', 'in', input.questionIds],
        ['registration_answer_choice_ids.value_answer_id', 'in', input.answerIds],
      ],
    },
    target: 'new',
  };
}
