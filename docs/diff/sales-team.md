# Sales team addon

## Scope

Odoo 20 `sales_team` addon: `crm.tag`, `crm.team` (sales-team inherited part),
`crm.team.member` and `res.users` sales-team fields, plus the `crm_team_form`
JS controller. Pure behavior is ported into `packages/addon-sales-team`. ORM
wiring, searches, writes, views, assets, controllers and access rules stay
with the caller. Storage is `packages/pkg-db/prisma/models/sales_team.prisma`.

Odoo references are to the pinned `odoo-old` checkout at commit `67611077d3ee`.

## Method mapping

### `crm.tag` (`models/crm_tag.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` | 12 | `computeTagDefaultColor` | **Ported, verified** |

### `crm.team` (`models/crm_team.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` | 16 | `computeTeamDefaultColor` | **Ported, verified** |
| `_get_default_team_id` | 19-82 | `computeDefaultTeamId` | **Partially ported**: heuristic decision given search results and an evaluated domain predicate; ORM search, `filtered_domain`, context and company resolution stay in the caller. |
| `_get_default_favorite_user_ids` | 84 | `computeDefaultFavoriteUserIds` | **Ported, verified** |
| `_constrains_company_members` | 127-138 | `checkTeamCompanyMembers` (also in addon-crm) | **Ported, verified** |
| `_compute_is_membership_multi` | 140-143 | `computeIsMembershipMulti` | **Ported, verified** (config value is an input) |
| `_compute_member_ids` | 145-149 | `computeMemberIds` (addon-crm) | **Ported** in addon-crm; not duplicated here |
| `_compute_member_warning` | 166-184 | `computeTeamMemberWarning` | **Ported, verified** |
| `_search_member_ids` | 186-192 | none | **Out of scope**: search domain |
| `_compute_member_company_ids` | 196-201 | `computeMemberCompanyIds` (addon-crm) | **Ported** in addon-crm |
| `_compute_is_favorite` | 204-205 | `computeIsFavorite` | **Ported, verified** |
| `_inverse_is_favorite` | 208-213 | `computeFavoriteUserIdsAfterToggle` | **Ported, verified** |
| `_compute_dashboard_button_name` | 215-220 | `DEFAULT_DASHBOARD_BUTTON_NAME` | **Ported** (base value) |
| `create` | 226-229 | `computeFavoriteUserIdsWithMembers` | **Partially ported**: favorite addition decision only; DML stays in caller |
| `write` | 231-237 | none | **Out of scope**: DML |
| `_unlink_except_default` | 242-252 | none | **Out of scope**: DML |
| `action_primary_channel_button` | 255-262 | none | **Out of scope**: UI action |
| `_add_members_to_favorites` | 264-266 | `computeFavoriteUserIdsWithMembers` | **Ported, verified** |

### `crm.team.member` (`models/crm_team_member.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_constrains_membership` | 43-77 | `findMembershipDuplicates` / `hasMembershipDuplicates` | **Ported, verified** |
| `_constrains_company_membership` | 79-88 | `checkMemberCompanyMembership` | **Ported, verified** |
| `_compute_user_in_teams_ids` | 90-108 | `computeUserInTeamsIds` | **Ported, verified** |
| `_compute_user_company_ids` | 110-113 | `computeMemberUserCompanyIds` | **Ported, verified** |
| `_compute_is_membership_multi` | 116-119 | `computeMemberIsMembershipMulti` | **Ported, verified** |
| `_compute_member_warning` | 121-153 | `computeMemberWarning` | **Ported, verified** |
| `create` | 154-171 | `computeMembershipsToArchive` | **Partially ported**: synchronization decision only |
| `write` | 173-190 | `computeMembershipsToArchive` | **Partially ported**: synchronization decision only |
| `_synchronize_memberships` | 191-213 | `computeMembershipsToArchive` | **Ported, verified** |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_crm_team_ids` | 20-22 | `computeUserCrmTeamIds` | **Ported, verified** |
| `_search_crm_team_ids` | 24-38 | `planCrmTeamIdsSearch` | **Ported, verified** |
| `_compute_sale_team_id` | 40-46 | `computeSaleTeamId` | **Ported, verified** |
| `action_archive` | 48-50 | `planArchiveUserMemberships` | **Partially ported**: plan only |

### JavaScript (`static/src/js/crm_team_form.js`)

| Odoo 20 function | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `beforeExecuteActionButton` | 23-46 | `canExecuteActivateMultiMembership` | **Ported, verified** |

## Gaps

- `_get_default_team_id` ORM search, `filtered_domain`, context and company resolution stay with caller.
- `_compute_member_warning` (team-level) translated user/team names are caller-provided inputs.
- `crm.team.member._compute_user_in_teams_ids` falls back to `res.users` all-users search in caller.
- Storage-backed behavior (models, tables, controllers, views, assets, access rules) is out of scope.
- `_constrains_company_members` and `_compute_member_ids` / `_compute_member_company_ids` are ported in `addon-crm` and not duplicated.
