# CRM lead behavior

Pure `crm.lead` core computes live in `packages/addon-crm/lib/` and are
exported from `@odoo/addon-crm`. The functions take plain values: no ORM,
recordset, database, cache, translation or DML. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/crm/models/crm_lead.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Allowed companies | `_compute_user_company_ids` (`:263-270`) | `computeUserCompanyIds` in `lib/company.ts` | **Ported**: the lead company alone when set, every company otherwise. Gap: the `res.company` search (and its order) is the caller's. Evidence: `tests/company.test.ts`, 2 tests. |
| Company currency | `_compute_company_currency` (`:272-278`) | `computeCompanyCurrency` in `lib/company.ts` | **Ported**: the lead company's currency, or the current company's when the lead has none. The SQL twin `_compute_sql_company_currency` (`:280-284`) is out of scope. Evidence: `tests/company.test.ts`, 2 tests. |
| Sales team | `_compute_team_id` (`:286-300`) | `computeTeamId` in `lib/team-stage.ts` | **Ported** for the keep-or-replace decision: no user keeps the team; a member or the team leader keeps it; otherwise the default team is assigned (possibly empty). Gap: `crm.team._get_default_team_id` (`odoo-old/addons/sales_team/models/crm_team.py:19-82`) and its searches, context default and `type`-dependent domain are the caller's. Evidence: `tests/team-stage.test.ts`, 6 tests. |
| Company coherency | `_compute_company_id` (`:302-337`) | `computeCompanyId` in `lib/company.ts` | **Ported** for the decision: a coherent proposal is kept, otherwise team company > user company (current company when allowed, else the main company intersected with the context companies) > partner company > none. Gaps: user, team, partner and env companies are caller-supplied ids; the `&` intersection is modelled as the singleton main company. Evidence: `tests/company.test.ts`, 11 tests. |
| Stage | `_compute_stage_id` (`:339-343`) | `computeStageId` in `lib/team-stage.ts` | **Ported** for the decision: a missing stage or one restricted to other teams is replaced, a stage without restriction is kept. Gap: `_stage_find` (`:1001-1025`), its team domain, ordering and limit, is the caller's; the first found id is passed in. Evidence: `tests/team-stage.test.ts`, 6 tests. |
| Assignment date | `_compute_date_open` (`:345-349`) | `computeDateOpen` in `lib/dates.ts` | **Ported**: an assigned lead without a date gets the transaction time, an unassigned one stays empty, a set date is kept. Gap: `env.cr.now()` is caller-supplied. Evidence: `tests/dates.test.ts`, 3 tests. |
| Last stage update | `_compute_date_last_stage_update` (`:351-355`) | `computeDateLastStageUpdate` in `lib/dates.ts` | **Ported**: only an unset value gets the transaction time. Gap: `env.cr.now()` is caller-supplied. Evidence: `tests/dates.test.ts`, 2 tests. |
| Days to assign | `_compute_day_open` (`:357-366`) | `computeDayOpen` in `lib/dates.ts` | **Ported**: whole days between creation and assignment, `create_date` truncated to the second, Python `timedelta.days` (floor) then `abs`. Evidence: `tests/dates.test.ts`, 4 tests. Unknown: the ORM stores the `None` assigned to the other records as `0.0` (Float falsy value); the port returns `null` for "not computed". |
| Days to close | `_compute_day_close` (`:368-377`) | `computeDayClose` in `lib/dates.ts` | **Ported**: same as above without the second truncation. Evidence: `tests/dates.test.ts`, 4 tests. Unknown: same `0.0` storage note. |
| Lead name | `_compute_name` (`:388-392`) | `computeName` in `lib/partner.ts` | **Ported**: an unnamed lead with a named partner becomes `<name>'s opportunity`; otherwise the value is untouched. Gap: the `_()` translation is not ported (the English template is used). Evidence: `tests/partner.test.ts`, 4 tests. |
| Contact name | `_compute_contact_name` (`:394-400`), `_prepare_contact_name_from_partner` (`:666-668`) | `computeContactName` in `lib/partner.ts` | **Ported**: no partner resets it; a company partner contributes nothing; a person partner's name wins; the current value is the fallback. Evidence: `tests/partner.test.ts`, 4 tests. |
| Company name | `_compute_partner_name` (`:402-408`), `_prepare_partner_name_from_partner` (`:670-678`) | `computePartnerName` in `lib/partner.ts` | **Ported**: no partner resets it; parent name, then a company's own name, then the current value. `parent_name` is a non-stored related of `parent_id.name` (`odoo/addons/base/models/res_partner.py:305`), so the source's last elif is collapsed. Evidence: `tests/partner.test.ts`, 5 tests. |
| Job position | `_compute_function` (`:410-415`) | `computeFunction` in `lib/partner.ts` | **Ported**: the partner value wins when the lead is empty or the partner has one, the lead value is kept otherwise. Evidence: `tests/partner.test.ts`, 4 tests. |
| Website | `_compute_website` (`:417-422`) | `computeWebsite` in `lib/partner.ts` | **Ported**: same shape as the job position. Evidence: `tests/partner.test.ts`, 3 tests. |
| Language | `_compute_lang_id` (`:424-438`) | `computeLangId` in `lib/partner.ts` | **Ported** for the per-lead decision: a lead without partner keeps its language; a partner's code is mapped to a `res.lang` id or erases the value. Gap: building the code map (`res.lang._get_data`) is the caller's lookup. Evidence: `tests/partner.test.ts`, 4 tests. |
| Partner address | `_compute_partner_address_values` (`:444-448`), `_prepare_address_values_from_partner` (`:658-664`) | `computePartnerAddressValues` in `lib/partner.ts` | **Ported**: if any partner address field is set, all six are copied; otherwise all lead values are kept. The six fields (`street`, `street2`, `city`, `zip`, `state_id`, `country_id`) map to `street`, `street2`, `city`, `zip`, `stateId`, `countryId`. Evidence: `tests/partner.test.ts`, 4 tests. |
| Email from | `_compute_email_from` (`:450-454`), `_get_partner_email_update` (`:680-697`) | `computeEmailFrom` in `lib/contact.ts` | **Partially ported**: the update decision is ported (partner email set, raw values differ, normalized values differ). Gap: `tools.email_normalize` is not ported; the caller supplies the normalized values or the raw values are compared. The inverse `_inverse_email_from` (`:456-459`) is out of scope (DML). Evidence: `tests/contact.test.ts`, 7 tests. |
| Phone | `_compute_phone` (`:469-473`), `_get_partner_phone_update` (`:699-717`) | `computePhone` in `lib/contact.ts` | **Partially ported**: the update decision is ported. Gap: `_phone_format` (phone_validation) is not ported; the caller supplies the formatted values or the raw values are compared. The inverse `_inverse_phone` (`:475-478`) is out of scope (DML). Evidence: `tests/contact.test.ts`, 6 tests. |
| UI update flags | `_compute_partner_email_update` (`:629-632`), `_compute_partner_phone_update` (`:634-637`) | None | **Out of scope**: not in the ticket; they reuse the same helpers with `force_void=False` for ribbon display. |
| Email domain criterion | `_compute_email_domain_criterion` (`:461-467`) | None | **Out of scope**: an IAP tool over a stored, searched field. |
| Phone and email quality | `_compute_phone_state` (`:480-491`), `_compute_email_state` (`:493-499`) | None | **Out of scope**: phone_validation parsing and stored search fields. |
| Language count | `_compute_lang_active_count` (`:440-442`) | None | **Out of scope**: a count of installed languages. |
| Aggregate partner values | `_prepare_values_from_partner` (`:639-656`) | None | **Gap**: the address/contact/company-name pieces are ported separately; the aggregate feeds conversion writes, which are out of scope. |
| Company SQL | `_compute_sql_company_currency` (`:280-284`) | None | **Out of scope**: SQL expression. |
| Searches and access | `_stage_find` (`:1001-1025`), `_get_default_team_id` (`sales_team`) | None | **Gap**: search domains, ordering and context are ORM behavior; the computes take their first result. |
| Other computes and writes | probability computes (`:501-...`), revenue computes, duplicate detection, assignment cron, conversion, mail/chatter, inverse methods | probability and revenue computes are in `docs/diff/crm-probability.md` and `docs/diff/crm-convert.md` | **Partially covered**: probability and revenue are ported in the probability slice; duplicate detection, the assignment cron, mail/chatter and inverse methods stay out of scope (ORM/DML, searches, chatter in the caller). |

## Unknowns

- No runtime differential against Odoo was run: expected values come from the
  pinned source.
- `tools.email_normalize` and `_phone_format` are not ported. Without caller
  supplied normalized/formatted values, two spellings of the same email or
  phone compare as different and the partner value wins.
- `_get_default_team_id` and `_stage_find` are searches; their results are
  caller inputs, so the heuristics themselves are not verified here.
- Assigning `None` to a Float field stores `0.0` in Odoo; the day computes
  return `null` to mean "not computed".
- Translations are not ported; the lead name uses the English template.
- Multi-record side effects (cache invalidations, other records in the same
  batch) are not modelled; each function decides one record's value.