# Website event track live quiz

## Scope

Odoo 20 `website_event_track_live_quiz` (bridge: "Quiz on Live Event Tracks")
glues `website_event_track_live` and `website_event_track_quiz` so a quiz can
be taken from the live track suggestion flow. The rewrite adds
`packages/addon-website-event-track-live-quiz`: one root entry point,
`packages/addon-website-event-track-live-quiz/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-event-track-live-quiz` sits in tier 7. Its Odoo manifest depends
on `website_event_track_live` and `website_event_track_quiz` (both
`auto_install: True` bridge context). Neither dependency exists as a package in
this workspace at port time, so no workspace `package.json` dependency is
declared and no cross-package import is made; the tier placement records the
intended Odoo dependency direction without breaking existing tiers.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_track_live_quiz/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-event-track-live-quiz`
and unit-tested; it does not mean the controller route, ORM, QWeb templates,
assets or JS DOM/rpc/timer behavior are ported. A record is one value in the
port: the caller supplies field values.

Out of scope: the manifest/asset bundle, i18n, the inherited QWeb templates and
view markup, and the frontend JS interactions' DOM/rpc/timer side effects.

## Method mapping

### `controllers/track_live_quiz.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `EventTrackLiveQuizController._prepare_track_suggestion_values` | `controllers/track_live_quiz.py:11-15` | `shouldShowQuizOnSuggestion`, `enrichTrackSuggestionValues` | **Ported**: extends the live suggestion payload by setting `current_track.show_quiz = bool(track.quiz_id) and not track.is_quiz_completed`; base payload fields are preserved by the caller-supplied `base` value. Evidence: `tests/suggestion.test.ts`. |
| `/event_track/get_track_suggestion` (inherited from `website_event_track_live`) | `website_event_track_live/controllers/track_live.py:11-27` | none | **Out of scope**: HTTP `jsonrpc` route, record fetch, domain/search and sudo rendering belong to the live addon/controller layer. The bridge only enriches the suggestion payload (ported above). |

### `views/event_track_templates_page.xml`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_track_content` quiz button `t-if` | `views/event_track_templates_page.xml:4-12` | `shouldShowTrackQuizButton` | **Ported**: shows quiz button only when `quiz_id` exists, quiz not completed, track not upcoming, and not (`is_track_live` and not `is_youtube_replay` and `youtube_video_id` truthy). Evidence: `tests/suggestion.test.ts`. |
| QWeb template inheritance / markup | `views/event_track_templates_page.xml:4-12` | none | **Out of scope**: view/XML rendering. |

### `static/src/xml/website_event_track_live_templates.xml`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| "Take the Quiz" suggestion button (`t-if="current_track.show_quiz"`) | `static/src/xml/website_event_track_live_templates.xml:4-13` | `shouldShowQuizOnSuggestion` / `enrichTrackSuggestionValues` | **Ported** for the visibility decision via `show_quiz`; the anchor markup/href is out of scope. Evidence: `tests/suggestion.test.ts`. |

### `static/src/xml/website_event_track_quiz_templates.xml`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| "Next Track" button class by completion | `static/src/xml/website_event_track_quiz_templates.xml:4-15` | `nextTrackButtonClass` | **Ported**: completed => `btn-secondary`, else `btn-light`. Evidence: `tests/suggestion.test.ts`. |
| "Next Track" anchor markup / href binding | `static/src/xml/website_event_track_quiz_templates.xml:7-12` | none | **Out of scope**: QWeb rendering and suggestion object binding. |

### `static/src/interactions/quiz.js`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Quiz.prototype.willStart` (fetch suggestion) | `static/src/interactions/quiz.js:7-10` | none | **Out of scope**: async rpc/bootstrap lifecycle tied to the website interaction runtime. |
| `Quiz.prototype.submitQuiz` completed-button styling | `static/src/interactions/quiz.js:12-21` | `nextTrackButtonClass` | **Ported** for the completion-to-style decision. **Out of scope**: DOM class mutation and quiz submission rpc/result handling (owned by `website_event_track_quiz`). |
| `Quiz.prototype.getTrackSuggestion` | `static/src/interactions/quiz.js:22-29` | none | **Out of scope**: `rpc('/event_track/get_track_suggestion')` network call and widget state mutation. |

### `static/src/interactions/website_event_track_suggestion.js`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` (`showQuiz=false`, dynamic selectors/content) | `static/src/interactions/website_event_track_suggestion.js:5-22` | none | **Out of scope**: website interaction wiring and DOM selectors. |
| `onQuizClick` (show quiz, clear timer, remove timer text) | `static/src/interactions/website_event_track_suggestion.js:23-27` | none | **Out of scope**: UI state/timer/DOM side effects. The reveal intent is reflected by the `show_quiz` decision and template visibility in Odoo; no separate pure state machine is asserted. |

### Packaging / metadata

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__manifest__.py` (`depends`, `auto_install`, assets, data) | `__manifest__.py:1-29` | none | **Out of scope**: Odoo module manifest/assets. **Verified dependency direction**: depends on `website_event_track_live` and `website_event_track_quiz`; both confirmed in source manifests. **Gap**: `auto_install` bridge semantics and asset bundling are not represented in this TS package. |

## Evidence

- Unit tests: `packages/addon-website-event-track-live-quiz/tests/suggestion.test.ts` (run with `bun test` in the package).
- Source inspection: `odoo-old/addons/website_event_track_live_quiz` at commit `67611077d3ee` (manifest, controller, view, XML templates, JS interactions).

## Intentional differences and gaps

- **Dependency packages absent in workspace**: `addon-website-event-track-live` and `addon-website-event-track-quiz` are not present as packages here, so this package declares no workspace dependencies and cannot integration-test against their ports. The Odoo dependency direction is recorded in the diff and dependency-cruiser tier placement. **Unknown** until those packages exist.
- **Controller route/runtime not ported**: the JSON-RPC route `/event_track/get_track_suggestion` and its ORM/domain/sudo behavior remain in the live addon; only the bridge's payload enrichment decision is ported.
- **Frontend interaction runtime not ported**: JS rpc calls, DOM class toggling/removal, timer clearing, and interaction lifecycle are UI/runtime concerns and are intentionally not ported.
- **QWeb/view markup not ported**: XML template inheritance is represented only by the extracted boolean/class decisions.
- **No i18n/asset bundle**: translations and Odoo asset wiring are out of scope.
