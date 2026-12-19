// LDAP filter formatting of _get_entry (res_company_ldap.py:124-131).
// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py
//   placeholders = filter_tmpl.count('%s')        :126
//   warning when there is no placeholder          :127-128
//   filter_format(filter_tmpl, [login] * n)      :130
// The escaping is python-ldap's ldap.filter.escape_filter_chars (RFC 4515).

const FILTER_ESCAPES: Readonly<Record<string, string>> = {
  '\x00': '\\00',
  '(': '\\28',
  ')': '\\29',
  '*': '\\2a',
  '\\': '\\5c',
};

/**
 * ldap.filter.escape_filter_chars in its default mode: the five RFC 4515
 * characters are written as a backslash and two lowercase hex digits of their
 * UTF-8 byte; every other character is kept unchanged.
 */
export function escapeLdapFilterValue(value: string): string {
  let escaped = '';
  for (const character of value) {
    escaped += FILTER_ESCAPES[character] ?? character;
  }
  return escaped;
}

/**
 * _get_entry (res_company_ldap.py:126): how many `%s` placeholders the
 * template contains; Odoo warns (and the caller logs) when it is zero.
 */
export function countFilterPlaceholders(template: string): number {
  return template.split('%s').length - 1;
}

/**
 * _get_entry (res_company_ldap.py:130): `filter_template % tuple(escaped
 * login repeated once per placeholder)`. The `%` conversions Odoo filters use
 * are reproduced: `%s` consumes one escaped login and `%%` is a literal
 * percent. Any other conversion, an incomplete trailing `%`, or unused
 * arguments raises like Python's string formatting does.
 */
export function formatLdapFilter(template: string, login: string): string {
  const placeholders = countFilterPlaceholders(template);
  const escaped = escapeLdapFilterValue(login);
  let formatted = '';
  let consumed = 0;
  for (let index = 0; index < template.length; index += 1) {
    const character = template[index];
    if (character !== '%') {
      formatted += character;
      continue;
    }
    index += 1;
    const conversion: string | undefined = template[index];
    if (conversion === '%') {
      formatted += '%';
    } else if (conversion === 's') {
      formatted += escaped;
      consumed += 1;
    } else if (conversion === undefined) {
      throw new Error('incomplete format');
    } else {
      throw new Error(`unsupported format character '${conversion}'`);
    }
  }
  if (consumed !== placeholders) {
    throw new Error('not all arguments converted during string formatting');
  }
  return formatted;
}
