# Resource mail

## Scope

Odoo 20 `resource_mail` is a small bridge between `resource` and `mail`: it
lets the mail avatar widgets and the avatar card show `resource.resource`
records, adds the resource type and color to the many2many widget, and
describes the resource fields the widgets read.

The rewrite's storage already exists
(`packages/pkg-db/prisma/models/resource/resource.prisma`): the
`ResourceResource` table with `resource_type`, `user_id` and `color`. Storage
is not behavior. This slice adds the pure behavior in
`packages/addon-resource-mail`: one root entry point,
`packages/addon-resource-mail/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-resource-mail` sits in tier 3, above `addon-resource` (tier 1) and
`addon-mail` (tier 2), matching the addon's `depends ['resource', 'mail']`.
Nothing is imported across packages yet: the port takes plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/resource_mail/...` unless stated otherwise). The
`resource_type` Selection itself is defined by
`addons/resource/models/resource_resource.py:48-52`; `resource_mail` only
re-declares it for the widget's related fields.

"Ported" means the pure body is in `addon-resource-mail` and unit-tested; it
does not mean the Owl components, registry, store or ORM wiring are ported.

## Method mapping

### `resource.resource` (`models/resource_resource.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_store_avatar_card_fields` | `11-13` | `extendAvatarCardFields` (`lib/avatar-card.ts`) | **Ported, verified**: the base field list is kept and `user_id` (a to-one entry with the same store method), `name` and `resource_type` are appended. The mock server patch (`static/tests/mock_server/mock_models/resource_resource.js`) repeats the same three entries. Mutating the `Store.FieldList` is the caller's. |
| web client record model | `static/src/core/common/resource_resource_model.js:3-15` | `RESOURCE_MODEL`, `RESOURCE_USER_MODEL`, `RESOURCE_TYPE_DEFAULT`, `RESOURCE_TYPE_SELECTION`, `ResourceResourceRecord` | **Partially ported**: the model name, the `resource_type` default `"user"` and selection, and the `user_id` comodel are plain values, verified. The `Record` base, field descriptors and `register()` are framework plumbing and not ported. |
| store type declarations | `static/src/core/common/@types/models.d.ts:1-14` | `ResourceResourceRecord` | **Ported as a type**: the fields the widget reads (`id`, `name`, `resource_type`, `user_id`). The `Store`/`Models` interface augmentation is TypeScript declaration merging, not behavior. |

### `WebclientController` (`controllers/webclient.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_supported_avatar_card_models` | `7-9` | `computeAvatarCardModels` (`lib/avatar-card.ts`) | **Ported, verified**: the base list is kept and `"resource.resource"` appended. The endpoint, request/env, access checks and the record search stay with the caller. |

### `avatar_card_patch.js` (`static/src/core/web/avatar_card/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `allowedModels` | `5-7` | `computeAvatarCardModels` | **Ported, verified**: same decision as the controller method, on the same base list. |
| `displayAvatar` | `12-17` | `computeAvatarCardDisplayAvatar` | **Ported, verified**: a resource has an avatar unless it is material (a human resource without a user still has one); other models keep the mail value. Odoo tests: material resource opens no card, human resource does. |
| `name` | `19-21` | `computeAvatarCardName` | **Ported, verified**: the resource name wins, empty or missing falls back to the mail name. |
| `resource` | `22-27` | none | **Out of scope**: store lookup (`this.store["resource.resource"].get`). The record is a caller input to the ported helpers. |
| `user` | `29-34` | `computeAvatarCardUser` | **Ported, verified**: for the resource model the resource's user (undefined when it has none, so no "Send message" button), else the mail user. |

### `many2many_avatar_resource_field.js` (`static/src/views/fields/many2many_avatar_resource/`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ResourceTag` props | `19-31` | `ResourceTagProps`, `ResourceTagData` | **Ported as types**: the props the tag reads (`color`, `imageUrl`, `type`, plus mail's `text`/`tooltip`/callbacks). The `Component` and `useProps` validator are not ported. |
| `specification` | `49-55` | `computeMany2ManySpecification` | **Ported, verified**: the base specification is kept and `resource_type` and `color` descriptors added. |
| `displayAvatarCard` | `57-59` | `computeDisplayAvatarCard` | **Ported, verified**: only a large-screen human resource opens the card; material resources and other relations do not. Odoo tests: clicking the material icon opens no popover. |
| `getTagProps` | `61-70` | `computeTagProps`, `computeAvatarImageUrl` | **Ported, verified**: the mail props are kept; `color` and `type` come from the record, and `imageUrl` is the resource `avatar_128` for a human resource and undefined (key present) for a material one. Odoo tests: both human resources show their avatar URL, the material one shows the build icon. |
| `relatedFields` | `74-91` | `computeResourceRelatedFields` | **Ported, verified**: the mail related fields are kept, then `resource_type` (selection with Human/Material) and `color` (integer) are appended. |
| `placeholder` | `114-116` | `SEARCH_RESOURCES_PLACEHOLDER` | **Ported**: the English string is a constant; the caller translates it. |
| field registrations | `99, 107, 123-124` | `MANY2MANY_AVATAR_RESOURCE_WIDGETS` | **Ported as data**: the four widget names. The live registry and components are not ported. |
| template decisions | `many2many_avatar_resource_field.xml:5-25` | `computeResourceDisplayKind` | **Ported**: material renders the build icon, human the avatar tag, unset nothing. QWeb templates and `o_colorlist_item_color_*` classes stay with the caller. |

### `many2one_avatar_resource_field.js` and `kanban_many2one_avatar_resource_field.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `m2oProps` | `many2one_avatar_resource_field.js:16-23`, `kanban_many2one_avatar_resource_field.js:15-22` | `computeMany2OneProps`, `computeMany2OneSpecification` | **Ported, verified**: the props (from `computeM2OProps`) are kept and `resource_type` is added to their specification; an existing specification is merged. |
| `additionalClasses` | `many2one_avatar_resource_field.js:29`, `kanban_many2one_avatar_resource_field.js:28` | `RESOURCE_ADDITIONAL_CLASSES` | **Ported as data**: `["o_field_many2one_avatar"]`. |
| `extractProps.canOpen` | `many2one_avatar_resource_field.js:30-37` | `computeCanOpen` | **Ported, verified**: when `no_open` is present its negation wins, else a form view can open. |
| `fieldDependencies` | `many2one_avatar_resource_field.js:38-42`, `kanban_many2one_avatar_resource_field.js:29-33` | `RESOURCE_FIELD_DEPENDENCIES` | **Ported as data**: `display_name` (char) then `resource_type` (selection). |
| field registrations | `many2one_avatar_resource_field.js:45`, `kanban_many2one_avatar_resource_field.js:36-38` | `MANY2ONE_AVATAR_RESOURCE_WIDGETS` | **Ported as data**: `many2one_avatar_resource` and `card.many2one_avatar_resource`. |
| template decisions | `many2one_avatar_resource_field.xml:9-19`, `kanban_many2one_avatar_resource_field.xml:9-19` | `computeResourceDisplayKind` | **Ported**: material renders the build icon, human the avatar, unset nothing. QWeb templates stay with the caller. |

## Gaps

- **Store and controller pipeline**: the `avatar_card` store handler, the
  request/env search with `active_test` and allowed companies, access checks,
  and the `Store.FieldList` mutation itself (`controllers/webclient.py`,
  `models/resource_resource.py`).
- **Web client components**: `AvatarCard` and its popover, the store record
  model and its registration, the field widget classes and mixins, hooks
  (`useService`, `usePopover`), templates, SCSS and asset bundles
  (`static/src/**`).
- **Registries and translations**: the live `registry.category("fields")`
  entries and `_t` translation of labels and the placeholder are caller
  concerns; the port exports the names and English strings.
- **Mock server and test helpers**: `static/tests/mock_server/**` and
  `resource_mail_test_helpers.js` are test infrastructure.
- **Manifest and assets**: `__manifest__.py` declares the dependencies and
  asset bundles; the tier order in `.dependency-cruiser.cjs` represents the
  dependencies, the assets stay with the web app.

## Verified versus unknown

**Verified** by `packages/addon-resource-mail/tests/` (26 tests across three
files): the resource type selection, labels, default and display decision; the
avatar card supported models, field list extension, avatar/name/user
decisions; the many2many specification, related fields, card-opening
decision, tag image and props, placeholder and widget names; the many2one
specification merge, props, field dependencies, additional classes, `canOpen`
decision and widget names. Expected values are transcribed from the Odoo
source; the avatar, popover and send-message cases also follow the Odoo tests
`static/tests/many2many_avatar_resource.test.js` and
`static/tests/many2one_avatar_resource.test.js`. No differential run against a
live Odoo is included in this slice.

**Unknown**: Owl reactivity and getter evaluation order, the actual store
lookups, the avatar card endpoint and image serving, field registry and widget
rendering in form/list/kanban views, the quick-assign popover, translations,
access rules, asset bundling and the mock server behavior.

Evidence: `odoo-old/addons/resource_mail/models/resource_resource.py`,
`controllers/webclient.py`, `static/src/**` and `static/tests/**`;
`odoo-old/addons/resource/models/resource_resource.py:48-52`;
`odoo-old/addons/mail/static/src/core/web/avatar_card/avatar_card.js` and
`odoo-old/addons/mail/static/src/views/web/fields/many2many_avatar_user_field/many2many_avatar_user_field.js`;
the resource schema in `packages/pkg-db/prisma/models/resource/resource.prisma`;
and the tests under `packages/addon-resource-mail/tests/`.

## Intentional differences

- Owl getters become functions taking plain values (the resource, the record
  data, the base props and the super decision); components, records and store
  objects stay with the caller.
- Selection labels and the placeholder are Odoo's English source strings, not
  translations.
- `AvatarCardFieldEntry` models a `Store.FieldList` entry as data (a plain
  field or a to-one relation with a fields method) instead of the mutable
  `UserList`.
- Widget names are literal tuples, not a live registry.
- `computeCanOpen` takes the `options` object and tests `'no_open' in options`,
  mirroring Odoo's presence test rather than truthiness.