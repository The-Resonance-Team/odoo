# mass_mailing_crm

The pure `mass_mailing_crm` behavior lives in
`packages/addon-mass-mailing-crm/lib/` and is exported from
`@odoo/addon-mass-mailing-crm`. Models, tables, controllers, views, assets
and ORM/DML are not ported; this ledger maps every method to ported, gap or out
of scope. Odoo references are to the pinned `odoo-old` 20.0 checkout at
commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/mass_mailing_crm/models/crm_lead.py` (7 lines),
`addons/mass_mailing_crm/models/mailing_mailing.py` (76 lines),
`addons/mass_mailing_crm/models/utm.py` (8 lines) and
`addons/mass_mailing_crm/static/src/components/lead_generation_dropdown/crm_lead_gen_element.js`.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| crm.lead mailing flag | `_mailing_enabled = True` (`crm_lead.py:6-7`) | `CRM_LEAD_MAILING_ENABLED` | Ported, verified. Evidence: `tests/crm-lead.test.ts`. |
| use_leads compute | `_compute_use_leads` (`mailing_mailing.py:9-10`) | `computeUseLeads` | Ported, verified. Evidence: `tests/use-leads.test.ts`. |
| crm_lead_count compute | `_compute_crm_lead_count` (`mailing_mailing.py:12-19`) | `buildUtmReference`, `computeCrmLeadCount`, `computeCrmLeadCounts` | Ported for the pure grouping lookup; the `_read_group` stays with the caller. Evidence: `tests/crm-lead-count.test.ts`. |
| Lead recall action | `action_create_mailing_template_with_leads` (`mailing_mailing.py:21-36`) | `buildMailingTemplateWithLeadsAction` | Ported, verified. Evidence: `tests/mailing-template.test.ts`. |
| Leads analysis action | `action_redirect_to_leads_and_opportunities` (`mailing_mailing.py:38-55`) | `buildRedirectToLeadsAndOpportunitiesAction` | Ported, verified. Evidence: `tests/redirect.test.ts`. |
| Statistics email values | `_prepare_statistics_email_values` (`mailing_mailing.py:57-75`) | `prepareStatisticsEmailValues` | Ported, verified, including the lead KPI tip. Evidence: `tests/statistics.test.ts`. |
| Lead count formatting | `tools.misc.format_decimalized_number` (`mailing_mailing.py:63`) | `formatDecimalizedNumber` | Ported, verified. Evidence: `tests/format.test.ts`. |
| A/B test winner selection | `ab_testing_winner_selection` (`utm.py:6-8`) | `CRM_LEAD_COUNT_SELECTION` | Ported, verified. Evidence: `tests/utm.test.ts`. |
| Lead generation dropdown patch | `crm_lead_gen_element.js` | `findMailingElement`, `buildMailTemplateContext`, `getMailingElementPatch` | Ported for the pure selection/context decisions; component patching and ORM calls stay with the caller. Evidence: `tests/lead-generation.test.ts`. |

## Gaps

- `MailingMailing._compute_use_leads` reads `self.env.user.has_group('crm.group_use_lead')`; the group lookup stays with the caller.
- `MailingMailing._compute_crm_lead_count` runs `crm.lead._read_group` over the database; only the dict lookup is ported.
- `MailingMailing.action_create_mailing_template_with_leads` resolves `crm.team._get_default_team_id()` and `ir.model._get_id('res.partner')`; those lookups stay with the caller, which passes their results.
- `MailingMailing._prepare_statistics_email_values` checks `self.user_id` and `crm.lead.has_access('read')`; both are caller-supplied booleans. The super call's value shape is assumed by the caller.
- `CrmLead._mailing_enabled` is a model attribute consumed by the mail tracking machinery; only the constant is ported.
- The views (`mailing_mailing_views.xml`), the JS asset registration and the translation files are not ported.
- No Odoo tests exist for this addon, so all cases derive from the source.
