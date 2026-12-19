// Pure ports of the website snippet filter event sample values.
// Source: odoo-old/addons/website_event/models/website_snippet_filter.py
// (pinned 67611077d3ee)
//   _get_hardcoded_sample :12-51
//   default_get           :53-57
// The rendering and the ORM defaults stay in the caller.

export interface EventSample {
  readonly cover_properties?: string;
  readonly name?: string;
  readonly date_begin?: string;
  readonly date_end?: string;
  readonly [key: string]: unknown;
}

interface EventSampleDefinition {
  readonly cover_properties: string;
  readonly name: string;
  readonly daysFrom: number;
  readonly daysTo: number;
}

const EVENT_SAMPLES: readonly EventSampleDefinition[] = [
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_1.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'Great Reno Ballon Race',
    daysFrom: 10,
    daysTo: 11,
  },
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_2.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'Conference For Architects',
    daysFrom: 0,
    daysTo: 2,
  },
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_3.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'Live Music Festival',
    daysFrom: 56,
    daysTo: 61,
  },
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_5.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'Hockey Tournament',
    daysFrom: 7,
    daysTo: 7,
  },
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_7.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'OpenWood Collection Online Reveal',
    daysFrom: 1,
    daysTo: 3,
  },
  {
    cover_properties:
      '{"background-image": "url(\'/website_event/static/src/img/event_cover_4.jpg\')", "resize_class": "o_record_has_cover cover_auto", "opacity": "0.4"}',
    name: 'Business Workshops',
    daysFrom: 2,
    daysTo: 4,
  },
];

function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * 86_400_000);
}

function calendarDate(day: Date): string {
  return day.toISOString().slice(0, 10);
}

export interface HardcodedSampleInput {
  /** `fields.Date.today()`, as a date. */
  readonly today: Date;
  /** The parent hardcoded samples for the model. */
  readonly samples: readonly EventSample[];
}

/**
 * `_get_hardcoded_sample` (website_snippet_filter.py:12-51) for event.event:
 * six event samples dated around today, merged index by index with the parent
 * samples (parent keys first, event keys override).
 */
export function getHardcodedEventSamples(input: HardcodedSampleInput): EventSample[] {
  const data: EventSample[] = EVENT_SAMPLES.map((sample) => ({
    cover_properties: sample.cover_properties,
    name: sample.name,
    date_begin: calendarDate(addDays(input.today, sample.daysFrom)),
    date_end: calendarDate(addDays(input.today, sample.daysTo)),
  }));
  if (input.samples.length === 0) {
    // Odoo would divide by zero here; returning the event samples keeps the
    // documented intent without reproducing the crash.
    return data;
  }
  const merged: EventSample[] = [];
  const length = Math.max(input.samples.length, data.length);
  for (let index = 0; index < length; index += 1) {
    merged.push({
      ...input.samples[index % input.samples.length],
      ...data[index % data.length],
    });
  }
  return merged;
}

export interface SnippetFilterDefaultsInput {
  readonly contextModel: string | null;
  readonly hasFieldNames: boolean;
}

/**
 * `default_get` (website_snippet_filter.py:53-57): on event.event the field
 * names default to name,subtitle.
 */
export function defaultSnippetFilterFieldNames(input: SnippetFilterDefaultsInput): string | null {
  if (input.hasFieldNames && input.contextModel === 'event.event') {
    return 'name,subtitle';
  }
  return null;
}
