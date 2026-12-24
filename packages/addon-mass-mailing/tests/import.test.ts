import { describe, expect, test } from 'bun:test';

import {
  importSummaryMessage,
  parseContactFromEmail,
  parseContactTuples,
  planContactImport,
  splitAddressPairs,
} from '../index';

describe('email_split_tuples port (odoo/tools/mail.py:823-868)', () => {
  test('name and email pairs', () => {
    expect(parseContactTuples('Raoul <raoul@grosbedon.fr>')).toEqual([
      { name: 'Raoul', email: 'raoul@grosbedon.fr' },
    ]);
    expect(parseContactTuples('"Raoul le Grand" <raoul@grosbedon.fr>')).toEqual([
      { name: 'Raoul le Grand', email: 'raoul@grosbedon.fr' },
    ]);
    expect(parseContactTuples('a@b.com, c@d.com')).toEqual([
      { name: '', email: 'a@b.com' },
      { name: '', email: 'c@d.com' },
    ]);
  });

  test('the space fallback recovers name and email', () => {
    expect(parseContactTuples('John Doe john@example.com')).toEqual([
      { name: 'John Doe', email: 'john@example.com' },
    ]);
  });

  test('pairs without @ are dropped, the raw split keeps them', () => {
    expect(parseContactTuples('no email here')).toEqual([]);
    expect(splitAddressPairs('no email here')).toEqual([{ name: '', email: 'no email here' }]);
  });

  test('empty text has no pairs', () => {
    expect(parseContactTuples('')).toEqual([]);
    expect(splitAddressPairs('')).toEqual([]);
  });
});

describe('parse_contact_from_email (odoo/tools/mail.py:1118-1146)', () => {
  test('normalizes the found email, or keeps it', () => {
    expect(parseContactFromEmail('Name <Name@X.com>', (email) => email.toLowerCase())).toEqual([
      'Name',
      'name@x.com',
    ]);
    expect(parseContactFromEmail('Name <Name@X.com>')).toEqual(['Name', 'Name@X.com']);
  });

  test('text without email is the name', () => {
    expect(parseContactFromEmail('Just a name')).toEqual(['Just a name', '']);
    expect(parseContactFromEmail('   ')).toEqual(['', '']);
  });
});

describe('mailing.contact.import.action_import (mailing_contact_import.py:60-110)', () => {
  test('duplicates keep the first non-empty name and existing contacts gain lists', () => {
    const plan = planContactImport({
      contacts: [
        { name: '', email: 'A@x.com' },
        { name: 'A', email: 'a@x.com' },
        { name: 'B', email: 'b@x.com' },
      ],
      existingContactsByEmail: new Map([['b@x.com', { id: 2, listIds: [] }]]),
      listIds: [1],
    });
    expect(plan.creates).toEqual([
      { email: 'a@x.com', name: 'A', subscriptionIds: [{ list_id: 1 }] },
    ]);
    expect(plan.existingUpdates).toEqual([{ contact: { id: 2, listIds: [] }, listIds: [1] }]);
    expect(plan.ignoredCount).toBe(2);
  });

  test('an existing contact already in every list is not updated', () => {
    const plan = planContactImport({
      contacts: [{ name: 'B', email: 'b@x.com' }],
      existingContactsByEmail: new Map([['b@x.com', { id: 2, listIds: [1, 2] }]]),
      listIds: [1],
    });
    expect(plan.existingUpdates).toEqual([]);
    expect(plan.creates).toEqual([]);
    expect(plan.ignoredCount).toBe(1);
  });

  test('the summary message counts duplicates', () => {
    expect(importSummaryMessage({ importedCount: 2, duplicateCount: 3 })).toBe(
      '2 contacts have been imported. 3 contacts are duplicates and have been ignored.',
    );
    expect(importSummaryMessage({ importedCount: 2, duplicateCount: 0 })).toBe(
      '2 contacts have been imported.',
    );
  });
});
