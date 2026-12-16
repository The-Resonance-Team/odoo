# Sale SMS

## Scope

Odoo 20 `sale_sms` (Sale - SMS) has no Python model code at the pin. Its tree
is `__init__.py` (the license header only), `__manifest__.py`, `i18n/` and
`security/ir.access.csv`: the addon only grants sales managers access to SMS
templates and restricts their writes to templates of `sale.order` and
`res.partner`. There is no method, field or compute to port.

This slice still creates `packages/addon-sale-sms` with one root entry point,
`packages/addon-sale-sms/index.ts`, which exports nothing, and a test that
imports it and pins the empty surface. The tier order is declared in
`.dependency-cruiser.cjs`: `addon-sale-sms` sits in tier 5, above
`addon-sale` (tier 4) and `addon-sms` (tier 4), matching the `sale_sms`
manifest dependencies (`sale`, `sms`). There is no import, so no workspace
dependency is declared.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_sms/`).

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__.py` | `1-2` | none | **Out of scope**: no code, the license header only. |
| manifest | `__manifest__.py:3-15` | none | **Out of scope**: `depends ['sale', 'sms']`, `auto_install True`, no data beyond the access file. The tier order represents it. |
| Sale manager read access on `sms.template` | `security/ir.access.csv:2` | none | **Out of scope**: access rules are handled by the rewrite's authorization layer, not by a pure port (ADR 0016; `docs/diff/approved-targets.md`). |
| Sale manager CUD rule on `sale.order`/`res.partner` templates | `security/ir.access.csv:3` | none | **Out of scope**, as above: an `ir.rule` domain forced on `sms.template`. |
| translations | `i18n/` | none | **Out of scope**: i18n. |

The addon was added with exactly this content (`[ADD] sale_sms` in the Odoo
history) and never had a `models/` directory at any commit reachable in the
pinned checkout.

## Verified versus unknown

**Verified** by `packages/addon-sale-sms/tests/` (1 test in one file): the
entry point exports nothing.

**Unknown**:

- The effective access behavior of the two `ir.access` rows in Odoo,
  including record-rule evaluation for other groups. The rewrite's
  authorization layer owns it; no capability is defined for SMS templates
  yet.

## Intentional differences

- An empty entry point instead of an absent package: the package exists so
  the addon tier order and the ledger can name it, and the test keeps the
  surface empty.

## Evidence

- `odoo-old/addons/sale_sms/__init__.py`, `__manifest__.py`,
  `security/ir.access.csv`
- `packages/addon-sale-sms/tests/surface.test.ts`
