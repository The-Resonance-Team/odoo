# Website CRM partner assign behavior

Pure `website_crm_partner_assign` behavior lives in
`packages/addon-website-crm-partner-assign/lib/` and is exported from
`@odoo/addon-website-crm-partner-assign`. The functions take plain values: no
ORM, recordset, database, browser service or translation. Odoo references are
to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/website_crm_partner_assign/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

The addon publishes resellers and forwards leads to them. Ported: the lead
assignment decisions (geo search boxes, weighted choice, salesman grouping,
carrying), the portal lead actions (access checks, interested/declined
messages and values, portal updates, opportunity creation values, access
action), the `res.partner` computes, the portal card visibility, the
suggested controller, the forward wizard decisions and the controller domain
and page-value builders. Models, tables, controllers, routes, views, data,
report SQL, assets and translations stay with the caller.

## models/crm_lead.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Field declarations (`partner_latitude`, `partner_longitude`, `partner_assigned_id`, `partner_declined_ids`, `date_partner_assign`) | :15-27 | none | **Out of scope**: storage fields. The merge field list is ported below; `docs/diff/crm-lead.md` covers the inherited model. |
| `_compute_date_partner_assign` | :29-35 | `computeDatePartnerAssign` in `lib/lead-assignment.ts` | **Ported, verified**: an assigned lead gets today, an unassigned one null (Odoo False). Gap: `fields.Date.context_today` is a caller input. Evidence: `tests/lead-assignment.test.ts`, 2 tests, after `test_partner_assign`. |
| `_assert_portal_write_access` | :37-42 | `checkPortalWriteAccess` in `lib/lead-portal.ts` | **Ported, verified**: non-portal users and superusers pass; a portal user passes only when every lead's assigned partner is in their commercial partner tree; otherwise the English AccessError message is returned. Gap: the `child_of` search and the raise are the caller's. Evidence: `tests/lead-portal.test.ts`, 3 tests, after `test_lead_access_right`. |
| `_get_partner_email_update` | :44-48 | `decidePartnerContactUpdate` in `lib/lead-portal.ts` | **Ported, verified**: the `lead_no_partner_update` context key forces false, otherwise the parent value is kept (the phone method is the same decision). Evidence: `tests/lead-portal.test.ts`, 2 tests. |
| `_get_partner_phone_update` | :50-54 | `decidePartnerContactUpdate` | **Ported, verified**: same function as the email twin. Evidence: `tests/lead-portal.test.ts`. |
| `write` | :56-62 | `collectPortalWriteMany2oneChecks` in `lib/lead-portal.ts` | **Ported, verified** for the check list: a portal non-superuser must read-check every many2one value's comodel (null id included), other fields are skipped. **Out of scope**: the write and the access check itself. Evidence: `tests/lead-portal.test.ts`, 2 tests. |
| `_merge_get_fields` | :64-67 | `appendMergePartnerFields`, `CRM_LEAD_MERGE_PARTNER_FIELDS` in `lib/lead-assignment.ts` | **Ported, verified**: the four partner fields are appended after the parent list. Evidence: `tests/lead-assignment.test.ts`, 2 tests. |
| `assign_salesman_of_assigned_partner` | :69-78 | `groupLeadsByAssignedSalesman` in `lib/lead-assignment.ts` | **Ported, verified**: active leads below 100% whose partner salesman differs are grouped by salesman (null is Odoo's False key), first-seen order. Gap: the grouped write is the caller's. Evidence: `tests/lead-assignment.test.ts`, 4 tests. |
| `action_assign_partner` | :80-93 | `computeActionAssignPartner`, `splitLeadsByCountry`, `buildNoCountryNotification` in `lib/lead-assignment.ts` | **Ported, verified**: the leads with and without country are split keeping order, the danger notification names the country-less leads, and only the others continue. Gaps: the bus send, the assignment call and translation. Evidence: `tests/lead-assignment.test.ts`, 4 tests. |
| `assign_partner` | :95-113 | `planPartnerAssignment` in `lib/lead-assignment.ts` | **Ported, verified**: one step per lead with the partner written, the unavailable tag when none, the geocoding candidate and the partner salesman ids. The chosen partner id is carried to following leads (Odoo only looks it up while empty). Gaps: writes, tag command, `_handle_salesmen_assignment`, and the always-False return. Evidence: `tests/lead-assignment.test.ts`, 2 tests. |
| `assign_geo_localize` | :115-136 | `buildPartnerCoordinates`, `selectLeadsForGeoLocalize` in `lib/geo-localize.ts` | **Ported, verified**: both coordinates write back (Python float truthiness: 0 is falsy, NaN truthy); otherwise located leads and country-less leads are skipped and the address of the rest is returned for geocoding. Gap: `res.partner._geo_localize` and the writes. Evidence: `tests/lead-assignment.test.ts`, 5 tests. |
| `_prepare_customer_values` | :138-144 | `addPartnerCoordinates` in `lib/geo-localize.ts` | **Ported, verified**: the parent values gain the lead coordinates without mutation. Gap: the parent method and the partner creation. Evidence: `tests/lead-assignment.test.ts`, 1 test. |
| `search_geo_partner` | :146-217 | `selectGeoPartners`, `filterGeoPartners`, `weightedPartnerChoice`, `searchGeoPartner`, `GEO_PARTNER_SEARCH_BOXES` in `lib/geo-partner.ts` | **Partial**: the three bounding boxes in order then the country-wide fallback, active partners with weight above zero, strict bounds, same country, declined exclusion, and the weighted draw are ported and verified. **Gap**: the closest-partner SQL fallback (:195-209), the ORM searches, and the initial `assign_geo_localize` call (coordinates are caller inputs). Evidence: `tests/geo-partner.test.ts`, 14 tests, after `test_partner_assign`. |
| `partner_interested` | :219-226 | `buildPartnerInterestedMessage` in `lib/lead-portal.ts` | **Ported, verified**: the English message paragraphs with markupsafe escaping; a falsy comment adds none. Gaps: the message post, the opportunity conversion and sudo. Evidence: `tests/lead-portal.test.ts`, 2 tests, after `test_partner_lead_accept`. |
| `partner_desinterested` | :228-250 | `computePartnerDecline` in `lib/lead-portal.ts` | **Ported, verified**: the contacted/not-contacted English message, the cleared assigned partner, the spam tag command only when the tag exists and is missing, and one declined command per partner. Gaps: the unsubscribe, message post, write and the partner search. Evidence: `tests/lead-portal.test.ts`, 4 tests, after `test_partner_lead_decline` and `test_partner_lead_decline_spam`. |
| `update_lead_portal` | :252-284 | `computeLeadPortalUpdate` in `lib/lead-portal-update.ts` | **Ported, verified**: the lead values (0 probability and empty deadline become false) and the activity decision (write the current user's first activity or create one). Gaps: the activity selection, the create payload ids (model/record/user) and the writes. Evidence: `tests/lead-portal-update.test.ts`, 4 tests, after `test_lead_update`. |
| `update_contact_details_from_portal` | :286-292 | `validatePortalContactDetails`, `PORTAL_CONTACT_DETAIL_FIELDS` in `lib/lead-portal-update.ts` | **Ported, verified**: the nine allowed fields and the English UserError message listing the rejected keys in order. Gaps: the access check and the sudo write with `lead_no_partner_update`. Evidence: `tests/lead-portal-update.test.ts`, 2 tests. |
| `update_stage_from_portal` | :294-298 | none (access check only) | **Out of scope** for the write: the portal access decision it calls is `checkPortalWriteAccess`. |
| `create_opp_portal` | :300-326 | `canCreatePortalOpportunity`, `computePortalOpportunityValues` in `lib/lead-portal-update.ts` | **Ported, verified**: a grade on the partner or commercial partner is required; the three fields are required (English error); the values assign the commercial partner, priority 2 and the own-opportunity tag when it exists. Gaps: AccessDenied, create, salesman assignment and conversion. Evidence: `tests/lead-portal-update.test.ts`, 3 tests, after `test_lead_creation`. |
| `_get_access_action` | :332-355 | `computeLeadAccessAction` in `lib/lead-access.ts` | **Ported, verified**: an access uid is read-checked first and then checked as that user; share users or a forced website get the `/my/opportunity/<id>` URL action when readable, otherwise null keeps the parent action. Evidence: `tests/lead-portal-update.test.ts`, 5 tests, after `test_portal_mixin_url`. |
| `_mail_get_operation_for_mail_message_operation` | :357-367 | `computeMailMessageOperations` in `lib/lead-access.ts` | **Ported, verified**: on create, a child_of read operation on the assigned partner tree is prepended to the parent operations; other operations are copied unchanged. Evidence: `tests/lead-portal-update.test.ts`, 2 tests, after `test_portal_post_child_contact_assigned`. |

## models/res_partner.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Field declarations and the partial index | :21-40 | `PARTNER_GRADE_WEIGHT_DEFAULT` in `lib/partner.ts` | **Out of scope**: storage fields and index. The grade weight default (1, `res_partner_grade.py:10`) is kept as a constant because assignment uses it. |
| `default_get` | :9-19 | `computePartnerDefaultValues` in `lib/partner.ts` | **Ported, verified**: with `partner_set_default_grade_activation`, a requested grade/activation without a default gets the lowest (sequence) id; existing and unrequested values are untouched; returns a copy. Gap: the searches. Evidence: `tests/partner.test.ts`, 5 tests. |
| `_compute_implemented_partner_count` | :42-52 | `computeImplementedPartnerCount` in `lib/partner.ts` | **Ported, verified**: the grouped counts per assigned partner, zero without rows. Gap: the read_group. Evidence: `tests/partner.test.ts`, 1 test. |
| `_compute_partner_weight` | :54-57 | `computePartnerWeight` in `lib/partner.ts` | **Ported, verified**: the grade weight, 0 without a grade. Evidence: `tests/partner.test.ts`, 1 test. |
| `_get_contact_opportunities_domain` | :59-61 | `isContactOpportunity` in `lib/partner.ts` | **Ported, verified** as a predicate: assigned partner or lead partner in the hierarchy. Gap: `_fetch_children_partners_for_hierarchy`. Evidence: `tests/partner.test.ts`, 1 test. |
| `_compute_opportunity_count` | :63-84 | `computeOpportunityCounts` in `lib/partner.ts` | **Ported, verified**: for a salesman, each read_group count is added once per row to every requested partner met while walking both parent chains. The Odoo test fixture expects 5/4/2/2 and the port asserts exactly that. Gaps: the salesman-group early return and the read_group. Intentional difference: a repeated chain state stops the walk (Odoo's parent chain is acyclic). Evidence: `tests/partner.test.ts`, 4 tests, after `test_fields_opportunity_count`. |
| `write` | :86-100 | `selectPartnersToGeoLocalize`, `PARTNER_ADDRESS_FIELDS` in `lib/partner.ts` | **Ported, verified**: a portal user changing a street/zip/city/state/country field re-geolocates the partners with a grade and a previous localization. Gaps: the write and `geo_localize`. Evidence: `tests/partner.test.ts`, 3 tests. |

## models/portal_entry.py, models/website.py, models/res_partner_grade.py, models/res_partner_activation.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `portal.entry._filter_visible_portal_cards` | portal_entry.py:7-15 | `filterVisiblePortalCards` in `lib/portal-entry.ts` | **Ported, verified**: the opportunities card is added for a graded partner or commercial partner and removed otherwise, only when the card exists and is in `self`. Gap: the parent filter and the recordset union. Evidence: `tests/portal-cards.test.ts`, 4 tests. |
| `website.get_suggested_controllers` | website.py:10-13 | `appendResellerSuggestedController`, `RESELLER_SUGGESTED_CONTROLLER` in `lib/website.ts` | **Ported, verified**: the Resellers entry is appended after the parent ones without mutation. Gaps: `ir.http._url_for` (the literal route is used) and translation. Evidence: `tests/portal-cards.test.ts`, 2 tests. |
| `res.partner.grade.partner_weight` | res_partner_grade.py:7-11 | `PARTNER_GRADE_WEIGHT_DEFAULT` in `lib/partner.ts` | **Out of scope** for the model: only the default constant (1) is kept. |
| `res.partner.activation` model | res_partner_activation.py:6-15 | none | **Gap**: storage model (sequence, name, active); nothing pure to port. |

## wizard/crm_forward_to_partner.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_convert_to_assignation_line` | :16-34 | `convertToAssignationLine` in `lib/forward-wizard.ts` | **Ported, verified**: country then city joined for the lead and the partner, empty partner values without a partner. Gap: the portal URL call (passed in). Evidence: `tests/forward-wizard.test.ts`, 2 tests. |
| `default_get` | :36-57 | `computeForwardAssignationDefaults` in `lib/forward-wizard.ts` | **Ported, verified**: no active ids leaves the values untouched; the manual mode uses each lead's assigned partner and sets the first partner id; mass mail uses the geo search result and sets no partner id; one `(0, 0, values)` command per lead. Gap: the template body. Evidence: `tests/forward-wizard.test.ts`, 3 tests. |
| `action_forward` | :59-113 | `collectMissingPartnerEmails`, `groupAssignationLinesByPartner`, `computePartnerInPortal`, `computeForwardWriteValues` in `lib/forward-grouping.ts` | **Partial**: the email checks (English messages), the partner grouping (single mode uses the selected partner, falling back to the line partner), the `in_portal` loop (last contact wins, as in Odoo) and the write values are ported and verified. **Out of scope**: template sending, mail context, subscribes and writes. Evidence: `tests/forward-grouping.test.ts`, 12 tests. |
| `get_lead_portal_url` | :115-120 | `getLeadPortalUrl` in `lib/forward-wizard.ts` | **Ported, verified**: `<base>/my/<type>/<id>`. Gap: `get_base_url`. Evidence: `tests/forward-wizard.test.ts`, 1 test. |
| `forward_type` selection and default | :122-125 | `FORWARD_TYPE_SELECTION`, `defaultForwardType` in `lib/forward-wizard.ts` | **Ported, verified**: the two values and English labels, and `context.get('forward_type') or 'single'`. Evidence: `tests/forward-wizard.test.ts`, 2 tests. |
| `partner_id`, `assignation_lines`, `body` fields | :126-128 | none | **Out of scope**: storage fields; their values are covered by `default_get` above and the template body is a gap. |
| `crm.lead.assignation._onchange_lead_id` | :142-153 | `applyLeadOnchange` in `lib/forward-grouping.ts` | **Ported, verified**: country then city, false without a lead. Evidence: `tests/forward-grouping.test.ts`, 1 test. |
| `crm.lead.assignation._onchange_partner_assigned_id` | :155-166 | `applyPartnerAssignedOnchange` in `lib/forward-grouping.ts` | **Ported, verified**: the partner location is recomputed; Odoo's no-partner branch resets `lead_location` (not `partner_location`) and that quirk is kept. Evidence: `tests/forward-grouping.test.ts`, 2 tests. |

## controllers/main.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WebsiteAccount.get_domain_my_lead` | :24-28 | `myLeadDomain` in `lib/portal-routes.ts` | **Ported, verified**: the domain as data (assigned partner child_of the commercial partner, type lead). Gap: the ORM search. Evidence: `tests/portal-routes.test.ts`, 1 test. |
| `WebsiteAccount.get_domain_my_opp` | :30-34 | `myOpportunityDomain` in `lib/portal-routes.ts` | **Ported, verified**: same with type opportunity. Evidence: `tests/portal-routes.test.ts`, 1 test. |
| `WebsiteAccount._prepare_portal_counter_values` | :36-41 | `preparePortalCounterValues` in `lib/portal-routes.ts` | **Ported, verified**: lead and opportunity counters return the crm.lead domain and read access; others return null (parent). Evidence: `tests/portal-routes.test.ts`, 1 test. |
| `WebsiteAccount.portal_my_leads` | :43-84 | sortings, `resolveSorting`, `buildCreateDateDomain` in `lib/portal-routes.ts` | **Partial**: the sortings and the date window are ported and verified. **Out of scope**: request, pager, search and rendering. Evidence: `tests/portal-routes.test.ts`, 5 tests. |
| `WebsiteAccount.portal_my_opportunities` | :86-153 | `resolveOpportunityFilter`, `resolveSorting`, `buildCreateDateDomain` in `lib/portal-routes.ts` | **Partial**: the seven filters (domains with today and user, lost searching archived), the six sortings and the date window are ported and verified. **Out of scope**: the sudo search, pager and rendering. Evidence: `tests/portal-routes.test.ts`, 6 tests, after `test_route_portal_my_opportunities_as_portal`. |
| `WebsiteAccount.portal_my_lead` | :155-159 | `isPortalRecordType` in `lib/portal-routes.ts` | **Partial**: the type guard is ported and verified. **Out of scope**: the route and rendering. Evidence: `tests/portal-routes.test.ts`, 1 test. |
| `WebsiteAccount.portal_my_opportunity` | :161-176 | `opportunityStagesDomain`, `OPPORTUNITY_STAGES_ORDER`, `activityTypesDomain` in `lib/portal-routes.ts` | **Partial**: the stage domain and order (not won, shared or team) and the activity type domain are ported and verified. **Out of scope**: the user activity selection, searches and rendering. Evidence: `tests/portal-routes.test.ts`, 3 tests, after `test_route_portal_my_opportunities_as_portal`. |
| `WebsiteCrmPartnerAssign._get_gmap_domains` | :182-198 | `computeGmapDomains` in `lib/partners-page.ts` | **Ported, verified**: another dom keeps the parent domain; the partners page requires a grade and a company, hides unpublished grades from non-editors, then appends country and grade. Evidence: `tests/partners-page.test.ts`, 3 tests. |
| `WebsiteCrmPartnerAssign.sitemap_partners` | :200-221 | `buildPartnerSitemapLocations`, `PARTNER_SITEMAP_BASE_DOMAIN` in `lib/partners-page.ts` | **Ported, verified**: /partners plus grade and country locations, matched with Odoo's substring `in`. Gaps: `_read_group` and `_slug`. Evidence: `tests/partners-page.test.ts`, 2 tests. |
| `WebsiteCrmPartnerAssign._get_partners_detail_values` | :223-227 | `computePartnersDetailValues` in `lib/partners-page.ts` | **Ported, verified**: a posted country id overrides current_country. Gap: `exists()`. Evidence: `tests/partners-page.test.ts`, 2 tests. |
| `WebsiteCrmPartnerAssign._get_partners_values` | :229-332 | `resolveCurrentIndustry`, `computeCountryFallback`, `buildPartnerCountryOptions`, `buildCountryGroupsDomain`, `buildGradesDomain` in `lib/partners-page.ts`; `computePartnersDomain`, `buildPartnersUrl`, `buildPartnersUrlArgs`, `buildKeepPartnersUrl`, `buildPartnersPager` in `lib/partners-values.ts`; `PARTNERS_REFERENCES_PER_PAGE`, `PARTNER_SEARCH_FIELDS`, `PARTNERS_SEARCH_ORDER` in `lib/partners-page.ts` | **Partial**: the industry resolution, GeoIP country fallback (Odoo case `test_03_crm_partner_assign_geolocalization`), country options, domain refinements gated by active views, pager URL/args, kept QueryURL keys and pager scope are ported and verified. **Out of scope**: searches, read_group, QueryURL, pager, rendering. Evidence: `tests/partners-page.test.ts`, 9 tests. |
| `WebsiteCrmPartnerAssign.partners` | :334-355 | none | **Out of scope**: route table and rendering; the values come from `_get_partners_values` above. |

## report/crm_partner_report.py

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm.partner.report.assign` fields, `_depends` and `_table_sql` | :9-66 | none | **Gap**: SQL view over res_partner, crm_lead and account.invoice.report; no pure decision to port. |

## static/src

| Odoo method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CRMPartnerAssign.dynamicContent` title and state visibility | crm_partner_assign.js:22-28 | `computeOpportunityTitle`, `computeStateVisibility` in `lib/interaction.ts` | **Ported, verified**: the contact name fills an empty title and the state shows only for the selected country (loose comparison). Evidence: `tests/interaction.test.ts`, 4 tests. |
| Interested form error and guard | crm_partner_assign.js:29-33, :139-146 | `computeInterestedErrorDisplay`, `canConfirmInterestedPartner` in `lib/interaction.ts` | **Ported, verified**: the error style and the comment-and-contacted guard. Evidence: `tests/interaction.test.ts`, 2 tests. |
| `checkAndParseDate` | crm_partner_assign.js:105-112 | `checkAndParseDate` in `lib/interaction.ts` | **Ported, verified**: invalid or pre-1900 dates become false, otherwise the date is serialized. Gaps: locale parsing and serialization (luxon) are caller functions. Evidence: `tests/interaction.test.ts`, 2 tests. |
| `onNextActivityChange` | crm_partner_assign.js:152-162 | `decideNextActivity` in `lib/interaction.ts` | **Partial**: the summary copy and the delay decision are ported and verified. Gap: the luxon `DateTime.now().plus(...)` date math. Evidence: `tests/interaction.test.ts`, 3 tests. |
| `confirmInterestedPartner`, `onDesinterestedPartnerConfirmClick`, `changeOppStage`, `onEditContactClick`, `onCreateOppClick`, `onEditOppClick`, `onOppStageButtonClick` | crm_partner_assign.js:44-101, :117-150 | none (payload shapes) | **Gap**: DOM reads, parseInt, ORM service calls and navigation. The payload field lists and validation are covered by the Python methods above. |
| `WebsiteCRMPartnersPageOption` | website_crm_partner_assign_option.js:10-29 | `hasGoogleMapsApiKey` in `lib/interaction.ts` | **Partial**: the API-key boolean is ported and verified. **Gap**: the OWL component, service and registry. Evidence: `tests/interaction.test.ts`, 1 test. |

## Gaps

- Storage models and fields: `crm.lead` partner fields, `res.partner.grade.partner_weight`, `res.partner.activation`, the `crm.partner.report.assign` SQL view, and the wizard/assignation fields. Only the pure defaults and decisions are ported.
- `search_geo_partner`'s closest-partner SQL fallback (crm_lead.py:195-209) needs the database; a lead with a country but no partner anywhere keeps no assignment here.
- ORM side effects: searches, read_group, writes, sudo, message post/unsubscribe, activity create/write, bus notifications, partner conversion/creation, geocoding, and the partner access checks.
- Controllers and routes: request handling, pagination, rendering, GeoIP lookup, slug resolution, QueryURL and pager objects.
- Mail and templates: the forward email template, its contexts and batch sending.
- Assets and UI: OWL components, DOM interaction, luxon date parsing/arithmetic and the Google Maps service.
- Translations: all strings are the English originals.

## Intentional differences

- Odoo's empty recordset and `False` are `null` (or `false` for the values Odoo writes), and record ids are `bigint`.
- Python dicts, recordsets and command tuples are plain objects, arrays and readonly tuples.
- Domains are returned as data (`[field, operator, value]` leaves with `&`/`|`/`!` operators) instead of being searched by the ORM.
- Random draws are caller inputs; Odoo's global `random` generator is not reproduced.
- The opportunity count walk stops on a repeated chain state; Odoo's parent chain is acyclic so valid data is unaffected.
