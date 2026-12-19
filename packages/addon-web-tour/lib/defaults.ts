// Field defaults, selections and ordering of the Odoo 20 web_tour models.
// Source: odoo-old/addons/web_tour/models/tour.py (pinned 67611077d3ee):
// web_tour.tour fields (:8-18) and web_tour.tour.step fields (:85-97).

/** The `tooltip_position` selection of web_tour.tour.step (`tour.py:89-94`). */
export type TooltipPosition = 'bottom' | 'top' | 'right' | 'left';

/**
 * The selection exactly as declared (`tour.py:89-94`): the labels are
 * capitalized except `left`, whose label is lower-case in Odoo.
 */
export const TOOLTIP_SELECTION: ReadonlyArray<{
  readonly value: TooltipPosition;
  readonly label: string;
}> = [
  { value: 'bottom', label: 'Bottom' },
  { value: 'top', label: 'Top' },
  { value: 'right', label: 'Right' },
  { value: 'left', label: 'left' },
];

/** `_order = "sequence, name, id"` of web_tour.tour (`tour.py:8`). */
export const TOUR_ORDER = 'sequence, name, id';

/** `_order = "sequence, id"` of web_tour.tour.step (`tour.py:85`). */
export const STEP_ORDER = 'sequence, id';

/** The `url` default, "Starting URL" (`tour.py:13`). */
export const TOUR_DEFAULT_URL = '/odoo';

/** The `sequence` default (`tour.py:16`). */
export const TOUR_DEFAULT_SEQUENCE = 1000;

/** The `rainbow_man_message` default, translatable HTML (`tour.py:15`). */
export const TOUR_RAINBOW_MAN_MESSAGE = '<b>Good job!</b> You went through all steps of this tour.';

/** The `tooltip_position` default (`tour.py:94`). */
export const STEP_DEFAULT_TOOLTIP_POSITION: TooltipPosition = 'bottom';

export interface TourDefaults {
  /** `active` defaults to True (`tour.py:11`). */
  readonly active: boolean;
  readonly url: string;
  readonly rainbowManMessage: string;
  readonly sequence: number;
  /** `custom` is a Boolean, whose implicit default is False (`tour.py:17`). */
  readonly custom: boolean;
}

/** The default values of a new web_tour.tour record (`tour.py:10-18`). */
export function defaultTourValues(): TourDefaults {
  return {
    active: true,
    url: TOUR_DEFAULT_URL,
    rainbowManMessage: TOUR_RAINBOW_MAN_MESSAGE,
    sequence: TOUR_DEFAULT_SEQUENCE,
    custom: false,
  };
}

export interface StepDefaults {
  readonly tooltipPosition: TooltipPosition;
}

/**
 * The default values of a new web_tour.tour.step record (`tour.py:87-97`).
 * `run`, `content` and `sequence` declare no default; `trigger` and
 * `tour_id` are required.
 */
export function defaultStepValues(): StepDefaults {
  return { tooltipPosition: STEP_DEFAULT_TOOLTIP_POSITION };
}
