import { describe, expect, test } from 'bun:test';

import {
  buildOnboardingTodoValues,
  computeOnboardingLang,
  shouldGenerateOnboardingTodo,
} from '../index';
import type { OnboardingTodoUser } from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/models/res_users.py
// (_onboard_users_into_project :56-59, _generate_onboarding_todo :61-80) and
// tests/test_todo_onboarding_for_users.py.

const alice: OnboardingTodoUser = { id: 7n, name: 'Alice', lang: 'fr_FR' };
const bob: OnboardingTodoUser = { id: 8n, name: 'Bob', lang: null };

describe('computeOnboardingLang (_generate_onboarding_todo, res_users.py:64)', () => {
  test('the user language wins, empty falls back to the current user', () => {
    // user.lang or self.env.user.lang.
    expect(computeOnboardingLang('fr_FR', 'en_US')).toBe('fr_FR');
    expect(computeOnboardingLang(null, 'en_US')).toBe('en_US');
    expect(computeOnboardingLang('', 'en_US')).toBe('en_US');
  });
});

describe('buildOnboardingTodoValues (_generate_onboarding_todo, res_users.py:62-78)', () => {
  test('one value per user with a non-empty rendered body', () => {
    // :73-78 title and the three create values.
    const values = buildOnboardingTodoValues({
      users: [alice, bob],
      currentUserLang: 'en_US',
      renderBody: (user, lang) => `<p>${user.name} ${lang}</p>`,
      welcomeTitle: (name) => `Welcome ${name}!`,
    });
    expect(values).toEqual([
      { userIds: [7n], description: '<p>Alice fr_FR</p>', name: 'Welcome Alice!' },
      { userIds: [8n], description: '<p>Bob en_US</p>', name: 'Welcome Bob!' },
    ]);
  });

  test('a user whose body does not render is skipped', () => {
    // :71-72 if not body: continue.
    const values = buildOnboardingTodoValues({
      users: [alice, bob],
      currentUserLang: 'en_US',
      renderBody: (user) => (user.id === 7n ? '<p>hello</p>' : null),
      welcomeTitle: (name) => `Welcome ${name}!`,
    });
    expect(values.map((value) => value.userIds)).toEqual([[7n]]);
    expect(
      buildOnboardingTodoValues({
        users: [],
        currentUserLang: 'en_US',
        renderBody: () => '<p>x</p>',
        welcomeTitle: (name) => name,
      }),
    ).toEqual([]);
  });

  test('the create values carry no project, so the task is never linked', () => {
    // The Odoo test asserts project_id is false, even with default_project_id.
    const [value] = buildOnboardingTodoValues({
      users: [alice],
      currentUserLang: 'en_US',
      renderBody: () => '<p>x</p>',
      welcomeTitle: (name) => name,
    });
    expect(Object.keys(value)).toEqual(['userIds', 'description', 'name']);
  });
});

describe('shouldGenerateOnboardingTodo (_onboard_users_into_project, res_users.py:56-59)', () => {
  test('runs only when the super result has records', () => {
    // A recordset is falsy when empty, unlike a JavaScript array.
    expect(shouldGenerateOnboardingTodo(1)).toBe(true);
    expect(shouldGenerateOnboardingTodo(3)).toBe(true);
    expect(shouldGenerateOnboardingTodo(0)).toBe(false);
  });
});
