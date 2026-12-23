# Web controller paths

Source: `odoo-old/addons/web/controllers/dataset.py` (`call_kw`, `call_button`),
`odoo-old/addons/web/controllers/action.py` (`load`, `run`, `load_breadcrumbs`),
`odoo-old/addons/web/controllers/utils.py` (`clean_action`) and
`odoo-old/odoo/addons/base/models/ir_actions.py` (`_get_action_dict`, `ir.actions.server.run`).
The copied client in `apps/web/web` is the reference consumer; the API entry points are in
`apps/api/src/web`.

## Method mapping

| Odoo 20 | Rewrite entry point | Status |
| --- | --- | --- |
| `POST /web/dataset/call_kw`, `/web/dataset/call_kw/<path>` | `WebController.callKw`/`callKwUrl` -> `WebService.callKw` -> `callModel` | Implemented (existing) |
| `POST /web/dataset/call_button`, `/web/dataset/call_button/<path>` | `WebController.callButton`/`callButtonUrl` -> `WebService.callButton` -> `callKw` | Implemented: the call_kw dispatch, method result returned as-is |
| `POST /web/action/load` | `WebController.loadAction` -> `WebService.loadAction` -> `loadAction`/`findAction` | Implemented for the int, xmlid and path `action_id` forms; a missing action is a 404 |
| `POST /web/action/load_breadcrumbs` | `WebController.loadBreadcrumbs` -> `WebService.loadBreadcrumbs` -> `loadBreadcrumbs` | Implemented except the server-action branches (Gaps) |
| `POST /web/action/run` | `WebController.runAction` -> `WebService.runAction` | Gap: answers Odoo's `False` for an action that yields no action dict |

## call_button

Odoo's `call_button` calls `call_kw`, then `clean_action` on a returned dict whose `type`
is non-empty, else `False`. The rewrite returns the method result unchanged: the copied
client (`action_plugin.js`, `doActionButton`) accepts an action dict or any falsy result
(it turns the latter into `ir.actions.act_window_close`). `clean_action` fills missing
views and strips non-readable fields; the action dicts the rewrite serves are already in
the client shape produced by `action/load`. Intentional difference: a method that returns
a truthy non-dict value reaches the client unchanged where Odoo answers `False`; the
client's own type check handles it.

## load_breadcrumbs

Ported decisions (`action_plugin.js` `_loadBreadcrumbs` reads one answer per entry):
- Each entry loads through the same `loadAction` as `/web/action/load` (int, xmlid or path).
- A client action followed by an entry with the same action answers
  `{error: "Client actions don't have multi-record views"}`.
- With a `resId`: `new` answers `{display_name: "New"}`; an action with `res_model`
  answers the record's `display_name`; otherwise the action name.
- Without a `resId`: a non-client action with `res_model` answers its name only when it
  has a view that is not `form` or `search`, else `null`; client actions and actions
  without `res_model` answer their name.
- A plain `{model, resId}` entry reads the record's display name; `{model}` without a
  record is Odoo's `BadRequest`, as is an entry with neither action nor model.
- A missing action answers `{error: "No action <id>"}`; a missing record answers
  `{error: "Record does not exist or has been deleted."}`.

Gaps:
- Server actions are never run (`ir.actions.server` has no runner in the rewrite). One
  without a path keeps Odoo's `{error: "A server action must have a path to be restored"}`;
  one with a path answers `{error: "Server actions are not run by the rewrite"}` where
  Odoo would run it and continue with its result.
- `check_access('read')` on the action's model is not ported: the web dispatcher is public
  and record rules are Unknown in [web-bootstrap](web-bootstrap.md).
- The display name of a record is read through the exposed model surface; a model, or a
  `display_name` field, that the surface does not expose answers an error entry where
  Odoo computes the display name.

## action/load

`findAction` already handles the three Odoo forms: a numeric id, an xmlid resolved through
`ExternalIdentifier` (only when it points at an `ir.actions.*` model), and a path string
matched against `Action.path`. A missing id, xmlid or path is a 404, Odoo's
`MissingActionError`. The loaded dict now includes the stored `path` when set, for every
action type, which `load_breadcrumbs` reads for its server-action branch.

## action/run

Gap: the rewrite has no `ir.actions.server` runner. The route answers `False`, Odoo's
shape when `run()` returns no action dict (an unknown id also yields `False`: the empty
recordset runs nothing). The `context` is accepted but unused because no action runs.
