// Pure ports of the pos_event registration popup.
// Source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_registration_popup/event_registration_popup.js (pinned 67611077d3ee)
// :33-183. Dialog service, model lookups and component state stay in the
// caller; messages are the English msgids.

export interface RegistrationQuestion {
  readonly id: number;
  readonly questionType: string;
  readonly oncePerOrder: boolean;
  readonly isMandatoryAnswer: boolean;
}

export interface RegistrationPopupDataItem {
  readonly qty: number;
  readonly ticketId: number;
  readonly productId: number;
  readonly registrationIds?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface RegistrationStateEntry {
  readonly ticketId: number;
  readonly productId: number;
  readonly questions: Record<string, string>;
}

export interface RegistrationPopupState {
  readonly byRegistration: readonly RegistrationStateEntry[];
  readonly byOrder: Record<string, string>;
}

/** Filters the two question lists of the popup (:83-89). */
export function partitionRegistrationQuestions<T extends RegistrationQuestion>(
  questions: readonly T[],
): { byRegistration: T[]; byOrder: T[] } {
  return {
    byRegistration: questions.filter((question) => !question.oncePerOrder),
    byOrder: questions.filter((question) => question.oncePerOrder),
  };
}

/** `dataInQty` (:33-38): repeats each ticket payload by its quantity. */
export function expandRegistrationData<T extends { readonly qty: number }>(
  data: readonly T[],
): T[] {
  const expanded: T[] = [];
  for (const item of data) {
    for (let i = 0; i < item.qty; i += 1) {
      expanded.push(item);
    }
  }
  return expanded;
}

/** The initial byRegistration/byOrder state (:40-58). */
export function initializeRegistrationState(
  data: readonly RegistrationPopupDataItem[],
  questions: readonly RegistrationQuestion[],
): RegistrationPopupState {
  const { byRegistration: registrationQuestions, byOrder: orderQuestions } =
    partitionRegistrationQuestions(questions);
  const expanded = expandRegistrationData(data);
  const byRegistration: RegistrationStateEntry[] = [];
  expanded.forEach((item, index) => {
    const answers: Record<string, string> = {};
    const existing = item.registrationIds?.[String(index)];
    for (const question of registrationQuestions) {
      answers[String(question.id)] = existing?.[String(question.id)] || '';
    }
    byRegistration.push({
      ticketId: item.ticketId,
      productId: item.productId,
      questions: answers,
    });
  });
  const byOrder: Record<string, string> = {};
  if (orderQuestions.length) {
    const existing = data[0]?.registrationIds?.['0'];
    for (const question of orderQuestions) {
      byOrder[String(question.id)] = existing?.[String(question.id)] || '';
    }
  }
  return { byRegistration, byOrder };
}

export interface CustomerAutofill {
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly parentName?: string | null;
}

/**
 * Autofills the first registration from the selected customer (:60-76): only
 * questions of a matching identification type and a truthy customer value
 * are overwritten; the other registrations keep their answers.
 */
export function applyCustomerAutofill(
  state: RegistrationPopupState,
  questions: readonly RegistrationQuestion[],
  customer: CustomerAutofill | null | undefined,
): RegistrationPopupState {
  const byRegistration = state.byRegistration.map((entry) => ({
    ...entry,
    questions: { ...entry.questions },
  }));
  const byOrder = { ...state.byOrder };
  if (!customer || byRegistration.length === 0) {
    return { byRegistration, byOrder };
  }
  const fieldMap: Record<string, string | null | undefined> = {
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    company_name: customer.parentName,
  };
  const first = byRegistration[0].questions;
  for (const question of questions.filter((item) => !item.oncePerOrder)) {
    const value = fieldMap[question.questionType];
    if (value) {
      first[String(question.id)] = value;
    }
  }
  return { byRegistration, byOrder };
}

/** The popup `isValidPhone` (:99-103): optional plus, 8 to 18 digits. */
export function isValidRegistrationPhone(value: string): boolean {
  const phone = value.replace(/[\s.\-()]/g, '');
  return /^\+?\d{8,18}$/.test(phone);
}

/** `@point_of_sale/utils.isValidEmail` as used by the popup. */
export function isValidRegistrationEmail(email: string): boolean {
  return Boolean(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * `validateQuestion` (:105-119): mandatory non-blank, then email/phone
 * format checks; choices and other types accept any non-empty value.
 */
export function validateRegistrationQuestion(
  question: RegistrationQuestion,
  value: string | null | undefined,
): boolean {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (question.isMandatoryAnswer && !trimmed) {
    return false;
  }
  if (!value) {
    return true;
  }
  if (question.questionType === 'email') {
    return isValidRegistrationEmail(value);
  }
  if (question.questionType === 'phone') {
    return isValidRegistrationPhone(value);
  }
  return true;
}

/** `getFieldKey` (:91-93). */
export function getRegistrationFieldKey(
  questionId: number,
  ticketIndex: number | null = null,
): string {
  return ticketIndex === null ? `order:${questionId}` : `reg:${ticketIndex}:${questionId}`;
}

/** `getValidationClass` (:121-129): danger border only after touch and failed validation. */
export function getRegistrationValidationClass(
  question: RegistrationQuestion,
  values: Readonly<Record<string, string>>,
  touchedFields: ReadonlySet<string>,
  ticketIndex: number | null = null,
): string {
  const value = values[String(question.id)];
  const key = getRegistrationFieldKey(question.id, ticketIndex);
  if (touchedFields.has(key) && !validateRegistrationQuestion(question, value)) {
    return 'border border-danger';
  }
  return '';
}

/** `isQuestionMissingMandatoryAnswer` (:131-134). */
export function isQuestionMissingMandatoryAnswer(
  question: RegistrationQuestion | null | undefined,
  value: string | null | undefined,
): boolean {
  return Boolean(question && question.isMandatoryAnswer && !value);
}

/** `isConfirmEnabled` (:136-146). */
export function isRegistrationConfirmEnabled(
  questions: readonly RegistrationQuestion[],
  state: RegistrationPopupState,
): boolean {
  const { byRegistration: registrationQuestions, byOrder: orderQuestions } =
    partitionRegistrationQuestions(questions);
  const valid = (
    list: readonly RegistrationQuestion[],
    values: Readonly<Record<string, string>>,
  ): boolean =>
    list.every((question) => validateRegistrationQuestion(question, values[String(question.id)]));
  return (
    valid(orderQuestions, state.byOrder) &&
    state.byRegistration.every((registration) =>
      valid(registrationQuestions, registration.questions),
    )
  );
}

export interface RegistrationPopupPayload {
  readonly byRegistration: Record<string, Record<string, string>[]>;
  readonly byOrder: Record<string, string>;
}

export type RegistrationConfirmPlan =
  | { readonly kind: 'alert'; readonly title: string; readonly body: string }
  | { readonly kind: 'payload'; readonly payload: RegistrationPopupPayload };

/**
 * `confirm` (:148-183): refuses missing mandatory answers with an alert,
 * otherwise groups the registration answers by ticket id and keeps the
 * once-per-order answers.
 */
export function planRegistrationConfirm(
  questions: readonly RegistrationQuestion[],
  state: RegistrationPopupState,
): RegistrationConfirmPlan {
  const questionById = new Map(questions.map((question) => [String(question.id), question]));
  const requiredByRegistration = state.byRegistration.some((data) =>
    Object.entries(data.questions).some(([id, value]) =>
      isQuestionMissingMandatoryAnswer(questionById.get(id), value),
    ),
  );
  const requiredByOrder = Object.entries(state.byOrder).some(([id, value]) =>
    isQuestionMissingMandatoryAnswer(questionById.get(id), value),
  );
  if (requiredByRegistration || requiredByOrder) {
    return { kind: 'alert', title: 'Oh snap !', body: 'Please fill in all required fields' };
  }
  const byRegistration: Record<string, Record<string, string>[]> = {};
  for (const data of state.byRegistration) {
    const key = String(data.ticketId);
    (byRegistration[key] ??= []).push({ ...data.questions });
  }
  return {
    kind: 'payload',
    payload: { byRegistration, byOrder: { ...state.byOrder } },
  };
}
