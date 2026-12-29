# Website HR recruitment livechat

## Scope

Odoo 20 `website_hr_recruitment_livechat` is a bridge addon with no Python
logic (only `__manifest__.py` and demo data). It depends on
`website_hr_recruitment` and `im_livechat` and ships one demo chatbot
script ("Jobs Bot") plus an `im_livechat.channel.rule` that auto-opens that
chatbot on the `/jobs` page.

This slice ports the pure, DB-free decisions into
`packages/addon-website-hr-recruitment-livechat`: one root entry point,
`packages/addon-website-hr-recruitment-livechat/index.ts`, with `lib/`
private. Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-hr-recruitment-livechat` sits in tier 5, above
`addon-website-hr-recruitment` (tier 4), matching the
`website_hr_recruitment` dependency. The `im_livechat` dependency has no
package in this worktree (no `addon-im-livechat` tier entry), so that
dependency is represented by the source ledger only, not by an import or a
tier edge.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_hr_recruitment_livechat/` unless stated
otherwise). The rule-matching behavior this addon relies on is in
`addons/im_livechat/models/im_livechat_channel.py`.

"Ported" means the pure body is in `addon-website-hr-recruitment-livechat`
and unit-tested; it does not mean the ORM wiring, livechat runtime, GeoIP
routing, website page rendering or chatbot execution is ported.

## Method / data mapping

### `__manifest__.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Addon dependencies `website_hr_recruitment`, `im_livechat` | `__manifest__.py:6-9` | package tier / ledger | **Ported (partial)**: `addon-website-hr-recruitment` is respected by placing the package in tier 5 above tier 4. `im_livechat` has no `addon-im-livechat` package or tier entry in this worktree, so the dependency cannot be expressed as a package/tier edge here; marked **unknown/blocked-by-missing-package** for that edge. Evidence: `.dependency-cruiser.cjs`, package exists as `packages/addon-website-hr-recruitment-livechat`. |
| Demo-only payload (`data/website_hr_recruitment_livechat_chatbot_demo.xml`) | `__manifest__.py:14-16` | `JOBS_BOT_SCRIPT`, `RECRUITMENT_JOBS_LIVECHAT_RULE` | **Ported as typed constants**: the demo script/rule values are transcribed as data (not runtime wiring). Evidence: `tests/livechat.test.ts` verifies identity, counts and key field values. |

### Demo data (`data/website_hr_recruitment_livechat_chatbot_demo.xml`)

| Odoo 20 record | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `chatbot.script` "Jobs Bot" (`title`, `image_1920` path) | demo XML :4-7 | `JOBS_BOT_SCRIPT`, `JOBS_BOT_SCRIPT_XML_ID` | **Ported**: title and image source path transcribed; binary image asset not copied. Evidence: `tests/livechat.test.ts` "matches the source script identity". |
| `im_livechat.channel.rule` on `/jobs$` (auto popup, 2s, Jobs Bot, default channel) | demo XML :9-16 | `RECRUITMENT_JOBS_LIVECHAT_RULE` | **Ported**: `regex_url`, `action`, `auto_popup_timer`, chatbot ref, default `chatbot_enabled_condition` (`always`), empty countries, sequence default (10). Channel xmlid is recorded in source but not modeled as runtime data. Evidence: `tests/livechat.test.ts` "matches the source channel rule values". |
| Chatbot script steps/answers (Sales/Services/R&D flow) | demo XML :18-end | `JOBS_BOT_SCRIPT.steps`, `JOBS_BOT_SCRIPT.answers` | **Ported as data**: 31 steps and 13 answers transcribed (sequence, type, message, triggering answers, redirect job xmlids). Evidence: `tests/livechat.test.ts` checks counts, entry step, department branches, redirect targets and referential integrity. |
| i18n translations (`i18n/*.po`) | `i18n/` | none | **Out of scope**: translations are not ported. |

### `im_livechat` behavior this addon relies on (`addons/im_livechat/models/im_livechat_channel.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `im_livechat.channel.rule.regex_url` / URL matching | `im_livechat_channel.py:649-651,700-703` | `matchesChannelRuleUrl` | **Ported**: `re.search(rule.regex_url or "", url or "")` semantics; empty regex/URL treated as empty string so a no-regex rule matches any URL. Evidence: `tests/livechat.test.ts`. |
| `im_livechat.channel.rule.match_rule` selection | `im_livechat_channel.py:689-734` | `selectMatchingChannelRule` | **Ported**: country-specific rules first, then no-country rules; per-rule URL match, chatbot active/has-steps guard, `chatbot_enabled_condition` vs operator availability, sequence-ordered first match. Evidence: `tests/livechat.test.ts`. |
| `_check_regex_url` constraint | `im_livechat_channel.py:680-687` | none | **Out of scope**: ORM constraint/validation at record write time. |
| `_is_bot_configured`, `_store_channel_rule_fields`, action store/RPC fields | `im_livechat_channel.py:736-741` | none | **Out of scope**: store/RPC/UI wiring. |
| GeoIP country resolution, channel availability, operator assignment | `im_livechat_channel.py` (channel/rule runtime) | `RuleMatchContext` inputs | **Out of scope / caller-owned**: runtime inputs (`countryId`, `hasAvailableOperator`, chatbot lookup) are injected into the pure selector; their computation is not ported. |

## Not ported / unknown

- **No Python business logic exists in this addon**; parity surface is data + the im_livechat rule-matching behavior it configures.
- **`im_livechat` package edge is unknown/blocked-by-missing-package** in this repo: there is no `addon-im-livechat` package/tier. The rule-matching functions are ported from im_livechat source because this addon depends on them, but they are not wired to a real im_livechat package.
- **Livechat runtime not ported**: channel bootstrapping, visitor session creation, chatbot execution engine, operator forwarding, mail thread/discuss integration, website snippet/controller integration, and GeoIP are runtime/UI/DB-coupled.
- **Demo data only**: the XML is `noupdate="1"` demo data; module install/update semantics are out of scope.
- **Redirect link targets** reference `hr.job` xmlids (`hr.job_marketing`, `hr.job_consultant`, `hr.job_developer`) whose website URLs are resolved at Odoo install time; this package keeps the xmlid reference, not the resolved URL.
- **Translations** (`i18n/*.po`, pot) are out of scope.
