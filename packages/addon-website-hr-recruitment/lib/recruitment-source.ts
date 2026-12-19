// Pure port of the website_hr_recruitment tracker URL.
// Source: odoo-old/addons/website_hr_recruitment/models/hr_recruitment_source.py:15-24
// (pinned Odoo 20 checkout). The UTM records and the ORM compute stay in the
// caller.

import { urlEncode, urlJoin } from './odoo-url';

export interface TrackerUrlValues {
  /** `source.job_id.get_base_url()`. */
  readonly baseUrl: string;
  /** `source.job_id.website_url`. */
  readonly websiteUrl: string;
  /** `env.ref('hr_recruitment.utm_campaign_job').name`. */
  readonly campaignName: string;
  /** `source.medium_id.name`, null when unset. */
  readonly mediumName: string | null;
  /** `utm.mixin._utm_ref('utm.utm_medium_website').name`. */
  readonly websiteMediumName: string;
  /** `source.source_id.name`, null when unset. */
  readonly sourceName: string | null;
}

/**
 * `_compute_url` (models/hr_recruitment_source.py:15-24): the job website URL
 * with the campaign, medium (source medium or the website medium) and source
 * query values, joined to the job base URL. A null source is omitted by
 * url_encode (odoo/_monkeypatches/werkzeug.py:476-478).
 */
export function computeTrackerUrl(values: TrackerUrlValues): string {
  const query = urlEncode({
    utm_campaign: values.campaignName,
    utm_medium: values.mediumName || values.websiteMediumName,
    utm_source: values.sourceName,
  });
  return urlJoin(values.baseUrl, `${values.websiteUrl}?${query}`);
}
