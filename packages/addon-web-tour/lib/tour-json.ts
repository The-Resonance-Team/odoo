// JSON shapes the web_tour tour models send to the web client.
// Sources: odoo-old/addons/web_tour/models/tour.py (pinned 67611077d3ee):
// web_tour.tour._get_tour_json (:49-59), export_js_file (:61-79),
// _compute_sharing_url (:25-28) and web_tour.tour.step.get_steps_json
// (:99-111). The ORM read, the attachment create and the URL action are the
// caller's.

import type { TooltipPosition } from './defaults';

/** A web_tour.tour.step row as the ORM reads it (`tour.py:102`). */
export interface TourStepData {
  readonly trigger: string;
  readonly content?: string | null;
  readonly run?: string | null;
  readonly tooltip_position?: TooltipPosition | null;
}

/** One entry of `get_steps_json` (`tour.py:102-109`). */
export interface TourStepJson {
  readonly trigger: string;
  readonly content?: string;
  readonly run?: string | null;
  readonly tooltipPosition?: TooltipPosition | null;
}

/**
 * `web_tour.tour.step.get_steps_json` (`tour.py:99-111`): drop the id,
 * rename `tooltip_position` to `tooltipPosition` and drop an empty content.
 * Odoo keeps `run` even when unset (a False); here that is null.
 */
export function stepJson(step: TourStepData): TourStepJson {
  const json: {
    trigger: string;
    content?: string;
    run?: string | null;
    tooltipPosition?: TooltipPosition | null;
  } = { trigger: step.trigger };
  if (step.content) {
    json.content = step.content;
  }
  json.run = step.run ?? null;
  json.tooltipPosition = step.tooltip_position ?? null;
  return json;
}

/** `get_steps_json` over a recordset, in `_order = "sequence, id"` order. */
export function stepsJson(steps: readonly TourStepData[]): TourStepJson[] {
  return steps.map(stepJson);
}

/** A web_tour.tour row with its steps, as `_get_tour_json` reads it. */
export interface TourData {
  readonly name: string;
  readonly url?: string | null;
  readonly custom?: boolean | null;
  readonly rainbow_man_message?: string | null;
  readonly steps: readonly TourStepData[];
}

/** The payload of `_get_tour_json` (`tour.py:49-59`). */
export interface TourJson {
  readonly name: string;
  readonly url: string | null;
  readonly custom: boolean;
  readonly steps: TourStepJson[];
  readonly rainbowManMessage: string | null;
}

/**
 * `web_tour.tour._get_tour_json` (`tour.py:49-59`): the read fields
 * name/url/custom without the id, plus the steps JSON and the rainbow man
 * message. Odoo reads the Html field as a Markup; the caller passes it in.
 */
export function tourJson(tour: TourData): TourJson {
  return {
    name: tour.name,
    url: tour.url ?? null,
    custom: Boolean(tour.custom),
    steps: stepsJson(tour.steps),
    rainbowManMessage: tour.rainbow_man_message ?? null,
  };
}

/**
 * `_compute_sharing_url` (`tour.py:25-28`):
 * `f"{tour.get_base_url()}/odoo?tour={tour.name}"`. The base URL is the
 * caller's; no trailing slash is stripped, exactly like Odoo.
 */
export function sharingUrl(baseUrl: string, name: string): string {
  return `${baseUrl}/odoo?tour=${name}`;
}

/**
 * The JS file content of `export_js_file` (`tour.py:61-66`): a registry
 * entry whose `steps` returns the steps JSON dumped with a four-space indent.
 * The attachment and the download URL action (`tour.py:68-79`) are out of
 * scope. Odoo interpolates the name unescaped and uses Python's json.dumps
 * (ensure_ascii), so a quote in the name is not escaped and non-ASCII text is
 * escaped differently; the steps themselves are plain ASCII keys.
 */
export function exportTourJsFile(name: string, steps: readonly TourStepData[]): string {
  return `import { registry } from '@web/core/registry';

registry.category("web_tour.tours").add("${name}", {
    steps: () => ${JSON.stringify(stepsJson(steps), null, 4)}
})`;
}
