# Mass mailing themes

## Scope

Odoo 20 `mass_mailing_themes` is a data-only addon that registers email
designer theme templates and their image attachments. It has no Python models,
controllers, computes, constraints, or JavaScript behavior, and it ships no
tests. This slice adds the pure declarative metadata in
`packages/addon-mass-mailing-themes`: one root entry point,
`packages/addon-mass-mailing-themes/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mass-mailing-themes` sits in tier 1 (it
imports no addon and no `pkg-*` package).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing_themes/`).

"Ported" means the pure declarative fact is in `addon-mass-mailing-themes` and
unit-tested; it does not mean the QWeb templates, attachments, images,
translations, or the `mass_mailing` designer runtime around them are ported.

## Method mapping

This addon defines no Python methods and no JavaScript functions. The table maps
its declarative source facts to the rewrite entry points.

| Odoo 20 source | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__manifest__.py` module metadata (`name`, `summary`, `version`, `sequence`, `website`, `category`, `depends`, `data`, `auto_install`, `author`, `license`) | `__manifest__.py:3-25` | `MASS_MAILING_THEMES_MANIFEST` | **Ported, verified** by `themes.test.ts` ("matches __manifest__.py declarative metadata"). |
| `views/mass_mailing_themes_templates.xml` theme template ids in source order | `views/mass_mailing_themes_templates.xml:77,241,390,488,659,804,1006,1168,1364,1489,1565,1708,1849,2029` | `MASS_MAILING_THEME_TEMPLATE_IDS`, `MassMailingThemeTemplateId` | **Ported, verified** by `themes.test.ts` ("lists the 14 theme templates in source order", "contains no duplicates"). |
| `views/mass_mailing_themes_templates.xml` designer extension (`email_designer_themes` inheriting `mass_mailing.email_designer_themes`) | `views/mass_mailing_themes_templates.xml:4` | `MASS_MAILING_THEMES_DESIGNER_TEMPLATE_ID`, `MASS_MAILING_THEMES_INHERIT_ID` | **Ported, verified** by `themes.test.ts` ("extends the mass_mailing email designer themes hook"). |
| `data/ir_attachment_data.xml` attachment xml ids in source order | `data/ir_attachment_data.xml:1-71` (8 records) | `MASS_MAILING_THEME_ATTACHMENT_XML_IDS`, `MassMailingThemeAttachmentXmlId` | **Ported, verified** by `themes.test.ts` ("lists the 8 declared attachments in source order"). |

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-themes/tests/themes.test.ts` (4
tests): the manifest metadata equals the `__manifest__.py` values, the 14 theme
template ids are listed in source order with no duplicates, the designer
extension ids match the `inherit_id` declaration, and the 8 attachment xml ids
are listed in source order. Source evidence is the Odoo files named above; no
Odoo Python/JS tests exist for this addon and no differential run against a live
Odoo is included.

**Unknown**: the rendered HTML content and visual output of each theme template,
the image assets referenced by templates/attachments, translation coverage, and
how `mass_mailing` loads and presents these themes at runtime. The manifest's
`depends: ['mass_mailing']` is recorded but no `addon-mass-mailing` package
exists in this repo, so the dependency is not enforced by the package graph.

## Gaps

- **QWeb theme templates** (`views/mass_mailing_themes_templates.xml`,
  14 `theme_*_template` records plus the `email_designer_themes` inherit):
  view-layer markup/CSS/assets. Out of scope for a pure TS port; no pure
  decision to extract.
- **Image attachments** (`data/ir_attachment_data.xml`, 8 records) and static
  image files under `static/src/img/`: binary assets/data records. Out of
  scope.
- **Translations** (`i18n/*.po`): copy/translation data. Out of scope.
- **No Python/JS logic**: `__init__.py` is empty and no models, controllers,
  fields, computes, constraints, or tests exist in the source. There is no
  runtime behavior to port beyond the declarative metadata captured above.
- **Runtime dependency on `mass_mailing`**: the manifest declares
  `depends: ['mass_mailing']`, but `addon-mass-mailing` is not present in
  this repo; the theme registration contract with the mail designer is
  therefore unverified.

## Evidence

`odoo-old/addons/mass_mailing_themes/__manifest__.py`,
`odoo-old/addons/mass_mailing_themes/views/mass_mailing_themes_templates.xml`,
`odoo-old/addons/mass_mailing_themes/data/ir_attachment_data.xml`, and the
tests under `packages/addon-mass-mailing-themes/tests/`.
