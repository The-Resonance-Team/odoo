// Pure ports of the mailing contact import wizards.
// Source: odoo-old/addons/mass_mailing/wizard/mailing_contact_import.py
//   action_import :16-129
// and odoo-old/addons/mass_mailing/models/mailing_contact.py
//   name_create :234-238, add_to_list :240-243
// plus odoo-old/odoo/tools/mail.py email_split_tuples:823-868 and
// parse_contact_from_email:1118-1146.
// Creates, searches and notifications stay with the caller.

/** Wizard notification messages (mailing_contact_import.py:29-40, 47-56, 97-107). */
export const NO_VALID_EMAIL_MESSAGE = 'No valid email address found.';
export const TOO_MANY_EMAILS_MESSAGE = 'You have to much emails, please upload a file.';
export const NO_CONTACTS_IMPORTED_MESSAGE =
  'No contacts were imported. All email addresses are already in the mailing list.';

export interface ContactPair {
  readonly name: string;
  readonly email: string;
}

/**
 * A compact port of Python getaddresses for header-like text: comma or
 * semicolon separated entries, quoted display names, `Name <email>` and
 * bare emails. Unlike getaddresses it never returns empty emails.
 */
export function splitAddressPairs(rawText: string): ContactPair[] {
  if (!rawText) {
    return [];
  }
  const chunks: string[] = [];
  let current = '';
  let inQuote = false;
  let inAngle = false;
  for (const char of rawText) {
    if (char === '"') {
      inQuote = !inQuote;
    } else if (char === '<' && !inQuote) {
      inAngle = true;
    } else if (char === '>' && !inQuote) {
      inAngle = false;
    }
    if ((char === ',' || char === ';' || char === '\n') && !inQuote && !inAngle) {
      chunks.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  chunks.push(current);

  const pairs: ContactPair[] = [];
  for (const chunk of chunks) {
    const entry = chunk.trim();
    if (!entry) {
      continue;
    }
    const angle = entry.match(/^(.*?)<([^<>]*)>\s*$/);
    let name: string;
    let email: string;
    if (angle) {
      name = angle[1].trim().replace(/^"|"$/g, '');
      email = angle[2].trim();
    } else {
      name = '';
      email = entry;
    }
    if (email) {
      pairs.push({ name, email });
    }
  }
  return pairs;
}

/**
 * email_split_tuples (odoo/tools/mail.py:823-868): address pairs with an '@'
 * in the email, plus the space-separated fallback.
 */
export function parseContactTuples(rawText: string): ContactPair[] {
  if (!rawText) {
    return [];
  }
  const pairs = splitAddressPairs(rawText).filter((pair) => pair.email.includes('@'));

  // corner case: '@gmail.com'-like email (odoo/tools/mail.py:852-860)
  if (pairs.some((pair) => pair.email.startsWith('@'))) {
    const found = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}/g) ?? [];
    const filtered = found.filter((email) => !email.startsWith('@'));
    if (filtered.length > 0) {
      return filtered.map((email) => ({ name: '', email }));
    }
  }

  // _parse_based_on_spaces (odoo/tools/mail.py:830-846)
  return pairs.map((pair) => {
    if (!pair.name && pair.email.includes(' ')) {
      const inside = splitAddressPairs(pair.email.replace(/ /g, ','));
      const nameParts = inside
        .filter((inner) => !inner.email.includes('@'))
        .map((inner) => inner.email);
      const foundEmail = inside.find((inner) => inner.email.includes('@'));
      if (foundEmail) {
        return { name: nameParts.join(' '), email: foundEmail.email };
      }
    }
    return pair;
  });
}

/**
 * `parse_contact_from_email` (odoo/tools/mail.py:1118-1146). The email
 * normalization is the caller's; without a normalized value the raw email is
 * kept, like `email_normalize(email, strict=False) or email`.
 */
export function parseContactFromEmail(
  text: string,
  normalizeEmail: (email: string) => string | null = () => null,
): [string, string] {
  if (!text || !text.trim()) {
    return ['', ''];
  }
  const [first] = parseContactTuples(text);
  if (first?.email) {
    return [first.name, normalizeEmail(first.email) ?? first.email];
  }
  return [text, ''];
}

function isSubset(subset: readonly number[], superset: readonly number[]): boolean {
  return subset.every((value) => superset.includes(value));
}

export interface ExistingContact {
  readonly id: number;
  readonly listIds: readonly number[];
}

export interface ImportPlan {
  /** New contacts to create, in first-seen order. */
  readonly creates: {
    email: string;
    name: string;
    subscriptionIds: { list_id: number }[];
  }[];
  /** Existing contacts that receive the mailing lists. */
  readonly existingUpdates: { contact: ExistingContact; listIds: number[] }[];
  /** Pairs dropped as duplicates, including already existing contacts. */
  readonly ignoredCount: number;
}

/**
 * The loop of `action_import` (mailing_contact_import.py:60-110): lowercase
 * emails, keep only the first non-empty name per email, add lists to existing
 * contacts that miss some, and create the others with one subscription per
 * list.
 */
export function planContactImport(input: {
  contacts: readonly ContactPair[];
  existingContactsByEmail: ReadonlyMap<string, ExistingContact>;
  listIds: readonly number[];
}): ImportPlan {
  const uniqueContacts = new Map<
    string,
    { name: string; subscriptionIds: { list_id: number }[] }
  >();
  const existingUpdates: { contact: ExistingContact; listIds: number[] }[] = [];
  for (const contact of input.contacts) {
    const email = contact.email.toLowerCase();
    if (uniqueContacts.get(email)?.name) {
      continue;
    }
    const existing = input.existingContactsByEmail.get(email);
    if (existing && !isSubset(input.listIds, existing.listIds)) {
      existingUpdates.push({ contact: existing, listIds: [...existing.listIds, ...input.listIds] });
    }
    if (!existing) {
      uniqueContacts.set(email, {
        name: contact.name,
        subscriptionIds: input.listIds.map((listId) => ({ list_id: listId })),
      });
    }
  }
  return {
    creates: [...uniqueContacts.entries()].map(([email, values]) => ({ email, ...values })),
    existingUpdates,
    ignoredCount: input.contacts.length - uniqueContacts.size,
  };
}

/** The notification message of `action_import` (mailing_contact_import.py:112-120). */
export function importSummaryMessage(input: {
  importedCount: number;
  duplicateCount: number;
}): string {
  if (input.duplicateCount) {
    return `${input.importedCount} contacts have been imported. ${input.duplicateCount} contacts are duplicates and have been ignored.`;
  }
  return `${input.importedCount} contacts have been imported.`;
}
