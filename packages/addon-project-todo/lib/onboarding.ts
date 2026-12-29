// Pure ports of the project_todo user onboarding.
// Source: odoo-old/addons/project_todo/models/res_users.py
// (pinned 67611077d3ee): _onboard_users_into_project :56-59,
// _generate_onboarding_todo :61-80.

export interface OnboardingTodoUser {
  readonly id: bigint;
  readonly name: string;
  /** res.users.lang; null or '' falls back to the current user's lang. */
  readonly lang: string | null;
}

export interface OnboardingTodoValues {
  readonly userIds: readonly bigint[];
  readonly description: string;
  readonly name: string;
}

/** _generate_onboarding_todo (:64): user.lang or the current user's lang. */
export function computeOnboardingLang(
  userLang: string | null | undefined,
  currentUserLang: string,
): string {
  return userLang || currentUserLang;
}

export interface BuildOnboardingTodoInput {
  readonly users: readonly OnboardingTodoUser[];
  /** self.env.user.lang. */
  readonly currentUserLang: string;
  /**
   * ir.qweb render of project_todo.todo_user_onboarding for the user, with
   * the resolved language. The rendering itself is the caller's.
   */
  readonly renderBody: (user: OnboardingTodoUser, lang: string) => string | null | undefined;
  /** Translation of "Welcome %s!", e.g. (name) => t('Welcome %s!', name). */
  readonly welcomeTitle: (userName: string) => string;
}

/**
 * _generate_onboarding_todo (:62-78): one create value per user whose body
 * renders non-empty: the user id list, the rendered body and the welcome
 * title. A user with no body is skipped. The values carry no project, so an
 * onboarding task is never linked to a project.
 */
export function buildOnboardingTodoValues(input: BuildOnboardingTodoInput): OnboardingTodoValues[] {
  const createValues: OnboardingTodoValues[] = [];
  for (const user of input.users) {
    const lang = computeOnboardingLang(user.lang, input.currentUserLang);
    const body = input.renderBody(user, lang);
    if (!body) {
      continue;
    }
    createValues.push({
      userIds: [user.id],
      description: body,
      name: input.welcomeTitle(user.name),
    });
  }
  return createValues;
}

/**
 * _onboard_users_into_project (:58-59): the todo runs only when res is truthy.
 * res is a recordset, so its truthiness is "has at least one record"; pass the
 * record count (an empty list would be truthy in JavaScript).
 */
export function shouldGenerateOnboardingTodo(onboardedRecordCount: number): boolean {
  return onboardedRecordCount > 0;
}
