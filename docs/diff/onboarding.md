# Onboarding

## Scope

Odoo 20 `onboarding` (pinned ref `67611077d3ee`) provides onboarding/progress tracker models and panel state.

## Ported (behavior)

- Progress states (`not_done`, `just_done`, `done`).
- `_compute_onboarding_state` decision: done only when completed-step count equals onboarding step count.
- Progress-step transitions: consolidate `just_done -> done`, set `not_done -> just_done`.
- `_get_and_update_onboarding_state` panel result shape: per-step states, `closed` when closed, `just_done` when onboarding done but some steps were just done, otherwise `done` when already done.

## Unported / unknown

- ORM persistence, company-context filtering/creation of progress records, action dispatch (panel open/close XMLID methods), qweb panel rendering, translations, and access/security.
- Full per-company refresh/unlink behavior (`action_refresh_progress_ids`, `_create_progress`) is not executed against DB here; only state decisions are ported. Differential parity vs live Odoo is **unknown**.
