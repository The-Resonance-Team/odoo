// Pure ports of link.tracker.click and the link_tracker extension of
// utm.campaign, plus the click decision of the /r/ controller.
// The ORM searches, creates and HTTP request objects stay in the caller.

export type ReadGroupCount = readonly [recordId: number, count: number];

/**
 * `_compute_count` (link_tracker.py:78-87) and `_compute_clicks_count`
 * (models/utm.py:13-21): a read_group result as counts aligned with the
 * record ids, 0 for ids without a group.
 */
export function countsForRecordIds(
  ids: readonly number[],
  rows: readonly ReadGroupCount[],
): number[] {
  const counts = new Map(rows);
  return ids.map((id) => counts.get(id) ?? 0);
}

/**
 * `_prepare_click_values_from_route` (link_tracker.py:387-391): keep route
 * values that are fields of link.tracker.click, in field order, and resolve
 * country_code to country_id when no country was given. The res.country search
 * is the caller's; a missing code leaves the id False.
 */
export function prepareClickValues(
  fieldNames: readonly string[],
  routeValues: Readonly<Record<string, unknown>>,
  countryIdByCode: Readonly<Record<string, number>> = {},
): Record<string, unknown> {
  const clickValues: Record<string, unknown> = {};
  for (const fieldName of fieldNames) {
    if (fieldName in routeValues) clickValues[fieldName] = routeValues[fieldName];
  }
  if (!clickValues.country_id && routeValues.country_code) {
    clickValues.country_id = countryIdByCode[String(routeValues.country_code)] ?? false;
  }
  return clickValues;
}

export interface TrackClickInput {
  /** `request.httprequest.headers.get('Odoo-Link-Preview')`. */
  readonly linkPreviewHeader?: string | null;
  /** `request.env['ir.http'].is_a_bot()`. */
  readonly isBot: boolean;
}

/**
 * `full_url_redirect` (controller/main.py:13-25): a link preview request or a
 * bot is not counted as a click. Adding the click and redirecting are the
 * caller's.
 */
export function shouldTrackClick(input: TrackClickInput): boolean {
  return !input.linkPreviewHeader && !input.isBot;
}
