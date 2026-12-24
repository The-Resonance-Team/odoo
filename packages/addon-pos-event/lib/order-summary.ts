// Pure ports of pos_event order summary registration answer editing.
// Source: odoo-old/addons/pos_event/static/src/app/screens/product_screen/
// order_summary/order_summary.js (pinned 67611077d3ee) :12-112. Model
// lookups, updates, creates and deletes are the caller's.

export type RegistrationAnswerValue = string | number;

export interface ExistingRegistrationAnswer {
  readonly id: number;
  readonly questionId: number;
  readonly valueTextBox: string | null;
  readonly valueAnswerId: number | null;
}

export interface RegistrationForAnswerEdit {
  readonly id: number;
  readonly answers: readonly ExistingRegistrationAnswer[];
}

export interface QuestionForAnswerEdit {
  readonly id: number;
  readonly questionType: string;
}

export interface RegistrationAnswerEditInput {
  readonly questionsById: ReadonlyMap<number, QuestionForAnswerEdit>;
  /** `orderline.event_registration_ids` in order. */
  readonly registrations: readonly RegistrationForAnswerEdit[];
  readonly byRegistration: Readonly<
    Record<string, readonly Readonly<Record<string, RegistrationAnswerValue>>[]>
  >;
  readonly byOrder: Readonly<Record<string, RegistrationAnswerValue>>;
}

export interface AnswerValueFields {
  readonly valueAnswerId?: number;
  readonly valueTextBox?: string;
}

export type AnswerOperation =
  | ({
      readonly kind: 'update';
      readonly answerId: number;
      readonly questionId: number;
    } & AnswerValueFields)
  | ({
      readonly kind: 'create';
      readonly registrationId: number;
      readonly questionId: number;
    } & AnswerValueFields)
  | {
      readonly kind: 'delete';
      readonly answerId: number;
      readonly questionId: number;
    };

export interface RegistrationFieldUpdate {
  readonly registrationId: number;
  readonly fields: Readonly<Record<string, RegistrationAnswerValue>>;
}

export interface RegistrationAnswerEditPlan {
  readonly operations: AnswerOperation[];
  readonly registrationUpdates: RegistrationFieldUpdate[];
}

interface WorkingAnswer {
  readonly id: number;
  readonly questionId: number;
  valueTextBox: string | null;
  valueAnswerId: number | null;
}

interface WorkingRegistration {
  readonly id: number;
  answers: WorkingAnswer[];
}

/** `updateAnswer` (:104-112) as the operation kind or none. */
export function classifyAnswerWrite(
  updatedAnswer: RegistrationAnswerValue | null | undefined,
  hasExistingAnswer: boolean,
): 'update' | 'create' | 'delete' | 'none' {
  if (updatedAnswer) {
    return hasExistingAnswer ? 'update' : 'create';
  }
  return hasExistingAnswer ? 'delete' : 'none';
}

/**
 * `_processEventRegistrationResult` (:39-102): applies the registration
 * specific answers by index, then the once-per-order answers to every
 * registration. Only changed answers write (update, create or delete);
 * identification questions also update the registration field with the same
 * answer, including an empty value. Sequential state matches the immediate
 * model writes of the source.
 */
export function planRegistrationAnswerEdits(
  input: RegistrationAnswerEditInput,
): RegistrationAnswerEditPlan {
  const working = new Map<number, WorkingRegistration>();
  for (const registration of input.registrations) {
    working.set(registration.id, {
      id: registration.id,
      answers: registration.answers.map((answer) => ({ ...answer })),
    });
  }
  const operations: AnswerOperation[] = [];
  const registrationUpdates: RegistrationFieldUpdate[] = [];
  let nextTempId = -1;

  const processAnswer = (
    registration: WorkingRegistration,
    questionId: string,
    answer: RegistrationAnswerValue,
  ): Record<string, RegistrationAnswerValue> | undefined => {
    const question = input.questionsById.get(Number(questionId));
    if (!question) {
      return undefined;
    }
    const existing = registration.answers.find((item) => item.questionId === question.id);
    const fields: AnswerValueFields =
      question.questionType === 'simple_choice'
        ? { valueAnswerId: Number(answer) }
        : { valueTextBox: String(answer) };
    if (answer) {
      if (existing) {
        operations.push({
          kind: 'update',
          answerId: existing.id,
          questionId: question.id,
          ...fields,
        });
        if (fields.valueAnswerId !== undefined) {
          existing.valueAnswerId = fields.valueAnswerId;
        }
        if (fields.valueTextBox !== undefined) {
          existing.valueTextBox = fields.valueTextBox;
        }
      } else {
        operations.push({
          kind: 'create',
          registrationId: registration.id,
          questionId: question.id,
          ...fields,
        });
        registration.answers.push({
          id: nextTempId--,
          questionId: question.id,
          valueTextBox: fields.valueTextBox ?? null,
          valueAnswerId: fields.valueAnswerId ?? null,
        });
      }
    } else if (existing) {
      operations.push({
        kind: 'delete',
        answerId: existing.id,
        questionId: question.id,
      });
      registration.answers = registration.answers.filter((item) => item !== existing);
    }
    const identification = ['email', 'phone', 'name', 'company_name'];
    return identification.includes(question.questionType)
      ? { [question.questionType]: answer }
      : {};
  };

  const applyAnswers = (
    registrationId: number,
    answers: Readonly<Record<string, RegistrationAnswerValue>> | null | undefined,
  ): void => {
    const registration = working.get(registrationId);
    if (!registration || !answers || typeof answers !== 'object') {
      return;
    }
    const existingValues: Record<string, RegistrationAnswerValue | null> = {};
    for (const answer of registration.answers) {
      existingValues[String(answer.questionId)] =
        answer.valueTextBox ?? answer.valueAnswerId ?? null;
    }
    const fields: Record<string, RegistrationAnswerValue> = {};
    for (const [questionId, answer] of Object.entries(answers)) {
      const existingAnswer = existingValues[questionId] ?? '';
      if (existingAnswer !== answer) {
        const updated = processAnswer(registration, questionId, answer);
        if (updated) {
          Object.assign(fields, updated);
        }
      }
    }
    if (Object.keys(fields).length > 0) {
      registrationUpdates.push({ registrationId: registration.id, fields });
    }
  };

  for (const registrations of Object.values(input.byRegistration)) {
    for (const [regIdx, answers] of Object.entries(registrations)) {
      const registration = input.registrations[Number(regIdx)];
      if (registration) {
        applyAnswers(registration.id, answers);
      }
    }
  }
  for (const registration of input.registrations) {
    applyAnswers(registration.id, input.byOrder);
  }
  return { operations, registrationUpdates };
}

export interface OrderlineRegistrationJsonSource {
  readonly answers: readonly {
    readonly questionId: number;
    readonly valueTextBox?: string | null;
    readonly valueAnswerId?: number | null;
  }[];
}

/**
 * `onOrderlineLongPress` registration payload (:12-20): answers keyed by
 * registration index, then question id, with text box else suggested answer.
 */
export function serializeOrderlineRegistrationAnswers(
  registrations: readonly OrderlineRegistrationJsonSource[],
): Record<string, Record<string, string | number | null | undefined>> {
  const registrationJson: Record<string, Record<string, string | number | null | undefined>> = {};
  registrations.forEach((registration, index) => {
    const answers: Record<string, string | number | null | undefined> = {};
    for (const answer of registration.answers) {
      answers[String(answer.questionId)] = answer.valueTextBox ?? answer.valueAnswerId;
    }
    registrationJson[String(index)] = answers;
  });
  return registrationJson;
}
