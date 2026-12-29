// Pure ports of card.campaign render fields and dynamic element values.
// Source: odoo-old/addons/marketing_card/models/card_campaign.py
// Rendering, ORM fetches and translations stay in the caller.

/** `_get_render_fields` (card_campaign.py:145-155), in source order. */
export const CARD_RENDER_FIELDS = Object.freeze([
  'body_html',
  'content_background',
  'content_image1_path',
  'content_image2_path',
  'content_button',
  'content_header',
  'content_header_dyn',
  'content_header_path',
  'content_header_color',
  'content_sub_header',
  'content_sub_header_dyn',
  'content_sub_header_path',
  'content_section',
  'content_section_dyn',
  'content_section_path',
  'content_sub_section1',
  'content_sub_section1_dyn',
  'content_sub_header_color',
  'content_sub_section1_path',
  'content_sub_section2',
  'content_sub_section2_dyn',
  'content_sub_section2_path',
  'card_template_id',
] as const);

/**
 * Text element field triples (card_campaign.py:499-505): element name, static
 * text field, dynamic flag and path field.
 */
export const CARD_TEXT_ELEMENT_FIELDS = Object.freeze([
  ['header', 'content_header', 'content_header_dyn', 'content_header_path'],
  ['sub_header', 'content_sub_header', 'content_sub_header_dyn', 'content_sub_header_path'],
  ['section', 'content_section', 'content_section_dyn', 'content_section_path'],
  ['sub_section1', 'content_sub_section1', 'content_sub_section1_dyn', 'content_sub_section1_path'],
  ['sub_section2', 'content_sub_section2', 'content_sub_section2_dyn', 'content_sub_section2_path'],
] as const);

export type CardElementName = (typeof CARD_TEXT_ELEMENT_FIELDS)[number][0];

export interface CardElementSource {
  readonly dynamic: boolean;
  readonly text: string | false;
  readonly path: string | false;
}

export interface CardTextElementInput extends CardElementSource {
  /** `record.mapped(fieldPath)`; may raise for an unknown field. */
  readonly mapped: (fieldPath: string) => readonly unknown[];
  readonly timezone?: string | false;
}

/**
 * `_get_card_element_values` text branch (card_campaign.py:506-526): a static
 * element keeps its text, a dynamic one without a path is false, and a path
 * is resolved through `mapped`, taking its first value. A failed lookup
 * returns the path itself (generic images and wrong fields). Dates are moved
 * to the record's timezone.
 */
export function resolveCardTextElement(input: CardTextElementInput): unknown {
  if (!input.dynamic) {
    return input.text;
  }
  if (!input.path) {
    return false;
  }
  let value: unknown;
  try {
    const values = input.mapped(input.path);
    value = values.length ? values[0] : false;
  } catch {
    return input.path;
  }
  return convertValueTimezone(value, input.timezone);
}

export interface CardTextElementsInput {
  readonly elements: Readonly<Record<CardElementName, CardElementSource>>;
  readonly mapped: (fieldPath: string) => readonly unknown[];
  readonly timezone?: string | false;
}

/** Resolves every text element of CARD_TEXT_ELEMENT_FIELDS. */
export function resolveCardTextElements(
  input: CardTextElementsInput,
): Record<CardElementName, unknown> {
  const result = {} as Record<CardElementName, unknown>;
  for (const [element] of CARD_TEXT_ELEMENT_FIELDS) {
    result[element] = resolveCardTextElement({
      ...input.elements[element],
      mapped: input.mapped,
      timezone: input.timezone,
    });
  }
  return result;
}

/**
 * `_get_card_element_values` image branch (card_campaign.py:494-498): only a
 * path that names a field of the record is mapped, and the first image wins.
 */
export function resolveCardImageValue(
  path: string | false,
  hasField: boolean,
  mapped: (fieldPath: string) => readonly unknown[],
): unknown {
  if (!path || !hasField) {
    return false;
  }
  const images = mapped(path);
  return images.length ? images[0] : false;
}

function dateTimePart(parts: Intl.DateTimeFormatPart[], type: string): number {
  return Number(parts.find((part) => part.type === type)?.value);
}

/**
 * Move a naive datetime to a timezone, Odoo's
 * `value.replace(tzinfo=UTC).astimezone(ZoneInfo(tz)).replace(tzinfo=None)`
 * (card_campaign.py:521-525). The input Date's UTC components are the naive
 * value; the output Date's UTC components are the wall time in the timezone.
 */
export function naiveDateTimeInTimezone(value: Date, timezone: string): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value);
  return new Date(
    Date.UTC(
      dateTimePart(parts, 'year'),
      dateTimePart(parts, 'month') - 1,
      dateTimePart(parts, 'day'),
      dateTimePart(parts, 'hour'),
      dateTimePart(parts, 'minute'),
      dateTimePart(parts, 'second'),
    ),
  );
}

/** Applies the timezone shift only to date/datetime values (JS Dates). */
export function convertValueTimezone(
  value: unknown,
  timezone: string | false | undefined,
): unknown {
  if (value instanceof Date && timezone) {
    return naiveDateTimeInTimezone(value, timezone);
  }
  return value;
}
