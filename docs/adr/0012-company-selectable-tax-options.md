# Company-selectable tax options

Odoo addons change tax computation by overriding methods: withholding taxes
filter lines, US taxes keep zero-amount lines, Portugal rounds differently,
several addons change how a base line is prepared. The rewrite has no runtime
method override. Each such behavior becomes a **tax option**: a typed entry in
a catalog inside the tax package.

- A company policy table records which options a company enables.
- Loading a country's localization enables its matching options by default. The
  company can disable them.
- With no option enabled, results equal Odoo's core `account` addon.
- The catalog declares which options exclude each other, and saving a
  conflicting set is rejected.
- The catalog fixes the order in which enabled options apply.
- The interface for choosing options waits for the frontend phase.

Migration is gradual, one ticket per Odoo hook, each with differential tests
against Odoo. Order: priority countries (Vietnam, China, United Kingdom, United
States), then shared hooks (withholding), then other countries.

## Considered options

- **Typed catalog plus per-company policy (selected):** every option is
  testable alone, results are deterministic, and a company sees only what it
  chose.
- **Port every addon override at once, always on:** matches an Odoo database
  with all addons installed, but one company cannot opt out and ordering bugs
  appear together.
- **Plugin or hook registry at runtime:** flexible, but ADR 0006 compiles addons
  in at build time, and open ordering makes results hard to verify.

## Consequences

The catalog is a public contract of the tax package: renaming or removing an
option changes stored company policy. Each option needs a differential test
against an Odoo database with the originating addon installed. Option
interaction beyond declared exclusions is untested until a ticket covers it. The
addon-by-addon list (more than ten addons override computation) is not yet
inventoried per hook.

## Country entry file split

`pkg-tax` starts with country entry files (`vn.ts`, `cn.ts`, `uk.ts`,
`us.ts`) and splits a country into its own `addon-l10n-<cc>` package when a
structural trigger is met (decision from #91):

- the country needs its own schema (sidecar tables the shared tax schema cannot
  hold), or
- a third party ships or owns that country's data, or
- the addon tier order requires the dependency direction (for example a country
  addon that must sit above another addon).

A country file that becomes hard to review is a hint to reconsider, not a
trigger by itself. Every split records which trigger applied.

## DIFF.md entries

- [Tax options](../diff/tax.md#tax-design-adrs-0010-to-0013)
