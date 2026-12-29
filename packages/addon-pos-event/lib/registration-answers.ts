// Pure ports of pos_event event_util answer helpers.
// Source: odoo-old/addons/pos_event/static/src/app/utils/event_util.js (pinned
// 67611077d3ee) createRegistrationAnswer :61-72 and
// extractRegistrationData :74-97.

export interface RegistrationAnswerCreateFields {
  readonly questionId: number | null;
  readonly valueAnswerId?: number;
  readonly valueTextBox?: string;
}

export type RegistrationAnswerCreateCommand = readonly ['create', RegistrationAnswerCreateFields];

/**
 * `createRegistrationAnswer` (:61-72): each `[questionId, answer]` becomes a
 * create command carrying a suggested answer id when the parsed answer is a
 * known `event.question.answer`, else the text box. The lookup sets are the
 * caller's `models` reads.
 */
export function buildRegistrationAnswerCommands(
  questionIds: ReadonlySet<number>,
  answerIds: ReadonlySet<number>,
  textAnswers: readonly (readonly [string | number, string])[],
): RegistrationAnswerCreateCommand[] {
  return textAnswers.map(([questionId, answer]) => {
    const parsedAnswer = Number.parseInt(String(answer), 10);
    const hasAnswer = !Number.isNaN(parsedAnswer) && answerIds.has(parsedAnswer);
    const parsedQuestion = Number.parseInt(String(questionId), 10);
    const questionIdValue =
      !Number.isNaN(parsedQuestion) && questionIds.has(parsedQuestion) ? parsedQuestion : null;
    const fields: RegistrationAnswerCreateFields = hasAnswer
      ? { questionId: questionIdValue, valueAnswerId: parsedAnswer }
      : { questionId: questionIdValue, valueTextBox: answer };
    return ['create', fields] as const;
  });
}

export interface IdentificationQuestion {
  readonly questionType: string;
}

export interface ExtractRegistrationDataResult {
  readonly textAnswer: Record<string, string>;
  readonly userData: Record<string, string>;
}

/**
 * `extractRegistrationData` (:74-97): drops empty answers and unknown
 * questions, collects the remaining raw answers by question id, and fills
 * each identification field (name, email, phone, company_name) only when
 * the seed user data does not already define it.
 */
export function extractRegistrationData(
  questionsById: ReadonlyMap<number, IdentificationQuestion>,
  questions: Readonly<Record<string, string>>,
  seedUserData: Readonly<Record<string, string>> = {},
): ExtractRegistrationDataResult {
  const identificationTypes = new Set(['name', 'email', 'phone', 'company_name']);
  const textAnswer: Record<string, string> = {};
  const userData: Record<string, string> = { ...seedUserData };
  for (const [questionId, answer] of Object.entries(questions)) {
    if (!answer) {
      continue;
    }
    const question = questionsById.get(Number.parseInt(questionId, 10));
    if (!question) {
      continue;
    }
    textAnswer[questionId] = answer;
    if (identificationTypes.has(question.questionType)) {
      userData[question.questionType] ??= answer;
    }
  }
  return { textAnswer, userData };
}
