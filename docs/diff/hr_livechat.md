# HR livechat bridge

## Scope

Odoo 20 `hr_livechat` is a small bridge between HR and Livechat. It depends on
`hr` and `im_livechat` and is `auto_install = True` (it installs when both
are installed). The addon defines no Python models or controllers; it only
extends three livechat search views with a "My Team" filter.

This slice adds the pure behavior in `packages/addon-hr-livechat`: one root
entry point, `packages/addon-hr-livechat/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-hr-livechat` sits in tier 4, above `addon-hr` (tier 2). It also
depends on `im_livechat` (Odoo dependency), but no `addon-im-livechat`
package exists in this repo, so that workspace dependency is not declared in
`package.json` and no im_livechat runtime/model integration is wired here; the
tier placement is conservative (tier 4) to remain compatible with a future
`addon-im-livechat` landing at tier 3 or 4.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_livechat/`).

"Ported" means the pure decision is in `addon-hr-livechat` and unit-tested; it
does not mean the view/XML wiring, ORM domain evaluation or livechat runtime are
ported.

## Method / artifact mapping

### Manifest (`__manifest__.py`)

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `depends = ['hr', 'im_livechat']`, `auto_install = True` | `__manifest__.py` | `isHrLivechatAutoInstallable` | **Ported** as the pure install condition (true only when both `hr` and `im_livechat` are installed). Module installation/runtime is out of scope. |

### `discuss.channel` search view (`views/discuss_channel_views.xml`)

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `filter_my_team` domain `['|', ('channel_member_ids.partner_id.user_ids', '=', uid), ('channel_member_ids.partner_id.employee_ids.parent_id.user_id', '=', uid)]` on `discuss.channel` | `discuss_channel_views.xml` | `myTeamChannelDomain`, `isPartnerInMyTeam` | **Ported**: the exact channel-member-rooted OR domain is reproduced, and the equivalent partner membership predicate is exposed as a pure function. View inheritance/registration and ORM search evaluation are out of scope. |

### `im_livechat.channel.member.history` search view (`views/im_livechat_channel_member_history_views.xml`)

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `my_team` domain `['|', ('partner_id.user_ids', '=', uid), ('partner_id.employee_ids.parent_id.user_id', '=', uid)]` on `im_livechat.channel.member.history` | `im_livechat_channel_member_history_views.xml` | `myTeamPartnerDomain`, `isPartnerInMyTeam` | **Ported**: the exact partner-rooted OR domain is reproduced, and the equivalent partner membership predicate is exposed as a pure function. |

### `im_livechat.report.channel` search view (`views/im_livechat_report_channel_views.xml`)

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `my_team` domain `['|', ('partner_id.user_ids', '=', uid), ('partner_id.employee_ids.parent_id.user_id', '=', uid)]` on `im_livechat.report.channel` | `im_livechat_report_channel_views.xml` | `myTeamPartnerDomain`, `isPartnerInMyTeam` | **Ported**: same partner-rooted domain shape as the member-history view, reproduced by the same pure builder/predicate. |

## Verified versus unknown

**Verified** by `packages/addon-hr-livechat/tests/` (1 file): the "My Team"
predicate matches when the partner is linked to the current user, matches when
the partner is an employee whose manager is the current user, matches when either
branch holds, rejects unrelated partners, rejects a nullish current user, treats
empty relations as non-members, compares mixed number/bigint ids, and rejects a
different manager user; `myTeamPartnerDomain` and `myTeamChannelDomain` return
the exact Odoo OR domain literals (including bigint uid preservation); and the
auto-install condition is true only when both `hr` and `im_livechat` are
installed. Expected values are transcribed from the Odoo XML domains and
manifest; no Odoo Python tests exist for this addon and no differential run
against a live Odoo is included.

**Unknown / unported**: the Odoo view inheritance/registration and search UI, the
actual ORM domain evaluation and `uid` binding, the `discuss.channel`,
`im_livechat.channel.member.history` and `im_livechat.report.channel` models
and their field semantics, access control, translations/i18n, and any livechat
runtime behavior. The `im_livechat` dependency is not present as a workspace
package in this repo, so end-to-end integration with livechat models is not
verifiable here.

## Intentional differences

- Odoo expresses the filter as XML search-view domains evaluated by the ORM; the
  rewrite exposes the same decision as pure functions returning domain literals
  and a boolean predicate, leaving view wiring and ORM evaluation to callers.
- Odoo resolves `uid` from the session; the rewrite takes the current user id
  as an explicit argument (a nullish id matches no one).
- The `im_livechat` workspace dependency is intentionally not declared because
  `addon-im-livechat` does not exist in this repo; the Odoo dependency is
  recorded here and respected by tier placement.

## Evidence

`odoo-old/addons/hr_livechat/__manifest__.py`,
`odoo-old/addons/hr_livechat/views/discuss_channel_views.xml`,
`odoo-old/addons/hr_livechat/views/im_livechat_channel_member_history_views.xml`,
`odoo-old/addons/hr_livechat/views/im_livechat_report_channel_views.xml`, and
the tests under `packages/addon-hr-livechat/tests/`.
