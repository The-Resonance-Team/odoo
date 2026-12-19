# Board

## Scope

Odoo 20 `board` is the dashboard addon. `board.board` is an abstract model
that serves the dashboard form view, preprocesses its arch and stores a
per-user custom view. The web client parses that arch into columns of actions,
renders each action as a sub-view, and lets the user move, fold, remove and add
actions; the controller inserts a chosen action into the arch.

This slice adds the pure behavior in `packages/addon-board`: one root entry
point, `packages/addon-board/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-board` sits in tier 1 and imports no addon. Odoo's `board` manifest
depends on `spreadsheet_dashboard`, which is not ported, but the board logic
itself is standalone.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/board/` unless stated otherwise). Line numbers are
that checkout's. The web-client modules the board code calls live under
`apps/web/web/` in this repository and are cited where their behavior is part
of a port.

"Ported" means the pure body is in `addon-board` and unit-tested; it does not
mean the ORM wiring, RPC, components, views, assets or DML around it are
ported.

## Method mapping

### `board.board` (`models/board.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `id` field | `16` | none | **Out of scope**: schema. |
| `create` | `18-20` | none | **Out of scope**: ORM create that returns `self`; it has no behavior of its own. |
| `get_view` | `22-36` | none | **Out of scope**: the `super()` call and the `ir.ui.view.custom` search are ORM; the `_arch_preprocessing` call it makes is ported below. |
| `_arch_preprocessing` | `38-54` | `preprocessBoardArch` | **Ported**: sets `js_class="board"` on the root (replacing any existing value) and recursively removes `action` children with a non-empty `invisible` attribute. Python truthiness is kept, so `invisible=""` keeps the action. Odoo serializes with lxml `pretty_print`; the port serializes compactly, which changes whitespace only. |

### `BoardArchParser` (`static/src/board_view.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `parse` | `6-55` | `parseBoardArch` | **Ported**: the form title, the board layout (`style` or `2-1`) and its column count, the empty flag, three seeded columns, and each action's sequential id, title, `parseInt(name, 10)` id, view mode, raw context and `Boolean(parseInt(fold, 10))`. A `domain` attribute is parsed once and the original text is kept for re-serialization. Odoo throws a `TypeError` for an action outside the seeded columns; the port raises `BoardError('invalid-arch')`. |
| `boardView.props` | `62-71` | `parseBoardArch` | **Partially ported**: the parse call is the entry point; the registry, controller and generic view props are out of scope. |

### Board controller (`static/src/board_controller.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` sortable | `26-53` | none | **Out of scope**: Owl component, services and drag-and-drop wiring. The drop indices it computes feed `moveBoardAction`. |
| `moveAction` | `55-76` | `moveBoardAction` | **Ported**: cross-column splice and the in-column branch that inserts at `to + 1` before removing the source. Odoo mutates the board in place; the port returns a new board. |
| `selectLayout` | `78-100` | `selectBoardLayout` | **Ported** for the layout change: when the new layout has fewer columns, the actions of every hidden trailing column are appended to the last visible column in column order, then `layout` and `colNumber` are set. The save RPC and chart re-render are out of scope. Odoo test: `board.test.js` "Correctly soft switch to '1' layout on small screen". |
| `closeAction` | `102-112` | `removeBoardAction` | **Ported** for the confirmed removal; the confirmation dialog is out of scope. Odoo removes by `indexOf`, the port takes the index; `splice` semantics for a negative index are kept. |
| `toggleAction` | `114-119` | `toggleBoardAction` | **Ported**: flips `isFolded`; saving is the caller's. |
| `saveBoard` | `121-133` | `serializeBoardArch` | **Ported** for building the arch: the `board.arch` template output with the layout on `<board>`. The `/web/view/edit_custom` RPC and cache clear are out of scope. |
| `board.arch` template | `board_controller.xml:70-86` | `serializeBoardArch` | **Ported**: form title, board layout, every column, and action `name`, `string`, `view_mode`, `context`, `domain` (the original text) and `fold` (`1`/`0`). Null attributes are omitted as the template's `t-att-` does. |

### `BoardAction` (`static/src/board_action.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` | `18-70` | `buildBoardActionView` | **Ported** for the props decision: a missing loaded action is invalid; the view mode defaults to the action's first view; the form and search views are selected; the context is merged with the user language (which wins); a string `group_by` is wrapped in a list; a domain is passed through; a list view loses its selectors. The RPC, static cache and component lifecycle are out of scope. |
| `selectRecord` | `71-81` | `buildBoardRecordAction` | **Ported** for the action shape (window action, form view, record id); the action service and new-window handling are out of scope. |

### `AddToBoard` (`static/src/add_to_board/add_to_board.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `addToBoard` | `40-74` | `buildBoardContextToSave` | **Ported** for `contextToSave`: global context without `search_default_` entries, then the search context, `orderedBy`, `group_by` and `dashboard_merge_domains_contexts: false`. The RPC, cache trigger and notifications are out of scope. |
| `addToBoardItem.groupNumber` / sequence | `91-100` | `ADD_TO_BOARD_MENU` | **Ported** constants (`10`/`10`). |
| `addToBoardItem.isDisplayed` | `94-97` | `isAddToBoardDisplayed` | **Ported**: a window action with an id, never in a form view. |

### Board controller endpoint (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `add_to_dashboard` | `12-44` | `canAddActionToDashboard`, `addActionToBoardArch` | **Ported** for the guard (the action is the dashboard form view and an action id is given) and the pure XML part: with a `board/column` present, remove `allowed_company_ids` from the context, build the `action` element (`name`, `string`, `view_mode`, Python repr of the context and domain), insert it at index 0 and serialize. Returns null where Odoo returns False. The xmlid lookup, `get_view` and `ir.ui.view.custom` create are out of scope. |

### Views, security, assets and manifest

| Odoo 20 item | Status |
| --- | --- |
| `views/board_views.xml` | **Out of scope**: data records for the default dashboard view and action. |
| `security/ir.access.csv` | **Out of scope**: access rules. |
| `static/src/**` components, templates and SCSS | **Out of scope**: the UI; only the pure decisions above are ported. |
| `__manifest__.py` | **Out of scope**: module metadata. |

## Gaps

- **Domain evaluation**: `parseBoardDomain` ports `new Domain(domain).toList()` only
  for literal Python values (lists, tuples, strings, numbers, booleans, None)
  plus the implicit-AND normalization. Names, builtins (`uid`,
  `context_today`, ...), calls, dicts and operators are not evaluated. Names
  raise the same `Name '...' is not defined` message as the empty evaluation
  context; a domain written from the UI is already an evaluated list, so the
  literal subset covers what the controller saves.
- **Context evaluation**: the action `context` attribute is a Python
  expression string evaluated by `makeContext` in Odoo. `buildBoardActionView`
  takes it already evaluated; the py_js boundary is not ported.
- **Number repr**: after JSON, a JavaScript number cannot tell Python's int
  `1` from float `1.0`; `pythonRepr` prints both as `1` where Python prints
  `1.0` for the float.
- **Serialization formatting**: lxml and XMLSerializer pretty-print; the port
  writes compact XML. The tree is the same.

## Intentional differences

- Board mutations are pure: they return a new `BoardArch` and never mutate
  the input, where Odoo mutates its reactive board.
- Errors are a `BoardError` with a stable code (`invalid-arch`,
  `invalid-domain`); Odoo surfaces `TypeError` or `EvaluationError`.
- `removeBoardAction` takes the action index instead of an action object;
  the `Array.splice` behavior for a negative index is preserved.
- `addActionToBoardArch` copies the context without
  `allowed_company_ids`; Odoo pops it from the caller's dict.

## Verified versus unknown

**Verified** by `packages/addon-board/tests/` (52 tests across five files): the
arch parse of title, layout, seeded columns, action grouping and attributes,
fold variants, literal domains with normalization, the original domain text,
the layout and action mutations including the Odoo mobile layout test case,
the add-to-board context and menu visibility, the board action view props, the
arch round trip, invisible action removal, and the add-to-dashboard insertion
with Python reprs. Expected values are transcribed from the Odoo source and
the named Odoo tests.

**Unknown**: no differential run against a live Odoo is included. The drag and
drop index computation from the sortable callback, py_js evaluation of
non-literal domains and contexts, Owl `t-att-` rendering of exotic attribute
values, translations, and the real DOM/lxml serialization of unusual node
types are not verified.

## Evidence

`odoo-old/addons/board/models/board.py`, `controllers/main.py`,
`static/src/board_view.js`, `board_controller.js`, `board_action.js`,
`add_to_board/add_to_board.js`, `board_controller.xml`,
`static/tests/board.test.js`, `static/tests/add_to_dashboard.test.js`,
`apps/web/web/core/domain.js`, `apps/web/web/core/py_js/`, and the tests
under `packages/addon-board/tests/`.
