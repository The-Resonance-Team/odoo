# Web tour

## Scope

Odoo 20 `web_tour` defines the `web_tour.tour` and `web_tour.tour.step`
models, the `res.users.tour_enabled` onboarding switch, the session keys the
web client boots from, and the client-side tour engines (automatic,
interactive, pointer and recorder). This slice adds the pure behavior in
`packages/addon-web-tour`: one root entry point,
`packages/addon-web-tour/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-web-tour` sits in tier 1 because it imports no other addon; its Odoo
dependency is `web`, whose client is not ported as an addon package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/web_tour/`). Line numbers are that checkout's.
`models/*.py` is cited by file; the client files under
`static/src/` keep their own names.

"Ported" means the pure decision is in `addon-web-tour` and unit-tested; it
does not mean the ORM wiring, the localStorage object, the DOM driving, the
views or the assets around it are ported. The browser tour engines, the
pointer, the helpers and the recorder are out of scope.

## Method mapping

### `web_tour.tour` (`models/tour.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, `_order` and the name constraint | `8-23` | `defaultTourValues`, `TOUR_ORDER` | **Ported** for the defaults (`active` true, url `/odoo`, rainbow man HTML, sequence 1000, custom false) and the order; the constraint is schema work. |
| `_compute_sharing_url` | `25-28` | `sharingUrl` | **Ported**: the exact `{base_url}/odoo?tour={name}` template, with no trailing-slash normalization. `get_base_url` is the caller's. |
| `consume` | `30-36` | `consumeTour`, `getCurrentTour` | **Ported** for the decisions: an internal user links to a found tour, then the current tour is read again. The search, the sudo link and the write are the caller's. |
| `get_current_tour` | `38-42` | `toursToRunDomain`, `isCurrentTourEligible`, `getCurrentTour` | **Ported**: the domain `custom = false` and `user_consumed_ids not in user`, the user guard, and first-tour selection (null when ineligible as Odoo None, false when none remains as Odoo False). Odoo case: `tests/test_tours.py` `test_get_current_tour`. |
| `get_tour_json_by_name` | `44-47` | `tourByNameDomain`, `tourJson`, `firstTourJson` | **Ported** for the domain and the payload; the search is the caller's. |
| `_get_tour_json` | `49-59` | `tourJson` | **Ported**: name/url/custom without the id, the steps JSON and `rainbowManMessage`. Odoo case: `test_get_tour_json_by_name`. |
| `export_js_file` | `61-79` | `exportTourJsFile` | **Ported** for the JS file content only; the attachment create and the `ir.actions.act_url` download are out of scope. |

### `web_tour.tour.step` (`models/tour.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and `_order` | `85-97` | `defaultStepValues`, `TOOLTIP_SELECTION`, `STEP_ORDER` | **Ported** for the tooltip selection (including the lower-case `left` label), its `bottom` default and the order; the schema is out of scope. |
| `get_steps_json` | `99-111` | `stepJson`, `stepsJson` | **Ported**: drop the id, rename `tooltip_position` to `tooltipPosition`, drop an empty content and keep run. |

### `res.users` and `ir.http`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `tour_enabled` field | `models/res_users.py:7` | none | **Out of scope**: storage and compute attributes. |
| `_compute_tour_enabled` | `models/res_users.py:9-13` | `computeTourEnabled` | **Ported**: admin, no demo module and no running test. The demo-module search is the caller's. |
| `switch_tour_enabled` | `models/res_users.py:15-18` | none | **Out of scope**: sudo write; it returns the written value. |
| `session_info` | `models/ir_http.py:7-11` | `sessionInfoTours` | **Ported** for the two added keys, to merge into the session info the caller builds. |

### `tour_state.js` and `tour_recorder_state.js`

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| The four tour keys | `tour_state.js:1-4` | `TOUR_STATE_KEYS` | **Ported**. |
| `tourState.get/setCurrentTour`, `get/setCurrentIndex`, `get/setCurrentConfig`, `get/setCurrentTourOnError`, `clear` | `tour_state.js:10-44` | `createTourState` | **Ported** over a `KeyValueStorage` interface: the ignored getItem defaults ("0", "{}"), parseInt NaN, JSON parse/stringify, the "1" error flag and the clear order. |
| The recorder keys | `tour_recorder/tour_recorder_state.js:3-5` | `TOUR_RECORDER_STATE_KEYS` | **Ported**. |
| `tourRecorderState` methods | `tour_recorder/tour_recorder_state.js:11-33` | `createTourRecorderState` | **Ported** over the same interface: "0"/"1" flag, "[]" default and the clear order. |

### `tour_step.js`

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get active` | `27-76` | `isStepActive`, `editionFromServerVersion` | **Ported**: empty isActive active, selector keywords filtered out, all selectors required, then the mode/robot/edition/device checks. Selector presence is a predicate; edition and `isSmall` are inputs. |
| `checkHasTour` | `78-82` | none | **Out of scope**: runtime invariant of the class. |
| `findTrigger` | `84-106` | none | **Out of scope**: DOM query and visibility. |
| `frontendBodyIsReady`, `isUIBlocked`, `parentFrameIsReady`, `elementIsInModal`, `elementIsEnabled` | `108-192` | none | **Out of scope**: DOM and frame inspection. |
| `hasAction` | `194-196` | `hasAction` | **Ported**: a string or function run that is not skipped (an empty string still counts). |
| `error` | `198-235` | none | **Out of scope**: DOM diagnostics. |
| `doAction` | `237-259` | `parseRunCommands` | **Ported** for the `&&` split and the action/arguments regex; calling the helpers is out of scope. |
| `describeMe` | `261-267` | `describeStep` | **Ported** as the exact `[i/n] Tour name → Step ...` text. |
| `stringify` | `269-292` | `stringifyStep` | **Ported**: the picked fields in order, functions as `"[function]"`, two-space JSON plus a comma. |

### `tour_step_interactive.js`

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get actions` | `19-61` | `stepActions` | **Ported**: warn for no/functional run, one action per run command, `drag_and_drop` as drag then drop, `edit`/`editor` anchored on the trigger, content fallback. The `findTrigger` closure is the caller's. |
| `getStepContent` | `63-76` | `getStepContent` | **Ported**, including the empty default. |
| `findTrigger`, `doAction` | `78-180` | none | **Out of scope**: DOM mapping and robot execution. |

### `tour_automatic.js`

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `debugMode` | `27-29` | `automaticDebugMode` | **Ported**: debug unless explicitly false. |
| Macro steps | `31-37` | `remainingMacroSteps` | **Ported** for the filter `index >= currentIndex` and the flatMap of actions; the Macro is out of scope. |
| `describeWhereIFailed` | `109-127` | `failureWindow`, `describeWhereIFailed` | **Ported**: the ±3 window clamped to the tour, the FAILED frame and the dash underline. |
| `start`, `throwError`, `pause`, `end` | `31-160` | none | **Out of scope**: macro, console, debugger and window events. |

### `tour_plugin.js`

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Step and tour schemas | `18-57` | none | **Out of scope**: Owl runtime schema descriptors. |
| `bootstrap` | `75-103` | `shouldResumeTour` | **Ported** for the resume/clear decision (auto mode, robot or onboarding enabled); URL params, session and redirects are the caller's. |
| `getTour` | `128-163` | `normalizeTourSteps`, `resolveTourSteps` | **Ported** for the registry fallback and the function/array/empty normalization; the ORM call and registry are the caller's. |
| `waitUntilTourRegistered`, `isTourReady` | `165-191` | none | **Out of scope**: timers and registry. |
| `resumeTour` | `193-238` | none | **Out of scope**: bundle loading and engine selection; its steps normalization is ported above. |
| `startTour` | `247-280` | `resolveTourConfig`, `planTourStart`, `shouldEnableToursOnStart`, `createTourState` | **Ported** for the config defaults and spread, the enabling switch decision, the saved state and the redirect decision. The ORM call and redirect are the caller's. |
| `validateStep` | `286-304` | `validateStepMode`, `stepSchemaKind` | **Ported** for the mode choice and the schema choice; `assertType` itself is out of scope. |

### Other client files

| Odoo 20 file | Status |
| --- | --- |
| `tour_pointer/*`, `tour_interactive/*` (except the step planner), `tour_helpers/*` | **Out of scope**: DOM pointer, event binding, clipboard and hoot helpers. |
| `tour_recorder/*` (except the state keys), `views/*`, `widgets/*` | **Out of scope**: recorder engine, list view and widgets. |
| `tour_utils.js`, `tour_scenarios.js` | **Out of scope**: translated step factories and DOM selectors. |
| `static/tests/*`, `i18n/*`, `security/*`, `views/*`, `__manifest__.py` | **Out of scope**: browser tests, translations, access rules, XML views and assets. |

## Intentional differences

- Recordset values become plain inputs: selector presence is a
  `hasSelector` predicate, the edition and `isSmall` are values, and the user
  is a `TourUser` object. The DOM, the session and the ORM stay with the
  caller.
- Odoo's unset Char values are False; the JSON port uses null for them, as the
  other addons do. `getCurrentTour` keeps the None/False distinction: null
  when the user is not eligible, false when no tour remains.
- `stepActions` returns only the action descriptor (`event`, `anchor`,
  content, tooltip position); the `step` reference and the `findTrigger`
  closure are the caller's.
- `stringifyStep` receives the picked fields instead of a live TourStep
  instance.
- `exportTourJsFile` uses `JSON.stringify`: unlike Python's `json.dumps`, it
  does not escape non-ASCII characters. The tour name is interpolated
  unescaped, exactly like Odoo's f-string.
- `createTourState` and `createTourRecorderState` take a
  `KeyValueStorage`; the ignored second argument Odoo passes to `getItem`
  is not modeled.
- `describeWhereIFailed` takes steps whose `stringify` and `describeMe` are
  already computed strings.

## Verified versus unknown

**Verified** by `packages/addon-web-tour/tests/` (104 tests across six files):
field defaults, selections and orders; step and tour JSON, sharing URL and
the exported JS file; the tour domains and user guards, the enabled compute
and the current-tour selection (including null versus false); the step active
filter, edition parsing, run-command parsing, interactive action expansion,
content defaults, `hasAction`, step description and stringify; the config
defaults and spread, resume decision, steps normalization and registry
fallback, validation mode/schema, automatic debug mode, start plan, enabling
switch, macro steps and the failure window/report; and both localStorage
wrappers with a memory storage. Expected values are transcribed from the Odoo
source and the named Odoo tests; no differential run against a live Odoo is
included.

**Unknown**: the exact Html-field round trip (Odoo's `test_get_tour_json_by_name`
expects the rainbow man message wrapped in a `<span>`, while the field default
is the bare HTML); Python `json.dumps` escaping for non-ASCII tour names; the
Owl schema validation details; ORM search/store/depends wiring and recompute
triggers; the many2many consume write; and every DOM behavior of the tour
engines (pointer, trigger visibility, modal stacking, event consumption,
robot timing and recorder).

## Evidence

`odoo-old/addons/web_tour/models/tour.py`, `models/res_users.py`,
`models/ir_http.py`, `static/src/tour_state.js`, `static/src/tour_step.js`,
`static/src/tour_interactive/tour_step_interactive.js`,
`static/src/tour_automatic/tour_automatic.js`, `static/src/tour_plugin.js`,
`static/src/tour_recorder/tour_recorder_state.js`,
`tests/test_tours.py` and `tests/test_onboarding_tours.py`, plus the tests
under `packages/addon-web-tour/tests/`.
