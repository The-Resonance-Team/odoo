# HR recruitment master data

## Scope

Odoo 20 `hr.recruitment.stage`, `hr.applicant.refuse.reason`,
`hr.applicant.category`, `hr.recruitment.degree` and
`hr.recruitment.source` provide recruitment master data: stage ordering,
default context and the hired-stage warning; refuse-reason template links;
category color and name uniqueness; degree score range and name uniqueness;
and source alias domain, name and defaults.

The rewrite's storage already exists
(`packages/pkg-db/prisma/models/hr_recruitment/hr_recruitment.prisma`).
Storage is not behavior. This slice adds the pure behavior in
`packages/addon-hr-recruitment`: one root entry point,
`packages/addon-hr-recruitment/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-recruitment` sits in tier 3, above
`addon-hr` and `addon-mail` (tier 2) and `addon-base`/`addon-uom`/
`addon-resource` (tier 1), so a lower tier never imports it.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_recruitment/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-hr-recruitment` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `hr.recruitment.stage` (`hr_recruitment_stage.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = 'sequence'` | `:10` | `compareStageSequence` | **Ported** as a comparator: ascending sequence with NULL last (PostgreSQL ASC), ties keep the caller's order. Verified with the default stage data order (`data/hr_recruitment_data.xml:48-74`: New, Qualification, First Interview, Second Interview, Contract Proposal, Contract Signed). |
| `sequence` default | `:13-14` | `STAGE_DEFAULT_SEQUENCE` | **Ported** as a constant (10). |
| `rotting_threshold_days` default | `:27-28` | `STAGE_DEFAULT_ROTTING_THRESHOLD_DAYS` | **Ported** as a constant (0 disables rotting). |
| `company_id` domain | `:30-33` | none | **Out of scope**: ORM domain over `env.companies`. |
| `default_get` | `:35-41` | `getStageDefaultContext` | **Ported**, verified for a default job context, the mono context and no job context. The rest of the context stays in the caller. |
| `_compute_is_warning_visible` | `:43-51` | `computeIsWarningVisible` | **Ported**, verified for a hired stage that stops being hired with applicants, without applicants, still hired and never hired. The `_read_group` counts are inputs. No Odoo test covers this compute; expected values are transcribed from the source. |

### `hr.applicant.refuse.reason` (`hr_applicant_refuse_reason.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = 'sequence'` | `:10` | none | **Gap**: ordering is left to the caller; no comparator is exported for this model. |
| `sequence` default, `active` default | `:12`, `:15` | `REFUSE_REASON_DEFAULT_SEQUENCE`, `REFUSE_REASON_DEFAULT_ACTIVE` | **Ported** as constants (10, true). |
| `template_id` domain | `:14` | `getRefuseReasonTemplateDomain` | **Ported**: the template must target `hr.applicant`. |
| wizard `_compute_template_id` (template link) | `wizard/applicant_refuse_reason.py:92-98` | `resolveRefuseReasonTemplate` | **Ported** as a pure link decision: an active template is linked, an archived one is dropped. Verified with `test_default_template_applicant_refuse_reason_when_archived` (`tests/test_recruitment.py:631-658`). |

### `hr.applicant.category` (`hr_applicant_category.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` (`color` default) | `:13-14`, `:17` | `computeCategoryDefaultColor` | **Ported**, with the random draw as an input; the range is `randint(1, 11)`, 11 values. |
| `_name_uniq` | `:19-22` | `checkCategoryNameUnique` | **Ported**, verified for a duplicate and a new name. |
| category counts | none | none | **Not applicable**: Odoo 20 has no count compute on this model; the only numeric behavior is the 11-value color draw. The tag link case is `test_tags_are_added_to_talent` (`tests/test_recruitment_talent_pools.py:196-217`). |

### `hr.recruitment.degree` (`hr_recruitment_degree.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `score` default, `sequence` default | `:11-12` | `DEGREE_DEFAULT_SCORE`, `DEGREE_DEFAULT_SEQUENCE` | **Ported** as constants (0, 1). |
| `_name_uniq` | `:14-17` | `checkDegreeNameUnique` | **Ported**, verified for a duplicate and a new name. |
| `_score_range` | `:18-21` | `checkDegreeScore` | **Ported**, verified for 0, 0.5, 1, a negative ratio, above 1 and NaN (PostgreSQL also rejects NaN). |

### `hr.recruitment.source` (`hr_recruitment_source.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `email` related field | `:12` | none | **Out of scope**: mail alias display name. |
| `_compute_has_domain` | `:21-27` | `computeHasDomain` | **Ported**, verified for an alias with and without a domain, the job company domain, the current company fallback and no domain. |
| `create_alias` alias defaults | `:33-39` | `getSourceAliasDefaults` | **Ported** as a plain object: job, campaign, medium and source ids. |
| `create_alias` alias domain | `:40` | `computeAliasDomainId` | **Ported**: the job company domain wins, else the current company's. |
| `create_alias` alias name | `:42` | `computeSourceAliasName` | **Ported**: `job.alias_name or job.name` plus the source name. Verified against `test_create_and_get_alias_for_source` (`tests/test_recruitment.py:617-629`); mail alias sanitation stays in the caller. |
| `create_alias` UTM references | `:16`, `:18-19`, `:30-31` | none | **Gap**: the UTM source/medium/campaign relations have no rewrite addon in this slice. |
| `create_alias` mail alias create, access check | `:41-49` | none | **Out of scope**: mail alias DML, `sudo`, `check_access`. |
| `create_and_get_alias` | `:51-54` | none | **Out of scope**: DML and email. |
| `unlink` | `:56-61` | none | **Out of scope**: DML. |

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment/tests/` (36 tests across five
files): stage default context, warning visibility, sequence ordering and
defaults; refuse reason template domain, active link and defaults; category
color draw and name uniqueness; degree score range, name uniqueness and
defaults; source has-domain, alias name, alias defaults and alias domain.
Expected values are transcribed from the Odoo source; the refuse-reason and
source alias cases also follow the cited Odoo tests. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, translations
(the `name` columns are jsonb in the rewrite), SQL constraints and unique
indexes, mail alias creation and sanitation, UTM relations, access rules,
views and DML.

Evidence: `odoo-old/addons/hr_recruitment/models/{hr_recruitment_stage,
hr_applicant_refuse_reason,hr_applicant_category,hr_recruitment_degree,
hr_recruitment_source}.py`, `odoo-old/addons/hr_recruitment/wizard/
applicant_refuse_reason.py`, `odoo-old/addons/hr_recruitment/tests/
{test_recruitment,test_recruitment_talent_pools}.py`, the HR recruitment
schema in `packages/pkg-db/prisma/models/hr_recruitment/hr_recruitment.prisma`
and the tests under `packages/addon-hr-recruitment/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return a short message or `null` instead of raising
  `ValidationError`; the port's messages are the Odoo constraint messages.
- `_read_group` results and the random source are inputs, not ORM or
  `random` calls.
- `resolveRefuseReasonTemplate` returns the template id or `null` instead of
  assigning a record.
- `has_domain` is declared as a Char but `_compute_has_domain` assigns a
  boolean; the port returns that boolean. What Odoo stores for it is unknown.