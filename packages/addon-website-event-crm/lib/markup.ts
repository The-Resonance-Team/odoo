// Minimal port of the markupsafe semantics the website_event_crm lead
// description relies on. Source: markupsafe (the library Odoo imports), used
// by odoo-old/addons/website_event_crm/models/event_registration.py (pinned
// 67611077d3ee):9-21.

const HTML_ESCAPES: ReadonlyArray<readonly [string, string]> = [
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ["'", '&#39;'],
  ['"', '&#34;'],
];

/**
 * `markupsafe.escape`: &, <, >, ' and " become HTML entities. & is replaced
 * first, so the entities introduced by the other replacements stay
 * single-escaped.
 */
export function escapeMarkup(value: string): string {
  let escaped = value;
  for (const [character, entity] of HTML_ESCAPES) {
    escaped = escaped.replaceAll(character, entity);
  }
  return escaped;
}

/** A string already safe for HTML, like `markupsafe.Markup`. */
export class Markup {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  toString(): string {
    return this.#value;
  }

  /**
   * `Markup.join`: the separator is raw and every item is escaped unless it is
   * already Markup.
   */
  join(items: readonly (string | Markup)[]): Markup {
    return new Markup(items.map((item) => renderMarkup(item)).join(this.#value));
  }

  /**
   * `Markup % args` with %s placeholders: the template is raw and every
   * argument is escaped unless it is already Markup.
   */
  format(...args: (string | Markup)[]): Markup {
    let index = 0;
    const rendered = this.#value.replace(/%s/g, () => {
      if (index >= args.length) {
        throw new Error('not enough arguments for format string');
      }
      const argument = args[index];
      index += 1;
      return renderMarkup(argument);
    });
    if (index < args.length) {
      throw new Error('not all arguments converted during string formatting');
    }
    return new Markup(rendered);
  }
}

function renderMarkup(value: string | Markup): string {
  return value instanceof Markup ? value.toString() : escapeMarkup(value);
}
