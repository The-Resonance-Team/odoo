# Sale order behavior

Pure `sale.order` and `sale.order.line` computes live in
`packages/addon-sale/lib/` and are exported from `@odoo/addon-sale`. The
functions take plain values: no ORM, recordset, database or translation.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`odoo/addons/sale/models/sale_order.py` and
`sale_order_line.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Normalized delivery preparation and quantity state (Wave 125)

**Partially ported: supplied normalized facts only.** Public
`prepareSaleLineDeliveredQty`, `computeSaleLineQtyDelivered` and
`computeSaleLineQtyDeliveredAtDate` in `packages/addon-sale/lib/line-delivered.ts`
port pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:1151-1156,1173-1193,2374-2380`.
`_date_in_the_past` at `:2280-2284` is context only; callers resolve `isPast`.
The only added types are the exact required readonly `SaleDeliveredLine`,
`SaleDeliveredInput`, `SaleDeliveredAtDateInput` and `SaleDeliveredState`.
Line facts are bigint-or-false `id` and `originId`, string-or-false
`qtyDeliveredMethod` and `reinvoicePolicy`, boolean `isExpense` and numeric
`qtyDelivered`. Preparation returns `ReadonlyMap<SaleDeliveredLine, number>`;
both computes return `SaleDeliveredState`, whose two maps have that same type
(with the historical null case below). Inputs carry ordered readonly `lines`
and `analyticQtyById: ReadonlyMap<bigint | false, number>`; historical input
also requires `isPast`. State exposes final object-keyed `prepared` and
`assignments` maps, with `prepared: null` only for nonpast historical selection.
No validation, coercion, rounding, optional fields, defaults on inputs,
callbacks, dependencies or extra public predicate are added.

Callers intern ORM-equivalent records as canonical singleton object handles
and supply duplicate-free ordered selections. Keys are those actual objects,
not lookup IDs; distinct handles may share saved/origin IDs or both use false.
IDs are positive nonzero canonical bigints or false, with no added validation.
Preparation filters all lines first: literal analytic OR not expense, policy
not literal no and method not literal manual. It keeps source short circuits
and the second method read when reached. There is no product-presence gate.
It then obtains the source map once even for an empty selection. Lookup uses
saved ID OR lazily read origin ID. Absent quantities give positive zero;
present positive zero, negative zero, NaN and other numeric values survive.
No analytic arithmetic or aggregation is added.

Current compute always prepares. Python numeric truthiness treats both zeros
as false and NaN as true. Truthy current values absent from preparation are
retained without assignment or inserted defaults. Other lines receive an
assignment even if unchanged; missing indexed values insert positive zero
into the local prepared map. Past historical selection prepares once and
assigns every line without reading current quantities. Nonpast reads `isPast`
first, skips preparation and all its facts, and assigns every current value
unchanged, including negative zero. Selection order precedes appended defaults
in final preparation; assignment order follows traversal. Each invocation owns
fresh maps and leaves frozen inputs, source mapping and prior results unchanged.
Readonly typing is not a claim that freezing a Map prevents its mutation.

**Source, contract and adapter evidence.** The immutable reference is
`/home/xiro/.local/state/opencode/odoo-wave125-sale-delivered-state/reference-preparation/`.
Its 153-artifact `output-shas.txt` SHA-256 is
`4218a7e58566b37756ea2bac9b0cac641f3b056e3aa968132467f8032e40b7be`;
coordinator bundle approval manifest SHA-256 is
`2eadcd355d8efc428ee270a6a75d6e466967812a85729cd432402bc089c27b2d`.
`CONTRACT-PROPOSED.md` SHA-256 is
`804acef20753d3571331e3c0e4a7e11eca9874870e4f483766984e2d558281b2`;
`CONTRACT-APPROVED.md` records the exact approved seam and clarifications.
Actual method bodies produced 384 sealed cases and 1,536 source operations,
plus 24 separate source adapter probes, including 17 adapter errors. These
are record/query/setter doubles, not a live ORM. Assignment maps intentionally
replace source setters; they do not prove live setter/cache effects. Explicit
false-key source injection is a normalized probe, not claimed SQL/group output.
NaN/infinity are numeric-boundary probes, not valid stored-value claims.
Normalized lazy/Error tests are separate from source-observed outputs;
evaluated Error identity survives, without claiming live descriptor/read traces.
No oracle, corpus, seal or completed reference gate was regenerated or replayed.
Original derivation/finalizer failures, approved corrections and the parent
comparator exit 1 (three missing exports, not success) remain preserved.
The original 2,142-file harness check preceded the approved two-edit historical
wrapper identity correction; its separate corrected-only check covered 4 files.
Sibling caller searches found no existing caller of the added public contract.

**Local evidence.** Worker GPT-6.1 Sol (`xingchi/gpt-6.1-sol`), session
`ses_d29caf89dffe0fd1Jgf0gblrtP`, starts at exact merged Wave 124 parent
`5b9c24051cd4e1ab13252afa32d92be269e45bd7`. Evidence is under
`/home/xiro/.local/state/opencode/odoo-wave125-sale-delivered-state/worker/`.
Coordinator dependency setup receipts report a frozen install, existing client
generation with inert URLs and one retained blocked postinstall; the worker
repeated none of that setup. Actual Bun is 1.5.0, not the declared
`1.4.6-canary.1`; manifests, lockfile and tool versions are unchanged.
Public-entrypoint tests are split into `line-delivered.test.ts` and
`line-delivered-lazy.test.ts`: combined unformatted coverage was 329 lines,
already over the mandatory 300-line single-file limit.

Final formatted sizes are 227 lines for state/types and 279 lines for normalized
lazy/Error probes (506 combined); the split is required by the 300-line limit.
The two owned files contain all shared test fixtures and import only public
package entrypoints, not implementation internals.

All 12 required local gates passed in order once, with no local gate failures,
corrections or retries. Exact argv/cwd/exits, raw output, durations and extracted
counts are in `worker/run-gates.py`, `worker/gate-plan.json`,
`worker/gate-results.json`, and `worker/gate-01` through `worker/gate-12`
command/receipt/exit/log files under the evidence root above. Execution used an
explicit environment allowlist with inert database URLs and no dotenv files.
No remote-cache retry, currency checked-test debt replay or historical all-suite
replay ran. The local-only root cache was absent before this run.

| Ordered gate | Result |
| --- | --- |
| `bun fmt` | exit 0; 12,166 files |
| `bun run lint` | exit 0; 10,618 files; no problems |
| `bun run lint:boundaries` | exit 0; 10,677 modules, 23,096 dependencies |
| `bun run --cwd packages/addon-sale check` | exit 0; 132 files |
| `bun run --cwd apps/api check` | exit 0; 2,469 files |
| `bun run check --cache=local: --cache-dir=R/worker/root-check-cache` | exit 0; 628 fresh checks, zero cached |
| `bun test --check ./packages/addon-sale/tests/line-delivered.test.ts ./packages/addon-sale/tests/line-delivered-lazy.test.ts` | exit 0; 77 pass, zero fail, 206 assertions |
| `bun test --check --cwd packages/addon-sale` | exit 0; 642 pass, zero fail, 4,312 assertions |
| `bun test --check --cwd apps/api` | exit 0; 3,653 pass, zero fail, 7,393 assertions |
| `bun run --cwd apps/web test --check` | exit 0; 89 pass, zero fail, 1,043 assertions; canonical vendor-excluding script |
| Sealed `compare-public.ts` against this checkout | exit 0; 384 cases, four operations, two calls each: 3,072 invocations; 18 separate normalized lazy/Error probes |
| `bun run format:check` | exit 0; 12,166 files |

Here `R` is `/home/xiro/.local/state/opencode/odoo-wave125-sale-delivered-state`.
Comparator output confirms ordered canonical object identities, IEEE values,
final prepared/default membership, assignments, frozen input immutability,
repeat-call independence, same frozen historical wrappers and earlier-result
stability. It also verifies source bytes and sealed inputs. The original full
reference harness check and corrected-only check remain separate evidence, not
worker reruns. Only these scoped Markdown evidence sections changed after the
final local gate; Markdown is excluded from automatic formatting.

**Separately approved coordinator baseline.** Coordinator notice
`msg_dc2e7357b104` and `R/baseline-coordinator-review.json` approve the NEW
exact-parent baseline, not an implementation comparison. Its review manifest
is `R/baseline-review/output-shas.txt`. The isolated PostgreSQL 19.0 target at
`127.0.0.1:55425/odoo_wave125_isolated` verified all 515 committed migration
names/checksums and unchanged bootstrap. Each PostgreSQL/HTTP transport passed
397 stored plus 89 method controls. HTTP made 492 dataset calls using separate
fresh stored/method APIs with unchanged throttling. Four captured-only cleanups
each left zero rows across 23 residue classes; 36-count snapshots were unchanged
and isolated sessions stayed zero. Both owned APIs actually exited on SIGTERM,
and port 3000 was clear. The worker only read the saved approval and did not
access the target. This baseline does not establish helper integration;
independent coordinator implementation QA and exact-head CI were pending at
this worker handoff. The later independent verification is recorded below.
Exact staged-tree review and explicit normal-hook commit approval are separate
requirements; baseline approval alone is not commit authorization.

**Separate staging-detector failure and approved correction.** After all twelve
local gates passed, `worker/stage-owned.py` exited 1 before `git add`. Its output
helper used `.strip()` on porcelain status, removing the first leading status
space; parsing `line[3:]` then incorrectly shortened the first path. The raw
status listed exactly the six owned files. The original script, traceback in
`stage-owned.failure.log`, exit receipt, and preliminary logs/receipts are
preserved; preliminary copies also remain in `worker/staging-original/`.
Coordinator reply `msg_ca1327106bfa` approved only a separately named
`stage-owned-v2.py` with `.strip()` replaced by `.rstrip(chr(10))`; every other
byte is unchanged. Approved v2 SHA-256 is
`a5da1859325ccf3a4279e6333ef4663753db2dd9e5ef8d9bcda57f413087efff`.
Coordinator review and approval are in
`R/implementation/staging-helper-review/correction-approved.json`.
This is a bounded evidence-parser correction, not a failed local gate,
implementation change, assertion weakening or permission to repeat a gate.
Coordinator independently reviewed the original successful gates in
`R/implementation/gate-review-001/gates-reviewed.json`; its separate process
observation race is not a worker local-gate failure. At this staging snapshot,
exact staged bytes still required independent review and explicit normal-hook
commit authorization; the later independent verification records their outcome.

**Unchanged and gaps.** No API/web code, stored reads/writes, schema, migrations,
query/domain/grouping, primitive, existing computation, installed-addon dispatch
or automatic integration changes. Date parsing/today/timezone, persistence,
recomputation/onchange, duplicate traversal, stock/timesheet/milestone workflows,
fine-grained ACLs, record rules, cross-company restrictions, full ORM/context
and live Odoo/browser parity remain gaps. Full feature parity is incomplete.
The approved exact-parent baseline above and independent verification below
are separate coordinator regression evidence, not automatic helper integration.
Historical Wave 123 session preservation remains false/unresolved; this isolated
continuation does not repair it. The original worker ran no live service or
DB/API harness; the coordinator's separate live run is recorded below.

### Independent Wave 125 verification (2027-01-02)

**Fresh isolated regression verification; no automatic helper integration.**
The coordinator created a separate clean integration checkout directly at
unchanged implementation `e83abcf546f9eb0fbc5d558ed7651241cf6e5183`, parent
`5b9c24051cd4e1ab13252afa32d92be269e45bd7`, approved tree
`ae9ddee449f460bbba074a071773d406b34cfee3`. No cherry-pick, replacement commit,
helper change or test change was used. This independent evidence is added in
a separate documentation-only commit.

The implementation's original normal-hook commit and driver both exited 0.
All five mandatory phases ran: lint-staged, staged formatting, full lint,
boundaries and the root check. The hook check passed 628 tasks with 617 cached;
it is not the fresh independent check below. There was no hook bypass,
configuration change, gate retry or commit retry. The final worker bundle has
159 verified artifacts; `worker/final-output-shas.txt` SHA-256 is
`66ff7b9e4af49275d69ad40f28b01d96839d6abd5b006ddea52a8362dba37b9b`.
`implementation/commit-review-001/commit-reviewed.json` and
`integration/worker-final-bundle-reviewed.json` retain the independent reviews.

#### Independent local gates and preserved evidence-only failures

All **13 independent local gates passed once**, in order, under observed
Bun 1.5.0 with inert database URLs and no dotenv files. Formatting, lint,
boundaries, sale/API checks and the fresh root check passed. The root check
reported **628 successful / zero cached**, using a separate absent local cache
with remote caching disabled. Checked tests passed 77 focused / 642 sale /
3,653 API / 89 canonical web tests. The unchanged sealed comparator passed
3,072 frozen-input invocations over 384 cases and four operations, plus 18
separate normalized probes. Its ORM-read and live-setter parity flags remain
false. The derived regression harness typechecked **2,138 files** from the
integration checkout's `apps/api` on its first execution. Final format-check
passed. No worker gate was reclassified as independent evidence.

The integration dependency setup's first attempt stopped at its initial seal
guard because its evidence path still named `implementation/dependency-setup`.
No install, client generation or old-evidence write occurred. A separately
named replacement changed only that evidence path. Frozen install and existing
Prisma 7.10.1 client generation then exited 0 with tracked files unchanged;
one blocked postinstall stayed blocked. Original script, failure and correction
receipts remain in `integration-preparation/dependency-setup/`.

The first saved-evidence review exited 1 because its broad `403` text check
matched two hexadecimal cache keys. The actual log states remote caching
disabled, 628 successful and zero cached. Its separately named replacement
changed only that predicate to match actual remote-cache messages. The original
review script, traceback and exit remain in `integration-review/`, alongside
`local-review-correction.json`, its byte-reversal proof and the successful
replacement receipt. No gate or expectation was changed or rerun. A separate
read-only metadata command also ended at a relative-manifest cwd error; the
approval verifier resolved all 19 entries against their manifest directory.
That observation remains in
`integration-review/prelive-inspection-001-observations.json`.

Exact independent local argv/cwd/exits and all 28 artifacts remain in
`integrated/local-001/`; approval is `integration-review/local-reviewed.json`.
`integrated/local-001/output-shas.txt` SHA-256 is
`492d2865213d09d241c4c2fcf33a91dfc715ce900883d501da6815c06bb06799`.
The immutable source corpus, original failures, approved comparator correction
and earlier reference typechecks were not regenerated or replayed.

#### Fresh exact-parent and integrated PostgreSQL/HTTP controls

Both runs used only the fresh owned PostgreSQL 19.0 target
`127.0.0.1:55425/odoo_wave125_isolated`. Before baseline execution, independent
review verified all 515 committed migration names/checksums, unchanged minimal
bootstrap, owned container/volume and zero initial sessions. No shared data,
credentials or sessions were copied or accessed. No reset, restore, recreation,
additional seed or session-expiry change occurred between baseline and
integrated execution. Wave 124's retained volume was not reused.

The 19-file integration harness is a path-only derivation of the sealed
same-wave baseline harness. Independent reconstruction and reverse-byte checks
preserve callbacks, assertions, source expectations and captured-only cleanup.
The runner retains the baseline lifecycle and adds exact implementation/local
approval guards, baseline-final snapshot equality before controls, and a
saved-evidence comparison after controls. It ran once. The baseline and all
successful local gates were not replayed.

| Suite | PostgreSQL controls | Logical HTTP controls | HTTP dataset calls |
| --- | --- | --- | --- |
| Stored untaxed amounts | 397/397 | 397/397 | 400 |
| Stored delivery method | 89/89 | 89/89 | 92 |
| Total per run | 486/486 | 486/486 | 492 |

The ordered named results, projected-value assertions, coverage, transport
counts and cleanup records matched the exact-parent baseline. These controls
exercise unchanged stored/API behavior; they do **not** call the new helper
or prove automatic delivery recomputation.

HTTP suites used separate fresh API processes and unchanged throttling. Each
of the four dataset handler variants returned 85x201 / 14x400 / 1x403 for stored
amounts and 15x201 / 6x400 / 2x403 for delivery methods. The totals include all
four revoked-cookie rejections after each suite's real login/logout. No 429,
throttle edit, alternate IP, retry, wait workaround or mock was accepted.

All four captured-fixture cleanups left zero residue across all 23 checked
resource classes. All seven 36-count snapshots equalled the baseline-final
snapshot. Isolated sessions stayed exactly zero before and after. Read-only
checks deleted no rows; only captured fixtures and normal QA logout were used.
Stored API PID 2394305 / start tick 69974482 and method API PID 2396123 /
start tick 69975617 each ran this integration checkout's `apps/api/src/main.ts`.
Exclusive listener identity preceded one readiness request. Both actual child
exits were SIGTERM, not exit code 0; port 3000 was clear after each exit.

The owned database container was then stopped and removed with exact ownership
guards and exit-0 receipts. Ports 3000/55425 are clear. Named volume
`odoo-wave125-isolated-data` remains preserved with unchanged metadata; it is
not claimed as a backup. No shared resource or historical session was touched.

Evidence paths in this verification section are relative to
`/home/xiro/.local/state/opencode/odoo-wave125-sale-delivered-state/` unless
absolute. `integrated/run-001/` retains 44 verified artifacts and 18 successful
command receipts. Its `output-shas.txt` SHA-256 is
`89d92386ec32f988ec1a0ec10cd3abb5e7092d5d51dcb765f9b4f1a895e967a1`.
`integrated/run-001/baseline-equivalence.json` retains the saved comparison;
independent approval is `integration-review/integrated-reviewed.json`. Its review
manifest
`integration-review/live-review-output-shas.txt` SHA-256 is
`6405bdc3d843ecfb1e3fc55226405f88bcc660c33182ac1feaa95143872cdf37`.
`integration-shutdown/proof.json` records service teardown and volume retention;
its output manifest SHA-256 is
`a1d82f9f9cef648a65a7793b2dcfe3d04c7086156521dc9631531c43eb4e48aa`.
Exact-head eight-check CI and publication are separate later gates, not attested
by this local proof. Full workflow, ACL/record-rule/cross-company, ORM/context
and live Odoo/browser parity remain incomplete. Historical Wave 123 session
preservation stays false/unresolved; this continuation does not repair it.

## Normalized analytic delivered-quantity aggregation (Wave 124)

**Partially ported: normalized pure aggregation only.** Public
`computeSaleLineAnalyticDeliveredQty(input: SaleLineAnalyticDeliveredInput): ReadonlyMap<bigint, number>`
ports the grouped arithmetic of pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:1215-1249` (arithmetic `:1236-1249`).
It reuses public `UnitOfMeasure` and `computeQuantity` from `@odoo/addon-uom`,
corresponding to `addons/uom/models/uom_uom.py:142-172` and the real
`odoo/tools/float_utils.py`. Existing conversion primitives remain unchanged.

The only new public types are the required readonly `SaleLineAnalyticGroup`
and `SaleLineAnalyticDeliveredInput`. The latter has ordered readonly `groups`
and numeric `digits`. Each group has canonical bigint `lineId`, nullable
`sourceUom` and `lineUom`, numeric `unitAmountSum`, `moveLineCountDistinct` and
`count`. Groups are normalized query facts, not raw database/ORM rows. SQL
counts satisfy `count >= 1` and distinct count in `[0, count]`. Callers resolve
finite factors and Product Unit precision, normalize numeric values and source
recordset truthiness/emptiness, and own eligibility, domain/additional filters,
query grouping/execution, installed-addon overrides, company/access checks and
missing-result `.get(id) ?? 0` lookup. No validation, defaults, coercion,
callback, dependency or automatic integration is added.

Empty groups return a fresh empty map without reading digits. A null source
unit skips the row, unrelated properties and digits, without inserting a key.
Exactly one distinct move line with `count > 1` divides the sum by count before
conversion; all other groups retain the entire sum, including distinct zero.
Each retained row converts separately with caller digits and explicit HALF-UP.
Zero, same-unit, absent-target and primitive-error branches remain unchanged.
Each line starts at positive zero and adds converted rows in supplied order
with ordinary `+=`, not compensated/Python summation or final rounding. Key
order is first-retained order. Bigint identity, deeply frozen inputs, repeated
calls and prior returned maps are preserved. Evaluated Error objects propagate
unchanged. Only empty/null-source laziness and evaluated Error identity are
explicit normalized read contracts; other property-read order/multiplicity and
live tuple/descriptor/recordset traces are not promised.

**Source evidence and limits.** The immutable reference at
`/home/xiro/.local/state/opencode/odoo-wave124-sale-analytic-delivered/reference-preparation/`
contains 2,403 actual pinned-source outputs, including 16 raw source errors,
sealed before implementation in 134 artifacts (`output-shas.txt` SHA-256
`6640c92e2d19d968b54b6391dd49504a54ef8e312734e5e89a4382486cc166b4`).
The adapter supplies pre-grouped tuples, canonical unit doubles and resolved
precision. It executes the actual sale/UoM method bodies and real float module,
not live domains, ORM queries, access rules or installed addons. Raw nonfinite
or zero-factor cases probe the existing primitive boundary, not valid stored
factors. Python error classes differ at that existing boundary; this helper
adds no translation. Supporting upstream tests are
`sale/tests/test_analytic_to_sale_to_invoice.py:377-398` and
`sale_timesheet/tests/test_analytic_to_sale_timesheet.py:58-94`, under `addons/`;
they were read, not run, and do not prove full workflows. The existing
sale-timesheet aggregate is separate and unchanged. Sibling caller searches
found no caller of this new export.

**Unchanged and gaps.** No new stored/API quantity, writes, schema, migrations,
query/domain/override resolver or automatic recomputation. The caller at
`:1183-1199`, `_prepare_qty_delivered`, full stock/timesheet/milestone workflows,
fine-grained accounting ACLs, record rules, cross-company restrictions,
ORM/context and full/live Odoo/browser parity remain out of scope. Overall
parity stays incomplete. Independent QA and exact-head CI were pending at the
implementation-commit stage. The later coordinator results below are separate;
local pure tests do not establish automatic integration.

### Wave 124 local evidence

Worker evidence is under
`/home/xiro/.local/state/opencode/odoo-wave124-sale-analytic-delivered/worker/`.
The worker is GPT-6.1 Sol (`xingchi/gpt-6.1-sol`), fresh session
`ses_d2a43822dffexFCdfbxgztC4B0`, exact parent
`41af18d1dff8f8adfdbd7222ee1ddaacebb3b559`. Focused tests use only public
entrypoints, literal selected sealed-source results and separate normalized
lazy/Error probes. The tests occupy two files (162 and 121 formatted lines).
The initial split estimated greater formatting expansion; it was not required
by the final line count. Coordinator approval `msg_adb2c938c08d` explicitly
retained this already-tested organization as an exception to the original
split-only-if-required condition. The same 36 tests and helper are unchanged;
no successful local gate was replayed.
The installed runtime is Bun 1.5.0, not declared
`1.4.6-canary.1`; manifests and lockfile remain unchanged.

All 12 ordered local gates passed once; no local gate failed or needed a
replacement. Every command ran from the assigned checkout with an explicit
environment allowlist and inert database URLs. Exact commands, cwd, runtime,
exit codes, durations and full output are in `worker/run-gates.py`,
`worker/gate-results.json` and `worker/gate-01.log` through
`worker/gate-12.log` under the external evidence root above:

| Gate | Command | Result (exit 0 each) |
| --- | --- | --- |
| 01 | `bun fmt` | 12,163 files |
| 02 | `bun run lint` | 10,615 files; no problems |
| 03 | `bun run lint:boundaries` | 10,674 modules / 23,089 dependencies; no violations |
| 04 | `bun run --cwd packages/addon-sale check` | 129 files; no type errors |
| 05 | `bun run --cwd apps/api check` | 2,468 files; no type errors |
| 06 | `bun run check --cache=local: --cache-dir=/home/xiro/.local/state/opencode/odoo-wave124-sale-analytic-delivered/worker/root-check-cache` | 628 successful checks; zero cached; fresh absent cache path; remote cache disabled |
| 07 | `bun test --check ./packages/addon-sale/tests/line-analytic-delivered.test.ts ./packages/addon-sale/tests/line-analytic-delivered-contract.test.ts` | 36 tests / 207 assertions; no failures |
| 08 | `bun test --check --cwd packages/addon-sale` | 565 tests / 4,106 assertions; no failures |
| 09 | `bun test --check --cwd apps/api` | 3,653 tests / 7,393 assertions; no failures |
| 10 | `bun run --cwd apps/web test --check` | Canonical vendor-excluding script; 89 tests / 1,043 assertions; no failures |
| 11 | `bun --no-env-file /home/xiro/.local/state/opencode/odoo-wave124-sale-analytic-delivered/reference-preparation/compare-public.ts /home/xiro/orca/workspaces/odoo/wave124-sale-analytic-delivered` | 2,403 sealed cases, 4,806 invocations; frozen inputs, prior maps and four separate normalized contract probes pass |
| 12 | `bun run format:check` | 12,163 files; correct format |

Gate 06 preserved Turbo 2.11.14's `WARNING no caches are enabled` and
`Remote caching disabled`: every check was force-executed, with no remote-cache
request or cache-success claim. The explicit cache directory was absent before
the run.

The source comparator reports `ormReadSequenceParity: false`; its four
normalized probes do not establish ORM descriptor/tuple trace parity. The
unrelated pkg-currency TS2307 checked-test debt was not rerun, repaired or
relabeled, and no historical full suite was replayed. These gates do not
replace the declared runtime or independent exact-head CI.
Preparation failures (unavailable crypto/subtle, missing definitions and nine
getter inference errors) remain preserved. The approved nine `: never`
annotations changed no runtime expression; preparation typecheck subsequently
passed 2,140 files. Parent `ABSENT_EXPORT` is an expected negative, not an
implementation comparison. No preparation corpus or manifest was regenerated.

The coordinator-approved fresh exact-parent baseline is separate unchanged
stored/API regression evidence: 397 stored-amount plus 89 delivery-method
controls passed on PostgreSQL and HTTP (486 logical controls each, 492 dataset
calls: 400 stored and 92 method). Four captured-only cleanups left all 23
residue classes zero; 36-count snapshots were unchanged and sessions zero.
Separate fresh owned HTTP APIs exited on actual SIGTERM and port 3000 was clear.
The worker did not rerun or access that QA. See external
`baseline-coordinator-review.json` and `baseline/run-001/`. These controls do
not call/integrate the helper. Historical Wave 123 session preservation stays
false/unresolved; isolated continuation does not repair it.

### Independent Wave 124 verification (2027-01-02)

**Fresh isolated regression verification; no automatic helper integration.**
The coordinator used a separate integration checkout of unchanged implementation
`8c473287c39a73f126d8be64ddd1c96d3f27133d`, parent
`41af18d1dff8f8adfdbd7222ee1ddaacebb3b559`, approved tree
`a6d95fbb9771566be87e18f3670f51c0e131c863`. The six committed paths and all
reviewed helper, entrypoint and test blobs matched the approved staged bytes.
This independent evidence is added separately in a documentation-only commit.

The real implementation commit's Git trace records the normal pre-commit
entry and `.husky/pre-commit` body, with exit 0. Lint-staged, staged formatting,
lint, boundaries and the root check ran. That required hook check passed 628
tasks with 617 cached; it is not the fresh coordinator check below. `HUSKY=2`
enabled dispatch diagnostics, not a bypass. The optional commit-msg body was
absent; no hook configuration was changed. Worker evidence is sealed by
`worker/output-shas-final.txt`, SHA-256
`e90f4a90ac4859cae6d30c94f617ad25604259ee6f4de78046103f0e871929b1`.

#### Independent local gates and bounded continuation

The coordinator completed **13 logical gates** under observed Bun 1.5.0,
not the declared `1.4.6-canary.1`. The first 11 passed in order: formatting,
lint, boundaries, sale/API typechecks, 628 fresh root checks with zero cached,
36 focused / 565 sale / 3,653 API / 89 canonical web checked tests, and the
sealed public-entrypoint comparator. The comparator matched all 2,403 cases
over 4,806 frozen-input invocations, with immutable inputs, stable prior maps
and four separate normalized lazy/Error probes. Sixteen raw source errors
retain the documented existing primitive translation boundary. No source
expectation, oracle, runtime assertion or implementation was regenerated.

Gate 12, the external regression-harness typecheck, failed from the repository
root with 169 diagnostics in 56 files (350 files checked), including missing
`PrismaClient` exports. The original log and failed run remain in
`integrated/local-001/`. The prior preparation command had used `apps/api`,
whose existing tsconfig maps `@prisma/client` to the generated client. A
controlled replacement used **identical argv and unchanged files**, changing
only cwd to that integration checkout's `apps/api`. It passed with no type
errors in 2,137 files. The previously unrun gate 13, final format-check, then
passed on 12,163 files. Gates 1-11 were not repeated. The final proof combines
their retained results with these two separately attributed executions; it
does not turn the original failed attempt green.

Exact argv, cwd, output and exits are retained in
`integration-preparation/local-gates-once.py`,
`integration-preparation/bounded-local-replacement-once.py`,
`integrated/local-001/`, `integrated/local-replacement-002/` and
`integrated/local-final/proof.json`. The combined local manifest is
`integrated/local-final/output-shas.txt`, SHA-256
`75649aa9b27fcd49dcffa7f4344593b847977bb47580d4b594c565b3d9849d0b`.
The source comparator still reports `ormReadSequenceParity: false`.
Known unrelated pkg-currency checked-test TS2307 debt was not replayed or
repaired. No historical full-suite replay or declared-runtime result is claimed.

Integration setup also preserves its original output-redirection failure:
an over-broad path substitution changed the evidence directory. It stopped
before install or client generation. A separate replacement corrected only
that path; frozen install and Prisma 7.10.1 generation then passed with inert
URLs and tracked files unchanged. One blocked postinstall stayed blocked and
was not retried. See `integration/dependency-setup/`. Earlier source-preparation
failures and coordinator review-guard mistakes remain in their original folders.
No assertion or business callback was weakened to obtain a pass.

#### Fresh exact-parent and integrated PostgreSQL/HTTP controls

Both runs used only the new owned PostgreSQL 19 target
`127.0.0.1:55424/odoo_wave124_isolated`, provisioned from all 515 committed
migrations and the unchanged minimal bootstrap. Migration names/checksums,
container/volume ownership and empty initial sessions were independently
reviewed before the parent baseline. No shared data, credentials or sessions
were copied or accessed; no reset, schema change or additional seed was used
between the parent and integrated runs.

The integrated harness is a path-only derivation of the sealed parent harness.
Reverse-byte checks preserve its callbacks, assertions, fixture setup and
captured-resource cleanup. Ordered named results, projected-value assertions,
coverage summaries, transport counts and cleanup records matched the exact
parent baseline. These controls exercise unchanged stored/API behavior; they
do **not** call the new pure helper or establish automatic recomputation.

| Suite | PostgreSQL controls | Logical HTTP controls | HTTP dataset calls |
| --- | --- | --- | --- |
| Stored untaxed amounts | 397/397 | 397/397 | 400 |
| Stored delivery method | 89/89 | 89/89 | 92 |
| Total per run | 486/486 | 486/486 | 492 |

Stored and method HTTP used **separate fresh owned API processes** with the
unchanged 100-request / 60-second guard. For each of the four dataset handlers,
stored HTTP returned 85x201, 14x400 and 1x403; method HTTP returned 15x201,
6x400 and 2x403. Revoked-cookie calls are already included in these totals.
Each suite performed real login/logout and verified all four old-cookie
rejections. No 429, throttle edit, retry, wait workaround, alternate IP or mock
was accepted. Inert S3 settings were used; application configuration was unchanged.

All four integrated captured-fixture cleanups reported zero residue in all
23 checked resource classes. Every phase's 36-count snapshot matched the
parent final snapshot and the integrated before/after snapshots. Isolated
sessions were exactly zero before and after. Read-only checks deleted no rows;
cleanup remained limited to captured fixtures and normal QA logout.

The stored API was PID 1566039 / start tick 69169108; method API was PID
1567291 / start tick 69170383. Each ran the exact integration checkout's
`apps/api/src/main.ts`. Exclusive port ownership was checked before one
readiness request, and actual child `SIGTERM` exits were observed after each
suite. Port 3000 was clear after both exits. The owned PostgreSQL container
and its exclusive network were then removed with ownership guards; ports
3000/55424 are clear. Named volume `odoo-wave124-isolated-data` is preserved,
not claimed as a backup. No shared container or data was touched.

The durable evidence root is
`/home/xiro/.local/state/opencode/odoo-wave124-sale-analytic-delivered/`.
`baseline/run-001/` and `integrated/run-001/` retain original suite/process logs,
snapshots, exits and manifests. `integrated/run-001/baseline-equivalence.json`
records the saved-evidence comparison; `final-review/qa-approved.json` records
the independent review. Its manifest `final-review/qa-output-shas.txt` has
SHA-256 `18dd52c358e8a10e66855c88360cd76a5de0781698379dbe24c2c6ddb65f3ecc`.
`final-review/isolation-shutdown-proof.json` and `shutdown-output-shas.txt`
record the guarded service teardown and retained volume. Exact-head eight-check
CI and publication are separate later gates, not attested by this local proof.

**Limits remain:** original Wave 123 session preservation is false/unresolved;
actual historical deletion attribution and expiry remain unknown. Isolated
continuation does not repair that loss. No automatic helper integration,
query/domain/addon dispatch, full delivery workflow, fine-grained ACL/record-rule
or cross-company enforcement, ORM/context or full/live Odoo/browser parity is
established. Overall Odoo parity remains incomplete.

## Normalized line delivery-method selection (Wave 123)

**Partially ported: normalized pure selection only.** Public
`computeSaleLineQtyDeliveredMethod(input: SaleLineQtyDeliveredMethodInput): string | false`
ports pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`
`addons/sale/models/sale_order_line.py:1111-1138` (decorator `:1110`).
The stored/precomputed Selection field is at `:272-284`. The base consumable
hook at `:1140-1141` returns `manual`; the `sale_stock` override at
`addons/sale_stock/models/sale_order_line.py:178-179` returns `stock_move`.
Supporting product fields are at `addons/sale/models/product_template.py:15-21,29-38`.
These references do not establish installed-addon integration.

All six input fields are required and readonly: `isExpense` and `hasProduct`
are Boolean; `productType`, `serviceType`, `consuDeliveryMethod` and
`reinvoicePolicy` are `string | false`. False selections are literal false,
not null or undefined. `hasProduct` means source product-record truthiness.
Callers supply normalized product/expense facts, resolve product service
tracking and the consumable hook, determine installed addons/overrides and
perform access checks. Codes are open strings, not a closed enum. No
validation, coercion, defaults, lookup, callbacks or dependencies are added.

Each call starts with `manual`, with no stored/prior method input. Expense
selects `analytic` without reading product type, service type or hook.
Otherwise the first product-type read selects `serviceType` for service;
only a second product-type read can select `consuDeliveryMethod` for consu.
Other product types keep `manual`. Only an exactly manual candidate reads
`hasProduct`; only a present product then reads `reinvoicePolicy`. Any policy
other than literal `no`, including false or an unknown code, promotes that
candidate to `analytic`. Non-manual candidates, extension codes and false
results pass through unchanged. Evaluated getter errors propagate with their
original identity. Skipped getters stay skipped. Inputs are not mutated.

Focused public-entrypoint tests in
`packages/addon-sale/tests/line-delivery-method.test.ts` cover branch/policy
matrices, missing products, open service/hook codes, literal false, exact lazy
and repeated normalized reads, Error identity, frozen inputs, mutation checks
and repeated calls. Read traces concern only the six normalized properties;
they do not establish live ORM relation/getter, recordset batch initialization,
stored-selection coercion or arbitrary invalid-input parity.

**Unchanged and gaps:** Wave 101 stored delivery-method reads remain as-is.
No API recompute, quantity computation, writes, schema changes or automatic
integration are added. Full delivery/stock/analytic workflows, selection
storage/coercion, fine-grained ACLs/record rules, cross-company restrictions,
ORM/context and live Odoo/browser parity remain gaps. Independent coordinator
regression evidence is complete under the later approved mixed-target disposition
below, not as automatic integration. Overall Odoo feature parity is incomplete.

### Interrupted independent QA and continuation (Wave 123)

This subsection preserves the incident-time record. Its pending authorization
and hard-stop statements are historical; the later approved isolated disposition
is recorded in the next subsection. The original failure is not reclassified.

**Blocked, not a passing integrated QA result.** Independent saved-evidence
review at exact commit `dde8db1056c9528d8afdab38d04c3957de6c553e`
(parent `21e64e3e06e3df5f186db0b7eb3e9d673c83d654`, reviewed tree
`1cf559c93b0841ffb0360098ed663ad92f08f4db`) confirmed the following:

- All 13 integrated gates passed, including 628 fresh local-only root checks
  (zero cached), 48 focused / 529 sale / 3,653 API / 89 canonical web checked
  tests. All 2,536 source results/errors and normalized read sequences matched,
  with frozen inputs and repeated calls. These are saved results, not reruns.
- PostgreSQL stored-amount controls passed 397/397; PostgreSQL delivery-method
  controls passed 89/89; stored-amount HTTP controls passed 397/397. Exact parent
  projections and named results matched, with the eight previously documented
  metadata replacements retained. Stored HTTP used 400 dataset calls: each of
  four handlers returned 85×201, 14×400 and 1×403. Its four post-logout calls
  are already included in those totals.
- Method HTTP recorded one passing snapshot control and 88 failures, all
  unexpected 429 / `ThrottlerException`. Its captured-fixture cleanup passed.
  Cleanup reached old-cookie verification after a successful logout status
  check, but the first route returned 429 instead of 403; the other three
  checks were not reached. The exception prevented the original
  `SUMMARY` / `RESULTS` / `TRANSPORTS` emission. The reconstructed named
  observations match the original log and all 89 parent names; they are not
  an original successful summary.
- All four captured-fixture cleanup records report zero residue. This does
  **not** establish unrelated-session preservation. The run exited 1, with no
  final proof, final session-cleanup result or successful output manifest.
  API exit and clear port 3000 are saved coordinator observations, not a new
  live check by this reviewer.

**Rate-limit incident.** `apps/api/src/app.module.ts:59,76` applies the global
100-request / 60-second guard. The four dataset handlers are separate
(`apps/api/src/web/web.controller.ts:108–148`). Sealed `http-v2.sh` runs both
HTTP suites in the same API process. The first suite consumed 100 requests
per handler; the second began before that window could end. This supports
shared throttle exhaustion, not method behavior failures. The previously
fetched [throttler 6.8.0 documentation](https://github.com/nestjs/throttler/blob/v6.8.0/README.md)
describes default per-IP/per-endpoint accounting and process-local storage.
No throttle or application change is proposed.

**Session-preservation incident.** Before and after PostgreSQL, and before
HTTP, the createdAt list was `[1797606012287,1797883236713]`. The saved check
after failed HTTP found only `[1797883236713]`, zero Wave 123 prefix residue
and no remaining newly created QA session. The check compares createdAt only,
not session identity or all columns. Unchanged pre-existing
`apps/api/src/session/session.store.ts:69–76` prunes every row with
`expiresAt < record.createdAt` at login-time session creation; its existing
test at `session.store.spec.ts:79–105` requires that behavior. With absolute
14-day / idle 3-day configuration, the missing row's creation on
2026-12-18T15:00:12.287Z and HTTP start on 2027-01-01T18:10:24.897Z support
expiration pruning as a diagnosis. They do not prove its actual expiry or
which statement removed it. Original snapshots omit expiresAt. Reported
disabled statement logging does not supply deletion evidence. No restore,
synthetic session, expiry change or user waiver is established here.

**Remaining-only plan; later authorization required.** Preserve every prior
success and failure. Do not rerun gates, source comparisons, PostgreSQL or
stored HTTP suites, or the one successful method snapshot case. Authorize
and review a separate name-selected recovery harness first: the sealed helper
currently rejects filters and requires complete runs. Select exactly the 88
failed names in parent order, preserve assertions and fixture setup, and audit
that no successful named case runs. Use a fresh exclusively owned API process
with unchanged throttle limits, after approved fixture/session preflight.
Then prove logout and all four old-cookie 403 rejections, captured-fixture and
owned-session cleanup, process exit and port release. A new proof must combine
one original success with 88 separately attributed replacement results, reject
duplicate/missing names and retain the failed originals. It must keep the
historical session-preservation failure separate, never turn it green.

**Hard stop.** Publication and further live QA remain held pending the user's
session-loss decision and a separately approved recovery scope. Seek trusted
pre-deletion expiry/audit or backup evidence and an authorized recovery review;
a backup marker alone proves neither database coverage nor restorability.
Before any shared-database login, require non-secret expiry-aware preflight
that protects the remaining unrelated session throughout the run; never change
its expiry or recreate it. An isolated disposable QA database is an option
only with explicit later authorization and does not repair historical loss.
No full/live Odoo, browser or original-two-session preservation claim is made.

Evidence remains under
`/home/xiro/.local/state/opencode/odoo-wave123-sale-delivery-method/`:
`integrated/failure-v3/partial-output-shas.txt`,
`integrated/recovery-v4/blocked-output-shas.txt` and the original logs.
Independent review output is `independent-recovery/worker/`, including the
complete `continuation.md`, `verdict.json`, exact remaining case list,
hash checks and separate `output-shas.txt`. All 27 existing hash manifests
matched at review. This addition leaves the original worker evidence below
unchanged.

### Approved isolated recovery and independent evidence (2027-01-02)

**User-approved continuation; historical session loss remains unresolved.** The
user answered `Approve` to continuing in an isolated QA database without restoring
or recreating the missing pre-existing session. The approval covers only the 88
failed method HTTP controls and the unproved four-route revocation/final cleanup
checks. It does not authorize shared-database access, a preservation claim, or a
CI bypass. `isolated-recovery/user-approval.md` retains the question and answer.

The implementation commit `dde8db1056c9528d8afdab38d04c3957de6c553e` remains
unchanged. Recovery ran at `472437a9fa58e6cb419799782014973791abd95f`, whose
only later changes were the two incident ledgers. A fresh verified Mini worker
prepared the external harness; its 82 pure tests, typecheck through 1,800
dependency files, deterministic callback rewrite checks and syntax checks passed.
The coordinator reviewed the exact 88-name selection, original callback/setup/
cleanup bodies, exclusion of the original successful snapshot, target guards and
fail-closed missing opt-in. Only the coordinator made live QA requests.

The owned PostgreSQL 19 target was `127.0.0.1:55423/odoo_wave123_isolated`,
Compose project `odoo-wave123-isolated`, with a separately owned volume and pinned
image digest `sha256:4ea94de574c17f0372722806c949757050fbb1cd7648410fe45d6bba275cc00e`.
All 515 committed migration names/checksums matched. The unchanged bootstrap seed
created only its minimal prerequisites; sessions and business fixtures began
empty. No shared data, session or credential was copied, restored or modified.

| Evidence | Preserved result or approved remaining-only result |
| --- | --- |
| Original 13 integrated gates | Retained, not rerun: 628 fresh root checks / zero cached; 48 focused / 529 sale / 3,653 API / 89 canonical web checked tests; all 2,536 source comparisons. |
| Original PostgreSQL | Retained 397 stored-amount and 89 delivery-method controls, with exact-parent results/projections and the documented eight metadata replacements. |
| Original HTTP | Retained 397 stored-amount controls and one successful named method snapshot; all original 88 throttled failures and missing final outputs remain preserved. |
| `run-approved-002/method-recovery.log` | Exactly 88/88 failed-name replacements passed in parent order; no duplicate/missing names and zero invocations of the original successful named snapshot. |
| Recovery transport | Exactly 92 dataset calls: each of four handlers returned 15 expected 201s, six expected 400s and two expected 403s. All four real revoked-cookie calls returned 403. |
| Cleanup and sessions | Fifth captured-fixture cleanup passed with zero residue. Isolated sessions were zero before/after; all 26 bootstrap/business counts were unchanged. The read-only checks deleted no rows and inspected no shared sessions. |
| Combined coverage | 486 logical HTTP controls across mixed targets, not a fresh 486-control run. The 492 retained-plus-replacement dataset calls contain 400 expected 201s, 80 expected 400s and 12 expected 403s. Failed original method attempts are retained separately, not counted as passing replacements. |

**Preserved launch and shutdown failures.** `run-approved-001` exited 1 in the
readiness command before any control or session check. Its original stderr/exit
detail was not retained; a possible startup-log/listen race remains unproved.
Owned API PID `112078` was stopped with observed returncode `-15`. The corrected
coordinator runner captures bounded command stderr and puts the required read-only
session precheck before one readiness request. The sealed harness was unchanged;
no completed control was repeated. `run-approved-002` and its offline combined
verifier both exited 0. No throttle change, retry of 429s, status substitution,
mock, alternate client IP or shared-database login was used.

Successful-run API PID `125755`, start tick `67874204`, received coordinator
SIGTERM after completion. Its truthful lifecycle is `exitCode: null`,
`exitSignal: "SIGTERM"`, not exit 0; process identity and exit were observed, and
port 3000 is clear. The first database-shutdown guard exited 1 before teardown
because `docker ps` returned a short ID while the saved ID was full-length. A
separate preserved correction used `--no-trunc`, rechecked the exact project,
owner, mount and sole network member, then removed only the owned container and
network with Compose down. The owned named volume is preserved; ports 3000 and
55423 are clear. No shared container or data was targeted.

The coordinator's offline final review rechecked 15 preserved manifests without
rerunning live controls. The immutable combined proof retains
`originalIntegratedQa: "blocked"`, `historicalSessionPreservation: false`,
`mixedTarget: true`, `fresh486ControlRun: false`,
`sharedDatabaseAccessByRecovery: false` and `publicationAuthorized: false`.
That last field leaves publication/CI decisions to separate guards; it is not
rewritten by the later accepted isolated disposition. Actual deletion attribution
and the missing row's expiry remain unknown. No original-two-session preservation,
fresh full-suite, browser, live Odoo or automatic-compute integration claim is made.
Publication requires this documentation-only evidence change with normal hooks;
merge separately requires all eight checks on the exact published head.

Durable evidence is under the Wave 123 root above:
`isolated-recovery/harness/`, `database/`, `database-review/`,
`run-approved-001/`, `coordinator-review-v2/`, `run-approved-002/` and
`final-review/`. The sealed harness manifest SHA-256 is
`a4acf05250d3559e61ccf830fa91ce972d6f4b5b14a8d02a124c5cba60570f54`;
successful runtime manifest is
`fd3637faf3c49894e641eb0f68d1d16664c409dcb709d8147f705c85bbec5456`;
combined proof is
`4c8f464c0a1e2e61255cfee63b2cd97131d90ded51ca5a612f47258e0d074af0`.
`final-review/output-shas.txt` seals the offline review and owned-resource shutdown.
The original incident, implementation/review checkouts, branches, scripts and
failures remain retained.

### Worker verification (Wave 123)

Worker identity is `xingchi/gpt-6.1-sol`, terminal
`term_38c0ebd4-74dc-4571-a9a9-fda8492df6fc`, checkout
`/home/xiro/orca/workspaces/odoo/wave123-sale-delivery-method`, exact parent
`21e64e3e06e3df5f186db0b7eb3e9d673c83d654`. Durable evidence root is
`/home/xiro/.local/state/opencode/odoo-wave123-sale-delivery-method/`;
worker scripts, exact command files, output and exit codes are in `worker/`.
Checks use inert database URLs on port 1; no worker database/API process runs.

Coordinator-prepared source evidence contains 2,536 sealed cases: 2,464 plain
combinations and 72 read probes (44 evaluated errors and 28 skipped probes).
The reference executes the pinned source method on record doubles, with a
documented adapter for the resolved consumable hook; the actual base hook is
also executed. The original comparator's two TS1375 diagnostics remain;
`source/compare-module.ts` adds only `export {};`, with its remaining body
and source assertions unchanged. No source reference was regenerated here.

The exact-parent controls passed 397 stored-amount and 89 focused stored
method cases before dispatch. The original focused script passed 81/89;
eight metadata-only insertion-order assertions were replaced with exact
key-set/value assertions in `baseline/method-stored-controls-v2.ts`. Selection
array order stayed exact. The 397 controls and 81 passing focused controls
were not repeated. These are unchanged API controls, not integration of the
new compute. Original failures and passing replacements remain in `baseline/`.
Preserved setup failures and bounded recovery:

- Initial `bun run lint:boundaries` failed with exit 127 because `depcruise`
  was absent (`03-boundaries.log`). After Orca reported that the coordinator
  had stopped and directed the worker to decide, `bun install --frozen-lockfile`
  ran once. It installed 581 packages, ran Husky prepare and retained one
  blocked postinstall. This install preceded the coordinator's later bounded
  setup authorization; it was not repeated and the postinstall was not trusted.
  Original command, output, exit and before/after status are preserved.
- The replacement boundary command was stopped by the shell tool's 200-second
  timeout (`03b-boundaries.log`, `03b-timeout.txt`). It reported SIGTERM;
  no exit code returned to the wrapper and no gate process survived. The
  replacement `03c-boundaries.log` passed without a shell timeout. Successful
  format, lint and sale checks were not replayed for this setup recovery.
- The first API typecheck failed with 206 errors in 70 files because generated
  client types were absent (`05-api-check.log`). The coordinator authorized
  exactly one existing `bun run --cwd packages/pkg-db generate` with inert
  port-1 URLs. Generation and replacement results are listed below; no
  migration, reset, schema/config change or database access was performed.

- The first generation was interrupted by a server restart, without a
  completion/exit receipt (`00-generate.log`, `00-generate-interruption.txt`).
  No process survived and no later gate ran. After a new explicit coordinator
  authorization, exactly one retry passed (`00-generate-retry.log`): existing
  Prisma 7.10.1 generated only ignored `src/generated/prisma` output. The
  update notice was not acted on. Before/after status and protected-file
  hashes matched; manifests, lockfile, schema and configuration stayed unchanged.
  The interrupted run remains distinct from the successful retry.

Effective local gates under actual Bun `1.5.0+9749a871a` (the manifest's
package-manager declaration is unchanged):

| Command | Result / durable worker log |
| --- | --- |
| `bun fmt` | Passed, 12,160 files; `01-fmt.log`. |
| `bun run lint` | Passed; `02-lint.log`. |
| `bun run lint:boundaries` | Passed, 10,671 modules / 23,080 dependencies; `03c-boundaries.log`. Missing-command and timeout predecessors remain preserved. |
| `bun run --cwd packages/addon-sale check` | Passed, 126 files; `04-sale-check.log`. |
| `bun run --cwd apps/api check` | Passed, 2,467 files; `05b-api-check.log`; original missing-client failure retained. |
| `bun run check --cache=local: --cache-dir=<worker>/root-check-cache` | 628 successful / 628 total, 0 cached; `06-root-check.log`. Cache absent beforehand, recorded in `root-cache-before.txt`; remote caching disabled by flags. |
| `bun test --check ./packages/addon-sale/tests/line-delivery-method.test.ts` | 48 passed / 2,909 assertions; `07-focused.log`. |
| `bun test --check --cwd packages/addon-sale` | 529 passed / 3,899 assertions; `08-sale-tests.log`. |
| `bun test --check --cwd apps/api` | 3,653 passed / 7,393 assertions; `09-api-tests.log`. |
| `bun run --cwd apps/web test --check` | 89 passed / 1,043 assertions via canonical vendor-excluding script; `10-web-tests.log`. |
| `WAVE123_SALE_ENTRY=<checkout>/packages/addon-sale/index.ts bun <evidence>/source/compare-module.ts` | All 2,536 cases matched results/Error identity and normalized reads, two calls per frozen input; `11-source-comparator.log`. Includes 44 expected errors and 28 skipped probes. |
| `bun run format:check` | Passed, 12,160 files; `12-format-check.log`; repeated after final ledger updates in `12b-format-check.log`. |

`<worker>` is the durable worker directory above; `<evidence>` is its parent;
`<checkout>` is this worker checkout. Runners `gates-01.sh` through
`gates-05.sh` preserve exact commands, inert URLs, failures and bounded
replacements. No successful setup gate was replayed. No remote-cache
account retry, currency-test TS2307 debt replay/fix or historical full-suite
replay was performed or claimed. At this earlier worker stage, independent
coordinator PostgreSQL/HTTP verification was pending; the later approved evidence
is recorded above. These local controls do not establish automatic integration.

## Normalized combo-item display price (Wave 122)

**Partially ported: normalized pure allocation only.** Public
`computeSaleLineComboItemPrice`, `SaleComboBasePrice` and
`SaleLineComboItemPriceInput` implement the raw arithmetic of pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:954-1012`. The unchanged caller routing
is at `:856-871`; the linked line's `_get_display_price_ignore_combo` is
`:873-890`. This is not the selected item's own pricelist price.

Callers supply the linked combo product's already-resolved display price,
the unique nonempty combo relation in source order, a selected member's
canonical bigint identity, each base amount/currency, and the item's extra
plus the product helper's already-resolved no-variant extra in the item
currency. Callers own finite supplied-number normalization, positive finite
rounding, canonical dates/rate rows/root company, linked product/template/item
membership, currency/company/date context and access checks. No sorting,
deduplication, identity coercion, runtime validation or ORM lookup is added.
Missing relations and invalid inputs are outside this normalized contract;
arbitrary getter/read parity is not promised.

Every base is converted separately, including same-currency rounding, through
public `@odoo/pkg-currency` `convert`. Public
`@odoo/pkg-tax/python-sum` `pythonSum` preserves Python 3.12+ compensated
sums for both bases and rounded shares. A nonzero total allocates
`convertedBase * comboProductPrice / totalBase`, in that order, then rounds
with public `roundCurrency`. A zero total, including signed cancellation,
rounds one equal share and uses it for every combo. The unrounded delta is
added only to the last source combo. Both total and delta use Python-truthy
`!== 0` guards, including intermediate NaN. Extras are added together before
one conversion, even at zero product price or for a non-last selection. The
selected adjusted share plus converted extra has no final rounding, clamp or
Monetary coercion. Intermediate primitive errors and raw non-finite results
are not caught, translated or sanitized.

Currency source is `odoo/addons/base/models/res_currency.py:174-216,225-241`
(rate selection and quotient/inverse), `:289-296` (round) and `:359-378`
(convert). The worker read the requested surrounding `:168-216` bounds.
The source minimum is Python 3.12; the sealed reference uses Python 3.13.1.
Focused entrypoint-only tests are `line-combo-price.test.ts` and
`line-combo-price-scale.test.ts` (split for the 300-line rule). They cover
ordered allocation/residuals, signed cancellation and compensated sums,
combined extras, currency contexts/rounding, exact binary operation order,
finite-scale errors, intermediate non-finite guards, raw final non-finite
results, and frozen/repeated inputs.

**Unchanged and gaps:** stored/stale reads, API fields, writes, onchanges and
automatic recomputation are unchanged. Coarse anonymous cross-company reads
remain; fine-grained accounting ACLs, record rules and cross-company
restrictions remain absent. Automatic integration, linked-record/pricelist/
no-variant resolution, full ORM/context behavior and live Odoo/browser parity
remain gaps. This wave does not establish full feature or project parity.

### Worker verification (Wave 122)

Worker identity: `xingchi/gpt-6.1-sol`, session
`ses_d2f06a408ffeOWO31NTJyv0q6e`, terminal
`term_9f8ee756-d5a5-49da-8686-e54efe376f31`, checkout
`/home/xiro/orca/workspaces/odoo/wave122-sale-combo-price`, exact parent
`f0c4c2a09263fb4f2cd0234e0cc6ba3d520e1752`.
Durable worker scripts/logs are under
`/home/xiro/.local/state/opencode/odoo-wave122-sale-combo/worker/`.
Effective local gates passed under Bun `1.5.0 (9749a871a)` (installed toolchain;
manifest package-manager declaration remains unchanged):

| Command | Result / durable log |
| --- | --- |
| `bun install --frozen-lockfile` | Passed; 581 packages, unchanged lockfile, Husky prepare restored the initially absent configured hook entry; one blocked postinstall retained. `install.log`. |
| `bun fmt` | Passed, 12,158 files; `01b-fmt.log`. |
| `bun run lint` | Passed, full root lint; `02b-lint.log`. |
| `bun run lint:boundaries` | Passed, 10,669 modules / 23,076 dependencies; `03b-boundaries.log`. |
| `bun run --cwd packages/addon-sale check` | Passed, 124 files; `04b-sale-check.log`. |
| `bun run --cwd apps/api check` | Passed, 2,466 files; `05b-api-check.log`. |
| `bun run check --cache=local: --cache-dir=<worker>/root-cache-fresh-01` | 628/628 successful, 0 cached; directory absent before run, remote caching disabled by flags, tool warned no caches enabled; `06-root-check.log`, `fresh-cache-proof.txt`. No remote-cache success claim. |
| `bun test --check ./packages/addon-sale/tests/line-combo-price.test.ts ./packages/addon-sale/tests/line-combo-price-scale.test.ts` | 44 passed / 112 assertions; `07-focused.log`. |
| `bun test --check --cwd packages/addon-sale` | 481 passed / 990 assertions; `08-sale-tests.log`. |
| `bun test --check --cwd packages/pkg-tax` | 5,922 passed / 47,645 assertions; `09-tax-tests.log`. |
| `bun run --cwd packages/pkg-currency test` | 1,318 runtime tests / 1,750 assertions; `10-currency-runtime.log`. Supplemental only; the retained five TS2307 currency-test typecheck errors were not rerun, fixed or relabeled. |
| `bun test --check --cwd apps/api` | 3,653 passed / 7,393 assertions; `11-api-tests.log`. |
| `bun run --cwd apps/web test --check` | 89 passed / 1,043 assertions via canonical vendor-excluding script; `12-web-tests.log`. |
| `bun run format:check` | Passed, 12,158 files; `13-format-check.log`; repeated after ledger edits before commit. |
| `bun <evidence>/source/compare-worker-finite.ts` | 4,569 exact source results/errors matched, repeated with frozen inputs and mutation checks; `14c-worker-compare.log`. |

`<worker>` is the durable worker directory above; `<evidence>` is its parent.
Preserved failures and bounded recovery:

- Initial sale typecheck rejected the test shim's unsupported
  `toHaveProperty` matcher (one TS2339, `04-sale-check.log`). The assertion
  now inspects the error code with an existing matcher. Format/lint/boundaries
  and sale typecheck were rerun because the test source changed; the original
  passing logs and checked scripts `gates-01.sh` / `gates-02.sh` remain.
- Initial API typecheck found 206 errors in 70 files because generated client
  types were absent (`05-api-check.log`). With explicit coordinator approval,
  the existing `bun run --cwd packages/pkg-db generate` ran once using inert
  `DATABASE_URL`, `DIRECT_URL` and `SHADOW_DATABASE_URL` on port 1. It
  generated Prisma Client 7.10.1 into `src/generated/prisma`; the checked-in
  API/pkg-db TypeScript path mappings already resolve `@prisma/client` there.
  No shim/import/schema/provider/config change was needed. Generation and
  before/after unchanged tracked-file status are in `generate.log`,
  `generate-and-api.sh` and `generate-*-status.txt`. The API replacement
  passed, then only unfinished gates ran (`gates-03.sh`).
- The original read-only comparator matched every case twice but failed its
  final distribution assertion: it counted four negative infinities as
  negative, while the sealed summary counts only 900 finite negatives.
  `14-worker-compare.log` and the print-only diagnostic
  `14b-distribution-diagnostic.log` preserve both failures. The coordinator
  supplied `compare-worker-finite.ts`, changing only finite-negative
  classification. That replacement passed all 4,569 cases, including 54
  `overflow_error`, 73 `value_error`, 1,375 zeros, 0 negative zeros and 8
  raw infinities (four per sign). The sealed reference was not changed.
  No allocation change or repeat of passed suites was made for this tool bug.

Normal hooks use the unchanged `.husky/_` configuration and installed
`.husky/_/pre-commit` entry. Actual normal-commit hook output is retained in
`worker/commit.log` and reported with the final commit, not inferred merely
from hook-file presence. No hook bypass or hooksPath change is permitted.
The fresh gate ran without remote caching; any commit-time cache warnings
remain in that hook log, without retries or account work.
The read-only sealed reference executes the pinned combo/currency methods on
normalized record doubles with a documented rate-row adapter; it is not live
Odoo, SQL/ORM or getter-parity proof. Independent source/PostgreSQL/HTTP
verification subsequently **passed**; the coordinator evidence is recorded
below in a separate documentation-only change.
No worker database, migration or API server operation was run. The explicitly
approved generation step writes ignored local client artifacts only.

### Independent Wave 122 verification (2027-01-01)

The coordinator reviewed and fast-forwarded the sole worker implementation
unchanged: `60e3d458ea16796b0c0e05591fc262997133184c`, tree
`4b25cee0d1adba4b7d04b6ac65a645598731dc62`, exact parent
`f0c4c2a09263fb4f2cd0234e0cc6ba3d520e1752`. The committed six-file diff
is byte-identical to the reviewed staged snapshot; its pre-hook staged tree
equals its committed tree. Actual traced normal worker hooks executed
lint-staged, staged formatting, full lint, boundaries and 628 root checks
(617 cached). Five HTTP 402 warnings remain in `worker/commit.log`, without
retry, account changes or a remote-cache success claim. The original worker
report remains unchanged; its table drops leading zeroes from log names
01–09, while the actual files and canonical command/result ledgers retain them.

Durable evidence root is
`/home/xiro/.local/state/opencode/odoo-wave122-sale-combo/`. Source inputs,
exact-parent PostgreSQL baseline, worker review and unchanged integration are
sealed in `source/`, `baseline/`, `coordinator-review/` and `integration/`.
The baseline passed 397/397 controls before the export existed. The independent
committed-worker comparison and integrated comparison each matched all 4,569
sealed source results/errors, including 54 expected `overflow_error`, 73
expected `value_error`, 900 finite negatives, 1,375 zeros, no negative zeros
and eight raw infinities (four per sign). Every input was frozen, checked for
mutation and called twice. Comparisons use `Object.is`, not tolerance.
The source oracle executes pinned combo/currency methods on normalized record
doubles with the documented rate-row adapter. It is not a live ORM, SQL,
getter/read-order or browser differential.

All 15 integrated gates passed on that exact implementation. Commands ran from
the coordinator checkout; `<evidence>` below means the durable root above.

| Gate / exact command | Independent result / durable `integrated/` log |
| --- | --- |
| `bun fmt` | Passed; `gate-fmt.log`; tracked files remained unchanged. |
| `bun run lint` | Passed full root lint; `gate-lint.log`. |
| `bun run lint:boundaries` | Passed; `gate-boundaries.log`. |
| `bun run --cwd packages/addon-sale check` | Passed; `gate-sale-typecheck.log`. |
| `bun run --cwd apps/api check` | Passed; `gate-api-typecheck.log`. |
| From `apps/api`: `bun check --no-script --force --rootDir / <evidence>/baseline/stored-matrix.ts <evidence>/baseline/session-check.ts <evidence>/source/compare-finite.ts` | Passed harness/comparator typecheck; `gate-qa-typecheck.log`. |
| `bun run check --cache=local: --cache-dir=<evidence>/integrated/root-check-cache` | 628/628 successful, 0 cached; absent cache directory before run, local-only flags, no remote-cache success claim; `gate-root-check.log`. |
| `bun test --check ./packages/addon-sale/tests/line-combo-price.test.ts ./packages/addon-sale/tests/line-combo-price-scale.test.ts` | 44 passed; `gate-focused.log`. |
| `bun test --check --cwd packages/addon-sale` | 481 passed; `gate-sale.log`. |
| `bun test --check --cwd packages/pkg-tax` | 5,922 passed; `gate-tax.log`. |
| `bun run --cwd packages/pkg-currency test` | 1,318 runtime tests passed; `gate-currency-runtime.log`; supplemental only, not currency-test typecheck success. |
| `bun test --check --cwd apps/api` | 3,653 passed; `gate-api.log`. |
| `bun run --cwd apps/web test --check` | 89 passed through the canonical vendor-excluding script; `gate-web.log`. |
| `bun <evidence>/source/compare-finite.ts` | 4,569 matched; byte-identical to the committed-worker comparison; `gate-source.log`. |
| `bun run format:check` | Passed; `gate-format-check.log`. |

After the gates, guarded `bun <evidence>/baseline/stored-matrix.ts` passed
397/397 controls on the existing Docker PostgreSQL database. The owned API
then started from this checkout; the same command with `--http --batch=0`
passed 397/397 authenticated HTTP controls. Both modes have exactly the same
case order, results and stored projections as the exact-parent baseline.
Across `call_kw`, path-qualified `call_kw`, `call_button` and path-qualified
`call_button`, each variant made 100 calls: 85 expected HTTP 201, 14 expected
HTTP 400 and one expected HTTP 403. Total: 400 calls, 340/56/4 respectively.
These are unchanged stored-read/transport controls, not automatic integration
of the new pure compute or a new historical-suite replay.

Each of the baseline, PostgreSQL and HTTP runs removed only its captured
fixtures, with zero residue: 16 orders, 64 lines, one unit, five templates,
four sale sidecars and five variants per run. Both older unrelated sessions
remain unchanged; owned sessions were revoked. The final session check is
read-only and deleted zero rows. The owned API process exited and port 3000
is clear. No database reset or migration ran. Fine-grained ACLs, record rules,
cross-company restrictions, automatic recomputation, full ORM/context behavior
and live Odoo/browser parity remain gaps; full feature parity is not claimed.

The first outer launcher failed on a shell `cut` delimiter quoting error before
the sealed runner, any gate, database call or API process started. Its original
result and absence proof remain in `integrated/launch-v3-result.json` and
`launch-v3-failure-proof.json`. The corrected `launch-v4.sh` passed its exact
manifest check and ran the unchanged `run-focused-v3.sh` once. No completed
gate was repeated. Earlier worker setup/typecheck and comparator failures remain
preserved with their passing replacements. The five known currency-test TS2307
errors were not rerun, fixed or relabeled. Final QA proof, command logs and
captured-fixture/session/process receipts are in `integrated/proof.json`,
`gates.log`, `postgresql.log`, `http.log` and `output-shas.txt`. The integrated
input-manifest SHA-256 is
`4ddb40b3df94f56cb0e6f0bb7299b445fa5a65bc5da8f82c6ce341af67efa007`;
the output-manifest SHA-256 is
`a27704f07d33053b94c3255b9175965c562ee729c90886423db059eb772fd568`.

## Seams

- **`pkg-tax`** (`packages/pkg-tax`): every monetary amount is its
  `computeBaseLinesTaxDetails` (Odoo `_add_tax_details_in_base_lines` plus
  `_round_base_lines_tax_details`) followed by `getTaxTotalsSummary` (Odoo
  `_get_tax_totals_summary`). A sale line crosses the seam as a pkg-tax
  `BaseLineInput`; `sale.order.line._prepare_base_line_for_taxes_computation`
  (`sale_order_line.py:1063-1095`) is the caller's adapter and is not ported.
  The fiscal-position mapping of `_compute_tax_ids` is pkg-tax's `mapTax`
  (`@odoo/pkg-tax/fiscal-position`).
- **`addon-product`** (`packages/addon-product`): the pricelist price
  arithmetic is `computePricelistItemPrice` and the discount test is
  `isDiscountRule`. The pricelist rule engine `_get_product_rule`
  (`product_pricelist.py:140-152`) is a gap there, so
  `_compute_pricelist_item_id` takes a resolver callback.

## `sale.order` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_priced_lines` | `722-723` | the `displayType` filter in `computeSaleOrderAmounts` / `computeSaleOrderTaxTotals` | **Ported** (a display line is not priced). |
| `_compute_amounts` | `726-741` | `computeSaleOrderAmounts` | **Ported** for `amount_untaxed`, `amount_tax` and `amount_total`, read from the pkg-tax summary. Gap: the sale line base-line preparation and the early-payment lines are the caller's (see below). Evidence: `tests/order-amounts.test.ts`. |
| `_add_base_lines_for_early_payment_discount` | `743-780` | none; `earlyPaymentDiscountLines` input | **Gap**: the caller builds the mixed early-payment base lines. The totals function applies them exactly like priced lines when supplied. |
| `_compute_invoice_status` | `865-917` | `computeSaleOrderInvoiceStatus` | **Ported** for the pure status logic: non-`sale` orders are `no`, closed invoicing is `invoiced`, and the line-status grouping, special-line filtering and upselling branches follow Odoo. The line statuses, `_can_be_invoiced_alone` and the downpayment/display domain values are inputs. Evidence: `tests/order-invoice-status.test.ts`. |
| `_compute_tax_totals` | `1182-1194` | `computeSaleOrderTaxTotals` | **Ported**: returns pkg-tax's full tax totals summary. Evidence: `tests/order-amounts.test.ts`. |
| `_unlink_except_draft_or_cancel` | `1490-1499` | `beforeUnlink: assertSaleOrderUnlinkable` in `apps/api/src/web/web.writes.sale-order.ts` | **Ported** for the stored state rule: only `draft` and `cancel` are deletable; `sent` and `sale` raise HTTP 400 with Odoo's message. Evidence: `apps/api/src/web/web.writes.sale-order.unlink.spec.ts`. |

## `sale.order.line` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name` | `524-539` | `computeSaleLineName` | **Partially ported**: the branch dispatch and the multiline join of `_get_sale_order_line_multiline_description_sale` (`:541-569`). The variant description (`:571-619`) and downpayment description (`:621-651`) are inputs; translation (`env._`) is not ported. Evidence: `tests/line-name.test.ts`. |
| `_compute_product_uom_qty` | `686-690` | `computeSaleLineProductUomQty` | **Ported**. Evidence: `tests/line-uom.test.ts`. |
| `_compute_product_uom_id` | `692-701` | `computeSaleLineProductUomId` | **Ported**. Gap: `product.template._default_uom_id()` needs the `uom` data record (an `addon-product` gap), so the caller passes the unit UoM. Evidence: `tests/line-uom.test.ts`. |
| `_compute_tax_ids` | `716-752` | `computeSaleLineTaxIds` | **Partially ported**: combo lines get none, product taxes or the company sale tax are selected, and the fiscal position maps them through pkg-tax `mapTax`. Gaps: the per-company grouping and tax cache (`:718-743`) are ORM state, and the `recompute_unit_price_on_tax_change` trigger (`:745-749`) is a context side effect. Evidence: `tests/line-taxes.test.ts`. |
| `_compute_pricelist_item_id` | `758-768` | `computeSaleLinePricelistItemId` | **Partially ported**: the no-product/display/no-pricelist guards and the `_get_pricelist_kwargs` (`:906-913`, quantity or 1.0). Gap: `product.pricelist._get_product_rule` is not ported in `addon-product`; the caller resolves the rule. Evidence: `tests/line-pricelist.test.ts`. |
| `_compute_price_unit` | `770-807` | `computeSaleLinePriceUnit` | **Partially ported**: every skip branch (no order, downpayment, global discount, invoiced quantity, cost-reinvoice expense), the manual-price test through pkg-currency `compareCurrencyAmounts`, the forced-recompute branches, the product/UoM zero case, and the display-price reset. Gaps: the tax-included adaptation of `_reset_price_unit` (`:835-850`) is a callback, and automatic combo item display-price integration remains a gap (normalized pure helper: `:954-1012`, Wave 122). Evidence: `tests/line-pricelist.test.ts`. |
| `_get_display_price_ignore_combo` | `873-890` | inside `computeSaleLinePriceUnit` | **Partially ported**: the pricelist price, the `_show_discount` test (sale `product_pricelist_item.py:9-14`, plain discount at `product_pricelist_item.py:312-320`) and `max(base_price, pricelist_price)`. Gap: `_compute_price_before_discount` (an `addon-product` gap) is an input. |
| `_get_combo_item_display_price` | `954-1012` | `computeSaleLineComboItemPrice` | **Partially ported** for normalized supplied linked combo price, ordered base amounts and combined extras; see [Wave 122](#normalized-combo-item-display-price-wave-122). Caller routing and ORM/context integration remain gaps. |
| `_compute_amount` | `1079-1089` | `computeSaleLineAmount` | **Ported**: `price_subtotal`, `price_total` and `price_tax` from pkg-tax's rounded base line. Evidence: `tests/line-amount.test.ts`. |
| `_compute_discount` | `1015-1046` | `computeSaleLineDiscount` | **Partially ported** for supplied normalized facts, prices, rule visibility and precision; see [Wave 121](#sales-line-discount-compute-wave-121). Source declares a stored/precomputed editable Float; automatic integration remains a gap. |
| `_compute_qty_to_invoice`, `_compute_invoice_status` | `1363-1436` | `computeSaleLineQtyToInvoice`, `computeSaleLineBaseInvoiceStatus` | **Ported** for supplied values in [Wave 104](#base-line-invoicing-wave-104). The order compute still accepts line statuses. |
| `_can_be_invoiced_alone` | `1439-1449` | `canBeInvoicedAlone` input | **Gap**: the caller resolves the discount product. |
| `_prepare_base_line_for_taxes_computation` | `1063-1095` | none | **Gap**: the caller prepares pkg-tax base lines (tax records, partner, rate, document tax mode, special type). |

## Read flow: sale order -> deliveries -> invoices

`apps/api/src/sale-flow-read/` (`SaleFlowReadService`, no route, not
registered in AppModule) reads one sale order by id through the Prisma client
and returns one typed flow object:

- **order**: the `sale_order` row with its lines. `invoice_status` is recomputed
  with `computeSaleOrderInvoiceStatus` from the stored line statuses,
  `invoicing_closed`, and `_can_be_invoiced_alone` resolved against
  `CompanySale.sale_discount_product_id`; the stored status is returned beside
  it. Amounts are the stored `amount_untaxed`, `amount_tax` and `amount_total`
  columns.
- **deliveries**: the `stock_picking` rows whose `sale_id` sidecar is the order
  (`sale.order.picking_ids` in `sale_stock`), each with its moves. The picking
  state is `computePickingState` over the stored moves, next to the stored
  state.
- **invoices**: the distinct `account_move` rows reached through the order
  lines' `sale_order_line_invoice_rel` invoice lines, restricted to
  `out_invoice`, `out_refund` and `out_receipt` like `_get_invoiced`
  (`isSaleDocument` is not a public `addon-account` entry point, so the set is
  applied in the query). Totals are `computeMoveAmounts` over the stored move
  lines.

Status and evidence: **verified** on a disposable PostgreSQL 19 database with
the full migration replay (`sale-flow-read.integration.ts`, 5 tests, 21
expects): a confirmed order with a done delivery and a posted invoice
(computed invoice status `to invoice`, picking state `done`, invoice totals
100 + 10 = 110), an `entry` move linked to the same order line excluded from
the invoices, an order without deliveries, a cancelled order with a cancelled
delivery, a missing id reading as null, and a malformed id rejected before the
database. It is not a differential against a running Odoo.

**Unknown / gaps**: the order amount recompute needs the sale line base-line
adapter (`_prepare_base_line_for_taxes_computation`), which is not ported, so
the stored amounts are returned; `delivery_status` is the stored column
(`sale_stock`'s `_compute_delivery_status` is not ported); invoice tax totals,
payment state and residuals are not recomputed; company record rules and
access rights are not modelled; and the refund search mentioned in
`_get_invoiced`'s comment is limited to the order line invoice links, like the
code itself.

## Web write surface: `sale.order` header + `order_line`

`apps/api/src/web/web.writes.sale-order.ts` and
`apps/api/src/web/web.writes.sale-order.totals.ts` serve the `sale.order` write
surface through the generic engine (`web.writes.ts`), with `order_line` declared
as a `One2ManyWrites` relation over `SaleOrderLine.orderId` and a minimal
`sale.order.line` read descriptor (`web.models.sale-order-line.ts`). See also
[Web write surface](web-write.md). Status: **verified by fake-delegate unit
tests** (`apps/api/src/web/web.writes.sale-order*.spec.ts`), not a differential
against a running Odoo 20.

- **Line totals** (`sale_order_line.py:1079-1089`, `_compute_amount`): on any
  header create/write and after any `order_line` command list,
  `syncSaleOrderTotals` builds one `@odoo/pkg-tax` base line per
  `SaleOrderLine` from `price_unit`, `product_uom_qty`, `discount`,
  `document_tax_mode` and `SaleOrderLineTax -> AccountTax`, then calls
  `computeSaleLineAmount` to store `price_subtotal`, `price_total` and
  `price_tax = price_total - price_subtotal`.
- **Order totals** (`sale_order.py:722-723` `_get_priced_lines`, `726-741`
  `_compute_amounts`): `computeSaleOrderAmounts` sums the non-display lines
  through the pkg-tax summary and stores `amount_untaxed`, `amount_tax` and
  `amount_total` on `SaleOrder`. `_compute_tax_totals` (`sale_order.py:1182-1194`)
  is the same summary and is not projected as a `tax_totals` field here.
  `_amount_by_group` does not exist in the pinned Odoo 20 source.
- **Exact tax limits (intentional)**: only `AccountTax.amountType = 'percent'`
  rows joined through `SaleOrderLineTax` are supplied; `fixed`, `division`,
  `code` and `group` taxes are skipped rather than guessed. Fiscal positions,
  repartition lines, rate versions, cash rounding, early-payment discounts
  (`sale_order.py:743-780`), global discounts, down payments, combo items and
  multi-currency conversion are not modelled (`rate: 1`, document currency
  only). `company.taxCalculationRoundingMethod` has no column in the schema,
  so `'round_per_line'` is used; currency rounding/decimal places come from
  `Company.currency` with a `0.01` / `2` fallback. Tax groups come from
  `AccountTaxGroup` (`name`, `sequence`, `preceding_subtotal`,
  `pos_receipt_label`), with a synthetic group when a tax has no group row.
  `document_tax_mode` is stored on `SaleOrder` (NOT NULL, defaulted to
  `'tax_excluded'` on create); there is no company tax-mode column to derive
  Odoo's `_compute_document_tax_mode` from.
- **Parent deletion guard** (`sale_order.py:1490-1499`, `_unlink_except_draft_or_cancel`):
  `beforeUnlink: assertSaleOrderUnlinkable` (`web.writes.order-unlink.ts`)
  reads each target's stored `state` inside the unlink transaction, before
  `deleteMany`, and rejects the whole batch when any id is missing or its
  state is not `draft` or `cancel` (`sent` and `sale` are refused). Odoo's
  message,
  `"You can not delete a sent quotation or a confirmed sales order. You must first cancel it."`,
  is returned as HTTP 400
  `BadRequestException` with a ` (sale.order <id>)` suffix; a missing row
  returns 400 `"sale.order record <id> not found"`. Empty id lists remain a
  no-op and duplicate ids do not cause false rejection. Missing/null/unknown
  stored state fails closed; Odoo's behavior for such rows is not verified
  here. Evidence: `apps/api/src/web/web.writes.sale-order.unlink.spec.ts`
  (fake-delegate transactional `callModel` specs over both `unlink` and
  `web_unlink`, checking that rejected batches leave parents and lines
  untouched). Those specs alone are not a real-PostgreSQL cascade or
  concurrency check. A separate coordinator smoke run verified the state
  matrix, batch rollback and own-line cascades with real PostgreSQL and HTTP;
  see [wave 91 smoke evidence](web-write.md#coordinator-postgresql-and-http-smoke-wave-91).
- **Unknown**: differential amounts against a live Odoo 20 for multi-currency,
  cash rounding, `round_globally`, tax groups with preceding subtotals and
  locale-specific rounding; the ORM recompute dependency graph
  (`@api.depends`) is replaced by the synchronous transaction hooks.
## Sales line safety (wave 94)

This is the parent `sale.order.order_line` command path only, based on clean
`odoo-old` commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`. The required
rewrite base is Wave 93 merge `3901b09020839514ce0f1ae1261746e01eb4b76c`.
`web.writes.sale-order.lines.ts:guardSaleLineCommand` runs inside the existing
parent transaction before each command. No direct line DML is exposed.

**Verified against source, with transactional unit doubles**:

- `sale_order_line.py:1869-1887`: real `display_type` changes reject in every
  state, **except `line_subsection` to `line_section`**. The reverse rejects.
  Unchanged product false/null and unchanged display types remain writable.
  Sales opts into Wave 93's `nullableColumns: ['displayType']`; no new
  conversion framework is added. Product-to-display then delete cannot bypass
  the guard. The neighbouring product and quantity side effects
  are not implemented by this rule; locked writes are addressed in wave 95 below.
- `:1979-2014`: deletion is refused only for a non-display line whose current
  owner is `sale`, when it has invoice links or is not a down payment, unless
  the analytic exemption holds. Draft/sent/cancel, all three display types,
  and uninvoiced down payments remain deletable. `:68-70` makes line state
  stored-related to its owner: the guard reads current `SaleOrder.state`, not
  the stale line state, outer parent state or request context.
- Invoice existence comes from `SaleOrderLine.saleOrderLineInvoices` over
  `SaleOrderLineInvoice.orderLineId/invoiceLineId`. Neither `qtyInvoiced`,
  invoice status nor invoice move state substitutes for a link. A link to a
  draft or cancelled invoice line still protects a down payment.
- The analytic exemption is exactly a Python-truthy JSON
  `kwargs.context.from_services_and_material`, zero ordered quantity, exactly
  one `accountAnalyticLineSales` row, and its
  `accountAnalyticLine.unitAmount == qtyDelivered`. The inverse sidecar is
  `AccountAnalyticLineSale.soLine` (`:324-337`). No expense-policy condition
  is added: the executable source does not test the docstring's policy.
- `fields_numeric.py:159-176` normalizes Float false/null to zero on record
  access. The guard converts stored Decimal values to JS numbers, normalizes
  null/false to zero, and uses exact numeric equality, not an epsilon or UoM
  comparison helper. Source writes/cache conversion can round quantities to
  their configured digits; this wave does not add that write-side precision
  workflow. Existing numeric command input still requires finite numbers
  (send `0`, not `false`); the display selection normalization is separate.
- DELETE(2), cascade UNLINK(3), CLEAR(5) and SET(6)'s removal side use the
  actual current deletion rows. Retained/added SET rows are not deletions.
  Explicit foreign ids use their actual owners. Earlier moves/creates and
  edits are visible; late failures roll back header, line, create, move and
  allowed-delete work, including old/new totals. No membership requirement,
  old-parent lock or blanket reparenting ban is introduced.

Missing deletion targets, invalid/missing owner ids/states, invalid display
types and malformed exemption data fail closed. This is **stricter corruption
validation**, not proven Odoo behavior. Some cases exist only in unit doubles:
no storage CHECK or FK is weakened to construct them. The fake supplies nested
invoice/analytic read projections; it does not prove real sidecar query or
cascade execution. Its create defaults now include real nullable values, and
the old create-command fixture uses an existing draft owner instead of null
ownership.

**Command-order limits remain intentional** (`commands.py`,
`fields_relational.py:1029-1118`, `sale_order.py:339-346`,
`sale_order_line.py:42-49`): this executor runs immediately in tuple order.
Odoo defers CREATE/DELETE/LINK. LINK from sale to draft then DELETE can pass
here while Odoo checks the old sale owner before its pending link. DELETE or
UNLINK before an UPDATE away from sale rejects here; Odoo can apply the UPDATE
before flushing deletion. CREATE/LINK also sets Odoo's `allow_full_delete`
false, so later CLEAR/SET skips removal; here it still removes current rows,
including earlier creates/moves. A new ordinary line on sale is protected; a
new display line can be removed. Generic batching is unchanged.

**Permanent red/green evidence**: real `callModel` write/web_save tests in
`web.writes.sale-order.{lines,line-types,analytic}.spec.ts` first produced
**76 pass / 175 fail / 277 expects across 3 files**, with resolved protected
deletions, accepted forbidden type changes and rejected normalized same types
(not client-generation/type/setup failures). The same initial suite then gave
**251 pass / 0 fail / 455 expects**. Expanded permanent coverage in those files
plus `{owners,sequence,context}.spec.ts` gives **368 pass / 0 fail / 671 expects
across 6 files**. The focused sales/purchase/nullable/account/partner/child-id
run gives **770 pass / 0 fail / 1657 expects across 29 files**.

Only the normalized business flag crosses explicit dispatcher, write engine
and relation-guard parameters. Session identity still comes from the separate
authenticated argument; forged uid/groups/state/type/invoice/analytic context
cannot supply authority. Regression tests cover both methods, anonymous
forged uid, no cross-request context leak, unchanged direct-line read-only
policy, purchase/account guards and partner non-cascade behavior.

These worker results use unit doubles, not PostgreSQL or HTTP. Independent
coordinator checks are recorded below; neither run is browser or live-Odoo
differential proof. Approval/cancellation/product-changing workflows, invoice and analytic
workflows, full ACL/record rules, company/comodel domains, procurement and
delivery effects remain gaps. A transaction alone is not a row-locking or
concurrent owner/state-change proof; totals retain the limits above.

Worker gates ran in the required order and each exited **0**: `bun fmt`, root
`bun run lint`, root `bun run check`, `apps/api` `bun run test`, `apps/web`
`bun run test`, root `bun run format:check`. Root check reported **628 successful
tasks / 627 cached**, with a fresh API check over **2,388 files**. API tests:
**1396 pass / 0 fail / 2882 expects across 128 files**. Web tests: **89 pass /
0 fail / 1043 expects across 12 files**. The remote-cache 402 warning was
non-fatal and does not prove remote-cache availability. Approved local ignored
Prisma generation used inert generation-only URLs; it made no database
operation, and no generated/schema/package/dependency output is committed.

### Independent PostgreSQL and HTTP verification

On 2026-12-30, the coordinator verified integrated backend
`c825bb3f7bf0a6b1bfbf13edd4b4a3bf0ad884f9`, cherry-picked from worker commit
`98d4b37fbd1465d05312bf25c6f7aef80b4422cb` with merged Wave 93 as its exact
parent. The same four real-PostgreSQL regressions gave **0/4 before** on
`3901b09020839514ce0f1ae1261746e01eb4b76c` and **4/4 after**: ordinary confirmed
deletion, section-to-note conversion, unchanged false product type, and a
matching analytic row without the business flag.

The expanded real-client matrix passed **692/692 PostgreSQL cases** and
**692/692 HTTP-suite cases**. Coverage includes both write methods; commands
2/3/5/6; current owners despite stale line state; actual draft/posted/cancelled
invoice links; uninvoiced down payments despite nonzero `qty_invoiced`; the
analytic predicate's success and false branches; Python JSON truthiness;
null quantity normalization and distinct stored quantities; all supported
type transitions; retained/added SET rows; foreign/mixed owners; immediate
command order; old/new totals; and header/line/invoice/analytic rollback after
late guards and real FK errors. No schema constraint was weakened.

The HTTP suite used real local admin login in **14 isolated batches** and
exercised body/URL forms of both `call_kw` and `call_button`. Explicit cases
proved context flow and request isolation for write/web_save, context flow
for create/web_save creation, and **12 anonymous forged-uid/context
refusals**. Purchase and posted-account guards, partner noncascade unlink,
read-only direct sales-line DML and unwritable authority fields stayed intact.
One of the 692 cases is a database-only unchanged-sentinel assertion.
The complete run made **757 dispatcher requests**: **302 HTTP 201**, **385
HTTP 400**, **68 HTTP 403** and **2 HTTP 500**. The 403 count includes **56/56
post-logout probes**, four for each revoked cookie. The two deliberately
induced late-FK errors returned 500 while the captured state rolled back;
successful dispatcher POSTs still return 201 rather than Odoo's 200.

Final PostgreSQL run cleanup removed 749 captured orders, 707 lines, 210
analytic rows and their sidecars, three accounting moves/lines, one journal,
one account, two purchase orders/lines, four partners and one owned UoM.
HTTP batches removed their captured 762 orders, 720 lines, 210 analytic rows,
12 accounting moves/lines, six journals/accounts, two purchase orders/lines,
four partners and 14 owned UoMs. Captured invoice links and analytic sidecars
were checked separately. Every remaining count was zero; a final QA-name scan
also found zero across all 11 touched models. All 14 sessions were revoked,
all owned API PIDs exited, and port 3000 was clear. The shared PostgreSQL
service and unrelated records were preserved.

Integrated gates also passed: format, lint, root check (**628/628 cached
tasks**), fresh API typecheck (**2,388 files**), API tests (**1396/1396**), web
tests (**89/89**), workspace tests (**628/628 tasks**, 627 cached), format check
and boundaries (**10,640 modules / 22,982 dependencies**). A remote-cache 402
was non-fatal and is not remote-cache-success evidence. The immediate-order,
quantity precision, full ACL/company, workflow and concurrency limits above
remain; this is not full Odoo parity.

## Locked sales line writes (wave 95)

**Partially ported, source-backed** on required Wave 94 merge
`c6681885cad0b2052b3fe055438dc67a5e4e9e08`, without changing that base.
The reference remains clean `odoo-old`
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`.
`web.writes.sale-order.locks.ts` guards the existing parent-command surface;
direct `sale.order.line` DML stays read-only.

- `sale_order_line.py:1910-1936` tests protected-field **presence**, not changed
  values, when any current owner is locked. This includes same-value writes
  and display lines in every owner state. Of nine fields in `:1938-1957`, only
  the six already exposed are implemented: `product_id`, `name`, `price_unit`,
  `product_uom_qty`, `discount`, `order_id`. `product_uom_id`, `tax_ids` and
  `analytic_distribution` stay unwritable.
- The name exemption removes **only name**, only when all actual write targets
  have stored `isDownpayment === true`. Name plus sequence is allowed; name
  plus another protected field is not. Invoice existence is irrelevant here;
  Wave 94's uninvoiced-down-payment deletion exception is separate.
- Actual `SaleOrder.locked` is read in the transaction, after earlier header,
  tuple and parent-visit mutations. Stale line flags/state, outer selected
  parent, forged uid/groups/context and `from_services_and_material` do not
  supply lock authority. SQL null is false (`fields.py:1188-1193` record
  conversion; `fields_misc.py:21-35` Boolean conversion). For protected writes,
  missing/invalid owner ids, owner rows and lock flags fail closed; corrupt down-payment flags cannot
  exempt name. This is **stricter corruption validation**, tested only with
  unit doubles. No DB CHECK or FK was weakened.
- UPDATE(1) keeps display-type error precedence (`:1869-1887`), then checks
  locks instead of returning early. Same display types and subsection-to-section
  conversion cannot hide protected fields. Existing input validation remains.
  `models.py:6210-6213` delegates field assignment to `Field.__set__`, whose
  existing-record branch (`fields.py:1994-2034`) calls business `write` even for
  same values. Explicit UPDATE `order_id` is therefore always protected.
- LINK(4) source flush (`fields_relational.py:1062-1083`) subtracts destination
  rows captured in `before` from queued ids. Retained LINK is a no-op. Sales
  alone uses the optional `resolveLinkIds` seam before each inverse write to
  omit retained LINK ids and check actual old owners. Ordinary SET(6)
  (`:1100-1116`, `allow_full_delete` true) instead assigns **all** retained ids;
  retained SET still writes. A batch with any locked source owner is refused.
- A destination lock alone does not block an unlocked-owner move. A later
  protected edit or move out sees the new locked owner. DELETE(2), cascade
  UNLINK(3), CLEAR(5) and SET removals keep Wave 94's deletion predicate, not a
  blanket lock rule. CREATE, sequence edits and empty SET remain allowed.

**Intentional executor differences**: tuple order and visits to every selected
parent remain immediate. Odoo queues LINK only for `recs[-1]` and subtracts
its captured current rows at flush; ordinary SET also assigns only to
`recs[-1]`. Here `[locked A, unlocked B]` moving a B line visits A, then rejects
moving out of A and rolls back; `[B, A]` succeeds and ends in A. Odoo can leave
the first case untouched. LINK/SET followed by protected UPDATE sees the new
owner here; source deferred LINK may leave UPDATE seeing the old owner.
UPDATE before a move sees the old owner here. No blanket reparenting ban or
deferred batching was added. Source CREATE/LINK sets `allow_full_delete` false,
making later SET queue LINK and skip removal. This executor still removes
excluded current rows and writes retained SET ids: retained locked SET after
retained LINK can reject here while source deferred subtraction is harmless.
Wave 94's deletion-order differences remain, now subject to the protected
inverse guard. Old/new totals still refresh together.

The error keeps Odoo's English locked-order prefix as HTTP 400 but lists wire
field names, not translated `ir.model.fields` descriptions. Product-updatability
(`:1688-1700`, `:1889-1893`), quantity tracking, stock/project extensions, full
ACL/company rules and concurrent owner/lock changes remain future work. Header
`locked` remains writable under the existing session policy and is applied
before commands: this is **not** a lock/unlock authorization workflow.

**Permanent unit evidence**: initial real-dispatch `callModel` suites
`web.writes.sale-order.{locked,lock-links,lock-order}.spec.ts` ran before the
production guard: **134 pass / 115 behavioral fail / 281 expects** across 249
cases, not setup/type/client errors. The same cases passed **249/249 / 397
expects** afterward. Expanded changed-value, down-payment-name and subsection
coverage passes **275/275 / 445 expects** across the three new files;
all sales tests pass **670/670 / 1241 expects across 13 files**.
Fixtures now use valid old owners and SQL-null lock defaults instead of orphan/
null owners or omitted columns. Tests cover both methods, true/false/null,
all owner states, same-value fields, display/down-payment lines, foreign/mixed
owners, real versus retained inverse writes, both tuple orders, header ordering,
forged context/anonymous identity, and late rollback of header/create/edit/
allowed-delete/move work and both old/new totals. Existing context tests retain
purchase/account/partner guards and direct-line read-only policy.

These worker results use transactional doubles, not real PostgreSQL isolation,
constraints, HTTP, browser or live-Odoo differential proof. Wave 94's independent
verification above is complete. Separate coordinator-owned Wave 95 verification
on the corrected integration tree is recorded below. Its unchanged-Wave-94 baseline reproduced
**16/16** missing protections (**0/16** intended refusal assertions), with
**4/4** positive controls; this worker did not run or edit those DB scripts.

Worker gates ran locally in the required order, all with exit **0**: `bun fmt`,
root `bun run lint`, root `bun run check`, `apps/api` `bun run test`,
`apps/web` `bun run test`, root `bun run format:check`. Root check completed
**628/628 tasks**, 627 cached, with a fresh API check over **2,392 files**.
API: **1671 pass / 0 fail / 3328 expects across 131 files**. Web: **89 pass /
0 fail / 1043 expects across 12 files**. A non-fatal remote-cache 402 is not
proof of remote-cache availability. Local ignored client generation used the
existing script after frozen dependency installation, with inert generation-only
URLs and no DB operation. No generated, schema, package or lockfile output is
committed; all touched source/test files remain at most 300 formatted lines.

### Inverse UPDATE destination totals correction

The Wave 95 follow-up fixes a pre-existing shared affected-parent gap: UPDATE(1)
`order_id` could move a line to an unselected order while leaving its totals
stale. The executor now collects the actual stored inverse after a successful
inverse UPDATE, keeping selected, old, intermediate and final owners inside the
same atomic totals transaction. Lock predicates, arithmetic, retained LINK/SET
semantics and the immediate-versus-deferred differences above are unchanged.

`web.writes.relations.destinations.spec.ts` covers both dispatcher methods,
source-only/mixed/unrelated selections, A->B->C, unchanged inverses, intermediate
checkpoints, late current-owner refusal and destination-compute rollback.
This shared fix also covers purchase totals; accounting keeps `move_id` readonly
and has compatibility regressions for its actual LINK/UPDATE surface. Exact
cross-path red/green counts and evidence limits are canonical in
[the web-write correction](web-write.md#inverse-update-affected-parent-correction-wave-95-follow-up).
The tests above use transactional doubles. Separate coordinator-owned real
PostgreSQL/HTTP verification is complete below; Wave 94 evidence is unchanged.

### Independent verification after the correction (2026-12-30)

The coordinator verified the correction's exact source parent and ten owned
paths, then cherry-picked only the correction over the integrated lock guards.
All runtime checks below ran against corrected code commit
`1c0af2d427997511926c4a52a7fbebd1690f42da`, using the existing migrated local
PostgreSQL database, real Prisma delegates and production dispatcher/transaction
paths. No schema constraint was changed and no database reset was used.

| Independent check | Before | Corrected result |
| --- | --- | --- |
| Original missing locked-line protections | 0/16 intended refusal assertions | 16/16 |
| Allowed down-payment-name and sequence controls | 4/4 | 4/4 |
| Minimized sales source/destination selection probe | 2/4; source-only destination totals stayed zero | 4/4; old total zero, destination and stored line total 12 |
| Purchase destination totals plus accounting/partner compatibility | 8/16; eight source/unrelated-selected purchase failures | 16/16 |
| Expanded Wave 95 PostgreSQL matrix | Earlier 818-case run: 814/818, four sales destination failures | 834/834 after adding the 16 cross-path cases |
| Prior Wave 94 PostgreSQL matrix | 692/692 | 692/692 |
| Same Wave 95 matrix through authenticated HTTP | Not claimed before the correction | 834/834 suite cases in 17 batches |

The sales and cross-path probes kept the same assertions before and after the
correction. The cross-path cases include one- and two-hop purchase transfers
with source, destination or unrelated selected orders; readonly accounting
`move_id` rejection with header rollback; and partner external-parent UPDATE
followed by nullable detach without cascade deletion. The full matrix covers
stored true/false/null locks, all four owner states, protected-field presence,
stored-down-payment names, display-type precedence, actual old/current owners,
retained LINK versus SET, tuple/parent/header order, creation command propagation,
forged context and anonymous identity, neighboring guards, old/new totals and
late rollback, including real invoice/analytic relations and foreign keys.

HTTP used both `write` and `web_save` through body and URL forms of `call_kw`
and `call_button`. The 834-case suite includes one database-only unchanged
sentinel assertion: **833 cases execute dispatcher HTTP requests**. The logs
record **913 actual dispatcher POSTs**, including **68 revoked-cookie probes**:
498 returned 201, 333 returned 400, 80 returned 403 and two deliberately induced
late-FK failures returned 500 with verified rollback. Thus 201 success and the
existing untranslated 500 FK error boundary remain known differences, not a
claim of Odoo response parity. Login, readiness and logout calls are separate
from that dispatcher request count. All 17 real sessions were logged out; each
old cookie was refused on all four dispatcher variants.

Captured-resource checks passed after every run. The main PostgreSQL matrix
captured 1,021 sales orders/835 lines, two analytic rows, three accounting
moves/lines, one journal/account, 50 purchase orders/14 lines, ten partners,
one unit and two product templates/variants. The HTTP batches captured 1,037
sales orders/851 lines, two analytic rows, ten accounting moves/lines, five
journals/accounts, 50 purchase orders/14 lines, ten partners, 17 units and 34
product templates/variants. Every captured parent, line, invoice link, analytic
sidecar and master-data count was zero after cleanup; separately repeated probes
and the prior Wave 94 matrix also reported zero captured residue. All 17 owned
API PIDs were confirmed absent and port 3000 was clear. A read-only session
postflight found zero rows created during the HTTP test window; two older,
unrelated session rows were preserved. No broad session deletion was performed.

The coordinator reran ordered gates on the corrected integration tree: format,
root lint, root check, fresh API typecheck, API tests, web tests, full workspace
tests, format check and boundaries all exited **0**. Root check: **628/628
tasks**, all cached, supplemented by the fresh API check over **2,396 files**.
API: **1,779/1,779 tests, 3,824 expects, 134 files**. Web: **89/89 tests,
1,043 expects, 12 files**. Workspace tests: **628/628 tasks**, 627 cached.
Boundaries: zero violations across **10,640 modules / 22,982 dependencies**.
Formatting checked 12,100 files. The repository's two `ponytail:` markers have
zero missing upgrade triggers. A non-fatal remote-cache 402 is not evidence of
remote-cache availability. No frontend, generated, schema, dependency or
lockfile change is included.

Evidence was retained under `/tmp/opencode/`: `wave95-corrected-*.log`,
`wave95-http-after-{0..16}.log`, `w95-independent-runtime-proof.json` and
`w95-postflight-scope.log`; the pre-correction destination, cross-path and
814/818 logs remain separate. The permanent regression files above remain the
checked-in reproduction surface. This is independent PostgreSQL and HTTP
evidence, **not browser or live-Odoo differential proof**. Destination-compute
fault injection remains unit-double evidence only. Full ACL/company policy,
lock/unlock authorization, product-updatability, quantity tracking, deferred
batching and concurrency/isolation parity remain incomplete or unverified.

## Sales line product-change safety (wave 96)

**Source-backed, bounded port** on exact merged Wave 95 parent
`68b5e07b49216cdeb659cfea786a7bac0f0817df`. The clean reference checkout is
`/home/xiro/workspace/odoo-rewrite/odoo-old`, exact commit
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`; its tree is clean. Source inspection
is not differential proof against a live Odoo instance.

At that pin, `sale_order_line.py:1688-1700` computes product updatability from
stored down-payment status, state, owner lock and delivered/invoiced quantities.
`write:1887-1890` refuses a **changed** product when that compute is false:

- A stored down payment or cancelled owner refuses the change.
- A sale owner refuses it when locked, or either stored invoiced/delivered
  quantity is strictly greater than zero. Negative, zero and SQL-null quantities
  do not meet that comparison; no absolute value, tolerance or invoice-link
  inference is used. Draft/sent owners ignore these quantities and owner lock
  for this predicate (the separate protected-field lock rule still applies).
- The existing supported many2one forms (id, `[id, label]`, and empty values)
  normalize before comparison with the **actual stored product id**. The label
  has no authority. An unchanged product does not meet this predicate; on a
  locked owner, Wave 95 can still refuse its protected-field presence.
- Display-type conversion (`:1869-1885`) is checked first, then changed product,
  then protected locked fields (`:1910-1957`). This is business-error order for
  otherwise valid inputs; the existing whole-request input validation remains.

`web.writes.sale-order.products.ts` supplies the private check, called only for
UPDATE(1) with `product_id` from `guardSaleLineCommand`. `callModel` `write`,
`web_save`, and both parent creation paths that target an existing line share
it. Nested new-line CREATE is not a changed existing product. Direct line DML
stays read-only; no `product_updatable` read/UI field is exposed.

**Authority and conversion**: the guard reads the line's actual current owner
and that owner's state/lock in the transaction, not selected outer parents,
stored-related line state (`:68-70`), caller flags, kwargs uid or context.
Earlier header and tuple mutations remain visible. `is_downpayment` is Boolean
(`:87-91`), the quantities are stored Float fields (`:285-292,306-311`), and the
product is a nullable many2one (`:98-106`). Boolean SQL null maps to false
(`fields_misc.py:21-35`, base `fields.py:1188-1193`); Float SQL null maps to zero
(`fields_numeric.py:169-176`). Decimal values are compared numerically.

**Explicit stricter validation boundary**: whenever a product is supplied,
missing lines/owners, non-positive or non-bigint owner/product ids (apart from
legitimate null product), unknown/missing owner state, missing/non-Boolean
lock/down-payment values (apart from SQL null), and missing/non-finite/invalid
quantities fail closed. Both quantities and owner fields are validated even if
a source short circuit or same-product comparison could avoid them. This is
intentional rewrite data validation, **not Odoo corruption parity**. No schema,
FK, CHECK constraint or nullable column has changed.

**Ordering limits**: the executor still applies every tuple and parent visit
immediately. UPDATE with product and `order_id` together checks its pre-write
owner; an earlier UPDATE/LINK/SET changes the owner seen by a later product
UPDATE. Moving an otherwise unlocked line from cancelled to draft can therefore
allow the later change here, while moving a positive-invoiced line from draft
to sale can refuse it here. Odoo defers LINK/SET inverse writes to flush
(`fields_relational.py:1049-1118`); these sequences are **not** claimed equivalent.
The predicate does not block reparenting/deletion by itself. Wave 94 deletion
exceptions, Wave 95 name-only exemption and LINK/SET lock rules, shared affected
old/intermediate/new parent totals, and complete late-failure rollback remain.
No onchange/repricing/UoM/tax, quantity tracking, workflow, ACL/company or
concurrency/isolation behavior was added.

**Permanent evidence**: before the production fix, the three new real-dispatch
suites `web.writes.sale-order.{products,product-order,product-data}.spec.ts`
ran **206 pass / 146 behavioral fail / 458 expects across 352 cases**. These
were assertion failures, not setup/type/client-generation errors; initial
products-only red was **164 pass / 86 fail / 316 expects across 250 cases**.
The unchanged 352 cases then passed **352/352 / 574 expects**. Added current
product-after-move and missing-owner controls pass in the expanded suite:
**356/356 / 582 expects**. The transactional doubles cover changed/same product,
nullable flags/quantities, all four owner states, strictly positive tiny and
negative quantities, invoice-link independence, productless/display lines,
canonical many2one forms, stale line state, foreign/mixed owners, current owner
after UPDATE/LINK/SET, business-error precedence, forged context/uid, anonymous
writes, unsupported authority fields, header/tuple ordering, late rollback over
header/create/edit/allowed-delete/multi-hop moves and totals, and parent
create/web_save creation propagation. **No existing Wave 94/95 test expectation
was changed, disabled or skipped.** Their lock-only changed-product fixture
already has a mutable draft owner; their same-product fixtures retain lock
coverage.

**Worker gates** (all exit **0**, in the requested order): `bun fmt`, root
`bun run lint`, root `bun run check` (**628/628 successful tasks**, 627 cached),
`apps/api` `bun run test` (**2,135/2,135**, 4,406 expects, 137 files),
`apps/web` `bun run test` (**89/89**, 1,043 expects, 12 files), and root
`bun run format:check` (**12,104 files**). Root check reported a non-fatal
remote-cache HTTP 402; this does not prove remote-cache availability.
The focused sales/purchase/account/shared-relation sweep passed **1,484/1,484**,
3,128 expects across 35 files (exit **0**); `bun run lint:boundaries` exited
**0**, with no violations across 10,640 modules / 22,982 dependencies.
Independent coordinator-owned Wave 96 PostgreSQL and authenticated HTTP
verification is **complete**, as recorded below. Completed Wave 94 and Wave 95
evidence above is unchanged; neither doubles nor source inspection establish
browser, live-Odoo, full workflow or isolation/concurrency parity. Local logs are
`/tmp/opencode/wave96-{red,green,sales-initial}.log`; install and ignored client
generation succeeded separately, with inert generation-only URLs and no DB work.

### Independent Wave 96 verification (2026-12-30)

The coordinator verified worker commit
`62b6354c0551fce3981b2d28435047ef30f262d9`, its exact Wave 95 parent and nine
owned paths, then integrated it as
`7a0f12302f307138ab051aba224c706e014c7413`. Their trees are identical. The
following checks ran on that clean integrated head against the existing local
PostgreSQL database, without resetting it or changing constraints.

| PostgreSQL suite | Before | After |
| --- | --- | --- |
| Original changed-product refusal probes | 0/8 intended refusal assertions | 8/8 |
| Original mutable-product controls | 12/12 | 12/12 |
| Expanded Wave 96 product, ordering, authority and rollback matrix | Not run behaviorally before integration | 1,935/1,935 |
| Unchanged original Wave 95 probes and controls | Completed Wave 95 evidence above | 16/16 and 4/4 |
| Unchanged sales destination and cross-path totals probes | Completed Wave 95 evidence above | 4/4 and 16/16 |
| Unchanged Wave 95 matrix | Completed Wave 95 evidence above | 834/834 |
| Unchanged Wave 94 matrix | Completed Wave 94 evidence above | 692/692 |

These nine PostgreSQL suite runs total **3,521/3,521 passing cases**; the
counts overlap prior-wave coverage and are not a claim of distinct features.
The expanded matrix covers all four current owner states, nullable lock and
down-payment flags, positive/tiny-positive/zero/negative/null quantities,
changed/same/cleared products, supported many2one forms, productless/display
lines, invoice-link independence, stale line state, header and inverse-owner
ordering, mixed parents, business-error precedence, caller-context isolation,
anonymous writes, parent creation propagation, and late business/FK rollback.

**QA expectation correction, not a production fix**: the first expanded run
passed **1,917/1,935**. Its 18 failures all expected a non-null product to be
stored on unchanged section/subsection/note lines in draft/sent/unlocked sale.
A one-case reproduction twice identified PostgreSQL **23514**, named
`sale_order_line__non_accountable_null_fields`, with complete rollback.
The pinned source constraint (`sale_order_line.py:28-31`) and existing migration
have the same prohibition; `write:1869-1936` does not clear that explicit product.
The QA-only correction retains every case and now requires the named CHECK
refusal and an unchanged captured snapshot. Cancelled-owner product refusal
still takes precedence. The affected three batches first passed **150/150**;
then the complete matrix passed. All 1,935 case names and ordering are unchanged
between the initial run, corrected PostgreSQL run and HTTP run. No production,
schema or permanent Wave 94/95 assertion was changed for this correction.
Initial scripts/logs remain in `/tmp/opencode/wave96-initial-runtime/`.

**Authenticated HTTP**: the same **1,935/1,935 cases** passed in 39 fresh
owned API batches (38 batches of 50, then 35). Bare and model/method URL forms
of both `call_kw` and `call_button` were covered; this is not four complete
repetitions of every case. The **2,098 dataset requests** include **820 HTTP
201**, **1,094 HTTP 400**, **164 HTTP 403**, and **20 HTTP 500** responses.
The 403 count comprises eight anonymous-write checks and **156 revoked-cookie
probes** (all four variants after each of 39 logouts). Login, logout and
readiness requests are outside those dataset-request counts.

The **20 expected 500s** are 18 retained display-line CHECK refusals and two
deliberate late product-FK failures; API exception events confirm those classes.
Each case asserts rollback. This verifies the storage boundary, **not Odoo's
error translation or response/status parity**. Success remains HTTP 201 here.
Strict corrupt-data branches have transactional-double evidence only: database
constraints were not weakened to manufacture invalid fixtures.

**Cleanup**: all **48 suite cleanup records** (nine PostgreSQL and 39 HTTP)
report zero captured headers, lines, invoice links, analytic sidecars, accounting
fixtures, products and units remaining. All 39 QA sessions were logged out and
rejected on reuse; a separate read-only query found no session in the owned
HTTP time window and preserved both older unrelated sessions. It also found no
Wave 96 order/line prefix residue. All 39 recorded owned API PIDs are absent,
and port 3000 has no listener. The read-only check deletes no rows.

**Coordinator gates** all exited **0**, in order: format, lint, root check
(628/628 tasks, all cached), a fresh API typecheck (2,400 files), API tests
(2,135/2,135), web tests (89/89), workspace tests (628/628 tasks, 627 cached),
format check, and dependency boundaries (zero violations across 10,640 modules
and 22,982 dependencies). The non-fatal remote-cache HTTP 402 is not proof of
remote-cache availability; cached workspace tasks are not fresh execution.

Evidence: `/tmp/opencode/w96-integration-proof.json`,
`/tmp/opencode/wave96-integrated-gates.log`,
`/tmp/opencode/wave96-independent-runtime.log`,
`/tmp/opencode/wave96-independent-proof.json`,
`/tmp/opencode/wave96-session-cleanup.log`, and
`/tmp/opencode/wave96-http-after-{0..38}.log` with the corresponding owned API
logs/PID files. No browser, live-Odoo differential, full ACL/company policy,
lock/unlock authorization, product onchange/repricing/UoM/taxes, quantity
tracking, workflow or concurrent-owner/isolation parity is established.

## Persisted sales-line editability reads (wave 97)

**Source inspected, not live-Odoo differential proof**: the clean local Odoo 20
reference at `67611077d3eee3553491e6e6a8afe5d538dbeb7b` defines the two
Boolean computes at `addons/sale/models/sale_order_line.py:402-405`,
implements them at `:1688-1706`, and stores line state as related to
`order_id.state` at `:68-70`.

`sale.order.line` now exposes readonly Boolean `product_updatable` and
`product_uom_readonly` through actual `read`, `search_read`,
`web_read` and `web_search_read` dispatch. Product updatability is false
for a stored down payment, a cancelled current owner, or a sale owner with a
true lock or strictly positive stored invoiced/delivered quantity. UoM readonly
is true only for persisted lines whose current owner is sale/cancel; draft/sent
are false. Product presence, display type, invoice links, stale stored line
state, outer requested parents and caller flags do not supply this authority.

The descriptor loads current owner state/lock with each stored line read.
Projection-local getters use that load's snapshot, with no cache, stored fake
field or schema column. They prevent new validation from changing unrelated
selected-field reads. All-fields reads serialize the computed Booleans too.
The private `web.sale-editability.ts` decision and fact conversions have two
real consumers: the existing Wave 96 guard and this descriptor. The guard keeps
its validation/query sequence, same-product early return after validation,
changed-product refusal, protected-field presence rule and error precedence.

**Explicit data boundary**: product reads validate the down-payment Boolean,
both quantities, and current owner state/lock even if one blocking condition
already holds. SQL-null flags map to false; SQL-null/False quantities map to
zero. Finite numeric text (including the existing Decimal string conversion)
is accepted; whitespace-only, non-finite, missing, true, array and nonnumeric
values fail with 400. Missing/non-Boolean flags and missing/null/unknown owner
state also fail. UoM reads validate only current owner state, not unrelated
quantity/down-payment/lock values. Neither flag introduces product-FK validation
on reads; Wave 96's existing product/owner-FK write checks remain unchanged.
These corrupt-data cases use doubles, not weakened database constraints, and
are intentional stricter validation rather than Odoo corruption parity.

Field selection preserves other values, record order and existing many2one
pairs. In Wave 97 parent `order_line` returned ids even with nested fields.
Wave 98 supersedes that limitation. Direct line DML stays read-only; parent UPDATE/CREATE,
`create` and empty-id `web_save` cannot write either field. Defaults return
type-default false, not an unsaved-line compute; onchange cannot echo authority.
No generic dispatcher, session/read policy, ACL/company, frontend, repricing,
onchange compute, state/lock workflow or purchase/account/partner behavior changes.

**Permanent real-dispatch/unit-double evidence**:
`web.reads.sale-editability{,.data}.spec.ts` was added before implementation.
The corrected exact-base rerun is **20 pass / 1,013 behavioral fail across 1,033
cases**, with no setup/type failure counted. The first run had **19 pass /
1,014 fail**: one additional failure was a test's wrong parent search-order
expectation; its correction preserves the existing order. The read fixture was
also corrected to follow committed double state after transactions rather than
holding old arrays. The feature expectations were not weakened. Green is
**1,033/1,033**; coverage includes the 900-case state/lock/down-payment/quantity
matrix, all four read methods, readonly metadata and single-field selection,
wire Booleans, invoice-link independence, stale state, productless/display lines,
multiple owners, nested-id limitation, write refusals, defaults/onchange and
projection-local corrupt-data handling. Fresh dispatch reads follow persisted
header rename/product clearing and an inverse move into a locked sale owner;
there is no invented generic header state/lock write. Wave 94/95/96 assertions
are unchanged. Source inspection and doubles are not PostgreSQL, HTTP, browser,
live-Odoo or concurrency proof.

**Worker gates** all exited **0**, in order: `bun fmt`, root `bun run lint`,
root `bun run check` (628/628 tasks, 627 cached; fresh API check: 2,404 files),
API tests (3,168/3,168; 5,668 expects; 139 files), web tests (89/89;
1,043 expects; 12 files), and root `bun run format:check` (12,108 files).
The non-fatal remote-cache HTTP 402 does not prove cache availability. Final
focused feature tests pass 1,033/1,033 with 1,262 expects; sales/purchase/account/
shared-relation cross-path checks pass 2,517/2,517 with 4,390 expects across
37 files. Dependency boundaries pass with no violations across 10,640 modules
and 22,982 dependencies. An earlier lint run found two new test loop warnings;
they were fixed without suppressions before the successful full ordered rerun.

**Coordinator-owned Wave 97 PostgreSQL/HTTP verification: complete below.** The
independent exact-merged-base baseline had 4 projection controls passing and 10
feature failures across 14 PostgreSQL dispatch cases; the worker did not edit
its scripts, expectations or logs. Completed Wave 94/95/96 evidence above stays
complete. Worker gate details and logs are recorded in the delivery report at
`/tmp/opencode/w97-sale-editability-report.md`.

### Independent Wave 97 verification (2026-12-30)

The coordinator reviewed the seven source/test files and three ledger files in
worker commit `74b195eb3642cd2df92559b50ff9467116fe18ec`, verified its normal
commit hook, exact parent `024e9a64b61b45735b2f2f37bcd34f5b1b6b454c`, owned
paths and clean tree, then integrated it as
`c91957f4a809a15dad6da527b16705cdf7f27d47`. The two trees are identical.
All following runtime checks used that clean integrated head and the existing
local PostgreSQL database, without a reset, weakened constraints or edits to
prior-wave expectations.

| PostgreSQL suite | Before | After |
| --- | --- | --- |
| Original Wave 97 read/metadata baseline | 4 projection controls pass; 10 feature failures | 14/14 |
| Expanded Wave 97 read/metadata/authority/freshness matrix | Enumeration/setup only, not a behavioral before-run | 1,639/1,639 |
| Unchanged Wave 96 product probes and controls | Completed Wave 96 evidence above | 8/8 and 12/12 |
| Unchanged Wave 96 matrix | Completed Wave 96 evidence above | 1,935/1,935 |
| Unchanged original Wave 95 probes and controls | Completed Wave 95 evidence above | 16/16 and 4/4 |
| Unchanged sales destination and cross-path totals probes | Completed Wave 95 evidence above | 4/4 and 16/16 |
| Unchanged Wave 95 matrix | Completed Wave 95 evidence above | 834/834 |
| Unchanged Wave 94 matrix | Completed Wave 94 evidence above | 692/692 |

These eleven suite runs total **5,174/5,174 passing PostgreSQL cases** and
include overlapping prior-wave coverage, not 5,174 distinct features. Checksums
confirm the coordinator matrix, original baseline and prior-wave scripts stayed
unchanged during integration and execution. Before integration, 40 readonly
authority controls passed separately; enumeration of 1,639 cases was not counted
as behavioral proof. A separate four-case setup check confirmed that PostgreSQL
retains positive/negative `1e-12` quantities and SQL null before the feature
assertions use them. The QA fixture/import typecheck passed over 2,082 files;
missing opt-in and wrong integrated-head guards were exercised negatively.

The full matrix asserts real Boolean values from `read`, `search_read`,
`web_read` and `web_search_read`, all four owner states, nullable locks and
down-payment flags, zero/negative/strictly positive/tiny-positive/null quantities,
productless/display lines, invoice-link independence and stale line state.
It covers positional/kwargs projection, metadata attribute filtering, requested
record order, unchanged other values, empty/missing records, unknown fields,
all-fields serialization, and the existing parent nested-id limitation.
Forged context cannot replace stored authority; anonymous reads retain the
existing coarse read policy, which is **not an ACL/company parity claim**.
Readonly fields remain refused in header and line UPDATE/CREATE, parent creation
and direct-line DML. Fresh reads follow persisted product changes, supported
Boolean header-lock writes and inverse UPDATE/LINK/SET owner changes in both
directions. A null header-lock write is refused and leaves storage unchanged;
no generic state-write or lock-authorization workflow was invented. Late
business/FK refusals preserve both stored values and subsequent computed reads.

**HTTP evidence**: the same **1,639/1,639 cases**, with identical names and
order, passed in **33 fresh owned API batches** (32 batches of 50, then 39).
Bare and model/method URL forms of `call_kw` and `call_button` are all covered;
this is not four full repetitions of every matrix case. The **2,142 dataset
requests** comprise **1,954 HTTP 201**, **54 HTTP 400**, **132 HTTP 403** and
**two HTTP 500** responses. All 132 forbidden responses are old-cookie probes
after 33 logouts, one per dispatcher variant. Login/logout/readiness requests
are outside the dataset totals. Both 500s deliberately hit a late product-FK
failure, confirmed by API exception events and rollback assertions. HTTP 201
success and untranslated FK 500s remain response/status differences, not Odoo
wire-error parity. Strict corrupt-data branches retain unit-double evidence
only; no database constraints were weakened to create invalid rows.

**Cleanup**: all **44 suite cleanup records** (eleven PostgreSQL, 33 HTTP)
show zero captured fixture residue, including headers, lines, products, units,
invoice links, accounting rows and analytic sidecars. All 33 QA sessions were
logged out and rejected on reuse. A separate read-only query found no session
in the owned HTTP window, preserved the two older unrelated sessions, and found
no Wave 97 order/line prefix residue; that query deleted no rows. All 33 recorded
owned API PIDs are absent and port 3000 has no listener. The completed worker's
Mini process was separately closed after outcome/model/idle checks; its commit
and clean worktree remain preserved.

**Coordinator gates**, all exit **0** in order: format, lint, root check
(628/628 tasks, all cached), forced fresh API typecheck (2,404 files), API tests
(3,168/3,168), web tests (89/89), workspace tests (628/628 tasks, 627 cached),
format check and dependency boundaries (zero violations, 10,640 modules /
22,982 dependencies). The workspace run's non-fatal remote-cache HTTP 402 does
not prove remote-cache availability; cached tasks are not fresh execution.

Evidence: `/tmp/opencode/w97-{final-delivery,integration}-proof.json`,
`/tmp/opencode/wave97-integrated-gates.log`,
`/tmp/opencode/wave97-independent-runtime.log`,
`/tmp/opencode/wave97-independent-proof.json`,
`/tmp/opencode/wave97-session-cleanup.log`, and
`/tmp/opencode/wave97-http-after-{0..32}.log` with owned API logs/PID files.
This establishes the bounded persisted read/metadata slice and regressions,
not full Odoo feature, workflow, ACL/company, lock authorization, unsaved
onchange/repricing/UoM/tax, browser/live-Odoo differential or concurrency/isolation
parity. Parent nested line expansion was unsupported in Wave 97.

## Intentional differences

- Odoo's empty recordset (`False`) is `null` for many2one-like values, and
  `false` is an empty tax list (`[]`) for `tax_ids`.
- Tax ids and other record ids are opaque (`number | string`), following
  `pkg-tax`; the caller owns the records.
- Labels are English: `"Option for: ${name}"` is not translated.
- The currency, company, tax definitions, rates and dates are plain inputs;
  Odoo reads them from the environment.

## Verified versus unknown

**Verified** by `packages/addon-sale/tests/` (59 tests, 75 expects across 7
files): order amounts and tax totals for one and several lines with
excluded and included taxes, mixed modes, a discount, display-line filtering
and early-payment lines; line amounts with one, several and included taxes;
invoice status from delivered/invoiced quantities, upselling, discount-only
lines, closed invoicing and ignored lines; name assembly; UoM quantity and id;
tax ids with fiscal positions; pricelist item guards, kwargs and quantity
breaks; price-unit manual/skip/reset branches and display-price selection.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, context
values, the actual pricelist rule engine and base-price computation, tax
adaptation between document modes, combo and combo-item pricing, downpayment
invoice-reference formatting, translations, and the values in an installed
database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/sale/models/sale_order.py`,
`odoo-old/addons/sale/models/sale_order_line.py`,
`odoo-old/addons/sale/models/product_pricelist_item.py`,
`odoo-old/addons/product/models/product_pricelist.py`,
`odoo-old/addons/sale/tests/test_sale_order.py`, and the tests under
`packages/addon-sale/tests/`.

## Nested sales line ordering and expansion (Wave 99)

**Served for `sale.order.order_line` only.** Odoo 20 at
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`, `addons/web/models/models.py:466-504`,
orders related ids when `order` is truthy, restores each parent's list, and
with `fields` reads the union of per-parent slices. The response keeps an
`{id}` object at every unexpanded position. The rewrite uses the caller's
client for one line descriptor load bounded to the selected parents' distinct
related ids when sorting or expanding. It drops missing and moved lines before
counting positions, including placeholders. This ownership recheck is local;
concurrent live Odoo behavior is unknown. The limit controls projection, not
how many line rows are fetched. Only requested getters in the prefix run.
Parent paging and counts are independent. Without `fields`, ids stay numeric
and a valid limit has no effect. Empty or id-only `fields` gives `{id}` throughout.

- Omitted, null, false or empty-string `order` preserves relation order. Accept
  comma-separated `id` and `sequence` terms with surrounding whitespace and
  optional case-insensitive ASC (default) or DESC. Apply terms in order, then
  preserve the original relation order for ties. No implicit id term is added.
  `addons/sale/models/sale_order_line.py:21,50` declares `order_id, sequence, id`
  and a default sequence of 10. `odoo/orm/models.py:4732-4782` validates SQL
  terms and emits null directives only when specified. For ordinary terms,
  PostgreSQL puts nulls last ascending and first descending. The nullable
  `packages/pkg-db/prisma/models/sale/sale.prisma:186` sequence projects as
  `false` for null, distinct from zero and negative values.
- **Intentional restrictions (400 naming the option):** reject whitespace-only
  strings, empty terms, unsupported fields, expressions, NULLS directives,
  invalid directions and other order types, including zero and empty arrays or
  objects that Python could ignore. Reject every explicit relation `context`,
  including null and false. Odoo applies a supplied context mapping.
- Omitted or null `limit` expands all. Accept nonnegative safe integers;
  zero expands no detail but still checks the requested line field names.
  Reject negative, fractional, unsafe, string (including empty), Boolean,
  object and array limits even without `fields`. Odoo only slices with `fields`
  and a non-None limit: negative endpoints count from the end, False and True
  select zero and one, and an empty string is not a slice index.

The pinned `addons/sale/views/sale_order_views.xml:541-549,644-649,700` embeds
an order-line list with a sequence handle. Under `addons/web/static/src/`,
`views/fields/field.js:306-317` defaults the nested limit to 40;
`views/list/list_arch_parser.js:126-128,258-259,271-285` derives the handle
order. `model/relational_model/utils.js:231-236,377-409` and
`search/utils/order_by.js:12-33` serialize `sequence ASC, id ASC`. All four
files matched the preserved client byte for byte. Other fields in that form
remain unsupported.

`web.reads.sale-options.spec.ts` and `web.reads.sale-nested.spec.ts` exercised
`callModel` with persistence doubles: 55 passed and 11 failed on the previous
refusal, then 66 passed. Coverage includes ordered ids, stale ownership, a
bounded page batch, lazy flags, name search, unfolded groups and
[transactional saves](web-write.md#nested-sales-save-responses-wave-98).

### Independent Wave 99 verification (2026-12-30)

The coordinator checked the seven paths in `da2bf30f8d6ecafdf3a4257fc8f72c99a060356d`
against the worker's hashes. Integration `1544c76849917624ddd5cfe8959a1fa823445588`
has the same tree on Wave 98 merge `fddb12e8ea241214fbaff869f9490d98a9f58ba5`.

| PostgreSQL dispatch | Wave 98 | Wave 99 |
| --- | --- | --- |
| Initial baseline | 5/23; 12 order and 6 limit refusals | 23/23 |
| Extended ordering and expansion matrix | 286/946 | 946/946 |
| Wave 98 nested fields baseline | 16/16 | 16/16 |
| Wave 98 historical matrix | 1,023/1,023 | 935/1,023; 88 superseded |
| Wave 97 baseline and historical matrix | 14/14 and 1,631/1,639 | 14/14 and 1,631/1,639; 8 superseded |
| Wave 96, 95 and 94 matrices | Previously verified | 1,935/1,935, 834/834 and 692/692 |
| Product, lock, destination and cross-path probes | Previously verified | 60/60 |

Of the 660 initial failures in the extended matrix, 492 calls refused `order`
and 92 refused `limit`. In 76 other cases an early option refusal masked the
expected diagnostic. The matrix checks both order directions, ties, nulls,
zero, negatives, raw ids and requested fields. It includes two orders with 42
and 41 lines. With the client limit of 40, each order keeps 40 expanded rows,
followed by two and one id-only records respectively. Zero keeps every id.
Parent paging and counts, duplicate and absent parents, name search, grouped
reads and lazy evaluation are checked separately.

Across 15 PostgreSQL suites, 7,086 of 7,182 executions passed. The 96 failures
were historical assertions kept unchanged. Wave 98 had expected 48 reads and
40 saves to reject options now supported. All 88 corresponding Wave 99 cases
passed with ordered or limited results. The eight Wave 97 raw-id assertions
still conflict with requested nested fields. Their Wave 98 replacement cases
passed again. The historical failures are excluded from the passing count.

The 184 save cases include 80 rollback checks. They exercise invalid orders,
negative limits, unsupported context and a bad nested product selection after
writes. The checks compare header, line, invoice and analytic link snapshots,
verify restored ownership and verify that a rejected new order leaves no row.
Successful saves compare returned data with persisted totals, line edits,
new owners, lock state and subsequent reads. Anonymous writes remain denied.

All 946 cases passed over HTTP in the same order as on PostgreSQL. Across 19
fresh API processes the four dataset routes handled 1,092 requests: 680 HTTP
201, 328 HTTP 400 and 84 HTTP 403. Eight forbidden responses were anonymous
save checks and 76 were probes with revoked cookies. Server logs showed no
unexpected exceptions.

All 34 cleanup records showed zero captured residue. All 19 sessions were
revoked and all 19 API processes exited. Port 3000 was clear. A separate
read-only check found no sessions in the test window or orders or lines with
the test prefix. It preserved two older unrelated sessions.

Formatting, lint, type checks, tests and package boundaries passed. The fresh
API type check covered 2,407 files. API tests passed 3,234/3,234 and web
tests passed 89/89. All 628 workspace check tasks and 627 of 628 workspace
test tasks used cache. A remote cache request returned HTTP 402 and the test
run completed successfully.

Permanent dispatch tests are in `apps/api/src/web/web.reads.sale-options.spec.ts`
and `web.reads.sale-nested.spec.ts`. Local records in `/tmp/opencode/`:
`w99-integration-proof.json`, `wave99-options-baseline-merged.log`,
`wave99-matrix-before.log`, `wave99-integrated-gates.log`,
`wave99-independent-proof.json`, `wave99-wave98-mapping.json`,
`wave99-independent-runtime.log`, `wave99-http-after-*.log` and
`wave99-session-cleanup.log`. Live Odoo comparisons, concurrent updates,
full form support and general access controls remain unverified.

## Nested sales order line reads (Wave 98)

**Fields projection, extended in Wave 99.** In `sale.order` structured reads, `order_line: {}`
keeps the id list. `order_line: {fields: {}}` and an id-only selection return
`[{id: …}]`. Other selections add only requested `sale.order.line` fields,
including either or both Wave 97 flags and the existing many2one id and
`display_name` forms. Plain `read` and `search_read` retain ids. This supersedes
only the Wave 97 nested-id limitation.

Pinned `addons/web/models/models.py:414-424,434-463,466-504` skips an empty
relation configuration and uses the co-model's `web_read` when `fields` is
present. Wave 99 supersedes the Wave 98 refusal of ordering and limits.
`web.orm.projection.ts` batches only the selected page or recordset's relation
ids through the existing line descriptor, preserves default order unless overridden, and
omits missing or moved lines if ownership changes between loads. This last
race policy is local; live Odoo behavior is unverified. No recursive traversal,
new write authority, or changes to other relations or models.

`web.orm.reads.ts` shares this projection across `web_read` and `web_search_read`.
Consumers of `web_read` include name search, grouped record reads and
[transactional saves](web-write.md#nested-sales-save-responses-wave-98).
`web.reads.sale-nested.spec.ts` and `web.reads.sale-editability.spec.ts` through
`callModel` with persistence doubles: **936 pass / 23 behavioral failures**
before, **959 pass / 0 failures** after. The two Wave 97 parent cases now
expect projected flags; direct line assertions remain unchanged. Source
inspection and dispatch tests do not establish live Odoo parity.

### Independent Wave 98 verification (2026-12-30)

The worker delivered `771f61c3c89da4d01c5ecd4b91e32b011d579fde` on Wave 97
merge `05ab1d0fd4a69333fe02fd965c5adbc07efbbd14`. The coordinator reviewed all
eight paths, checked the file hashes, and verified that integration commit
`4c1e1f3abf8c74da59f48c8d22856fd0f6cb354c` had the same tree. Source references
below are from Odoo 20 at `67611077d3eee3553491e6e6a8afe5d538dbeb7b`.

| Real PostgreSQL dispatch | Before | Integrated result |
| --- | --- | --- |
| Initial nested-read baseline | 4 controls passed, 12 failures | 16/16 passed |
| Expanded Wave 98 matrix | 147 passed, 876 failures | 1,023/1,023 passed |
| Unchanged Wave 97 baseline | Previously verified | 14/14 passed |
| Unchanged Wave 97 matrix | 1,639 passed with the old id-only contract | 1,631/1,639 passed; 8 superseded |
| Wave 96, 95 and 94 matrices | Previously verified | 1,935/1,935, 834/834 and 692/692 passed |
| Product, lock, destination and cross-path probes | Previously verified | 60/60 passed |

The Wave 98 matrix uses the same cases before and after integration. Of its
876 initial failures, 608 received a line id where a record was required and
268 expected a refusal. The latter include 100 saves that initially accepted
an invalid nested response request. The integrated tests compare captured
orders, lines, invoice links and analytic links before and after rejection.
They also check that a failed new order leaves no row and restores the moved
line's old owner. Save successes check current lock, inverse moves, product,
name, line order and totals against storage. Parent paging, duplicate and
missing ids, name search, opened groups and group values, existing anonymous
read policy, write guards, purchase lines and partner children are covered.

The historical Wave 97 matrix is unchanged. Its only superseded assertions
are the eight combinations of `web_read` / `web_search_read` and four dataset
routes that required raw ids despite `order_line.fields`. For the same draft
case the new matrix requires `[{id, product_updatable: true,
product_uom_readonly: false}]`. `order_line: {}` still requires `[id]`.
Across 13 PostgreSQL runs, 6,205 of 6,213 executions passed. The eight
old id-only assertions failed as expected. All eight replacement assertions
passed in the Wave 98 matrix above.

All 1,023 cases passed again over HTTP, in the same order across 21 fresh
API processes. The four dataset routes handled 1,152 requests: 768 returned
201, 296 returned 400 and 88 returned 403. Server logs showed no unexpected
exceptions.

All 34 cleanup checks found no captured fixture residue. All 21 test sessions
were revoked and all 84 requests with revoked cookies were refused. The final
read-only check found zero sessions in the test window and two unrelated older
sessions, which were preserved. All 21 test processes exited and port 3000
was clear.

Formatting, lint, type checks, tests and package boundaries passed on the
integrated tree. The fresh API type check covered 2,406 files. API tests
passed 3,195/3,195 and web tests passed 89/89. All 628 workspace check tasks
and 627 of 628 workspace test tasks used cache. A remote cache request
returned HTTP 402; the workspace test run completed successfully.

The preserved client and pinned Odoo source agree on the subview defaults:
`addons/web/static/src/views/fields/field.js:306-317` supplies a fallback of
40; `views/list/list_arch_parser.js:258-285` derives an order from a handle;
`model/relational_model/utils.js:231-236,377-409` and
`search/utils/order_by.js:12-33` build the specification. The sales list uses
a sequence handle (`addons/sale/views/sale_order_views.xml:644-649,700`).
A request with `limit: 40` or `order: "sequence ASC, id ASC"`
received 400 in Wave 98. Wave 99 serves these options. Full form support
needs additional fields and option semantics. No browser, live Odoo
differential, isolation, full ACL/company,
workflow or generic relation parity is established.

The permanent regression tests are under `apps/api/src/web`. Local evidence:
`/tmp/opencode/w98-{final-delivery,integration}-proof.json`,
`wave98-nested-read-baseline-exact-main.log`, `wave98-matrix-before.log`,
`wave98-integrated-gates.log`, `wave98-independent-runtime.log`,
`wave98-independent-proof.json`, `wave98-http-after-*.log`, and
`wave98-session-cleanup.log` in the same temporary directory.

## Stored sales line facts (Wave 100)

**Partial, read-only.** At `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:87-91,285-293,306-311` defines
`is_downpayment` (Boolean, Is a down payment), `qty_delivered` (Float, Delivery
Quantity) and `qty_invoiced` (Float, Invoiced Quantity). The line view
(`addons/sale/views/sale_order_views.xml:706-842`) uses them in display and
editing rules. Product editability uses all three; persisted unit editability
uses state (`sale_order_line.py:1688-1706`). Both decisions remain unchanged.

The descriptor already selects the nullable columns in
`packages/pkg-db/prisma/models/sale/sale.prisma:156,177,179`. Each getter
checks only its own stored value. Direct and nested projections ignore caller
context and invoice links. Off-page records and lines beyond the Wave 99
expansion limit skip these getters. A null flag becomes false; null or false
quantities become numeric zero (`odoo/orm/fields.py:1188-1204`,
`fields_misc.py:21-35`, `fields_numeric.py:159-176`). The rewrite rejects
invalid stored flags and malformed or nonfinite quantities. It preserves the
existing finite JavaScript number conversion, including negative and small
fractional values. Odoo can round to Product Unit precision on column and
cache conversion. The rewrite applies no such rounding; decimal precision
beyond JavaScript number precision can be lost.

Stored quantities can be stale. Reads do not recalculate deliveries or
invoices (`sale_order_line.py:1151-1156,1279-1291`) or run stock or analytic
computations. Odoo allows down payment edits and manual delivery edits under
view conditions. All three fields stay [read-only here](web-write.md#stored-sales-line-facts-in-save-responses-wave-100).

`apps/api/src/web/web.reads.sale-facts.spec.ts` exercises `callModel` with
persistence doubles. On the parent, 3 controls passed and 16 cases failed.
After implementation, all 19 passed. Splitting the cases for lint preserved
all 71 assertions in 37 passing tests. These include invalid stored values,
skipped getters and rollback after a late quantity conversion failure.

### Independent Wave 100 verification (2026-12-31)

All seven worker files at `bad56e3631b374f7bcd026f6ab620ef01e7adeac` matched
their reported hashes. Integration `895fcf3ff58f34ae0dca1da0acc5ba92af6fa223`
has the identical tree on Wave 99 merge `45074f8eed4be76c650fb542960128f718f6dc04`.

| PostgreSQL dispatch | Wave 99 | Wave 100 |
| --- | --- | --- |
| Stored field baseline | 11/24 | 24/24 |
| Stored field matrix | 179/1,027 | 1,027/1,027 |
| Wave 99 ordering and limits | 23/23 and 946/946 | 23/23 and 946/946 |
| Wave 98 nested reads | 16/16 and 935/1,023 | 16/16 and 927/1,023 |
| Wave 97 editability | 14/14 and 1,631/1,639 | 14/14 and 1,631/1,639 |
| Wave 96, 95 and 94 matrices | Previously verified | 1,935/1,935, 834/834 and 692/692 |
| Product, lock, destination and cross-path probes | Previously verified | 60/60 |

Before implementation, four direct reads and six nested reads refused
`is_downpayment`. All three metadata checks failed. The 11 controls covered
editability, write refusals and unchanged rows. The extended matrix checks
field subsets and complete records, display lines, nulls, signed quantities,
stale line state, conflicting context, changes between reads, name search,
unfolded groups, ordered detail limits and [save responses](web-write.md#stored-sales-line-facts-in-save-responses-wave-100).

Across 17 PostgreSQL suites, 8,129 of 8,233 executions passed. All 104 failures
were unchanged historical assertions. Eight Wave 98 cases expected nested
`qty_delivered` to fail. Their replacements checked returned values in both
structured read methods on all four routes. The 88 earlier option refusals
and eight Wave 97 raw-id expectations also had passing replacements. Each
replacement was matched by case name. No historical failure counts as a pass.

The same 1,027 cases passed in the same order over HTTP. The four dataset
routes handled 1,232 requests: 940 HTTP 201, 160 HTTP 400 and 132 HTTP 403.
The 403 responses covered 48 anonymous parent mutations and 84 probes after
logout. All 21 test sessions were revoked. All 38 fixture checks found zero
captured residue. A separate read-only check found no new sessions or orders
or lines with the test prefix. Two older sessions remained. All 21 API
processes exited and port 3000 was clear.

The fresh API type check covered 2,408 files. API tests passed 3,271/3,271
and web tests 89/89. Format, lint and package boundaries passed. Workspace
checks used 628 cached results; workspace tests used 627 of 628. A remote
cache request returned HTTP 402 and the run completed.

Local evidence under `/tmp/opencode/`: `w100-integration-proof.json`,
`w100-before-proof.json`, `wave100-integrated-gates.log`,
`wave100-independent-proof.json`, `wave100-wave98-mapping.json`,
`wave100-independent-runtime.log`, `wave100-http-after-*.log` and
`wave100-session-cleanup.log`. Live Odoo and browser comparisons, full sales
workflows, company access rules and concurrency remain unverified.

## Delivery progress and service overage (Wave 101)

**Partial, read-only.** At `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:153-162,272-297,1111-1169,1251-1258`
defines the inputs and computes. `qty_delivered_percent` (Delivered (%)) is
signed delivered quantity divided by ordered quantity, without scaling or
clamping. Zero ordered quantity gives 1 without converting delivered quantity.
`qty_overage` (Qty Overage) is the positive part of delivered minus ordered
only for services invoiced on order. Other types or policies, missing products
and missing sales sidecars give 0 without converting either quantity. See
`addons/product/models/product_product.py:15-19` for template inheritance and
`addons/sale/models/product_template.py:43-54` for invoice policy. The label
follows `odoo/orm/fields.py:539-542` and `addons/sale/i18n/sale.pot:3820-3822`.

The batched line read uses `packages/pkg-db/prisma/models/sale/sale.prisma:172-178`,
`products.prisma:90-97,164,210-213` and `sale/sidecars.prisma:76-84`. The two
computes use that snapshot and are never stored. Wave 100 conversion treats
null and false as zero. Invalid inputs on evaluated branches and nonfinite
quotients or differences fail with 400, including overflow before clamping.
Odoo applies Product Unit rounding to quantities and overage when configured
(`odoo/orm/fields_numeric.py:159-176`). The rewrite retains JavaScript number
precision without that rounding. Stored inputs can be stale.

`qty_delivered_method` (Method to update delivered qty) returns false for null
and preserves stored codes, including unknown extensions. Metadata lists
manual and analytic plus stock_move, milestones and timesheet from
`addons/{sale_stock,sale_project,sale_timesheet}/models/sale_order_line.py`
(lines 15, 11 and 10 respectively). The list is static. There is no installed
addon resolution, selection validation or method recomputation here. Compare
`odoo/orm/fields.py:1188-1204` and `fields_selection.py:225-233`.

`apps/api/src/web/web.reads.sale-delivery.spec.ts` uses `callModel` and
persistence doubles for direct and nested reads, field filtering, skipped
rows and [save responses](web-write.md#delivery-progress-in-save-responses-wave-101).

### Independent Wave 101 verification (2026-12-31)

All seven files at `30f67b6a1b0378c10d6f9467afef6b9df8d2a67f` matched their
reported hashes. Integration `3c565436d38a82e6e5a8e43e93b190e052078cb0` has
the same tree on Wave 100 merge `4e030713f3a9584667c2daa8e62566673f72dbeb`.
The pinned Odoo compute bodies produced all 68 expected numeric results on
34 record doubles. This exercise excluded ORM conversion and rounding.

| PostgreSQL dispatch | Wave 100 | Wave 101 |
| --- | --- | --- |
| Delivery progress baseline | 11/32 | 32/32 |
| Delivery progress matrix | 179/1,135 | 1,135/1,135 |
| Stored line facts | 24/24 and 1,027/1,027 | 24/24 and 1,027/1,027 |
| Ordering and expansion | 23/23 and 946/946 | 23/23 and 946/946 |
| Wave 98 nested reads | 16/16 and 927/1,023 | 16/16 and 927/1,023 |
| Wave 97 editability | 14/14 and 1,631/1,639 | 14/14 and 1,631/1,639 |
| Wave 96, 95 and 94 matrices | Previously verified | 1,935/1,935, 834/834 and 692/692 |
| Other product, lock, destination and cross-path probes | Previously verified | 60/60 |

Across 19 PostgreSQL suites, 9,296 of 9,400 executions passed. The 104
historical failures remain in the count. Each had a passing replacement:
88 Wave 98 order or limit refusals, eight `qty_delivered` refusals and eight
Wave 97 expectations of raw ids. The historical scripts stayed unchanged.

The same 1,135 cases passed in the same order over HTTP. They cover field
subsets and complete records, signed and zero quantities, missing products
and policies, extension codes, owner state and locks, changes between reads,
224 nested limit cases, name search, unfolded groups and save responses.
The four dataset routes handled 1,384 requests in 23 batches: 1,084 HTTP 201,
160 HTTP 400 and 140 HTTP 403.

A separate 175/175 checks passed on each transport. Finite operands produced
an overflowing quotient, a positive overflowing difference or a negative
overflowing difference. All 24 complete-record serialization checks and 48
explicit field checks rejected overflow. Nested reads skipped 24 unexpanded
values and refused 24 expanded ones. The other 55 cases checked finite
fields, failed saves and unchanged rows. Four more HTTP batches handled 188
requests: 72 HTTP 201, 100 HTTP 400 and 16 HTTP 403.

All 47 fixture checks found zero captured residue. The API revoked 27 test
sessions and refused 108 probes with logged-out cookies. Read-only checks
found no remaining test sessions or prefixed orders or lines. Two older
sessions remained. All 27 API processes exited and port 3000 was clear.

The 51 focused tests passed. A fresh API type check covered 2,409 files.
API tests passed 3,322/3,322 and web tests 89/89. Format, lint and package
boundaries passed. Workspace checks used 628 cached results and workspace
tests used 627 of 628. A remote cache request returned HTTP 402. The run
completed.

Local evidence under `/tmp/opencode/`: `w101-integration-proof.json`,
`w101-delivery-source-check.log`, `w101-before-proof.json`,
`wave101-integrated-gates.log`, `wave101-independent-proof.json`,
`wave101-wave98-mapping.json` and `w101-overflow-proof.json`. Live Odoo,
browser, full workflow, company access and concurrency remain unverified.

## Order overage indicators (Wave 102)

**Partial, read-only.** At Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`, `addons/sale/models/sale_order.py:486-487,1250-1253`
defines `has_overages` as any nonzero line overage and `invoice_overages` as
an independent stored Boolean. Labels follow `addons/sale/i18n/sale.pot:2383-2384,2600-2601`.
Odoo permits writing the latter; this API intentionally exposes both as
read-only, including in [save responses](web-write.md#order-overages-in-save-responses-wave-102).
Null opt-in reads as false. Selecting any other non-Boolean value returns 400.

The order getter scans owned lines in sequence and id order until the first
positive [Wave 101 overage](#delivery-progress-and-service-overage-wave-101)
(`addons/sale/models/sale_order_line.py:1251-1258`). Empty orders return false.
Only services invoiced on order require quantity conversion. Missing products
or sidecars and other policies or types contribute zero. Invalid quantities
and nonfinite differences fail with 400 before clamping on evaluated lines.
JavaScript number precision, lack of Product Unit rounding and potentially
stale stored inputs still apply. State, locks, invoiced quantities, context,
opt-in and nested line ordering or limits do not change this decision.

Storage: `packages/pkg-db/prisma/models/sale/sale.prisma:25,172-178`,
`products.prisma:90-97,164,210-213` and `sale/sidecars.prisma:76-84`.
The parent descriptor adds quantities and template type and policy to its
existing batched line relation. This increases data transfer and memory for
all orders the descriptor loads, even for narrow projections and off-page
orders. An id-only `web_read` still bypasses loading. Prisma can issue
multiple SQL statements. There is no per-order lookup. Projection skips the
calculation for unselected fields and off-page orders. Filters and sort keys
can evaluate fields before pagination. Raw line ids retain their order and
membership.

`apps/api/src/web/web.reads.sale-overages.spec.ts` tests `callModel` metadata,
reads, pagination, malformed inputs, short-circuiting and transactional saves
with local doubles.

### Independent Wave 102 verification (2026-12-31)

The nine files at `ca39a8b4d0a7904c2f3416173023fb17c4b9b051` matched their
reported hashes. Integration `13b890f90f707234543809b848677e08e9789729` has
the same tree on Wave 101 merge `9aef3406cd7ff07fe92a5cc1ff5e5f0bc52175fe`.
The pinned Odoo methods produced the expected results for 136 orders and
280 lines on record doubles. A separate probe verified that `any` stopped
at the first overage. ORM prefetch and rounding were outside that exercise.

| PostgreSQL dispatch | Wave 101 | Wave 102 |
| --- | --- | --- |
| Order overage baseline | 13/36 | 36/36 |
| Order overage matrix | 195/939 | 939/939 |
| Delivery progress | 32/32 and 1,135/1,135 | 32/32 and 1,135/1,135 |
| Line overflow | 175/175 | 175/175 |
| Stored line facts | 24/24 and 1,027/1,027 | 24/24 and 1,027/1,027 |
| Ordering and expansion | 23/23 and 946/946 | 23/23 and 946/946 |
| Wave 98 nested reads | 16/16 and 927/1,023 | 16/16 and 927/1,023 |
| Wave 97 editability | 14/14 and 1,631/1,639 | 14/14 and 1,631/1,639 |
| Wave 96, 95 and 94 matrices | Previously verified | 1,935/1,935, 834/834 and 692/692 |
| Other product, lock, destination and cross-path probes | Previously verified | 60/60 |

Before implementation, 16 baseline requests failed on `has_overages` and
four on `invoice_overages`. The other three failures covered missing metadata
and an earlier error that masked an invalid nested field. The 13 controls
passed. Across 22 PostgreSQL suites after integration, 10,446 of 10,550
executions passed. All 104 historical failures retained their original
assertions and had passing replacements: 88 order or limit refusals, eight
`qty_delivered` refusals and eight raw-id expectations.

The same 939 cases passed in the same order over HTTP. They include 160
nested limit and ordering cases, 192 checks across state and independent
opt-in values, empty orders, missing policies, complete records, invalid
quantities, name search, unfolded groups and save responses. In 19 batches
the four dataset routes handled 1,172 requests: 864 HTTP 201, 152 HTTP 400
and 156 HTTP 403.

A separate 204/204 checks passed on each transport. They put a line with a
positive or negative overflowing difference before or after a valid overage.
The test used sequence values that differed from id order. The order getter
stopped at the first positive result or rejected overflow if it reached it
first. The checks included 32 complete record serializations, 32 nested
reads with zero details, 64 opt-in reads and eight save rollbacks. Five
additional batches handled 220 requests: 128 HTTP 201, 72 HTTP 400 and 20
HTTP 403.

All 47 fixture checks found zero captured residue. The API revoked all 24
test sessions and refused 96 probes after logout. Read-only checks found no
new sessions or prefixed orders or lines. Two older sessions remained.
All 24 API processes exited and port 3000 was clear.

The two focused files passed 75/75 tests. Fresh API checks covered 2,411
files and 3,346/3,346 tests. Web tests passed 89/89. Format, lint and
package boundaries passed. Workspace checks used 628 cached results and
workspace tests used 627 of 628. A remote cache request returned HTTP 402.
The run completed.

Local evidence under `/tmp/opencode/`: `w102-integration-proof.json`,
`w102-order-source-check.log`, `w102-before-proof.json`,
`wave102-integrated-gates.log`, `wave102-independent-proof.json`,
`wave102-wave98-mapping.json` and `w102-order-edge-proof.json`. Live Odoo,
browser, complete workflows, company access and concurrency remain unverified.

## Line invoicing reads (wave 103)

Source reviewed: Odoo 20 `67611077d3ee`, `addons/sale/models/sale_order_line.py`
42–55, 300–322, 338–348, 1260–1277 and 1363–1436; `product_template.py`
43–54 and `res_company.py` 81–83. See `tests/test_sale_order.py` 990–1015,
`tests/test_sale_to_invoice.py` 2180–2208, `views/sale_order_line_views.xml`
8–19 and 93–96, and `i18n/sale.pot` for labels.

`fields_get` and line reads expose three read-only fields. `invoice_policy`
reuses the batched product template sales relation for every product type.
The descriptor adds `order.company.companySale.saleInvoicePolicy` to each
batched line load, even for narrow projections and lines with products.
This increases the data loaded and can require extra SQL statements. Only
productless lines (including sections and notes) use that policy. They
ignore the line's stored company and caller defaults.
Incomplete imports return `false` for a missing applicable sales sidecar;
a present product never falls back to company. Extension codes pass through
without expanding the static selection. **Search difference:** generic filters
compare this computed policy even on productless display rows, which Odoo's
custom domain excludes.

`qty_to_invoice` reads the stored signed quantity lazily (null/false → zero,
invalid or nonfinite selected data → HTTP 400). There is no extra Product Unit
rounding; conversion to a JS number can lose precision. `invoice_status` reads
the stored line code or `false` for null independently of order status.
Both can be stale: no invalidation, quantity or status computation, combo,
down payment, overage or upselling workflow, posted quantity, amount calculation
for invoicing or invoice generation is implemented here. Storage: `sale/sale.prisma`
14–15, 147–148, 155, 179–180; `sale/sidecars.prisma` 76–89, 104; `partners.prisma` 218.

Evidence: `apps/api/src/web/web.reads.sale-invoicing.spec.ts` exercises real
`callModel` dispatch with local doubles, including complete and limited nested
reads, owner changes, missing policies, filtering and malformed data.

### Independent Wave 103 verification (2026-12-31)

All seven file hashes matched worker commit
`8bafb548156ee5106a6d3a55b407932d0310fc37`. Integration
`189ca9af44e0f3e97dce316282adf19cfb16e613` has the same tree on Wave 102
merge `85ffccf1325df4b398b4e387d9a6cfa04d5d4174`. The pinned Odoo 20
`_compute_invoice_policy` body gave the expected result on 128 record
doubles. That exercise covered the policy choice only.

| Suite | Wave 102 PostgreSQL | Wave 103 PostgreSQL | Wave 103 HTTP |
| --- | --- | --- | --- |
| Line invoicing baseline | 12/38 | 38/38 | Not run |
| Projections and transactions | 154/1,126 | 1,126/1,126 | 1,126/1,126 |
| Filters, sorting, overflow and rollback | 2/142 | 142/142 | 142/142 |

Before implementation, 23 baseline requests failed on an unknown field and
three metadata checks failed. The 12 controls passed. The main suite included
36 metadata, 256 nested ordering and limit, 192 owner state and lock, and
16 policy change cases. It checked stored results after invoice links,
product changes, and moves between orders in different fixture companies.
Separate checks confirmed that generic policy filters include productless
display lines. Both transports rejected a nonfinite selected quantity, a sort
on that quantity and a complete record containing it. A projection of other
fields or a page excluding the invalid line succeeded.

Across 25 PostgreSQL suites, 11,814 of 11,918 executions passed, including
all 36 baseline, 939 main and 204 extra order overage cases from Wave 102.
The 104 historical failures matched the prior results. Each had a passing
replacement: 88 refusals of ordering or limits, eight refusals of
`qty_delivered` and eight expectations of raw ids. The original assertions
are unchanged. The 142 extra cases above ran separately from these suites.

The main HTTP run repeated the PostgreSQL cases in order across four dataset
routes. Its 23 batches handled 1,488 requests (1,220 HTTP 201, 128 HTTP 400,
140 HTTP 403). Three more batches handled 152 requests (84 HTTP 201, 56
HTTP 400, 12 HTTP 403) for the extra cases. All 52 fixture checks found zero
captured residue. The API revoked 26 test sessions and refused 104 probes
after logout. Two older sessions remained. Read-only checks found no matching
orders, lines, companies or partners. All 26 API processes exited. Port 3000
was clear.

Focused tests went from 23 failures with three passing controls to 27/27
after adding the filter regression. The worker's sales suite passed 2,268/2,268.
Fresh integration checks covered 2,412 API files, 3,373 API tests and 89 web
tests. Format, lint and package boundaries passed. The workspace check used
628 cached tasks. Workspace tests used 627 of 628 cached tasks. A remote
cache request returned HTTP 402 and the run completed.

Local evidence under `/tmp/opencode/`: `w103-integration-proof.json`,
`w103-policy-source-check.log`, `w103-before-proof.json`,
`wave103-integrated-gates.log`, `wave103-independent-proof.json`,
`wave103-wave98-mapping.json` and `w103-invoice-edge-proof.json`.
Live Odoo, browser behavior, full invoicing workflows, company access rules
and concurrent changes remain unverified.

## Base line invoicing (Wave 104)

**Ported and verified for supplied values.** Odoo 20
`addons/sale/models/sale_order_line.py:297–322,338–348,1252–1277,1363–1436`
defines the fields, overage and policy inputs, quantity and base status.
`@odoo/addon-sale` takes normalized finite numbers. `computeSaleLineQtyToInvoice`
uses the effective policy (including company fallback). Only confirmed,
non-display lines qualify. An ordered line uses delivery when the supplied
nonzero overage is opted in. A combo uses its ordered balance if any linked
combo item has a nonzero computed quantity, even a tiny negative one.
Subtraction preserves signed JS number differences without field coercion
or extra rounding; binary floating-point precision applies.

`computeSaleLineBaseInvoiceStatus` checks state, exact zero down payment
balance, then quantity at Product Unit precision. Upselling uses the product
policy alone, a nonnegative order and the same overage exclusion. Delivery
and invoiced comparisons round each operand separately (`odoo/tools/float_utils.py`,
`float_is_zero` and `float_compare`). There is no display filter in base status.

Callers resolve inputs, compute children first and refresh parents. No ORM
scheduling, invalidation, automatic refresh of stored values, invoice creation
or new access. Wave 103 web reads still serve potentially stale stored values.
No stock adaptation here: `addons/sale_stock/models/sale_order_line.py:212–238`
remains separate in `packages/addon-sale-stock/lib/sale-order-line.ts:215–254`.

Evidence: `packages/addon-sale/tests/line-invoicing.test.ts` and the existing
order assertions in `tests/order-invoice-status.test.ts` now using both computes.
Source scenarios: `addons/sale/tests/test_sale_to_invoice.py:811–882,2063–2130,2180–2208`
and `addons/sale/tests/test_sale_order.py:554–594`. These unit tests exercise
calculations only; wizard and database workflows remain unverified here.

### Independent Wave 104 verification (2026-12-31)

The six file hashes matched worker commit
`44e119d97189c1d9625bbf239a9140b3afedeb22`. Integration
`8c142725e966b4c082d25d852e83bb25d01e2723` has the same tree on Wave 103
merge `3f1d1d7db9b81ead6ebac8fb58c2ed58634ed621`. Both functions and both
input types were absent on that parent.

The pinned Odoo 20 methods and float helpers ran on record doubles. All
7,009 signed quantities and 7,009 base statuses matched. In 6,249 cases the
computed quantity fed the status calculation. The other 760 cases supplied
a separate quantity. The sample included 448 combo cases, down payments,
refunds and precision boundaries. The four status counts were 4,857 `no`,
748 `to invoice`, 1,249 `invoiced` and 155 `upselling`.

Another 336 combo batches covered a parent first or last, both children
without the parent, and a single child with a stored sibling quantity. All
2,016 quantities and statuses matched when the caller computed the selected
children first and explicitly evaluated the parent. Odoo schedules that
parent itself. Eight typed checks also exercised the separate `sale_stock`
extension and order status through the public package interfaces.

| Check | Wave 103 PostgreSQL | Wave 104 PostgreSQL | Wave 104 HTTP |
| --- | --- | --- | --- |
| Nested reads and database snapshots | 216/216 | 216/216 | 216/216 |
| Line observations with matching stored projections | 6,144 | 6,144 | 6,144 |
| Pairs of package results checked against Odoo from those observations | Unavailable | 6,144 | 6,144 |

Each run used 24 orders with 768 lines in three fixture companies. The
192 reads returned the stored quantity `111.25` and status `upselling`.
The test called the package separately with the projected quantities,
policy and order flags plus fixture product type, amount and precision.
All 24 order snapshots stayed unchanged. The HTTP run used five batches,
each with fresh fixtures. Logout revoked five test sessions, and the API
refused 20 requests with the old cookies. Two older sessions remained.
All five API processes exited and port 3000 was clear.

Across 27 PostgreSQL suites, 12,172 of 12,276 executions passed. The same
104 historical assertions failed as before: 88 order or limit refusals,
eight `qty_delivered` refusals and eight raw id expectations. Each had a
passing replacement. All 32 cleanup checks found zero captured residue.

All 17 local checks passed after the independent harness added runtime
type checks for projected values. The change kept the expected results.
Focused tests passed 21/21, sales 70/70, sales stock 124/124, API 3,373/3,373
and web 89/89. Fresh type checks covered sales, sales stock, the API and the
harness. Workspace checks used 628 cached tasks. Workspace tests used 617
of 628 cached tasks. Remote cache requests returned HTTP 402. The worker's
first package boundary check timed out. Its commit hook and the independent
run both passed the boundary check.

Local evidence in `/tmp/opencode/`: `w104-integration-proof.json`,
`w104-before-proof.json`, `wave104-integrated-gates.log`,
`w104-combo-proof.json`, `wave104-independent-proof.json` and
`wave104-wave98-mapping.json`. Live Odoo, browser behavior, access rules,
automatic field recomputation and the invoice workflow remain unverified.

## Linked invoice quantities (Wave 105)

**Ported for supplied values.** See Odoo 20
`addons/sale/models/sale_order_line.py:306–322,380–387,1279–1361,2280–2284,2396–2406`.
Callers supply linked rows in order, resolved finite numbers, units, canonical
`YYYY-MM-DD` dates and the context-local `today`. A cutoff includes dated
invoices through that day only. Without a cutoff, undated rows also qualify.

- `computeSaleLineQtyInvoiced` excludes cancelled moves unless payment state
  is `invoicing_legacy`. For rows admitted by the hook, add customer invoices
  and subtract customer credit notes sequentially without conversion rounding.
  Other move types contribute no ordinary units.
- For a down payment, at least one eligible row must pass the hook. Then sum
  **all** date- and state-eligible balances, even rows excluded by the hook.
  Return one if the sum is nonzero at currency rounding, otherwise zero.
  `balance` is Monetary, cached as float even for whole values
  (`addons/account/models/account_move_line.py:136–141`, `odoo/orm/fields_numeric.py:272–293`).
  Only this sum uses `pythonSum`, before `isCurrencyZero`
  (`odoo/addons/base/models/res_currency.py:321–334`).
- `computeSaleLineQtyInvoicedPosted` accepts posted or legacy moves that pass
  the hook. For every move type, convert with Product Unit UP rounding per
  row, multiply by the negated supplied direction sign and add sequentially.
  Both methods use `computeQuantity` including its missing-unit behavior
  (`addons/uom/models/uom_uom.py:142–172`).
- `computeSaleLineQtyInvoicedAtDate` runs the ordinary calculation only for a
  past cutoff. Otherwise it returns stored `qtyInvoiced` without reading links.

The caller resolves direction and hook decisions, including price adjustments
(`addons/account/models/account_move.py:1196–1201,7418–7422` and
`addons/l10n_in_sale/models/sale_order_line.py:9–15`). These are computed
values only. Odoo's incidental down-payment write during preparation, field
coercion, ORM scheduling, stored updates, posting, permissions, time zone and
rate resolution are outside scope. Web projections still read stored fields.

Evidence: `packages/addon-sale/tests/line-invoiced-qty.test.ts` covers these
branches, cancellation in float sums and composition with Wave 104. See also
`addons/sale/tests/test_sale_to_invoice.py:367–417,921–966` for the Odoo
partial credit note and edited invoice quantity scenarios.

### Independent Wave 105 verification (2026-12-31)

The seven reviewed files matched the integrated worker commit
`ff6371563aee8ad447426aaf7c72ca45bec66b03`. Its parent, Wave 104 merge
`50760701ee98f578cbb69a0270da4a9c62e78e19`, lacked the three functions and
four public types.

The pinned Odoo 20 methods ran on record doubles with 7,552 sets of inputs.
All 22,656 results matched. Ordinary and posted quantities differed in 3,260
cases. A past cutoff changed the stored result in 1,241 cases. The sample
covered move and hook combinations, unit conversion, rounding before summing,
down payments, invoice dates and missing values.

All 2,304 results from 768 additional precision cases matched. Sequential
balance summation would have failed 180 comparisons. The reference initially
mixed integers and floats. Converting balances to floats as Odoo's Monetary
cache does changed 12 supplemental down-payment expectations and none of
the 22,656 main results. The independent comparator also needed fuller input
types to pass typechecking. Its results were identical before and after that
type correction.

| Check | Wave 104 PostgreSQL | Wave 105 PostgreSQL | Wave 105 HTTP |
| --- | --- | --- | --- |
| Direct reads, nested reads and database snapshot | 49/49 | 49/49 | 49/49 |
| Line observations matching stored projections | 3,072 | 3,072 | 3,072 |
| Separate package results matching Odoo | Unavailable | 9,216 | 9,216 |

Each run used 64 sales lines, 104 linked invoice lines and four units. The
48 reads preserved the stored quantities and statuses. The harness combined
these projections with persisted invoice facts and supplied inputs to call
the package separately. The final snapshot found no changes to the orders,
lines, links or invoices. All four dataset routes rejected the revoked session.

Across 28 PostgreSQL suites, 12,221 of 12,325 executions passed. The same
eight Wave 97 and 96 Wave 98 assertions still expected superseded behavior.
Each had a passing replacement. All 29 fixture cleanup checks passed, the
owned API process exited and the two older sessions were preserved.

All 21 local checks passed, including 32 focused tests, 81 sales tests,
124 sales stock tests, 129 unit-of-measure tests, 37 India sales localization
tests, 3,373 API tests and 89 web tests. The workspace test run completed
all 628 tasks despite remote cache warnings. Live Odoo, browser behavior
and automatic refresh of stored quantities remain unverified.

## Sales line discount compute (Wave 121)

Status: **implemented against pinned source for supplied normalized inputs**.
Independent source/PostgreSQL/HTTP checks **passed**; see
[independent verification](#independent-wave-121-verification-2027-01-01).
Automatic integration is not added and overall parity is incomplete.

Source: clean pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
inspected locally. `addons/sale/models/sale_order_line.py:231-238` declares
Float `discount`, labelled **Discount (%)**, with `compute="_compute_discount"`,
`min_display_digits="Discount"`, `store=True`, `readonly=False` and
`precompute=True`. This is a stored compute, not merely an onchange/UI-only
field. The decorator is at `:1014`; exact function bounds are `:1015-1046`.
The next method starts at `:1048` and is not part of this compute.
Sale `product_pricelist_item.py:7-9` resolves the discount feature;
`:11-16` implements `_show_discount` (empty rule false, otherwise feature
and plain-discount test). These resolutions remain the caller's responsibility.

The existing public entry point adds only
`computeSaleLineDiscount(input: SaleLineDiscountInput): number` and its type.
The type has exactly twelve required readonly fields:

- Booleans: `discountFeatureEnabled`, `hasProduct`, `hasPricelist`,
  `hasProductUom`, `isComboItem` and `showDiscount`.
- Numbers: `discountPrecision`, `linkedLineDiscount`, `pricelistPrice`,
  `pricelistBasePrice` and `discount`.
- `displayType: string | null`, preserving actual source truthiness.

Both configuration values are read eagerly once: feature first, precision
second, before any line fact. Product is read next; display type is read only
with a product. Missing product or truthy display type preliminarily resets
the discount to **positive zero**, but does not return. Pricelist, captured
feature flag, then UoM are tested in short-circuit order. A failed gate returns
the preliminary zero or retains the supplied discount unchanged, including
negative zero and unrounded values. Retention needs one boundary read of
`discount`; the original ORM method simply makes no assignment on that path.
No current-discount read occurs on an overwritten path.

Eligible combo lines return the independently resolved linked-line discount
unchanged, even after preliminary reset, without show-discount/pricing reads.
Eligible non-combo lines reset to positive zero and test supplied
`showDiscount`. False returns zero without pricing reads. Otherwise read
pricelist price first and base price second, once each, even when base is
positive or negative zero. A zero base returns positive zero without division.
Compute exactly `(base - price) / base * 100`, in that operation order.
Accept only `(discount > 0 && base > 0) || (discount < 0 && base < 0)`;
all other results, including computed signed zero, return positive zero.
This suppresses source surcharge cases, not a general 0..100 clamp: negative
discounts on negative bases and results above 100 remain possible.

Accepted results use existing public `@odoo/pkg-currency` `roundCurrency`
with `10 ** -discountPrecision` and its default HALF-UP primitive. Original
`odoo/tools/float_utils.py:38-53,72-153,413-424` supplies the precision helper,
rounding and inverse. When the factor underflows to zero, return positive
zero before the positive-factor-only public bridge, as source does. There is
no precision cap/validation, finite-result guard, catch, clamp or fallback;
existing primitive exceptions/codes propagate, including finite-input
arithmetic/normalization overflow. The source-order witness base `0.3`,
price `1e-12`, precision `15` produces exactly `99.99999999966678`;
the test verifies that `(1 - price / base) * 100` actually differs, before
and after rounding.

Callers supply canonical non-negative integer precision, finite monetary and
discount inputs, normalized record/feature/UoM/combo presence, actual display
truthiness, independently resolved linked-line discount and rule visibility,
and company-resolved prices. Real feature/rule resolution, company switching,
pricing engine/context, normalization/alignment and access checks remain
outside. No invented ids infer Boolean facts. No separate product/display,
state, downpayment, quantity, date or tax gate is added.

Permanent evidence: `packages/addon-sale/tests/line-discount.test.ts` imports
through `../index` (and the public currency entry point for the operation-order
witness). Checked tests assert the exact readonly shape, eager/lazy read order
and one-time reads, throwing unused getters, all short-circuit gates, retained
signed zero, non-returning preliminary resets, combo overrides, hidden rules,
both zero-base pricing reads, price/base signs, equal/surcharge suppression,
HALF-UP digits, negative/above-100 results, zero/large/underflow precision,
primitive overflow propagation and frozen nested/repeated inputs.
Existing computes, tests/assertions, currency/tax primitives, metadata,
queries/projections and write behavior are unchanged.

No DB, HTTP, clock/environment access, fetch, cache, registration, persistence,
schema, recomputation, UI onchange or API field is added. Stored/stale reads
and current writes are untouched. Coarse anonymous cross-company reads remain;
fine-grained accounting ACLs, record rules and cross-company restrictions
remain absent. Automatic stored compute integration, full ORM/context behavior
and live Odoo/browser parity remain gaps. The independent original-method
oracle and PostgreSQL/HTTP verification belong to the coordinator; the worker
did not claim them. The separate independent results and recovery limits are below.

### Local Wave 121 verification

All final commands exited 0, once in the order below, from the repository
root. Every check used `DATABASE_URL=postgresql://inert:inert@127.0.0.1:1/inert`
and `SHADOW_DATABASE_URL=postgresql://inert:inert@127.0.0.1:1/inert`.

| Exact command | Result |
| --- | --- |
| `bun fmt` | Passed; 12,155 files; implementation 37 lines, tests 238 lines. |
| `bun run lint` | Passed; full root lint, no warnings/errors. |
| `bun run lint:boundaries` | Passed; 10,666 modules, 23,065 dependencies; no violations. |
| `bun test --check ./packages/addon-sale/tests/line-discount.test.ts` | 55 passed, 0 failed; 171 expects. |
| `bun test --check --cwd packages/addon-sale` | 437 passed, 0 failed; 878 expects. |
| `bun test --check --cwd packages/pkg-tax` | 5,922 passed, 0 failed; 47,645 expects. |
| `bun run --cwd packages/pkg-currency test` | 1,318 passed, 0 failed; 1,750 expects; supplemental runtime only. |
| `bun test --check --cwd apps/api` | 3,653 passed, 0 failed; 7,393 expects. |
| `bun run --cwd packages/addon-sale check` | No type errors in 121 files. |
| `bun run --cwd apps/api check` | No type errors in 2,465 files. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w121-worker-root-cache` | 628 successful tasks, 0 cached; fresh local-only root check, no force. |

Development failures are preserved: the initial checked public-entry test
exited 1 with two TS2724 missing exports, the dependent TS2322 shape check,
and a TS2339 unsupported `expect.objectContaining` matcher in the test shim.
After implementation and replacing that matcher with explicit exception
checks, the next checked run exposed TS2740 on the getter fixture's empty
object target. A typed default-object target fixed the fixture; the next
checked development run passed all 55 tests. No old assertion changed.
One later read-only mechanical-guard command had a shell quoting syntax error
(exit 2); its corrected guard and `git diff --check` passed. Logs were produced at
`/tmp/opencode/w121-worker-*.log`; their later loss and recovery limits are recorded
below. The shell quoting failure remains recorded here and in the recovered
worker report. The known five TS2307 `bun:test` currency-test
typecheck errors were not rerun, fixed or relabeled. Currency runtime is not
a currency-test typecheck pass. No remote-cache success is claimed.
Independent checks were pending at the worker handoff; the results follow.

### Independent Wave 121 verification (2027-01-01)

The original fresh Sol Mini explicitly reported successful `worker_done`
(`msg_e770189f9882`) for Task `task_a5e9feada638` and Dispatch
`ctx_2a84349ea0a7`. Its actual session, `ses_d308e18feffeseiw72Pu6NXdaJ`,
provider/model `xingchi/gpt-6.1-sol`, PID `3922071`, terminal incarnation,
checkout, successful settled Task and five committed-file hashes were checked.
Implementation `e2e0c3866c2f518213e1b47bfe7ceda3f114b771`, tree
`cad5103a2b4584597455c52b43ed2a5cd72b0814`, was reviewed and fast-forwarded
unchanged from parent `48d4a758779548c3aff239ca1d41a43740a1ca71`.
Only the five declared files changed; `apps/web/web/**`, existing computes,
currency/tax primitives, API/schema/configuration and old assertions did not.
The worker checkout and Mini remain intact. Independent evidence is added
separately from the implementation commit.

**Temporary evidence loss and recovery.** Before integration, the original
`/tmp/opencode/w121-*` files and earlier QA dependencies were found missing.
Integration and live QA stopped while accessible copies and session records
were checked. Saved transcripts recovered the 8,710-byte worker report,
original and corrected oracle programs, comparator, and original failure
records. The comparator's recorded correction exactly matched a later complete
captured file read. No worker launch or commit was replayed during recovery.

The recovered Wave 120 source manifest matches its original SHA-256
`e46d1b797c5d61a2f2de8b1af78721b73b2d1f487d66edcaa14d199d6e6f0925`.
The first captured-read candidate lacked its terminal newline and failed that
hash check; it is retained alongside the passing terminal-newline restoration.
Six recovered files match the original per-file hashes: the reduced-price
generator/comparator and the stored-read matrix, QA core, support and
read-only session check. Wave 121 derives that same QA harness with its
explicit environment guard, durable reference path and a dedicated
`wave121-recovery-isolated-qa-` fixture prefix; no assertion changed.

The original Wave 121 source reference and baseline manifests were **not**
restored. The source reference was newly reproduced from the transcript-recovered
pre-implementation generator against the clean pinned Odoo source; its complete
summary matches the original recorded distribution. A new, explicitly labelled
baseline at the exact merged parent passed 397/397 stored-read controls,
confirmed the new export absent, preserved both older sessions and removed
only its captured fixtures. Neither replacement is presented as the original
sealed file. Full original worker gate/hook logs remain missing; the complete
recovered report and actual hook-output excerpts remain in saved transcripts.
Those excerpts show normal staged lint/format, full lint, boundaries and
628 successful root checks (617 cached), plus five HTTP 402 cache warnings.
No account/cache retry, hook bypass or remote-cache success is claimed.

**New source differential.** All **4,742/4,742** cases matched exactly:
21 controls, 1,536 gate combinations, 2,592 prices/precisions, 576 finite-scale
cases and 17 observed arithmetic-order witnesses. These comprise 4,610 numeric
results and 132 matching `overflow_error` codes, with 209 negative results,
3,136 zeros, 203 negative zeros and 501 results above 100. Every normalized
property-read sequence matched, and all 4,742 frozen inputs were repeated.
The retained-value boundary's extra read remains explicit. This executes the
original method and rounding on record doubles, not a live ORM. The newly
reproduced reference retains all 1,428 original rounding-call observations;
neither currency primitives nor the rounding bridge changed.

**Integrated verification.** Let `R` be
`/home/xiro/.local/state/opencode/odoo-wave121-evidence-recovery`.
The first 11 gates passed once, in order: format, full lint, boundaries,
sale/API typechecks, a fresh local-only root check, focused/sale/tax tests,
supplemental currency runtime tests and API tests. All used inert loopback
port-1 database URLs. The next command, `bun test --check --cwd apps/web`,
was a coordinator collection mistake: 89 application tests passed, while
14 vendored Hoot files could not resolve `@odoo/hoot`. The unchanged package
test script already excludes `vendor/**`; no frontend/dependency edit was made.
The failed command and log remain intact. Only the unfinished web/source/format
stages resumed. A first resume-verifier derivation stopped on an escaped-newline
anchor before writing files or running checks; its corrected version is retained.
The passing replacement and the 11 earlier log hashes establish all **14/14
effective gates**, without rerunning a completed gate:

| Exact command (repository root unless stated) | New independent result |
| --- | --- |
| `bun fmt` | Passed; 12,155 files; clean committed tree unchanged. |
| `bun run lint` | Passed; full root lint. |
| `bun run lint:boundaries` | Passed; 10,666 modules / 23,065 dependencies. |
| `bun run --cwd packages/addon-sale check` | Passed; 121 files. |
| `bun run --cwd apps/api check` | Passed; 2,465 files. |
| `bun run check --cache=local: --cache-dir="$R/integrated-verification/root-check-cache"` | 628 successful / 628 total, 0 cached; fresh local-only, no force. |
| `bun test --check ./packages/addon-sale/tests/line-discount.test.ts` | 55 passed; 171 expects. |
| `bun test --check --cwd packages/addon-sale` | 437 passed; 878 expects. |
| `bun test --check --cwd packages/pkg-tax` | 5,922 passed; 47,645 expects. |
| `bun run --cwd packages/pkg-currency test` | 1,318 passed; 1,750 expects; supplemental runtime only. |
| `bun test --check --cwd apps/api` | 3,653 passed; 7,393 expects. |
| `bun run --cwd apps/web test --check` | 89 passed, 0 failed; 1,043 expects; canonical vendor exclusion retained. |
| `bun "$R/fresh-parent-baseline/compare-parent.ts"` | All 4,742 exact results/errors and reads matched on the integrated tree. |
| `bun run format:check` | Passed. |

**PostgreSQL and HTTP.** Integrated stored-read controls passed **397/397**
directly and **397/397** over authenticated HTTP, with identical case names,
order, results, projections and captured cleanup to the new exact-parent
baseline. The 64-line projection observed 6,144 values, 128 searches,
3,736 domain matches, 48 write refusals, four save echoes and one unchanged
snapshot. HTTP made 400 calls across four route variants: 340 HTTP 201,
56 HTTP 400 and four HTTP 403. Each variant had 85 successes, 14 refusals
and one revoked-cookie refusal. A real login session was issued and revoked.

All **three** suite cleanup checks (replacement baseline, integrated PostgreSQL
and HTTP) passed with zero captured residue. Both existing sessions were
preserved; the final session check deleted nothing. The owned API's PID/cwd
was checked before shutdown; it exited and port 3000 was clear. No database
reset, migration or cleanup beyond captured fixtures occurred. This recovery
does **not** rerun or claim a new 43-suite historical replay, earlier full
source/tax-capture replay, or the prior wave's 54-gate pipeline. Those historical
claims stay in their original sections; the new evidence is scoped above.

Durable recovery records, original transcript snapshots, failed attempts,
new source/baseline proofs, all integrated logs and checked SHA-256 manifests
are under `R`; final proof is `integrated-verification/proof.json` with
`integrated-verification/output-shas.txt`. The known five currency-test
TS2307 errors remain unrerun/unfixed; runtime coverage is not a test typecheck
pass. Stored/stale reads and current writes are unchanged. Automatic integration,
caller-side normalization/context/pricing/access resolution, fine-grained ACLs,
record rules, company restrictions and full ORM/live Odoo/browser parity
remain gaps. Overall project parity is incomplete.

## Reduced line unit prices (Wave 120)

Status: **implemented against pinned source for supplied inputs**. Independent
source/PostgreSQL/HTTP checks **passed**; see
[independent verification](#independent-wave-120-verification-2027-01-01).
Overall project parity is not complete.

Source: clean pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`, inspected before citation.
`addons/sale/models/sale_order_line.py:249-254` declares stored/precomputed
Monetary `price_reduce_taxexcl`, label **Price Reduce Tax excl**; `:255-260`
declares stored/precomputed Monetary `price_reduce_taxinc`, label
**Price Reduce Tax incl**. Their source totals are Monetary `price_subtotal`
(**Subtotal**, `:240-242`) and `price_total` (**Total**, `:246-248`).
Dependencies and independent raw computes are `:1091-1096`
(`_compute_price_reduce_taxexcl`) and `:1098-1103`
(`_compute_price_reduce_taxinc`). These are reduced unit prices, not unit
price derivation, totals, invoiced, remaining or accrual amounts.

The existing public `packages/addon-sale/index.ts` adds only:

- `computeSaleLineReducedTaxExcl(input: SaleLineReducedTaxExclInput): number`;
  its shape has only readonly numeric `productUomQty` and `priceSubtotal`.
- `computeSaleLineReducedTaxIncl(input: SaleLineReducedTaxInclInput): number`;
  its shape has only readonly numeric `productUomQty` and `priceTotal`.

Each first reads the quantity guard. Positive or negative zero returns
**positive zero** without reading a monetary total or quantity again.
Otherwise the read order is quantity guard, appropriate monetary total,
quantity divisor (a second quantity read). Ordinary direct binary-number
division preserves negative results, signed-zero totals, raw finite-input
underflow and both overflow signs. No reciprocal multiplication, rounding,
clamping, sign normalization, amount fallback or finite-result guard is added.
For quantity `0.1` and total `0.3`, the exact result is
`2.9999999999999996`, not reciprocal multiplication's `3`.

Callers supply already discount/tax-resolved totals and ordered quantity in
its canonical unit. Normalization, amount/quantity alignment and access checks
stay outside. The functions return raw arithmetic **before Monetary coercion,
currency rounding or storage**. They do not derive totals, apply discounts,
invoke tax/currency engines or convert quantities. No state, invoice policy,
product, display/downpayment, invoice status/type or date gate is introduced.
There is no DB, HTTP, clock/environment, dynamic fetch, cache, registration,
stored write, schema change or automatic recomputation. Existing computes,
exports, assertions, API fields, metadata, queries/projections, stored/stale
reads and write behavior are unchanged.

Coarse anonymous cross-company reads remain; fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent. Automatic
integration, Monetary field storage/coercion, full ORM/context behavior and
live Odoo/browser parity remain gaps.

Permanent evidence: `packages/addon-sale/tests/line-reduced-price.test.ts`
imports only `bun:test` and `../index`. Exact equality/Object.is checks cover
readonly shapes, lazy zero guards, throwing unused getters, two quantity
reads and their order, independent totals, signed/fractional cases, unrounded
currency-looking results, finite scales/underflow/overflow, frozen nested
inputs, repeated calls, direct-division witnesses and absence of extra gates.
No old assertion or configuration is changed.

Local verification (all final commands exited 0, in this order): every command
used `DATABASE_URL=postgresql://inert:inert@127.0.0.1:1/inert` and
`SHADOW_DATABASE_URL=postgresql://inert:inert@127.0.0.1:1/inert`. Commands without
an explicit directory ran at the repository root.

| Exact command | Result |
| --- | --- |
| `bun fmt` | Passed; 12,153 files; new implementation 23 lines, tests 181 lines. |
| `bun run lint` | Passed, full root lint. |
| `bun run lint:boundaries` | Passed; 10,664 modules, 23,059 dependencies; no violations. |
| `bun test --check ./packages/addon-sale/tests/line-reduced-price.test.ts` | 69 passed, 0 failed; 146 expects. |
| `(cd packages/addon-sale && bun test --check)` | 382 passed, 0 failed; 707 expects. |
| `(cd packages/pkg-tax && bun test --check)` | 5,922 passed, 0 failed; 47,645 expects. |
| `(cd packages/pkg-currency && bun run test)` | 1,318 passed, 0 failed; 1,750 expects; supplemental runtime only. |
| `(cd apps/api && bun test --check)` | 3,653 passed, 0 failed; 7,393 expects. |
| `(cd packages/addon-sale && bun run check)` | No type errors in 119 files. |
| `(cd apps/api && bun run check)` | No type errors in 2,464 files. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w120-worker-root-cache` | 628 successful tasks, 0 cached; fresh local-only root check. |

Development evidence: the initial checked public-entry regression used the same
focused command before implementation and exited 1: four TS2305 missing-export
errors and two TS2322 dependent shape-check errors. The first implementation
passed every final gate without an intervening development failure. Logs are
preserved at `/tmp/opencode/w120-worker-*.log`. The known five TS2307
`bun:test` currency-test typecheck errors were not rerun, fixed or relabeled;
the existing currency runtime script is not a typecheck pass. There is no
remote-cache success claim, database/application HTTP test or live ORM check.
Independent source/PostgreSQL/HTTP verification remains with the coordinator.

### Independent Wave 120 verification (2027-01-01)

The single fresh Sol Mini reported `worker_done` (`msg_94ab066c2553`) for
Task `task_d9b641be36b0`, Dispatch `ctx_4ee3b7f0edf6`. The coordinator verified
session `ses_d30c6d7cbffeNmtYOypTBuVvjn`, provider/model
`xingchi/gpt-6.1-sol`, Mini PID `3516314`, terminal incarnation, checkout
and the five committed-file hashes against the sealed pre-dispatch identity.
The clean implementation commit
`4b27f1a82ebf05380a228532560cf2d9afdcfc65`, tree
`41b18a993baf493cedb3a5c918121473c46760eb`, was reviewed and fast-forwarded
unchanged from exact merged Wave 119 parent
`103fbe1f7613f5005e373ef4941303294a461313`. This independent evidence is a
separate documentation-only commit; the implementation commit is not amended.

The actual worker commit used the existing executable `.husky/_/pre-commit`
and its byte-verified shim, without a bypass or hook configuration change.
`/tmp/opencode/w120-worker-commit.log` proves staged lint-fix for three
TypeScript files, staged formatting, full lint, boundary checks and 628/628
root checks (617 cached). Five HTTP 402 remote-cache warnings are preserved;
there was no account/cache retry, configuration change or remote-cache
success claim. The separate fresh local-only root check had zero cached tasks.

`python3 -I -B /tmp/opencode/w120-reduced-prices.py` reproduced the sealed
752-result reference by executing the original pinned methods on record
doubles. The independent public-entry comparison matched all results with
`Object.is`: 376 per function, comprising 24 controls, 578 matrix cases,
128 finite-input scale cases and 22 direct-division witnesses. It retained
252 finite negative results, 202 zeros, 66 negative zeros and 16 explicitly
encoded raw infinities. All six original getter observations matched.
Every input was frozen and every arithmetic result was checked again on a
repeated call. This is a raw source-method differential on record doubles,
not live ORM execution, Monetary coercion/storage or browser parity.

All five earlier amount comparisons remain identical: 12,917 untaxed
invoiced, 25,790 tax-inclusive invoiced, 2,756 remaining-total, 3,536
accrual-date and 22,092 untaxed-remaining results. Both totals of the 537
source-compatible captured tax fixtures still match. Their caller-supplied
record/context limitations remain unchanged.

Independent worker review ran
`WAVE120_REVIEW_COMMIT=4b27f1a82ebf05380a228532560cf2d9afdcfc65 WAVE120_REVIEW_TREE=41b18a993baf493cedb3a5c918121473c46760eb bash /tmp/opencode/w120-review-commit.sh`.
It passed formatting, lint, checked QA code, 69 focused and 382 full sales
checked tests, all six public-source comparisons, and 1,318 supplemental
currency runtime tests. All checks used inert loopback port-1 database URLs.

The integrated tree passed every gate in `/tmp/opencode/w120-gates.sh`,
54/54 in order. These include `bun fmt` first, full root lint, sale/stock/API
and QA typechecks, all focused and full addon/API/web tests, source
comparisons, workspace tests, final format and deep-module boundaries.
Key exact commands/results are:

| Exact command, at the repository root unless noted | Result |
| --- | --- |
| `bun fmt` then `bun run lint` | Passed; no implementation change. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w120-coordinator-check-cache` | Fresh local-only root check: 628/628 tasks, 0 cached. |
| `(cd packages/addon-sale && bun test --check ./tests/line-reduced-price.test.ts)` | 69 passed, 0 failed. |
| `(cd packages/addon-sale && bun test --check)` | 382 passed, 0 failed. |
| `(cd packages/pkg-tax && bun test --check)` | 5,922 passed, 0 failed. |
| `(cd packages/pkg-currency && bun run test)` | 1,318 passed, 0 failed; supplemental runtime only. |
| `(cd apps/api && bun run test)` | 3,653 passed, 0 failed; package script uses `bun test --check`. |
| `(cd apps/web && bun run test)` | 89 passed, 0 failed. |
| `bun run test` | 628/628 workspace tasks. |
| `bun run format:check` then `bun run lint:boundaries` | Passed; 10,664 modules, 23,059 dependencies, no boundary violations. |
| `bun /tmp/opencode/w120-compare.ts` | All 752 exact raw results and six getter observations matched. |
| `bun /tmp/opencode/w120-stored-matrix.ts` with the explicit local QA guard | 397/397 PostgreSQL stored-read controls passed. |
| `bash /tmp/opencode/wave120-http-run.sh`, from `apps/api` through the guarded runtime runner | 397/397 HTTP controls passed using one owned API and real login/logout. |
| `bun /tmp/opencode/wave120-aggregate-checked.ts` | All source, integrated, historical, transport, cleanup and identity assertions passed. |

PostgreSQL historical replay passed 15,843/15,947 assertions across 43
suites. The same 104 historical assertions remain intentionally superseded:
96 in Wave 98 and eight in Wave 97, each checked against its passing
replacement without editing the original scripts or assertions. Stored
projection controls remain identical to the exact-parent baseline, including
6,144 observed values, 3,736 domain matches, 48 write refusals and retained
stored values after valid parent saves. No new reduced-price API field or
automatic recomputation is implied.

HTTP exercised all four `call_kw`/`call_button` route forms, with matching
PostgreSQL case names and order. Its 400 transport requests were 340 HTTP 201,
56 HTTP 400 and four HTTP 403 responses. The real QA session was logged out;
its old cookie was rejected on all four route forms. All 44 suite cleanup
checks passed, no Wave 120 fixture residue remains, both older unrelated
sessions are preserved and the owned API exited with port 3000 clear. The
read-only final session check deleted no rows.

The initial coordinator command reached its 600-second shell limit **after
all 54 integrated gates passed**, during the historical Wave 96 replay.
Its 1,127 partial passing cases were not counted as a complete suite. The
original runtime and partial suite logs remain unchanged. After confirming
the original QA processes were absent and no owned HTTP server had started,
the coordinator captured the single interrupted prefix
`wave96-isolated-qa-1798774742754` and exact fixture IDs: 1,129 orders,
1,129 lines, two variants, two templates and one unit. The existing
identity-checked cleanup body was reused only for those captured IDs; no
shared database reset or broad prefix deletion was used. Post-cleanup
checks proved zero captured residue, unchanged unrelated IDs and both
existing sessions preserved. Seven unfinished historical suites and HTTP
then ran through `/tmp/opencode/w120-run-coordinator-resume.sh`, with no
shell deadline and **no rerun of the 54 completed integrated gates**. The
complete 1,935/1,935 Wave 96 replacement log is separate from the interrupted
original. Recovery checks and original/passing replacement scripts are sealed.

Evidence: `/tmp/opencode/wave120-independent-proof.json`,
`w120-verified-summary.json`, `w120-review-candidate-hashes.txt`,
`wave120-integrated-gates.log`, `wave120-independent-runtime.log`,
`wave120-independent-runtime-resume.log`,
`wave120-independent-runtime-completed.log`,
`wave120-independent-prior-wave96.log`,
`wave120-independent-prior-wave96-complete.log`,
`w120-timeout-fixture-capture.json`, `w120-timeout-cleanup-after.log`,
`wave120-http-after-0.log`, `w120-runtime-resume-shas.txt` and the sealed
source/baseline/identity/worker/tool manifests. Original failures and passing
replacements remain available. Five pre-existing TS2307 `bun:test`
currency-test errors were not rerun or relabeled; supplemental currency
runtime coverage is not a currency-test typecheck pass. Automatic
integration, Monetary coercion/storage, full ORM/context behavior,
fine-grained accounting ACLs, record rules, cross-company restrictions and
live Odoo/browser parity remain gaps. Overall project parity is not complete.
## Untaxed remaining amount compute (Wave 119)

Status: **implemented against pinned source for normalized supplied inputs**.
Independent source-composed comparison and PostgreSQL/HTTP stored-read
checks **passed**; see [independent verification](#independent-wave-119-verification-2027-01-01).
No live Odoo ORM, ACL or browser parity is claimed.

Source: clean pinned Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`, inspected directly before citation:

- `addons/sale/models/sale_order_line.py:358-360` declares stored Monetary
  `untaxed_amount_to_invoice`, label **Untaxed Amount To Invoice**. Dependencies
  at `:1507-1514` are state, product, untaxed invoiced amount, delivered and
  ordered quantities, and unit price. The raw compute is
  `_compute_untaxed_amount_to_invoice` at `:1515-1583`. It is not the untaxed
  invoiced compute, tax-inclusive remaining compute or accrual-date quantity
  amount. This port returns raw arithmetic before Monetary coercion/storage.
- Non-`sale` state returns positive zero without unrelated input reads. Only
  policy `delivery` selects delivered quantity; all other policies select
  ordered quantity, without reading the unused quantity. Calculate
  `priceUnit * (1 - (discount || 0) / 100)` first, then multiply by quantity.
  No subtotal reuse, discount range restriction or extra product/display/
  down-payment/payment/move-state/type/sign gates are introduced.
- The sale tax predicate is **ANY top-level source tax's raw `price_include`**.
  It is supplied as `hasPriceIncluded`, not derived from contextual
  `isPriceIncluded`, children, document mode or negative factors. True invokes
  public `computeAll` with reduced unit price and selected quantity; false
  leaves the raw unrounded product and does not read the tax computation.
  Reverse-charge negative factors can make contextual inclusion false while
  the raw flag still causes the tax engine and its rounding to run.
- `_get_invoice_lines` at `:1354-1361` alone supplies the cutoff: a truthy
  `accrualEntryDate` retains non-null parent invoice dates through the exact
  cutoff day. Without it, all links remain, including undated links. Accounting
  date and status/type do not filter links. Both mismatch detection and
  aggregation use this same retained set.
- If no retained linked discount differs strictly from the sale discount,
  return subtotal minus supplied `untaxedAmountInvoiced`, **without a clamp**.
  Negative balances and signed zero remain. Linked unit prices, taxes, dates
  and currencies are not evaluated for aggregation or conversion in this branch.
- Any retained mismatch ignores `untaxedAmountInvoiced` and aggregates **all**
  retained links in original order, starting from positive zero. Public
  `convertUnrounded` converts each linked unit price first; only then is it
  multiplied by linked quantity. No invoice discount is applied. The linked
  accounting `date`, not parent `invoiceDate`, chooses the rate; null uses
  supplied `today`. Source `_convert` at
  `odoo/addons/base/models/res_currency.py:359-378` uses `round=False` here,
  with zero normalization before same-currency conversion. Existing public
  currency rate selection and bigint identities are reused unchanged.
- For a linked raw include flag, call public `computeAll` on that converted,
  extended amount as `priceUnit` with **quantity 1**, the source default.
  `addons/account/models/account_tax.py:4872-4989` declares that default at
  `:4872`, resolves the tax company's accessible branch/default company at
  `:4919-4925`, applies force-price-include context at `:4926-4931`, and rounds
  returned totals at `:4979-4981`. The sale call explicitly passes sale currency;
  the invoice-link call passes **no currency**. Its caller-resolved precision
  must therefore be the tax company's accessible-branch/default company
  currency, not assumed invoice or sale currency. Contexts stay independent.
- Finally use Python-style `max(balance, 0)`: only a strictly negative balance
  becomes positive zero; negative zero remains negative zero. `Math.max` would
  lose that distinction. There is no extra amount rounding, finite guard,
  decimal/compensated sum, unit conversion or sign normalization.

Public boundary: `computeSaleLineUntaxedToInvoice(input): number` and three
readonly types, `SaleUntaxedTaxContext`, `SaleUntaxedInvoiceLine` and
`SaleLineUntaxedToInvoiceInput`, are exported through the existing public
`packages/addon-sale/index.ts`. Tax computation is the public `ComputeAllInput`
minus `priceUnit`, `quantity`, `documentTaxMode`, `isRefund`, `includeCabaTags`,
`enabledOptions` and `calculateWithholdingTaxes`. The implementation adds none
of those excluded policy flags. Callers supply source taxes, applicable company
rounding method, effective currency and company precision, force context as
`specialMode`, and relevant source product facts. The normalized function does
not select tax records/companies, force context consistency or fetch partner/
product facts. Currency rates use public `RateRow` values. Canonical bigint
identities, root company, ISO day strings and date fallback, units, source field
values, source tax/company contexts, normalization and access rights remain
caller responsibilities; no lookup, validation, coercion or ACL layer is added.

No new API field, schema, migration, metadata, query/projection, stored/stale
recomputation or read/write change is added. All historical exports, computes
and assertions remain unchanged. This pure immutable calculation has no DB,
HTTP, environment/clock, dynamic rate fetch, cache, registration or stored write.
Coarse anonymous cross-company reads remain; fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent. Automatic
integration, tax record/context selection, accrual domain/entries, invoice
creation/posting, full ORM/context behavior and live Odoo/browser parity remain
gaps. Remaining project parity is not complete.

Permanent self-contained public-entry evidence:
`packages/addon-sale/tests/line-untaxed-remaining.test.ts` imports `../index`
and existing public tax/currency entries only. Exact equality/Object.is tables
cover inactive and unused getters, policies, signed/fractional values and
unrestricted discounts, binary operation order, raw inclusion and reverse
charge, included percent/fixed/group supplies, both discount branches,
ordered sums, bigint currencies, unit-first unrounded conversion, accounting
versus invoice dates, today fallback, inclusive/undated cutoffs, removed
mismatches, default tax quantity and independent precision, nested frozen
inputs and repeated-call determinism. All new TypeScript files are at most
300 formatted lines.

Development evidence is retained under `/tmp/opencode/w119-worker-*.log`.
The first formatted public-entry checked test failed with TS2724 (missing
export); the first implementation passed that test. Expanded coverage exposed
one incorrect expected literal (0.3999999999999999 instead of exact 0.4), which
was corrected without changing the compute. Development formats showed the
single test file above 300 lines; compact table fixtures brought it within the
ceiling. No historical assertion was changed. The known currency-test check
failure remains five TS2307 `bun:test` errors: it was not rerun, fixed or
relabeled. Currency runtime coverage is supplemental only.

Local final commands/results (all exit 0), run once in the required order:

| Directory | Command | Result |
| --- | --- | --- |
| root | `bun fmt` | Passed; 12,151 files, 158 ms. |
| root | `bun run lint` | Full root lint passed with zero warnings. |
| root | `bun run lint:boundaries` | No violations; 10,662 modules, 23,055 dependencies. |
| root | `bun test --check ./packages/addon-sale/tests/line-untaxed-remaining.test.ts` | 62 pass, 0 fail, 70 expects. |
| root | `bun --cwd packages/addon-sale test --check` | 313 pass, 0 fail, 561 expects across 18 files. |
| root | `bun --cwd packages/pkg-tax test --check` | 5,922 pass, 0 fail, 47,645 expects across 63 files. |
| root | `bun run --cwd packages/pkg-currency test` | Supplemental runtime only: 1,318 pass, 0 fail, 1,750 expects. |
| root | `bun --cwd apps/api test --check` | 3,653 pass, 0 fail, 7,393 expects across 151 files; existing script expands to `bun test --check --check`. |
| root | `bun run --cwd packages/addon-sale check` | No type errors in 117 files. |
| root | `bun run --cwd apps/api check` | No type errors in 2,463 files. |
| root | `bun run check --cache=local: --cache-dir=/tmp/opencode/w119-worker-root-cache` | 628/628 successful, 0 cached; fresh local-only path, no `--force`. |

Every check and the ordinary commit used inert loopback port-1 `DATABASE_URL`
and `SHADOW_DATABASE_URL`. The prepared worker checkout lacked its configured
hook entry, so commit-time hooks did not execute despite no bypass/amend.
A later approved clean-index hook-body run is supplemental only; see the
explicit limitation in the independent evidence below. The ordered background
gate job exited 0; summary log:
`/tmp/opencode/w119-worker-gates.log`. Individual logs use the same prefix
with `format`, `lint`, `boundaries`, `focused`, `sale`, `tax`,
`currency-runtime`, `api`, `sale-check`, `api-check` and `root-check` suffixes.
The root run retains `WARNING no caches are enabled` and
`Remote caching disabled (by flags)`; local-only `--cache=local:` deliberately
has no cache reads. This is not evidence of remote-cache success.
Final formatted line counts: public entry 100, new implementation 87,
new tests 298. `git diff --check` and new-source suppression/cast guards passed.
All pre-existing test files remain unchanged. A guarded ledger text replacement
initially found no exact placeholder (a blank-line mismatch); it failed before
writing and was corrected without changing any code or rerunning gates.

The worker did not read or run the sealed coordinator corpus and made no
independent differential claim. The coordinator subsequently completed the
source-composed and PostgreSQL/HTTP checks documented below.

### Independent Wave 119 verification (2027-01-01)

The coordinator reviewed and fast-forwarded worker commit
`1d16d09606d61044f9f9af34a16eba9c2825f04b` unchanged onto exact merged
Wave 118 parent `c3ed3c1d2f928d03b4626382039bb9b10c8e2010` (PR #486).
The implementation tree remained `6a8da79a138b5049407567b7abdf7cbd9933a0a7`.
Only the five authorized paths changed. No old compute, public export or
historical test assertion changed; independent evidence is a separate
coordinator documentation commit, not an amendment of the worker commit.

The one fresh OpenCode Mini used session `ses_d30f8099fffe2lO72y7Dd0KFy5`,
PID `3195541`, provider/model `xingchi/gpt-6.1-sol`, terminal
`term_7f4b94d2-84fe-44d0-9698-9c0d3348d1d4`, Task
`task_56861f0a0c62` and Dispatch `ctx_57a26f660205`. Actual process argv,
executable, cwd, idle readiness and clean exact-parent checkout were verified
before its single dispatch. Explicit successful `worker_done`
`msg_f140e1657cce` settled that Task. Its original terminal/checkout remain
retained with exact/live liveness. The idle escalations were background-gate
waits, not authorization to replace the worker or rerun its jobs.

**Commit-time hook limitation:** the worker's ordinary Git commit used no
bypass, but the prepared checkout lacked the configured `.husky/_` hook
entry, so commit-time hooks did not run. The unchanged commit, its original
short output and read-only missing-hook evidence remain preserved. An approved
single `sh .husky/pre-commit` run later exited 0 with inert port-1 URLs.
It had a clean index: no staged files were linted/formatted. Full lint,
boundaries and 628 root checks passed there (617 cached), but this is only
supplemental hook-body validation, **not** a normal-hook-commit claim.
The separately recorded fresh local-only worker and coordinator checks each
passed 628/628 with zero cached. Five HTTP 402 remote-cache warnings in the
supplemental hook log remain retained; there was no account/configuration
retry or claim of remote-cache success. The coordinator's existing working
hook entry is used for the separate publication evidence commit; it cannot
retroactively change the worker commit's missing-hook limitation.

Source/capture checks:

- The final oracle executes the original pinned sale compute, invoice-date
  filter and currency methods on floating-point record doubles. Currency
  selection reuses the sealed Wave 115 rate plan and 192 read-only PostgreSQL
  rate-selection contexts. Tax calls are exact-argument lookups into retained
  same-pin real-Odoo captures, with explicit/default currency, source-default
  flags and force-price-include context checks. This composed evidence is
  **not a live Odoo ORM differential**.
- The provisional tax adapter matched 1,171/1,171 captures for both
  `totalExcluded` and `totalIncluded`, including two negative-zero excluded
  totals. The final corpus uses only 537 captures compatible with the source
  call defaults; both totals again match exactly. Of 1,600 captures, 429 lack
  raw top-level inclusion facts and 634 require document-mode/refund/CABA
  arguments the source call does not supply. Those cases are skipped, not
  inferred. Eight invoice-price and five conversion variants are also skipped
  because the exact signed argument does not survive source currency zero
  normalization. Both provisional and failing scripts remain beside their
  checked replacements; none was overwritten to hide a failure.
- `python3 -I -B /tmp/opencode/w119-untaxed-remaining-checked-v2.py` reproduces
  the sealed reference byte for byte. The final 22,092 cases include 1,751
  negative results, 6,384 zeros and 222 negative zeros; 1,546 cases use a
  discounted captured-tax argument. Source traces contain 2,014 tax calls
  (1,781 explicit sale-currency and 233 default-currency invoice calls) and
  11,932 currency calls.
- `bun /tmp/opencode/w119-compare.ts` matches all 22,092 results with
  `Object.is`, including signed zero, on recursively frozen inputs and two
  calls per case. `w115-compare.ts`, `w116-compare.ts`, `w117-compare.ts` and
  `w118-compare-checked.ts` preserve all earlier 12,917 untaxed-invoiced,
  25,790 invoiced-total, 2,756 remaining-total and 3,536 accrual-date results.

Independent integrated commands/results on the unchanged implementation:

| Gate | Result |
| --- | --- |
| `bash /tmp/opencode/w119-gates.sh` | All 52 named integrated gates passed, beginning with format, lint and fresh root checks. |
| `bun fmt`; `bun run format:check`; `bun run lint`; `bun run lint:boundaries` | Passed; zero dependency violations across 10,662 modules / 23,055 dependencies. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w119-coordinator-check-cache` | 628/628 successful, 0 cached; a new local-only cache path. |
| Focused public-entry `bun test --check` | 62 pass, 0 fail, 70 expects. |
| Full sale and tax `bun test --check` | 313 sale and 5,922 tax tests passed. |
| API `bun run test`; web `bun run test` | 3,653 checked API and 89 web tests passed. |
| Currency `bun run test` | 1,318 supplemental runtime tests passed; no currency-test typecheck success is asserted. |
| Workspace `bun run test` | All 628 workspace tasks succeeded; 617 cached. |
| Sale/stock/API and QA-tool typechecks | Passed. |
| `bash /tmp/opencode/wave119-independent-runtime-run-checked.sh` | PostgreSQL historical controls, current stored-read matrix and owned HTTP server checks passed. |
| `bun /tmp/opencode/wave119-aggregate.ts` | Sealed aggregate proof passed all identity, exact-result, historical replacement and cleanup guards. |

The exact-parent baseline and post-integration PostgreSQL stored-read controls
each passed **397/397**; the same named/order HTTP cases passed **397/397**.
Existing stored Monetary values remain authoritative, including stale,
negative and null-coerced values. The pure new function does not refresh them.
The matrix includes 6,144 projected stored-value observations, numeric domains,
metadata/defaults/nested reads, 48 readonly write refusals, four allowed parent
save echoes and unchanged snapshots. There were 400 HTTP calls: 340 status
201, 56 status 400 and four revoked-session status 403 responses across all
four existing `call_kw`/`call_button` route forms. The real QA session was
logged out and its cookie refused on every form.

Historical PostgreSQL replay passed **15,446/15,550** assertions across 42
suites. The same 104 historical assertions remain superseded: eight Wave 97
raw-id projections and 96 Wave 98 ordering/field refusals, each matched to an
executed passing replacement. No new historical failure or waiver was added.
All **43** suite/HTTP captured-fixture cleanup checks passed. Both unrelated
sessions remain unchanged, no session remains in the owned HTTP window and
no Wave 119 prefix fixture remains. The read-only final check deleted zero
rows. The owned API process exited and port 3000 is clear. No database reset
or deletion outside captured fixtures was performed. Wrong-head and disallowed
DB guards were tested and refused execution before live work.

Proof and retained logs are under `/tmp/opencode/`: `w119-source-shas.txt`,
`w119-baseline-shas.txt`, `w119-completed-worker-shas.txt`,
`w119-coordinator-tools-shas.txt`, `wave119-integrated-gates.log`,
`wave119-independent-runtime.log` and `wave119-independent-proof.json`.
The known five TS2307 currency-test errors remain preserved and are not
relabeled by runtime coverage. All automatic-integration, access-control,
source ORM/context, invoice/accrual creation and live Odoo/browser gaps above
remain; this wave does not complete overall project parity.

## Accrual-date uninvoiced amount compute (Wave 118)

Status: **implemented against pinned source for normalized supplied inputs**.
**Independent source/PostgreSQL/HTTP checks passed.**
No live Odoo ORM, ACL or browser parity is claimed.

Source: clean pinned Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`, directly inspected before citation:

- `addons/sale/models/sale_order_line.py:366-368` declares
  `amount_to_invoice_at_date` as **Float**, string **Amount**.
  It is not the separate Monetary **Un-invoiced Balance** at `:361-365`.
- `:1598` declares dependencies on `price_unit`,
  `qty_invoiced_at_date` and `qty_delivered_at_date`;
  `:1599` declares the `accrual_entry_date` context dependency.
  The raw `_compute_amount_to_invoice_at_date` body is `:1600-1604`.
  It first subtracts invoiced quantity from delivered quantity, then
  multiplies that difference by the supplied unit price.
- All three fields are read once in expression order: delivered quantity,
  invoiced quantity, price. Even at zero quantity difference, price must be
  read; a throwing price getter still throws. Delivered 4, invoiced 4 and
  price -12 return negative zero. There is no zero-quantity shortcut.
- Ordinary binary-number operation order is retained. Delivered 0.1,
  invoiced 1 and price 0.1 return -0.09000000000000001, not the distributed
  expression `delivered * price - invoiced * price`. Negative delivered,
  invoiced/refund quantities and prices, over-invoiced balances, positive and
  negative zeros, raw finite-input underflow/overflow and resulting NaN remain
  as computed. No decimal/compensated arithmetic, rounding, negative clamp,
  currency conversion, discount/tax engine or Monetary coercion is applied.

Public `computeSaleLineAmountAtDate(input): number` and readonly
`SaleLineAmountAtDateInput` are exported only through the existing
`packages/addon-sale/index.ts`. The fixed three readonly number fields are
`qtyDeliveredAtDate` (caller-resolved delivered quantity at the selected
accrual date in the sales line's unit), `qtyInvoicedAtDate`
(caller-resolved invoiced quantity at that same date and unit), and
`priceUnit` (caller-normalized supplied sales-line unit price). Inputs
are supplied binary numbers. Normalization, identity/unit alignment,
date/context handling, upstream quantity resolution and access checks remain
with the caller. The function neither selects a date nor computes delivery
quantities nor applies context. There is no coercion, validation,
finite-result guard or arbitrary arithmetic fallback.

There are no sales-state, invoice-policy, product, delivery-method, display,
down-payment, move-state/type or sign-classification gates. This pure,
deterministic, immutable function has no DB/client/HTTP/env/time access, rate
fetch, cache, registration, stored write or schema change. It grants no access,
does not recalculate sales totals, refresh stored/stale fields or integrate
itself into API reads/writes. All existing stored/stale reads and writes,
prior exports, functions and assertions remain unchanged. No new API fields
or automatic recomputation are added. Coarse anonymous cross-company reads
remain; fine-grained accounting ACLs, record rules and cross-company
restrictions remain absent. The complex untaxed remaining compute, automatic
integration, accrual domain/entry creation, invoice creation/posting, full
ORM/context behavior and live Odoo/browser parity remain gaps.

Permanent public-entry regression:
`packages/addon-sale/tests/line-amount-at-date.test.ts` imports
`../index`. Exact equality/Object.is checks cover positive/negative
zeros, partial/full/excess invoicing, negative quantities/refunds/prices,
fractional and unrounded currency-looking values, small/large finite scales,
raw underflow/overflow, exact getter order, mandatory price read at zero
difference, frozen input, repeated-call determinism and the operation-order
witness. All TypeScript files remain below 300 formatted lines.

Local final commands/results (all exit 0):

| Directory | Command | Result |
| --- | --- | --- |
| root | `bun fmt` | Passed; 12,149 files, 145 ms. |
| root | `bun run lint` | Full root lint passed with zero warnings. |
| root | `bun run lint:boundaries` | No violations; 10,660 modules, 23,047 dependencies. |
| root | `bun test --check ./packages/addon-sale/tests/line-amount-at-date.test.ts` | 48 pass, 0 fail, 57 expects. |
| `packages/addon-sale` | `bun test --check` | 251 pass, 0 fail, 491 expects across 17 files. |
| `packages/pkg-currency` | `bun run test` | Supplemental runtime: 1,318 pass, 0 fail, 1,750 expects. |
| `apps/api` | `bun test --check` | 3,653 pass, 0 fail, 7,393 expects across 151 files. |
| `packages/addon-sale` | `bun run check` | No type errors in 115 files. |
| `apps/api` | `bun run check` | No type errors in 2,462 files. |
| root | `bun run check --cache=local: --cache-dir=/tmp/opencode/w118-worker-root-cache` | 628/628 successful, 0 cached; fresh local-only path, no `--force`. |

The final sequence ran once in a background job and completed successfully.
Summary: `/tmp/opencode/w118-worker-gates.log`; individual outputs:
`/tmp/opencode/w118-worker-<name>-gate.log`. Only Markdown ledger text
changed after these gates; no checked TypeScript changed. The first formatted
public-entry regression failed with two TS2724 errors for the missing new
function/type exports. The minimal implementation then passed all 48 tests.
All red/green format/test logs remain retained. There were no other development
failures before the normal commit hook. The single implementation commit uses
normal hooks; its outcome, exact commit/tree and all five committed file hashes
are retained in `/tmp/opencode/w118-sale-amount-at-date-report.md`.
No remote-cache success is claimed.

Every check and the normal commit hook uses inert loopback port-1
`DATABASE_URL` and `SHADOW_DATABASE_URL`
(`postgresql://inert:inert@127.0.0.1:1/inert`). No database, migration
or server is used. The known five TS2307 currency-test typecheck errors are
independently retained by the coordinator and are not rerun, fixed or
relabeled; existing currency runtime tests are separate supplemental coverage.

The coordinator reports a sealed baseline of 3,536 exact source-executed
results (12 controls, 3,468 matrix, 8 scale, 48 operation-order witnesses),
including 1,379 negative, 775 zero and 371 negative-zero results, with 234
zero-difference cases. Source getter observation includes all three reads at
zero difference. Exact pinned source executes on supplied record doubles,
not a live Odoo ORM. The reported exact-parent baseline passed 397/397
stored-read controls and preserved both existing sessions; earlier 12,917
untaxed, 25,790 invoiced-total and 2,756 remaining-total comparisons still
pass. These are coordinator baseline claims, not this worker's post-change
verification. The failed integer-double oracle and checked floating-point
replacement remain retained. Independent post-change source/PostgreSQL/HTTP
checks subsequently **passed**, as recorded below. The original worker
report retains its pending status.

### Independent Wave 118 verification (2027-01-01)

The coordinator reviewed and fast-forwarded the worker's single normal-hook
commit `ff61cc34552eff5c6b4d5a6afd36183b18bed78a` unchanged, on exact
Wave 117 parent `26e654aee8cf338c63de003d78a64b9880f19a71`. Its tree is
`e6ed1119eea63ecc0e6164dccf96f86f0b8b93ce`. All five committed blobs
match the worker report's SHA-256 values. No existing assertion, API,
schema, currency primitive or `apps/web/web/**` file changed. The new
implementation and tests contain 11 and 124 formatted lines respectively.
This evidence is added in a separate documentation-only commit.

The fresh OpenCode Mini was verified before dispatch as
`xingchi/gpt-6.1-sol`, session `ses_d31391095ffeEXbHTNg5ax20BY`, PID
2782711, with zero initial usage, the exact checkout and actual command.
Task `task_9f0259475775` and Dispatch `ctx_9dcf00de5249` settled
successfully through explicit `worker_done` message `msg_ba3eb1e373ed`.
The final session outcome is `succeeded`. Both tracked background jobs
(local gates and normal-hook commit) have independent completion events
with exit 0. Orca recorded retained, live resources at settlement; the same
Mini process command and directory were independently checked. No worker
was replaced or duplicated when Orca reported an idle turn during the
background gate job.

The checked source oracle and exact-parent baseline were sealed before
dispatch. `_compute_amount_to_invoice_at_date` at
`sale_order_line.py:1600-1604` executes from clean pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b` on supplied floating-point
record doubles, not a live Odoo ORM. The independent public-entry comparison
matches all **3,536** results with `Object.is`, not a tolerance: 12 controls,
3,468 matrix cases, 8 scale cases and 48 operation-order witnesses. These
include 1,379 negative, 775 zero and 371 negative-zero results; 234 cases
have zero quantity difference. Source getter observation confirms that
price is still read after both quantities at zero difference. Inputs are
frozen during comparison. The earlier **12,917** untaxed invoiced,
**25,790** tax-inclusive invoiced and **2,756** remaining-total results
remain identical. Permanent checked tests also cover getter order, a
throwing price getter at zero difference and raw underflow/overflow/NaN
outside the finite reference matrix.

Independent commands and retained evidence:

| Command | Result |
| --- | --- |
| `bash /tmp/opencode/w118-review-commit-checked.sh` | Passed format first, lint, QA typecheck, 48 focused checked tests, four source comparisons, 251 addon checked tests and 1,318 supplemental currency runtime tests; committed bytes stayed unchanged. |
| `WAVE118_INTEGRATE=<sealed tools> bash /tmp/opencode/w118-integrate.sh` | Fast-forwarded the reviewed commit unchanged; parent, tree, all five paths and committed hashes matched. |
| `bash /tmp/opencode/w118-run-coordinator.sh` | Passed all 48 integrated gates, PostgreSQL/HTTP execution and independent aggregation. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w118-coordinator-check-cache` | 628/628 tasks successful, 0 cached; fresh local-only cache path, no `--force`. |
| `bun /tmp/opencode/w118-stored-matrix.ts` | 397/397 PostgreSQL controls passed. |
| `bun /tmp/opencode/w118-stored-matrix.ts --http --batch=0` | 397/397 HTTP controls passed through the owned local API. |
| `bun /tmp/opencode/wave118-aggregate.ts` | Verified case names/order, every historical replacement, exact source results, transport totals, fixture cleanup and existing sessions. |

The 48 gates include format first, full lint, addon/API/QA typechecks,
deep-module boundaries, four public amount source comparisons, earlier
invoice graph, selection, preparation, header and grouping checks, 48 focused
tests, 251 sales tests, 3,653 API tests and 89 web tests. Full workspace tests
completed 628/628 tasks (617 cached), separately from the fresh zero-cache
root typecheck. The known currency test-typecheck failure remains five
TS2307 `bun:test` errors, independently retained in
`/tmp/opencode/w115-reviewed-currency-parent.log`. The 1,318 existing
currency runtime tests passed as supplemental coverage, not a typecheck pass.

PostgreSQL and HTTP controls preserve the stored/stale amounts: 64 lines
across 16 orders, all four dataset route variants, metadata, direct/default
and nested projections, scalar domains, readonly refusals, save responses
and snapshots. Each matrix checks 6,144 projected values and 3,736 domain
matches, with 48 rejected writes and no stored amount refresh. HTTP makes
400 dataset requests: 340 status 201, 56 status 400 and four status 403 after
logout. Each route family has 85, 14 and one of those statuses respectively.
A real local login creates one session; it is revoked, and the old cookie
is rejected on all four route variants.

Across 41 PostgreSQL suites, **15,049 of 15,153** historical assertions pass.
The same eight Wave 97 and 96 Wave 98 assertions expect superseded behavior;
each has a verified passing replacement, and the originals remain unchanged.
All **42** captured-fixture cleanup checks pass with zero captured residue.
The owned API PID is absent and port 3000 is clear. Both existing sessions
are preserved. The final read-only cleanup deletes no rows. No database
reset or broad cleanup was used.

The failed integer-record-double oracle remains beside its checked
floating-point replacement. Pre-dispatch scope/witness and branch/parent
identity checks, the concise-inbox receipt guard failure, checked
replacements, the worker's first missing-export regression, normal-hook log
and five remote-cache HTTP 402 warnings remain retained. No remote-cache
success is claimed. Independent artifacts are under `/tmp/opencode/w118-*`
and `/tmp/opencode/wave118-*`; the aggregate proof is
`/tmp/opencode/wave118-independent-proof.json`. Wrong-head and missing
database-opt-in refusals passed before their guarded executions.

This verifies only the normalized pure compute and unchanged stored-read
surfaces. It adds no active recomputation, tax/discount calculation,
accrual-domain or accrual-entry creation, invoice creation/posting or access
control. Coarse anonymous cross-company reads remain; fine-grained
accounting ACLs, record rules and cross-company restrictions remain absent.
The complex untaxed remaining compute, full ORM/context behavior and live
Odoo/browser parity remain gaps.

## Tax-inclusive uninvoiced balance compute (Wave 117)

Status: **implemented against pinned source for normalized supplied inputs**.
**Independent source-comparison and PostgreSQL/HTTP checks passed.**
No live Odoo ORM, ACL or browser verification is claimed.

Source: clean Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/sale/models/sale_order_line.py:1585-1587` declares dependencies
  on `discount`, `price_total`, `product_uom_qty` and
  `qty_invoiced_posted`. The raw `_compute_amount_to_invoice` body is
  `:1588-1596`. Discount is already reflected in the supplied total; this
  calculation neither recalculates the sales total nor takes a discount input.
- `:361-365` declares the separate Monetary `amount_to_invoice` field,
  labeled **Un-invoiced Balance**, with `compute_sudo=True`. This is not
  `amount_invoiced`, labeled **Invoiced Amount** at `:353-357`, nor the
  complex `_compute_untaxed_amount_to_invoice` for the separate stored
  **Untaxed Amount To Invoice** field at `:358-360`. Source declaration
  lines were inspected directly before citation. No field or sudo access is
  exposed by this pure function.
- For zero ordered quantity, including negative zero, return **positive zero**.
  Do not divide or read posted quantity or total in that branch. Otherwise
  first subtract posted quantity from ordered quantity, next divide total by
  ordered quantity, then multiply the unit total by the earlier difference.
  These ordinary binary-number operations retain exact order; equivalent
  algebraic expressions need not return the same binary number. For ordered
  3, posted 1, total 1, the source returns `0.6666666666666666`, not
  `1 - 1 / 3`. Underflow and overflow are not repaired or guarded.
- Negative ordered/posted quantities and totals remain signed. Over-invoicing
  can return a negative balance; a negative posted refund quantity can increase
  it. Raw signed-zero results remain. There is no decimal/compensated
  arithmetic, rounding, negative clamp, currency conversion or tax engine.
  The return value is **raw, before Monetary cache coercion**:
  `odoo/orm/fields_numeric.py:271-296` separately coerces, rounds and
  formats Monetary assignments and normalizes record-read zeros.
- There are no sales-state, invoice-policy, delivery, display, down-payment,
  product, move-type, cutoff/date or sign-classification gates. Upstream
  posted-quantity selection and unit/identity alignment stay outside.

Public `computeSaleLineAmountToInvoice(input): number` and readonly
`SaleLineAmountToInvoiceInput` are added only through
`packages/addon-sale/index.ts`. Its three readonly numeric fields are
`productUomQty` (caller-normalized ordered quantity in the sales line's
unit), `qtyInvoicedPosted` (caller-resolved posted-invoiced quantity in
that same unit), and `priceTotal` (caller-normalized supplied tax-inclusive
sales-line total). Inputs are supplied binary numbers. Normalization,
identity/unit alignment, upstream posted quantity computation and access
checks remain with the caller. There is no coercion, new validation,
finite-result guard or arbitrary arithmetic fallback.

This function is pure, deterministic and immutable: no DB/client/HTTP/env/time
access, rate fetch, cache, registration, stored write or schema change. It does
not grant access, recalculate a sales total, refresh stored/stale fields or
integrate into API reads/writes. All existing stored/stale reads and writes
stay unchanged; there are no new API fields or automatic recomputations.
Existing untaxed/invoiced/quantity functions and assertions remain unchanged.
Coarse anonymous cross-company reads remain, while fine-grained accounting
ACLs, record rules and cross-company restrictions remain absent. The complex
untaxed remaining compute, automatic integration, invoice creation/posting,
full ORM/context behavior and live Odoo/browser parity remain gaps.

Permanent evidence: `packages/addon-sale/tests/line-remaining-total.test.ts`
imports `../index` only. Exact equality/Object.is assertions cover zero
and negative-zero ordered quantities, throwing unused-field getters, positive
and fractional quantities, no/partial/full/excess invoicing, negative
posted/refund and ordered quantities, negative totals, zero and negative-zero
totals/results, unrounded currency-looking fractions, small/large finite
scales and raw underflow/overflow, frozen input and repeat determinism. The
operation-order witness rejects a mathematically equivalent rearrangement.
TypeScript files stay below 300 formatted lines.

Local final commands/results (all exit 0):

| Directory | Command | Result |
| --- | --- | --- |
| root | `bun fmt` | Passed; 12,147 files, 137 ms. |
| root | `bun run lint` | Full root lint passed with zero warnings. |
| root | `bun run lint:boundaries` | No violations; 10,658 modules, 23,043 dependencies. |
| root | `bun test --check ./packages/addon-sale/tests/line-remaining-total.test.ts` | 42 pass, 0 fail, 49 expects. |
| `packages/addon-sale` | `bun test --check` | 203 pass, 0 fail, 434 expects across 16 files. |
| `packages/pkg-currency` | `bun run test` | Supplemental runtime: 1,318 pass, 0 fail, 1,750 expects. |
| `apps/api` | `bun test --check` | 3,653 pass, 0 fail, 7,393 expects across 151 files. |
| `packages/addon-sale` | `bun run check` | No type errors in 113 files. |
| `apps/api` | `bun run check` | No type errors in 2,461 files. |
| root | `bun run check --cache=local: --cache-dir=/tmp/opencode/w117-worker-root-cache` | 628/628 successful, 0 cached; fresh path, no `--force`, remote caching disabled. |

The full sequence completed once in a background job; its summary is
`/tmp/opencode/w117-worker-gates.log` and each command's output is in
`/tmp/opencode/w117-worker-<name>-gate.log`. Only Markdown ledger text
changed after these gates; no checked TypeScript changed. The single
implementation commit uses normal hooks, with the exact commit/tree and hook
outcome retained in `/tmp/opencode/w117-sale-remaining-total-report.md`.
No remote-cache success is claimed. Every check and
the normal commit hook uses inert loopback port-1 `DATABASE_URL` and
`SHADOW_DATABASE_URL` (`postgresql://inert:inert@127.0.0.1:1/inert`).
No database, migration or server is used. Logs are retained under
`/tmp/opencode/w117-worker-*.log`. The first formatted public-entry checked
regression failed with TS2724 for the missing new public export; the minimal
implementation passed that regression. An initial gate shell had a ten-second
timeout during boundaries after format and lint; its SIGTERM log is retained,
and the final gate sequence runs with no shell timeout. The known currency
test-typecheck failure (five TS2307 `bun:test` errors) is independently
retained by the coordinator and is not rerun, fixed or relabeled; approved
currency runtime tests are separate supplemental coverage.

The coordinator sealed 2,756 exact source-executed results: 12 controls,
2,688 matrix cases, 8 scale cases and 48 operation-order witnesses. They
include 851 negative, 855 zero and 254 negative-zero results; 338 cases have
zero ordered quantity. These exact pinned methods execute on supplied record
doubles, not a live Odoo ORM. The reported exact-parent baseline passed
397/397 stored-read controls and the prior 12,917 untaxed and 25,790 invoiced
total comparisons, preserving both existing sessions. These are coordinator
baseline claims, not this worker's post-change independent verification.
Independent source/PostgreSQL/HTTP checks subsequently **passed**, as
recorded below. The original worker report retains its pending status.

### Independent Wave 117 verification (2027-01-01)

The coordinator reviewed and fast-forwarded the worker's single normal-hook
commit `61a205ade7c64b831ed4d60867a754db50e4bd99` unchanged, on exact
Wave 116 parent `b5716d1fd72707b2b6992dc3062f35d71ca5a7a1`. Its tree is
`05aedf16746fdebdd926f037eb0a12819a41294f`. The five committed blobs
match the worker report's SHA-256 values. No existing assertion, API,
schema, currency primitive or `apps/web/web/**` file changed. The new
implementation and tests contain 14 and 90 formatted lines respectively.
This evidence is added in a separate documentation-only commit.

The fresh OpenCode Mini was verified before dispatch as
`xingchi/gpt-6.1-sol`, session `ses_d3265fbd4ffeUlVWF3hJJpzw4u`, PID
1071318, with zero initial usage, the exact checkout and actual command.
Task `task_7053d8b332e5` and Dispatch `ctx_4f6af0d4832f` settled
successfully. Its final session outcome is `succeeded`, and it owns no
background jobs. Orca's later liveness value is `unverifiable`; this is not
proof of exit and was not used to stop, reuse or remove that worker.

Source execution and exact-parent baseline evidence were sealed before
implementation. `_compute_amount_to_invoice` from clean pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b` executes on supplied
record doubles, not a live Odoo ORM. The independent public-entry comparison
matches all **2,756** results with `Object.is`, not a tolerance: 12 controls,
2,688 matrix cases, 8 scale cases and 48 operation-order witnesses. These
include 851 negative, 855 zero and 254 negative-zero results; 338 cases have
zero ordered quantity. Inputs are frozen during comparison. All prior
**12,917** untaxed invoiced and **25,790** tax-inclusive invoiced results
remain identical. The permanent checked tests also cover zero-branch lazy
reads and raw underflow/overflow outside the finite reference matrix.

Independent commands and retained evidence:

| Command | Result |
| --- | --- |
| `bash /tmp/opencode/w117-review-commit.sh` | Passed formatting first, lint, QA typecheck, 42 focused checked tests, three source comparisons, 203 addon checked tests and 1,318 supplemental currency runtime tests; committed bytes remained unchanged. |
| `bash /tmp/opencode/w117-run-coordinator.sh` | Passed all 46 integrated gates, PostgreSQL/HTTP execution and independent aggregation. |
| `bun run check --cache=local: --cache-dir=/tmp/opencode/w117-coordinator-check-cache` | 628/628 tasks successful, 0 cached; new local-only cache path, no `--force`. |
| `bun /tmp/opencode/w117-stored-matrix.ts` | 397/397 PostgreSQL controls passed. |
| `bun /tmp/opencode/w117-stored-matrix.ts --http --batch=0` | 397/397 HTTP controls passed through the owned local API. |
| `bun /tmp/opencode/wave117-aggregate.ts` | Verified case names/order, all historical replacements, exact source results, transport totals, fixture cleanup and existing sessions. |

The 46 gates include format first, full lint, addon/API/QA typechecks,
deep-module boundaries, public source comparisons, earlier invoice graph,
selection, preparation, header and grouping checks, 42 focused tests, 203
sales tests, 3,653 API tests and 89 web tests. The full workspace test run
completed 628/628 tasks (617 cached); this is separate from the fresh
zero-cache root typecheck. The known currency test-typecheck failure remains
five TS2307 `bun:test` errors, independently retained in
`/tmp/opencode/w115-reviewed-currency-parent.log`. Existing runtime tests
passed 1,318 cases as supplemental coverage, not as a typecheck pass.

The PostgreSQL and HTTP matrices preserve the earlier stored/stale amount
behavior: 64 lines across 16 orders, all four dataset route variants,
metadata, direct/default and nested projections, scalar domains, readonly
refusals, save responses and snapshots. Each matrix observes 6,144 projected
values and 3,736 domain matches, with 48 rejected writes and no stored amount
refresh. The HTTP run makes 400 dataset requests: 340 status 201, 56 status
400 and four status 403 after logout. Each route family has 85, 14 and one
of those statuses respectively. A real local login creates one session; it
is revoked, and its old cookie is rejected on all four route variants.

Across 40 PostgreSQL suites, **14,652 of 14,756** historical assertions pass.
The same eight Wave 97 and 96 Wave 98 assertions expect superseded behavior;
each has a passing replacement, and the originals remain unchanged. All
**41** captured-fixture cleanup checks pass with zero captured residue.
The owned API PID is absent and port 3000 is clear. Both existing sessions
are preserved. The final read-only cleanup deletes no rows. No database
reset or broad cleanup was used. The requested later worktree cleanup kept
Wave 116, Wave 117 and the coordinator; this complete QA run still passed.

The worker's first missing-export regression, boundary timeout, all other
development failures, normal-hook log and five remote-cache HTTP 402 warnings
remain retained. No remote-cache success is claimed. Independent artifacts
are under `/tmp/opencode/w117-*` and `/tmp/opencode/wave117-*`; the aggregate
proof is `/tmp/opencode/wave117-independent-proof.json`. Wrong-head and
database opt-in refusal checks passed before their guarded runs.

This verifies only the normalized pure compute and unchanged stored-read
surfaces. It adds no active recomputation, tax/discount calculation, invoice
creation/posting or access control. Coarse anonymous cross-company reads
remain; fine-grained accounting ACLs, record rules and cross-company
restrictions remain absent. The complex untaxed remaining compute, full
ORM/context behavior and live Odoo/browser parity remain gaps.

## Tax-inclusive invoiced amount compute (Wave 116)

Status: **implemented against pinned source for normalized supplied inputs**.
**Independent source-comparison and PostgreSQL/HTTP checks passed.**
No live Odoo ORM, ACL or browser verification is claimed.

Source: clean Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/sale/models/sale_order_line.py:1354-1361,1489-1505` supplies the
  base `_get_invoice_lines` cutoff and `_compute_amount_invoiced`. Without a
  truthy cutoff, supplied lines remain. With one, undated or later invoice
  dates are excluded, and the cutoff's own date is included. Neither today's
  date nor an accounting-line date is used for this filter.
- A posted move or any move with `payment_state == invoicing_legacy`
  qualifies, including draft, cancelled or other legacy states. Every accepted
  line converts its signed `price_total` and contributes the converted amount
  multiplied by **`-invoice.direction_sign`**. Unlike Wave 115's untaxed
  subtotal compute, there is **no move-type filter**. There is also no sales
  state, quantity, display, down-payment or affects-quantity gate. Supplied
  totals already include taxes; no tax engine or subtotal substitution is used.
- `addons/account/models/account_move.py:1196-1201,7418-7422` defines the
  source direction sign and outbound classification. The public input has no
  `moveType`: callers supply the authoritative normalized `directionSign`
  (`-1 | 1`). This function neither computes nor reclassifies signs. Tests
  cover supplied signs associated with entry, vendor/customer invoice/refund
  and receipt cases, including caller overrides of the source-associated sign.
- `odoo/addons/base/models/res_currency.py:174-216,225-240,289-296,348-378`
  supplies conversion and rounding. Each accepted `priceTotal` calls existing
  public `@odoo/pkg-currency` `convert` separately, using invoice currency,
  target currency, supplied rates, caller-resolved root company,
  `invoiceDate ?? today` and target rounding. No rate selection or rounding
  implementation is copied. Root/global priority, strict-before dates,
  missing/null/zero fallbacks, divide-then-reciprocal operation order,
  duplicate guards and zero/same-currency short circuits remain owned by that
  primitive. Same-currency amounts still round separately.
- Contributions use ordinary binary-number addition in exact supplied relation
  order. Distinct duplicate-valued lines each contribute. There is no
  compensated/pythonSum sum, sort, deduplication, negative clamp or final
  rounding. The return value is **raw, before Monetary cache/storage coercion**:
  `odoo/orm/fields_numeric.py:271-296` separately rounds and formats cache
  assignments. For example, `0.1 + 0.2` retains its raw binary-number value,
  and two same-currency `0.005` totals at `0.01` contribute `0.02`.

The public `computeSaleLineAmountInvoiced` function and readonly
`SaleLineAmountInvoicedInput` / `SaleInvoiceTotalLine` types are exported from
`packages/addon-sale/index.ts`. Inputs require a canonical present sales-line
currency, positive rounding, resolved root company, readonly public `RateRow`
values, caller-resolved canonical `today`, optional nullable canonical accrual
cutoff, and invoice lines in exact relation order. Each line supplies move and
nullable payment states, nullable invoice date, finite signed tax-inclusive
total, canonical currency identity and normalized direction sign. Callers
retain canonical identity, positive-rounding and finite-amount/date
normalization, direction-sign and root-company resolution, and access checks.
No validation/coercion or full ORM/context resolution is added. These inputs
grant no access. Cutoff/state-filtered lines do not evaluate conversion or
unused rates; only existing primitive errors from evaluated conversions
propagate.

This is pure, deterministic and immutable: no database/client/HTTP/env/time
access, rate fetch, cache, runtime registration, stored write or schema change.
All existing stored/stale API reads and writes remain unchanged. No new field
is exposed and no automatic recomputation is added; the Wave 115 public
untaxed calculation and all older assertions remain unchanged. Coarse
anonymous cross-company reads remain, while fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent. Remaining-amount
computes, automatic integration, invoice creation/posting, full ORM/context
behavior and live Odoo/browser parity remain unverified/unported.

Permanent evidence: `packages/addon-sale/tests/line-invoiced-total.test.ts`
imports `../index` and the public currency entry only. It covers empty input,
state/legacy overrides, both signs and signed/zero totals, exact bigint
identities above `Number.MAX_SAFE_INTEGER`, invoice date/today fallback,
undated/cutoff inclusivity, multiple currencies and root/global rates,
per-line/same-currency rounding, ordinary ordered cancellation,
duplicate-valued distinct lines, frozen inputs and lazy duplicate-rate errors.

Development and gate logs are retained at `/tmp/opencode/w116-worker-*.log`.
The first formatted public-entry regression failed for missing exports and
an incompatible tuple callback in the local test declarations. After changing
that new test to individual named cases, the second red run retained missing
export errors and their downstream inferred-type errors. The implementation
then passed all 25 focused tests (67 expects) and root lint. No older test,
currency file, dependency, script, configuration or schema was changed.
The pre-existing currency test-typecheck failure remains five TS2307
`bun:test` errors, independently retained by the coordinator; it was not
rerun, fixed or relabeled. Its approved existing `bun run test` script is
separate supplemental runtime coverage, not a passing test-typecheck gate.

Local final gate results and the normal-hook commit are recorded in
`/tmp/opencode/w116-sale-invoiced-total-report.md`. All checks and normal hooks
use inert loopback port-1 `DATABASE_URL` and `SHADOW_DATABASE_URL`; no database,
migration or server is used. TypeScript files stay below 300 formatted lines.

The coordinator has sealed 25,790 source-executed reference results across
eight rate sets, 192 reused read-only PostgreSQL rate contexts and 26,450
conversions, with 8,152 negative and 9,143 zero results. These exact pinned
methods execute on record doubles with SQL selection over supplied rows, not
live Odoo ORM/ACL. The exact-parent baseline passed 397/397 stored-read
controls and the prior 12,917-result Wave 115 comparison, with both existing
sessions preserved. After integration, the coordinator independently compared
the new public function and repeated PostgreSQL/HTTP checks below. These
results are separate from the worker's local verification.

### Independent Wave 116 verification (2027-01-01)

The coordinator reviewed and fast-forwarded the single worker commit
`227f5849c2d4f456b2974c61994e6ebc9bbc3b6d` unchanged, on exact Wave 115
parent `ba17b13d699d442f8705aeacc86c82bc51b00c47`. The implementation tree is
`3e719c9734d0c72e32024a222019f2642c464035`. The approved
`xingchi/gpt-6.1-sol` Mini's Task/Dispatch settled, with no remaining worker
jobs, a clean five-path checkout and matching committed file hashes. This
evidence is added in a separate documentation commit; implementation bytes
remain unchanged.

`bun /tmp/opencode/w116-compare.ts` matched all **25,790** source-executed
tax-inclusive results: 12 controls, 420 eligibility cases, 24,192 rate cases,
1,050 accrual cases, 20 aggregation cases and 96 mixed cases. The results
include **8,152 negative** and **9,143 zero** values, with inputs frozen.
The reference records 26,450 conversions across eight rate sets and 192
reused read-only PostgreSQL rate contexts. Exact pinned direction-sign
methods supply the seven source move-type examples; the new public compute
uses only the caller-supplied normalized sign, not a move-type classification.
The oracle uses record doubles and SQL over supplied rate rows, not a live
Odoo accounting/currency environment. The unchanged Wave 115 public function
also matched all **12,917** source results (2,241 negative and 4,831 zero).

With `WAVE116_EXPECTED_HEAD` fixed to the reviewed commit,
`bash /tmp/opencode/w116-run-coordinator.sh` passed all **44 integrated
gates**, followed by the independent PostgreSQL/HTTP run and aggregate proof.
The gate script is a sealed copy with only the root check's cache directory
changed to a new `/tmp/opencode/w116-coordinator-check-cache`; the original
prepared script and one-line diff are retained. No `--force` is used for the
root workspace check. Results include:

- Root `bun fmt`, `bun run lint`, then
  `bun run check --cache=local: --cache-dir=/tmp/opencode/w116-coordinator-check-cache`:
  **628 successful / 628 total, zero cached** for workspace checks.
- Forced sale, sale-stock and API typechecks passed: 111, 175 and 2,460
  files. External QA-script typechecking passed for 2,211 files.
- New public-entry `bun test --check`: **25 pass / 0 fail / 67 expects**.
  Wave 115's focused checked suite remains **23 pass / 0 fail**; full sale
  addon execution passed **161 tests / 0 fail / 385 expects** in 15 files.
- Sales-related API tests passed **2,548/2,548**; all API tests passed
  **3,653/3,653**, 7,393 expects in 151 files; web tests passed **89/89**.
- Approved supplemental currency runtime passed **1,318/1,318**. The known
  five TS2307 `bun:test` test-typecheck errors remain retained from the
  independently checked parent; no currency file was changed or failure
  relabeled. Runtime coverage is not a test-typecheck pass.
- Sale-stock, delivery, loyalty, UoM and India sale suites passed. Root
  workspace tests completed **628 successful / 628 total**, 617 cached.
  Final format and boundaries passed with no violations across 10,656
  modules and 23,039 dependencies. Earlier source comparisons, invoice-link
  graphs, subset domains, lazy amount edges and composition checks passed.

The worker's separate fresh local-only workspace check also passed 628/628,
zero cached. Its one normal-hook commit passed staged lint-fix, staged format,
root lint, boundaries and workspace checks (617 cached). Five remote-cache
HTTP 402 warnings remain in the hook log; there was no account/configuration
change or retry, and no remote-cache success claim. The development red runs,
all original failures and later passing results remain preserved.

`bash /tmp/opencode/wave116-independent-runtime-run.sh` used the guarded
existing local Docker PostgreSQL database, without a reset. The new-wave
stored-read controls passed **397/397**; the previous Wave 114/115 amount
matrices also each passed 397/397. The same 397 new-wave case names and order
passed through a fresh, owned HTTP API process. Each new-wave run checked
64 stored lines across 16 orders, eight metadata checks, 96 direct and 96
parent projections, 6,144 stored-value observations, and 128 searches with
3,736 matches. It also checked 48 mutation refusals, four save-response echoes
and captured snapshot preservation. Forged context/cutoff values did not
replace stored amounts; permitted parent writes left those amounts untouched.
This is stored/stale read preservation, not automatic compute integration or
new exposure of tax-inclusive fields.

HTTP recorded **400 requests**: 340 status 201, 56 expected status 400 and
four expected status 403. Each of four dataset route variants recorded
85/14/1 of those statuses. A real login issued the owned session without
logging its cookie; the session was revoked, and the old cookie was rejected
on all four variants. The owned API exited, and port 3000 was clear.

Across 39 PostgreSQL suites, **14,255/14,359 assertions** passed. The same
96 historical Wave 98 option assertions and eight Wave 97 raw-ID assertions
remain superseded, each with explicit passing order/limit/stored-field or
nested-projection replacements. These **104 historical supersessions** are
not counted as passes. Original scripts, exact outcome replays and replacement
maps remain preserved; no old assertion was weakened.

All **40 captured-fixture cleanup checks** passed, with zero captured row
residue. The final read-only check found no owned-window sessions or Wave 116
order, line, company or partner residue. Both pre-existing sessions were
preserved; the read-only check deleted zero rows. No broad deletion occurred.

Sealed proof: `/tmp/opencode/wave116-independent-proof.json`, SHA-256
`1a7a8509e359d83ecc62178108c2042c9371ff73d21337ff43955cb2bf8e23ac`.
Logs, script/input hashes, fixture IDs, original failures, guard tests and
cleanup evidence remain under `/tmp/opencode/w116-*` and
`/tmp/opencode/wave116-*`. These are local artifacts, not a live Odoo ORM,
ACL, browser or complete-parity claim. Caller normalization/access,
remaining-amount computes, automatic stored recomputation, invoice
creation/posting and fine-grained accounting ACL/record-rule integration
remain outside this slice.

## Untaxed invoiced amount compute (Wave 115)

Status: **implemented against pinned source for normalized supplied inputs**.
**Independent source-comparison and PostgreSQL/HTTP checks passed.**
No live Odoo ORM, ACL or browser verification is claimed.

Source: clean Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/sale/models/sale_order_line.py:1354-1361` supplies the base
  `_get_invoice_lines` accrual cutoff. A truthy cutoff retains dated lines
  through the cutoff's own invoice date, including that day. Without a cutoff,
  undated lines remain. This is not an accounting-line date or today's date.
- `sale_order_line.py:1454-1486` supplies
  `_compute_untaxed_amount_invoiced`. Posted moves or any move with
  `payment_state == invoicing_legacy` qualify. Customer invoices add their
  converted signed subtotal; customer refunds subtract it. Other move types
  cause no conversion. There is no quantity, down-payment, display, order-state
  or affects-quantity gate.
- `odoo/addons/base/models/res_currency.py:174-216,225-240,289-296,348-378`
  supplies rates, conversion and target rounding. The implementation calls the
  existing public `@odoo/pkg-currency` `convert` once per accepted line,
  using its invoice date or supplied context-local `today`. It does not copy
  rate selection or float rounding. Root/global priority, strict-before dates,
  missing/null/zero fallbacks, divide-then-reciprocal operation order, duplicate
  guards and zero/same-currency short circuits remain owned by that primitive.
- Each converted amount is target-rounded separately, then added or subtracted
  in supplied relation order with ordinary binary-number arithmetic. Distinct
  duplicate-valued lines each contribute. There is no compensated sum, sorting,
  deduplication, negative clamp or final rounding: two same-currency `0.005`
  subtotals at `0.01` contribute `0.02`, while `0.1 + 0.2` retains its
  raw binary-number result. The result is **before Monetary field coercion**;
  `odoo/orm/fields_numeric.py:271-296` separately rounds and formats cache
  assignments. This function performs no such assignment or coercion.

The public `computeSaleLineUntaxedInvoiced` function and readonly
`SaleLineUntaxedInvoicedInput` / `SaleInvoiceAmountLine` types are exported
from `packages/addon-sale/index.ts`. The input contains the canonical present
sales-line `currencyId`, positive `currencyRounding`, caller-resolved
`rootCompanyId`, readonly public `RateRow` values, canonical `today`, an
optional nullable canonical `accrualEntryDate`, and invoice lines in exact
relation order. Each line supplies move/payment states, move type, nullable
invoice date, finite signed subtotal and canonical currency identity. Callers
retain finite-input normalization, identity and date validation, root-company
resolution and access checks. Missing currencies, unresolved branches, live
rates and full ORM/context resolution are not modeled. The function does not
add input coercion or validation. Filtered/ignored lines do not evaluate
conversion or unused rates; only existing primitive errors from evaluated
conversions propagate.

This is a pure, deterministic, immutable package calculation, not runtime
registration or integration. There is no database/client/HTTP/env/time access,
cache, rate fetch, stored write, schema change or automatic stored recomputation.
Wave 114 stored/stale reads and all existing read/write paths remain unchanged.
Neither these inputs nor this function grant access. Coarse anonymous
cross-company reads remain, and fine-grained accounting ACLs, record rules and
cross-company restrictions remain absent. The remaining-amount compute,
invoice creation/posting and transaction/ORM behavior remain outside this
slice. No live Odoo or browser claim is made.

Permanent evidence: `packages/addon-sale/tests/line-invoiced-amount.test.ts`
imports only public package entries. It covers empty input, all move states and
legacy overrides, invoice/refund/irrelevant types, signed/zero subtotals,
cutoff inclusivity and undated handling, today fallback, multiple currencies,
root/global rates and bigint identities beyond `Number.MAX_SAFE_INTEGER`,
per-line and same-currency rounding, ordinary ordered cancellation, distinct
duplicate-valued lines, frozen inputs and lazy inherited rate guards.

Development evidence is retained under `/tmp/opencode/w115-worker-*.log`.
The initial formatted public-entry regression failed with TS2724 because
`computeSaleLineUntaxedInvoiced` was not exported. A test-helper parameter
shadowing warning was corrected. The first boundary run was terminated by the
20-second shell limit; it is not counted as a passing check. The next boundary
run passed, but the focused test typecheck then rejected an undeclared
`structuredClone` global. Replacing that test-only snapshot with explicit
record copies produced **23 pass / 0 fail / 57 expects**; the full ordered
gate sequence then passed boundaries and the focused/full addon suites. The
existing currency suite failed test typechecking with five TS2307 errors for
`bun:test`; its configuration includes production files only. The coordinator
approved retaining that failed gate unchanged and running the existing
currency package test script as separate supplemental runtime coverage. No
currency tests, configuration or assertions were changed.

Local verification (2026-12-31), on the corrected five-path tree:

- Root `bun fmt`, then `bun run lint`: exit 0, no lint findings.
  TypeScript files are 84, 44 and 236 formatted lines, all below 300.
- Root `bun run lint:boundaries`: exit 0, no violations across 10,654
  modules and 23,033 dependencies.
- Root `bun test --check packages/addon-sale/tests/line-invoiced-amount.test.ts`:
  **23 pass / 0 fail / 57 expects**, one file.
- Root `bun test --check ./packages/addon-sale/tests`:
  **136 pass / 0 fail / 318 expects**, 14 files; older assertions unchanged.
- Root `bun test --check ./packages/pkg-currency/tests`: **failed** before
  runtime, five TS2307 `bun:test` module/type-resolution errors in existing
  currency tests. This failed typecheck gate is not described as passed.
- From `packages/pkg-currency`, coordinator-approved supplemental
  `bun run test` (existing script: `bun test`): **1,318 pass / 0 fail /
  1,750 expects**, five files; runtime coverage only, not test typechecking.
- From `apps/api`, `bun test --check`: **3,653 pass / 0 fail /
  7,393 expects**, 151 files, including unchanged Wave 114 stored reads.
- From `packages/addon-sale`, `bun check`: exit 0, 109 files.
  From `apps/api`, `bun check`: exit 0, 2,459 files.
- Root `bun run check --cache=local:` (no `--force`): exit 0,
  **628 successful / 628 total, zero cached**.
- `git diff --check`, protected-subtree diff and new-source mechanical guards:
  no whitespace errors, no `apps/web/web/**` changes, no new suppression,
  type-bypass cast or aliased pass-through export.

All checks and normal commit hooks use inert loopback port-1
`DATABASE_URL` and `SHADOW_DATABASE_URL`; no shared database, migration or
application server is used. The single implementation commit uses normal
`lint-staged`, staged-format, root lint, boundaries and workspace-check hooks
without bypass. Commit identity, hook outcome and five committed SHA-256
hashes are recorded in the worker report outside the repository.

The coordinator's sealed independent reference contains 12,917 source-executed
results across eight rate sets, 192 read-only PostgreSQL rate contexts and
12,643 converted lines. Exact source methods execute on record doubles with
SQL selection over supplied JSON rows; the rate-query double is **not a live
Odoo environment**. The 397 stored-read baseline cases passed on the exact
Wave 114 parent. After integration, the coordinator independently compared
the public compute and repeated the stored-read PostgreSQL/HTTP checks below.
These results are separate from the worker's local verification.

### Independent Wave 115 verification (2027-01-01)

The coordinator independently reviewed and fast-forwarded the single worker
commit `427896280cf63ee62578dfcbbffadf6615323abf` unchanged, on exact Wave 114
parent `22fee39fa46a4f089204cc4ba758fc641bb853fa`. The implementation tree is
`2927c082ac15115a0d9bdf76681df707e525b71e`. The Task/Dispatch settled with
the approved `xingchi/gpt-6.1-sol` Mini, no remaining worker jobs, a clean
five-path checkout and matching committed file hashes. This evidence is
recorded in a separate documentation commit; implementation bytes remain
unchanged.

`bun /tmp/opencode/w115-compare.ts` compared the public package entry against
all **12,917** sealed source-executed results: 10 controls, 480 eligibility
cases, 12,096 rate cases, 225 accrual cases, 10 aggregation cases and 96 mixed
cases. All matched, including **2,241 negative** and **4,831 zero** results;
the supplied inputs remained frozen. The reference retains eight rate sets,
192 read-only PostgreSQL rate contexts and 12,643 converted lines. It executes
exact pinned methods on record doubles and rate selection over supplied JSON
rows, not a live Odoo ORM or live accounting/currency environment.

With `WAVE115_EXPECTED_HEAD` fixed to the reviewed implementation commit,
`bash /tmp/opencode/w115-gates.sh` passed all **42 integrated gates**, in
format/lint/typecheck/test order. Results include:

- Root `bun fmt`, `bun run lint`, `bun run check --cache=local:`:
  **628 successful / 628 total, zero cached** for the workspace checks.
- Forced addon/API typechecks and external QA-script typechecking: exit 0;
  109 sale files, 174 sale-stock files, 2,459 API files and 2,205 QA-program
  files. No schema or configuration change was needed.
- Focused invoiced-amount test typechecking and execution: **23 pass /
  0 fail / 57 expects**. Full sale addon: **136 pass / 0 fail**.
- Sales-related API regressions: **2,548 pass / 0 fail**; all API tests:
  **3,653 pass / 0 fail / 7,393 expects**; web: **89 pass / 0 fail**.
- Supplemental currency runtime: **1,318 pass / 0 fail**. Sale-stock,
  delivery, loyalty, UoM and India sale addon suites also passed. The
  currency-test `--check` failure was independently reproduced on the exact
  parent with the same five TS2307 errors. Currency files are unchanged;
  neither this runtime pass nor the 42 selected gates relabel that failure.
- Root workspace tests: **628 successful / 628 total**, 617 cached;
  final format check and boundaries passed, with no violations across
  10,654 modules and 23,033 dependencies. Earlier source comparisons and
  invoice-link, subset, amount-edge and composition checks also passed.

`bash /tmp/opencode/wave115-independent-runtime-run.sh` ran against the
guarded existing local Docker PostgreSQL database. The unchanged stored-read
matrix passed **397/397** cases. The exact same case names and order passed
**397/397** through a fresh, owned HTTP API process. Each run checked 64
stored lines across 16 orders: eight metadata checks, 96 direct projections,
96 parent projections, 6,144 stored-value observations, 128 searches with
3,736 matches, 48 mutation refusals, four save-response echoes and snapshot
preservation. Forged context/cutoff values did not compute or replace stored
amounts; allowed parent writes left them unchanged. This verifies preservation
of stored/stale reads, not automatic integration of the new pure compute.

HTTP evidence records **400 requests**: 340 status 201, 56 expected status
400 and four expected status 403. Each of the four dataset route variants
recorded 85/14/1 of those statuses. A real login issued a session; the cookie
was not logged. The owned session was revoked, and the old cookie was rejected
on all four variants. The owned API process exited, and port 3000 was clear.

The 38 PostgreSQL suites passed **13,858/13,962 assertions**. The unchanged
Wave 98 matrix retains 96 historical option assertions superseded by passing
order/limit/stored-field replacements; the unchanged Wave 97 matrix retains
eight raw-ID assertions superseded by passing nested-record projections.
These are the same **104 historical supersessions**, not new failures or
claimed passes. Original scripts and explicit passing replacement maps remain
preserved. All other replayed assertions matched the prior verified wave.

All **39 captured-fixture cleanup checks** passed with no captured row residue.
The final read-only check found no owned-window session or Wave 115 order,
line, company or partner residue, preserved both pre-existing sessions and
deleted zero rows. No shared-database reset or broad deletion was performed.

The sealed proof is `/tmp/opencode/wave115-independent-proof.json`, SHA-256
`e6f184e860a19286fc725cf40bb9d3ae55767523f28cb8f321dd99ce9c227ad3`.
Commands, logs, script hashes, source inputs, original failures, fixture IDs
and cleanup evidence remain under `/tmp/opencode/w115-*` and
`/tmp/opencode/wave115-*`; the aggregate checks their counts and relations.
These are local QA artifacts, not a live Odoo/browser or complete-parity claim.
The remaining-amount compute, automatic stored recomputation, invoice
creation/posting, full context/company normalization and fine-grained
accounting ACL/record-rule integration remain gaps.

## Stored line invoice amounts (Wave 114)

Status: **implemented against pinned source**, for stored reads only.
**Independent PostgreSQL/HTTP verification passed.**
No live Odoo or browser behavior is claimed.

Source: clean Odoo 20 checkout
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/sale/models/sale_order_line.py:350-359` declares
  `untaxed_amount_invoiced` and `untaxed_amount_to_invoice` as stored
  computed Monetary fields, with strings `Untaxed Invoiced Amount` and
  `Untaxed Amount To Invoice`. `odoo/orm/fields.py:485-493` supplies their
  computed-field defaults: readonly (no inverse) and non-copied. Unlike
  Wave 113's raw relation, readonly is not an invented restriction here.
- `sale_order_line.py:1454-1486` computes invoiced untaxed amounts from
  posted or legacy-invoicing customer invoice/refund lines, with signed
  currency conversion at invoice date. `:1515-1583` computes remaining
  amounts from state, policy, quantities, reduced price, included taxes,
  linked invoice discounts and currency conversion. The differing-discount
  branch clamps to zero; the ordinary branch can be negative. These methods,
  their dependencies, invoice creation/posting and monetary compute workflows
  are **not ported by these two stored reads**.
- `odoo/orm/fields_numeric.py:271-296` separates currency rounding during
  cache assignment from record/read conversion. SQL null reads as `0.0`;
  read conversion does not perform display rounding. The rewrite returns
  the existing stored amount as an API binary number, without conversion,
  rounding, recomputation, clamping or fallback to prices/quantities/links.
- `addons/sale/tests/test_sale_refund.py:663-679` expects down-payment
  amounts of `700` invoiced and `-700` remaining.
  `addons/sale/tests/test_sale_prices.py:985-1023` tests delivery-policy
  amounts and currency-rounded assignment (`20156.52`, `17527.41`). Those
  expectations concern computation/assignment, not a read-time rounding rule.

`apps/api/src/web/web.models.sale-order-line.ts` adds only the two columns
`SaleOrderLine.untaxedAmountInvoiced` and `untaxedAmountToInvoice` to its
existing caller-scoped batched query. Explicit IDs bound that query; existing
searches still load the model before generic scalar domain filtering and
pagination. No new accounting contents or company/currency queries are added.
Lazy getters validate only the requested field: null becomes numeric zero,
finite signed/fractional values and Decimal precision-to-binary conversion
are retained, while missing, unsupported and non-finite requested values fail
with 400. Unrequested missing/malformed values in old partial fixtures,
unselected trailing `{id}` stubs and zero detail limits do not evaluate them.
Existing quantity/scalar coercion and generic domain semantics are unchanged.

The fields are exposed by `fields_get`, ordinary `read`/`search_read`
(including existing default selections), explicit `web_read` and
`web_search_read`, nested `sale.order.order_line.fields`, and nested
`web_save` responses after allowed updates. Existing line sequence/id ordering,
limits including zero, empty/missing records, raw IDs for empty relation
configuration and trailing stubs are retained. Web methods still require an
explicit specification. Context, forged defaults and company flags cannot
replace the stored values or trigger their computation.

Both fields remain outside writable, copy and field-default column maps.
Generic `default_get` continues to return its monetary type default `0` and
ignores context defaults; this is not Odoo's full default-resolution behavior
or a stored-value fallback. Direct line mutations remain refused. Parent line
CREATE/UPDATE commands containing either field fail with 400 and roll back
captured parent/line/relation changes; header attempts cannot add line-only
fields. Allowed header/line updates can recompute existing sales totals but
leave these two stored columns untouched, even when stale. Copy does not map
these columns. No schema, migration, dependency, route or frontend change is
included.

**Policy and limits:** the current coarse anonymous cross-company read policy
also exposes these sales-line stored amounts. Fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent; no new accounting
ACL is added. Stored results may be stale or externally supplied. This slice
does not claim complete/live Odoo parity, automatic stored recomputation,
accounting-content access, or an end-to-end invoice workflow.

Permanent evidence: public `callModel` regressions in
`apps/api/src/web/web.reads.sale-line-amounts.spec.ts`. The first formatted
regression failed with `sale.order.line has no field untaxed_amount_invoiced`
(`0 pass / 1 fail`). Development failures are retained in
dedicated worker logs: one wrong-directory format attempt, a test-only BigInt
JSON serialization assertion, a temporary test-edit syntax error, and
format-expanded line-count/await-in-loop lint findings were corrected.
The initial full API run was **3,650 pass / 3 fail**: existing all-fields
JSON-serialization tests used a shared line fixture without the two columns.
The coordinator explicitly approved adding only their SQL-null defaults to
`apps/api/src/web/web.sale-order.spec-support.ts`, before explicit overrides;
no old assertion changed and no production fallback for missing amounts was
added. Those defaults initially expanded the fixture to 302 formatted lines,
so the final lint attempt failed. The coordinator then approved removal of
exactly two blank separator lines in that file to retain the 300-line ceiling.
Both failed gate logs are preserved. Final local commands/results follow;
PostgreSQL/HTTP verification is coordinator-owned.

Local gates (2026-12-31), all exit 0 on the fixture-corrected tree:

- Root `bun fmt`, `bun run lint`, `bun run lint:boundaries`: no findings;
  10,652 modules and 23,027 dependencies, no boundary violations.
- From `apps/api`, `bun test --check src/web/web.reads.sale-line-amounts.spec.ts`:
  **76 pass / 0 fail / 291 expects**.
- From `apps/api`,
  `bun test --check src/web/web.reads.sale-line-amounts.spec.ts src/web/web.reads.sale-line-invoice-links.spec.ts src/web/web.reads.sale-invoice-links.spec.ts src/web/web.reads.sale-*.spec.ts src/web/web.writes.sale-order*.spec.ts`:
  **2,479 pass / 0 fail / 4,110 expects**, 27 files.
- From `apps/api`, `bun test --check`: **3,653 pass / 0 fail / 7,393 expects**,
  151 files; `bun check`: no type errors in 2,458 files.
- Root `bun run check --cache=local:` (no `--force`): **628 successful**,
  zero cached. Worker checks used inert port-1 loopback `DATABASE_URL` and
  `SHADOW_DATABASE_URL`; no shared database was used.

The committed TypeScript files retain the 300-formatted-line ceiling. Existing
Wave 112/113 assertions and helpers and all prior ledger sections are unchanged.

### Independent Wave 114 verification (2026-12-31)

The coordinator independently reviewed and fast-forwarded the single worker
commit `ab8aa07dc1344c4d8fd44dff7c164e95bde903da` unchanged, on exact Wave 113
parent `851c36a230911e386ce0eee6420debb1ab3addad`. The implementation tree is
`fdb1597e61fc9ab2650636585f84a8f85c550167`. The worker Task/Dispatch settled
successfully; process, retained Mini, session, `xingchi/gpt-6.1-sol` model,
checkout, six committed file hashes and clean status were checked independently.
This evidence is a separate documentation change, not a rewritten implementation.

Source oracle: isolated Python execution of the pinned Monetary
`convert_to_cache(validate=False)`, `convert_to_record` and `convert_to_read`
methods covers 16 numeric samples on 16 orders and 64 lines: 384 conversion
steps, eight nulls, 48 negative values and 24 zeros. It includes tiny/large,
signed and fractional values. This tests stored read coercion without currency
assignment rounding; it does not simulate the amount compute methods or a live
Odoo ORM, server, browser or permission environment.

Before implementation, all **397/397 PostgreSQL baseline controls** passed on
the exact parent. The same named 397 cases then passed on both the integrated
PostgreSQL dispatcher and authenticated HTTP. Each transport checked:

- Eight metadata cases; 96 explicit direct projections, including independent
  field selection, all four read methods, positional/keyword arguments and
  all four HTTP call variants; 6,144 stored amount observations against the
  source oracle. Stored null is zero and finite values stay unrounded.
- Eight ordinary default reads and eight refusals for missing web
  specifications; 96 nested parent projections with raw IDs, field selection,
  ordering, detail limits including zero and trailing `{id}` stubs.
- 128 scalar-domain searches with 3,736 total matches, 48 readonly mutation
  refusals, four valid save-response cases and unchanged captured snapshots.
  Caller-forged defaults/company flags did not replace or refresh the amounts.

Supplemental public-dispatch review passed 96 calls over the 64 oracle rows:
12 projections, 40 malformed-value refusals, 40 lazy/field-independent reads
and four empty controls, with no more than one line batch per call. Preserved
checks passed 1,300 line-relation domains and 660 Wave 112 move domains.
The coordinator separately ran **215 focused tests** (all three invoice-read
specs) and **2,594 related tests**, all passing. Previous assertions were not
edited. Only the approved two SQL-null fixture defaults and exactly two removed
blank lines changed the shared fixture; explicit overrides remain authoritative.

All **39 integrated gates** passed with `bun fmt` first, then lint and a fresh
local-only `bun run check --cache=local:`: **628 successful / zero cached**.
The run includes API/addon/QA typechecks, focused and full addon suites,
source comparisons, all **3,653 API tests**, **89 web tests**, workspace tests,
format check and deep-module boundaries. Workspace tests completed 628 tasks
(627 cached); a remote-cache **402 Payment Required** warning was nonfatal and
is not evidence of a remote cache hit. Worker and integrated checks used inert
port-1 database URLs; only coordinator-owned runtime QA used the guarded local
PostgreSQL database. Normal worker commit hooks passed without bypass.

Historical PostgreSQL replay passed **13,461/13,565 executions across 37
suites**. The remaining 104 are exactly the preserved Wave 97/98 historical
expectations (eight plus 96); every superseded assertion has a passing
replacement. Earlier source comparisons remain unchanged, including 1,292
invoice-grouping batches, 8,192 headers, 4,374 line-preparation batches,
43,362 invoiceable selections and 22,656 linked-quantity results.

HTTP used a real local login. Its 400 model requests returned **340 expected
201s, 56 expected 400s and four revoked-cookie 403s**. Each call variant had
85/14/1 of those statuses. Case names, order, oracle values and snapshot
results matched PostgreSQL. The owned session was revoked, the owned API
process exited and port 3000 was clear. All **38 captured-fixture cleanup
checks** passed, both older unrelated sessions were preserved, and the final
read-only check deleted no rows. No migration or database reset was used.

The pre-change draft's 24 incorrect QA expectations (16 raw-ID shapes and
eight missing-web-specification refusals) were corrected before the accepted
baseline; a duplicate summary was separately removed without changing cases.
Original scripts/logs and the worker's fixture/lint failures remain retained.
No implementation or runtime verifier change was needed after independent
review. Evidence: `/tmp/opencode/wave114-independent-proof.json`, SHA-256
`03531c0b66a0f4bd431b3b7a705eb855c52119f4d45db22702f6302bf1985357`;
aggregate `/tmp/opencode/w114-aggregate-result.json`; sealed source/baseline,
worker-review, runtime and gate manifests. Local evidence is not a hosted
artifact or a claim of complete Odoo parity. Fine-grained accounting ACLs,
record rules, cross-company restrictions, automatic stored recomputation and
invoice creation/posting remain outside this slice.

## Sales line invoice links (Wave 113)

Status: **implemented against pinned source**, on the existing model read
surface only. **Independent PostgreSQL/HTTP verification passed.** No live
Odoo or browser verification is claimed.

Source evidence at `67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/sale/models/sale_order_line.py:21,330-337` defines the sales line
  model and stored `invoice_lines` many2many to `account.move.line`, through
  `sale_order_line_invoice_rel`, with `copy=False`. The declaration does **not**
  set `readonly`. The rewrite's `readonly: true` metadata is an **intentional
  restriction**, not Odoo readonly parity; no writable/default/copy mapping
  is added. Existing generic `default_get` returns `[]` for the field and
  ignores caller-forged defaults. Direct line mutations/copy remain refused;
  parent line commands also refuse this readonly field without mutation.
- `addons/sale/models/account_move_line.py:12-20` declares the inverse
  `sale_line_ids` on the same table. The result contains linked accounting
  **line** IDs, not move IDs; distinct lines in one move remain distinct.
  Refund coverage in `addons/sale/tests/test_sale_refund.py:232-260` expects
  both invoice and refund lines. The sale form includes the raw field at
  `addons/sale/views/sale_order_views.xml:642`.
- `sale_order_line.py:1354-1361` is a different surface:
  `_get_invoice_lines()` optionally filters on `accrual_entry_date` against
  the move's invoice date. This read field does not call that helper, follow
  reversed moves, filter customer documents, or infer membership from names,
  quantities, display/down-payment status, order state, or move state/type.
- `addons/account/models/account_move_line.py:32` sets comodel order
  `date desc, move_name desc, id`. `odoo/orm/fields_relational.py:727-734,1428-1455`
  reads IDs without duplicates in comodel order. One caller-scoped bounded
  batch selects link identity only and delegates ordering to PostgreSQL,
  including default DESC nulls-first behavior. Unit fixtures do not prove
  database ordering; the independent PostgreSQL checks below compare the
  returned IDs and ordering against the pinned-source reference.
- `addons/web/models/models.py:466-504` distinguishes raw IDs from nested
  reads, orders relations and keeps trailing `{id}` stubs after a detail
  limit. The bounded rewrite supports `{}`, id-only `fields` (including `{}`),
  case-insensitive `id ASC/DESC`, and nonnegative safe-integer limits, including
  zero. Membership remains complete. Accounting contents, explicit relation
  context, other nested fields and other order expressions are refused with
  400, including empty reads. Parent `order_line` ordering/limits still select
  which lines expand; trailing line getters are not evaluated.
- `odoo/orm/domains.py:2014-2032` optimizes direct x2many `in` as emptiness
  (when false is present) OR intersection, and complements the whole condition
  for `not in`. This model-scoped implementation supports positive safe numeric
  IDs/false for `=` and `!=`, numeric/false lists for `in` and `not in`, empty
  lists, duplicates, mixed lists, and existing prefix/implicit conjunction.
  Other operands/operators fail explicitly, including on empty searches.
  Wave 112's move-level mixed-list refusal and generic many2one/other-model
  behavior are unchanged; arbitrary relation traversal is not implemented.

The field is available in `fields_get`, default field selection, `read`,
`search_read`, `web_read`, `web_search_read`, and nested `order_line.fields`.
Unsafe linked IDs fail only when requested. Unrelated selected reads and older
partial fixtures that omit unrequested links remain supported. The current
coarse anonymous read policy includes links across companies. Fine-grained
accounting ACLs, record rules and cross-company limits remain **unimplemented**.

Evidence: permanent public `callModel` regressions in
`apps/api/src/web/web.reads.sale-line-invoice-links.spec.ts`; initial red call
failed with `sale.order.line has no field invoice_lines`.

Local gates (2026-12-31), all exit 0 on the final tree:

- Root `bun fmt`, then `bun run lint` and `bun run lint:boundaries`:
  no lint findings or boundary violations (10,652 modules, 23,027 dependencies).
- From `apps/api`, `bun test --check src/web/web.reads.sale-line-invoice-links.spec.ts src/web/web.reads.sale-invoice-links.spec.ts src/web/web.reads.sale-*.spec.ts src/web/web.writes.sale-order*.spec.ts`:
  2,403 tests passed across 26 files, zero failures.
- From `apps/api`, `bun test --check`: 3,577 tests passed across 150 files,
  zero failures; `bun check`: no errors in 2,457 files.
- Root `bun run check --cache=local:` (no `--force`): 628 tasks passed,
  zero cached. Test/check processes used disabled loopback database URLs;
  no shared database was used.

The first development runs found formatting/300-line lint issues, a tuple test
type error and incorrect new test assumptions about generic defaults and
other-model domain ordering. These were corrected without changing the old
assertions or widening production behavior. One boundary run reached its
120-second command timeout; both completed reruns passed. Existing Wave 112
evidence and all prior sections remain unchanged.

### Independent Wave 113 verification (2026-12-31)

Verified implementation `d54a8d1e50ce3467ecc280c2107bae79ccaabf64`, tree
`0d3f0123b03e48eaad53e17584f357654d0d1bb8`, on the exact Wave 112 merge
`fe70bd224bc368e54396570c183ea9caa48c0f43` (PR #480). The fresh Mini used
`xingchi/gpt-6.1-sol`. Its successful report, session, process, nine-file scope
and committed file hashes were checked before fast-forward integration.
The worker and integrated implementation trees are identical. Only this
ledger and its index changed after runtime verification.

- **Before:** all 337 PostgreSQL controls passed on the parent, with
  `invoice_lines` absent. The public dispatcher regression failed before
  implementation with `sale.order.line has no field invoice_lines`.
- **Reference:** pinned Odoo source with ORM/SQL doubles, not a live Odoo
  service, produced the raw relation for 48 orders, 126 sales lines and
  520 links. Twenty lines are empty; 33 have multiple accounting lines from
  one move; 92 have links to non-sales moves. Twenty source-derived queries
  have 1,260 matches. This is the stored field, not `_get_invoice_lines()`.
- **PostgreSQL and HTTP:** the same 337 cases passed on each transport in the
  same order. Each run checked eight metadata results, 32 direct reads,
  96 projections, 16 parent projections, 16,128 line observations,
  66,560 accounting-line IDs, 160 searches with 10,080 matches and 24
  expected refusals. Distinct lines from one move, all move types/states,
  empty links, PostgreSQL ordering and mixed false/ID domains passed.
  Direct and limited/reordered parent reads preserve full link membership.
  Read and rejected-write snapshots did not change the captured records.
- **HTTP:** real login, cookie authorization and revocation were exercised
  on all four call variants. The 340 recorded model-call requests returned
  312 expected 201 responses, 24 expected 400 responses and four expected
  revoked-cookie 403 responses.
- **Supplemental review:** all 64 subsets of six accounting-line IDs passed
  through the public dispatcher: 1,300 domains, 48 projections, 30 refusals,
  12 valid empty-search cases and two unrelated-field controls. A separate
  Wave 112 regression retained 660 move domains, 48 projections, 17 refusals,
  eight valid empty-search cases and two controls, including its unchanged
  mixed false/ID refusals and error labels.
- **Gates and regressions:** all 37 integrated gates passed, including
  format, lint, types, focused tests, source comparisons, workspace tests and
  package boundaries. Independent pre-integration review passed 139 focused
  tests and 2,518 related tests; all 3,577 API tests passed on the integrated
  tree. PostgreSQL replay passed 13,064/13,168 executions across 36 suites.
  The other 104 are exactly the known historical assertions: eight nested
  raw-ID reads, 88 option refusals and eight stored-quantity refusals.
  Every replacement passed; no assertion or historical script was removed
  or weakened. Earlier source comparisons and Wave 112 results are unchanged.
- **Cleanup:** all 37 captured-fixture checks passed with no remaining owned
  rows. The owned API PID exited and port 3000 was clear. The final read-only
  audit deleted no rows, found no session in the HTTP window or Wave 113
  fixture residue, and preserved both pre-existing sessions.

Raw records are sealed locally in `/tmp/opencode/w113-review-shas.txt`,
`w113-integration-proof.json`, `w113-runtime-inputs.txt`,
`w113-gate-logs-shas.txt`, `wave113-independent-proof.json` and
`w113-publish-proof-shas.txt`. Baseline, source, runtime and historical
replacement inputs retain their original manifests. The original QA draft
is preserved; the active matrix corrects a readonly probe's line ownership
without changing its 337-case total. Global configuration, the completed
worker checkout and unrelated worktrees were preserved. Worker hooks passed
with a nonfatal configured remote-cache HTTP 402 warning; the worker's fresh
local-only workspace typecheck passed all 628 tasks with zero cache hits.

Readonly metadata remains an intentional rewrite restriction, not Odoo
readonly parity. These results do not establish complete Odoo behavior,
fine-grained accounting ACLs, record rules, cross-company restrictions,
browser behavior, live Odoo execution, invoice creation or automatic stored
recomputation. No writable/copy mapping, schema or frontend changes were made.

## Sales order invoice links (Wave 112)

**Status: implemented against pinned source with public dispatcher unit evidence;
independent PostgreSQL/HTTP verification passed.** No live Odoo parity is asserted. Source:
the clean Odoo 20 checkout at `67611077d3eee3553491e6e6a8afe5d538dbeb7b`.

### Source and implemented behavior

- `addons/sale/models/sale_order.py:359–366,792–802` declares computed
  invoice count and many2many IDs, with no copy, and derives them solely from
  `order_line.invoice_lines.move_id`, keeping `out_invoice`, `out_refund`
  and `out_receipt`. The nearby comment mentions refunds, but the actual
  compute does not discover reversed or indirectly named moves; neither do we.
  Every order/move state, including draft and cancelled, remains eligible.
- `addons/sale/models/sale_order_line.py:21,330–337` orders all sales lines
  by sequence/id within their owner and declares the invoice-line relation.
  Non-product, down-payment and display lines are not filtered out. The rewrite
  traverses `SaleOrderLineInvoice.invoiceLine.move` in one caller-scoped nested
  select on the existing sales-line projection. Only move ID/type are selected,
  never accounting contents. No flow reader or per-order/per-line query is used.
- `addons/account/models/account_move_line.py:32` orders invoice lines by
  date DESC, move_name DESC, id ASC. Nested database ordering preserves the
  PostgreSQL default NULL-first descending order. No JavaScript collation is
  substituted. `odoo/orm/fields_relational.py:41–72,357–361,727–734,998–1027,1428–1455`
  and `odoo/tools/misc.py:1181–1194` establish ordered relation traversal
  and first-occurrence de-duplication. IDs and count share one lazy derived
  array from the full sales lines, before any nested presentation limit/sort.
  Access rejects unsafe move IDs; unrelated selected fields do not evaluate
  the new getters. Empty relations return [] and 0.
- Fields are readonly/non-stored via `fields_get`, ordinary `read` and
  `search_read`, plus `web_read` and `web_search_read`. They have no
  writable/copy mapping. Existing mutation authorization remains unchanged.
- `addons/web/models/models.py:466–502` informs web projection: empty
  invoice config returns numeric IDs; fields {} or {id:{}} returns id objects.
  Optional case-insensitive id ASC/DESC works without nested fields. A limit
  must be a nonnegative safe integer; with id-only expansion both the detail
  prefix and remaining stubs contain id, so no links disappear. It coexists
  with limited/reordered order_line reads. Accounting expansion, relation
  context, unsupported nested fields and other order expressions return 400
  mentioning invoice_ids. No accounting record data is expanded.
- `addons/sale/models/sale_order.py:812–863`,
  `odoo/orm/domains.py:1041–1109,1348–1385` and
  `addons/sale/tests/test_sale_to_invoice.py:65–132` inform set search:
  =/!= accept positive safe numeric IDs or false; in/not in accept homogeneous
  ID lists, [], or [false]. False tests the entire relation being unset, not
  an uninvoiced line within a partially invoiced order. Negative operations
  complement full-set matches, including non-first IDs and prefix domains.
  Mixed false/ID lists, coercions, equality lists and other operators are
  explicitly outside this wave and rejected, not generalized from Odoo SQL.
  Existing many2one comparisons remain unchanged. Coordinator-approved scope
  amendment: `web.orm.reads.ts` passes optional descriptor.model to domain
  matching for both empty pre-validation and populated filtering; special
  semantics activate only for sale.order.invoice_ids.
- `addons/sale/views/sale_order_views.xml:435–436` uses invoice_count in
  the stat button. No frontend changes are part of this wave.

### Evidence and limits

`apps/api/src/web/web.reads.sale-invoice-links.spec.ts` tests public
`callModel` with fake caller-scoped Prisma delegates. Its initial test
failed with “sale.order has no field invoice_ids” before implementation.
Coverage includes all seven accounting move types across draft/posted/cancel
and all four order states; duplicate links across ordered lines; distinct and
missing orders; non-product lines; plain and nested projections alongside
limited order lines; metadata and default selection; membership, empty and
negative domains, partial invoicing and prefix combinations; forged context;
invalid options/domains on populated and empty searches; unsafe linked IDs;
read-only mutation/default refusals, copy omission and anonymous write refusal;
and unaffected many2one/other-model domain behavior. A client-boundary check
observes the single nested query and delegated PostgreSQL ordering, not live SQL
or database collation. Existing partial fixtures may omit unrequested links.
Final evidence: 62 focused cases (125 assertions) and all 3,500 API tests
(6,860 assertions) passed; the related web/flow suite passed 3,327 cases.
Format, lint, package boundaries, API typecheck and a fresh local-only
workspace typecheck passed (628 tasks, zero cached).

The existing allow-listed generic read policy remains coarse and permits
anonymous reads. Fine-grained accounting ACLs, record rules and cross-company
restrictions are not implemented here; linked IDs can therefore span companies
under that policy. This does not claim Odoo security parity. Query count is
bounded by the existing batched loader, not by a new cap on relation length;
generic search still loads candidate orders before in-memory filtering.
The worker used no database connections or live Odoo execution. Independent
PostgreSQL/HTTP checks are recorded below. No invoice creation,
wizard, posting, reconciliation, refund discovery, tax totals, recomputation,
arbitrary relation traversal, schema or new ACL behavior is included.

### Independent Wave 112 verification (2026-12-31)

Verified implementation `b58a226c0e576b1f639f70563841652cc7fa6ee7`, tree
`adc2ce9e60e3bb8728be57e28757fe82dfccb7e8`, on the exact Wave 111 merge
`5578238df15c8520b727980bdf52b8b8a15e0215` (PR #479). The retained Mini used
`xingchi/gpt-6.1-sol`; its successful report, session, process, approved scope
and all nine committed file hashes were checked before fast-forward integration.
The implementation and integrated trees are identical. Only this ledger and
its index changed after runtime verification.

- **Before:** all 217 PostgreSQL controls passed on the parent, with the new
  fields absent. The public dispatcher regression failed before implementation.
- **Reference:** pinned Odoo source with ORM/SQL doubles, not a live Odoo
  service, produced the ordered graph for 48 orders, 126 sales lines, 21 moves,
  42 accounting lines and 520 links. It contains 167 distinct per-order move
  IDs, six empty orders, 57 duplicate links, 296 excluded move-type links and
  171 matches on non-first IDs. Sixteen source-derived queries have 377 matches.
- **PostgreSQL and HTTP:** the same 217 cases passed on each transport, in the
  same order. Each run checked eight metadata results, 48 projections, 2,304
  order observations, 8,016 invoice IDs, 16 nested projections, 128 searches
  with 3,016 matches and 32 expected refusals. Full versus limited/reordered
  line reads preserve membership. Order, line, link, move and accounting-line
  snapshots did not change during reads or rejected writes.
- **HTTP:** real login, cookie authorization and revocation were exercised on
  all four call variants. The 220 requests returned 184 expected 201 responses,
  32 expected 400 responses and four expected revoked-cookie 403 responses.
- **Supplemental review:** all 64 subsets of six move IDs were checked through
  the public dispatcher: 660 domain checks, 48 projections, 17 refusals, eight
  valid empty-search cases and two unrelated-field controls. Non-first IDs,
  prefix logic, complements, duplicates and mixed false/ID refusals passed.
- **Gates and regressions:** all 35 integrated gates passed, including format,
  lint, types, focused tests, source comparisons, workspace tests and package
  boundaries. Independent pre-integration runs passed 62 focused tests and
  2,441 related tests. PostgreSQL replay passed 12,727/12,831 executions across
  35 suites. The other 104 remain exactly the known historical assertions:
  eight nested raw-ID reads, 88 option refusals and eight stored-quantity
  refusals. Every replacement passed; no assertion or historical script was
  removed or weakened. Earlier source comparisons also remained unchanged.
- **Cleanup:** all 36 captured-fixture checks passed, with no remaining owned
  rows. The owned API PID exited and port 3000 was clear. The read-only final
  audit deleted no rows, found no session in the HTTP window or Wave 112 fixture
  residue, and preserved both pre-existing sessions.

Raw records are sealed locally in `/tmp/opencode/w112-review-shas.txt`,
`w112-integration-proof.json`, `w112-gate-logs-shas.txt`,
`wave112-independent-proof.json` and `w112-publish-proof-shas.txt`. Baseline,
source, runtime and historical-replacement inputs retain their original
manifests. Global configuration, the worker checkout and unrelated worktrees
were preserved. Normal hooks passed; their configured remote-cache HTTP 402
warning was nonfatal. The worker's separate fresh local-only typecheck passed
all 628 tasks with zero cache hits.

These results do not establish complete Odoo behavior, fine-grained ACL or
record-rule parity, browser behavior, live Odoo execution, invoice creation or
automatic stored recomputation. The existing coarse and cross-company read
limits and the explicit unsupported-domain/projection cases above remain.

## Invoice grouping (Wave 111)

**Base preparation ported (2026-12-31).**
`prepareSaleInvoices` in `packages/addon-sale/lib/invoice-grouping.ts:114–135`
prepares the batch once with Wave 109, then joins retained drafts to Wave 110
headers by order ID. Numeric and text IDs stay distinct. Callers supply unique
order IDs and line IDs unique within each order. See `addons/sale/models/sale_order.py:1840–1892,2036–2101`.
When no draft remains, `NothingToInvoiceError` carries the English message from
`:1950–1962,2102–2103` or a caller translation. `raiseIfNothingToInvoice: false` returns
an empty list.

`grouped: true` keeps one invoice per retained order in selection order and
leaves header text intact. By default the stable sort uses company, invoice
partner, shipping partner, currency, fiscal position, Incoterm, location and
document tax mode (`sale_order.py:1938–1948,2105–2135`; `invoice-grouping.ts:36–100`).
The first unequal key decides. Text sorts by Unicode code point. Comparing
text with a number or false raises `TypeError`. Equal groups retain the first
header, journal presence and transaction IDs, and append lines in order.
Only a shared truthy payment reference survives.

**Intentional difference:** Odoo joins unordered sets. We join distinct
references and origins in first appearance order with `, `. This can change
which text survives the 2,000-code-point limit on the joined reference.
The limit applies even to singleton groups. Origins have no such limit.

If fewer invoices remain than original orders, each invoice starts at 1,
including headings, even when only a skipped order caused the reduction.
Otherwise lines keep their zero-based batch sequences (`sale_order.py:2137–2167`;
`sale_order_line.py:2056–2065`).

**Evidence:** `packages/addon-sale/tests/invoice-grouping.test.ts:5,108,143,167`
covers empty selections, the two-currency example from
`addons/sale/tests/test_sale_to_invoice.py:1158–1185`, first-header retention,
repeated values, payments and Unicode truncation. Tests at `:192,212,228,257`
cover all keys, mixed types, skipped orders, final quantities, combo and down
payment headings, and fresh tax data.

**Runtime gaps:** No ORM, access checks, company or language context lookup,
tax totals, invoice creation, refunds or UI. Addon overrides remain outside
this port, including the Korean issuance key and header in
`addons/l10n_kr_sale/models/sale_order.py:29–39`.

### Independent Wave 111 verification (2026-12-31)

Before the change, the public import failed and 49 PostgreSQL controls
confirmed that the existing reads still worked. The source comparison ran
the pinned Python grouping code with record doubles. It also ran a version
with insertion-ordered sets for the reference and origin difference above.
Two runs of 646 batches matched 1,292 results, including 18,862 output lines
and 86 expected errors. Each run covered 3,204 orders, 380 batches that needed
resequencing and 30 truncated references. Another 293 batches covered Unicode,
payment references, large groups, mixed keys and independent tax data.

All 49 cases passed on PostgreSQL and again over HTTP. The harness read 64
orders and 469 lines, supplied the missing header and line inputs and called
the export locally. Each run matched 192 grouped or separate results with
5,952 invoice drafts and 60,480 lines. The snapshots stayed unchanged. Each
of the four dataset routes served 12 reads and rejected the revoked cookie.
Both existing sessions survived. The test API exited and all captured
fixtures were removed.

Across 34 PostgreSQL suites, 12,510 of 12,614 executions passed. All 104
historical failures had passing replacements: eight for nested reads, 88 for
ordering and limits, and eight for delivered quantities. All 35 cleanup
checks and 33 local checks passed, including 64 focused tests, 3,438 API
tests, 89 web tests and 628 workspace test tasks (617 cached).

A separate combined `bun test --check` run reported five missing `bun:test`
declarations in the currency tests on both revisions. Both passed with Bun
types in a temporary test configuration. The repository settings are
unchanged. Live Odoo, browser behavior and invoice creation remain unverified.

## Invoice header preparation (Wave 110)

**Base method ported (2026-12-31).** `prepareSaleInvoiceHeader` maps one
resolved order to the values from `addons/sale/models/sale_order.py:1840–1892`.
A false or empty customer reference falls back to the order name. The note
and payment reference pass through unchanged. A UTM record becomes `model,id`.
The explicit fiscal position takes precedence over the caller's fallback for
the invoice partner. A missing journal leaves the key absent.

The caller supplies unique transactions in relation order and their payment
facts. `transactionIds` holds the IDs for `Command.set` (`odoo/orm/commands.py:118–126`).
Pending and authorized transactions qualify unconditionally. Done transactions
qualify only with a posted payment move and an unreconciled payment. All other
states are excluded. See `addons/sale/tests/test_payment_flow.py:399–464` for
links before and after reconciliation.

Each result has fresh ID and empty line arrays. The caller can append the
[Wave 109 lines](#invoice-line-preparation-wave-109) for the corresponding order.
The surrounding workflow (`sale_order.py:2036–2101`) stays separate: no ORM,
access checks, language or company resolution, grouping, resequencing, tax
computation, transaction writes or invoice creation.

Excluded overrides in `addons/<module>/models/sale_order.py` are `sale_stock:312`
(delivery date), `website_sale:1007` (website), `l10n_ec_sale:14` (SRI payment),
`l10n_in_sale:75` (reseller), `l10n_it_edi_sale:39` (origin document, CIG and CUP),
`l10n_it_edi_doi:121` (valid declaration of intent), `l10n_kr_sale:34` (issuance
type) and `l10n_tw_edi_ecpay_sale:84` (ECPay invoice details).

Evidence: five public tests in `packages/addon-sale/tests/invoice-header.test.ts`
cover both complete field sets, fallbacks, payment combinations, mixed IDs,
frozen inputs, independent results and draft composition.

### Independent Wave 110 verification (2026-12-31)

The pinned Odoo 20 `_prepare_invoice` method ran on record doubles for
4,096 orders with 24,293 transactions. The cases included 56 combinations
of transaction state, payment move state and reconciliation. The source
selected 7,405 transaction IDs. Calling the export twice per case matched
all 8,192 headers and 14,810 linked IDs in order. The checks included
1,229 fallback fiscal positions, 683 orders without a fiscal position,
1,639 explicit journals and 1,024 order names used as references.

Before implementation the export was absent and all 49 PostgreSQL controls
passed. Once the export was available, the QA typecheck caught unvalidated
projected fields and a result type that required a dictionary. The harness
now checks text and required relation IDs and uses the declared result
fields. Replaying the baseline produced an identical log. The comparison
still checks every field and its value.

All 49 cases passed on PostgreSQL and again over HTTP. Each run read 64
orders and 469 lines. The harness combined the projected fields with supplied
payment, marketing, journal and fiscal data, then called the export locally.
Each run matched 3,072 headers, 5,568 linked IDs and 1,600 drafts with
10,080 lines. Order, line and link snapshots stayed unchanged. Each of the
four dataset routes served 12 reads and rejected the revoked cookie after
logout. Both existing sessions survived. The test API exited and all captured
fixtures were removed.

Across 33 PostgreSQL suites, 12,461 of 12,565 executions passed. All 104
historical failures had passing replacements: eight for nested reads, 88 for
ordering and limits, and eight for delivered quantities. All 34 cleanup checks
and 31 local checks passed, including 3,438 API tests, 89 web tests and 628
workspace test tasks (617 cached). The remote cache returned HTTP 402.
Live Odoo and browser behavior remain unverified.

## Invoice line preparation (Wave 109)

**Partially ported.** `prepareSaleInvoiceLines` returns one draft per retained
order before grouping. It calls [the selector](#invoiceable-lines-wave-108)
once per order and skips empty and display-only selections. Sequence starts at
zero across the batch and includes one translated heading before each order's
first down payment (`addons/sale/models/sale_order.py:1968–2018,2036–2105,2523–2544`).
Callers supply ordered rows with unique IDs per order, quantities, precision,
product and price values, translated names, linked down-payment accounts and
tax data. Drafts and ID arrays represent create, link and set operations
(`odoo/orm/commands.py:44–59,99–105,118–126`).

`sale_order_line.py:2067–2119` prepares ordinary rows with an explicit false
account for display lines. A down payment with linked lines takes the first
available account or false. Without links the account is omitted. Combo
sections use the product name and original quantity and omit ordinary product
fields. In both modes, every selected down payment uses quantity −1 and a
reversed copy of its tax data, including on combos. Empty data becomes null.
Only nonzero quantity, manual excluded totals and nested manual base and tax
amounts change sign (`addons/account/models/account_tax.py:1487–1510`).

Evidence: `packages/addon-sale/tests/invoice-lines.test.ts` covers draft values
through the public export. Upstream `addons/sale/tests/test_sale_to_invoice.py:94–166,775–813`
exercises invoice creation. This port returns an empty list when nothing
qualifies. Access checks, invoice headers, errors, grouping, resequencing,
writes, tax computation and refund adjustments remain outside scope. It
excludes the analytic distribution, POS account and discount
privilege overrides in `addons/sale_project/models/sale_order_line.py:443`,
`addons/pos_sale/models/sale_order.py:246` and
`addons/l10n_ph_sale/models/sale_order_line.py:57` respectively.

### Independent Wave 109 verification (2026-12-31)

The pinned Odoo 20 selection, preparation and tax reversal methods ran on
record doubles for 1,458 batches with 7,238 orders and 39,323 input lines.
All 4,374 comparisons matched with `final` omitted, false or true. The
73,647 output lines include both runs of ordinary mode. Ordinary mode kept
5,125 drafts with 20,154 lines. Final mode kept 6,571 drafts with 33,339
lines. Checks included the exact fields, order, sequences, combo labels,
heading placement, account presence and nested tax amounts.

PostgreSQL rejected the first baseline fixture (`23514`): a section had
`price_unit = -6.25`. Odoo and the rewrite require zero on display lines
(`addons/sale/models/sale_order_line.py:28–31` and
`t10_sale__sales_orders/migration.sql:716`). The harness set 270 display
prices to zero for storage and reran the source methods. All other expected
values and ordering stayed the same. The pure comparisons kept the original
prices. The rejected run left no fixture rows.

Before implementation the export was absent and all 49 corrected PostgreSQL
controls passed. After implementation all 49 cases passed on PostgreSQL and
again over HTTP. The harness read 64 orders and 469 lines and passed the
projected values and supplied context to the pure function locally. Each run
checked 6,144 selections and 96 batches with 4,800 drafts and 30,240 output
lines. Order, line and link snapshots stayed unchanged. Each dataset route
served 12 reads and rejected the revoked cookie after logout. Both existing
sessions survived. The test API exited and all captured fixtures were removed.

Across 32 PostgreSQL suites, 12,412 of 12,516 executions passed. All 104
historical failures had passing replacements: eight for nested reads, 88 for
ordering and limits, and eight for delivered quantities. All 33 cleanup checks
and 29 local checks passed, including 3,438 API tests, 89 web tests and 628
workspace test tasks (617 cached). The remote cache returned HTTP 402.
Live Odoo and browser behavior remain unverified.

## Invoiceable lines (Wave 108)

**Verified for supplied lines.** `selectSaleInvoiceableLineIds`
ports `sale.order._get_invoiceable_lines` (`addons/sale/models/sale_order.py:1968–2018`).
The caller supplies one order's rows in order, finite `qtyToInvoice` values and
nonnegative integer Product Unit decimal places. The result is a fresh list of
opaque IDs in place of an ORM recordset. No web action exposes this method.

A section replaces both pending headings and their notes. A subsection replaces
only the pending subsection and its notes. For other rows, notes bypass the
zero check. `floatIsZero` uses `precisionDigits` before the signed quantity test
(`odoo/tools/float_utils.py:38–55,72–155,170–203`). Positive quantities qualify;
negative quantities qualify only with `final: true`. Notes qualify regardless of
quantity. Eligible down payments move to the end in their original order without
releasing pending headings. Other display rows wait with the innermost pending
heading until an eligible regular line releases both levels. Ungrouped notes
remain in the result even if there are no regular lines.

Invoice creation is separate: `_create_invoices` (`sale_order.py:2036–2105`)
skips display-only selections and inserts the down-payment section later.
The upstream section and note examples (`addons/sale/tests/test_sale_to_invoice.py:775–813,1187–1208`)
exercise invoice creation. Local evidence covers selection only:
`packages/addon-sale/tests/invoiceable-lines.test.ts` failed on the missing
public export, then passed 12 tests with 20 assertions, including signed half
steps, replaced groups, down payments and frozen inputs.

### Independent Wave 108 verification (2026-12-31)

At Odoo `67611077d3eee3553491e6e6a8afe5d538dbeb7b`, the original selector
and precision helpers ran on record doubles for 7,227 orders with 39,279
lines. All 43,362 ordered ID lists matched across numeric and mixed IDs
with `final` omitted, false or true. Final mode changed 4,831 selections.
In ordinary mode, 527 nonempty selections contained only display lines.

Before implementation, the export was absent and all 49 PostgreSQL controls
passed. After implementation, all 49 cases passed on PostgreSQL and again
over HTTP. Each run read 64 orders and 469 lines through direct and nested
projections. The harness passed the projected rows to the selector locally.
Across 3,072 order and 22,512 line observations, all 6,144 selections per
run matched the reference. Snapshots of orders, lines and links stayed
unchanged. Each of the four dataset routes served 12 reads and rejected
one request after logout. Both pre-existing sessions survived.

Two QA corrections preserved exact comparisons. A fixture wrote
`0.0000010000000000000002` as a number and stored `0.000001`. The harness
now supplies decimal text and checks the stored quantity before reading it.
The integration typecheck also required a check that `display_type` was
false or a string before passing the projected value to the selector.

Across 31 PostgreSQL suites, 12,363 of 12,467 executions passed. All 104
older failures had passing replacements: eight for nested reads, 88 for
ordering and limits, and eight for delivered quantities. All 32 cleanup
checks passed. The 27 local checks included 3,438 API tests, 89 web tests
and 628 workspace test tasks. The remote cache returned HTTP 402; 617 test
tasks used cached results. Live Odoo and browser behavior remain unverified.

## Manual order locking (Wave 107)

**Partially ported.** In pinned Odoo 20 `addons/sale/models/sale_order.py:85–102,1789–1799`,
`action_lock` and `action_unlock` assign the Boolean directly. The API accepts
`draft`, `sent`, `sale` and `cancel` without changing state. It also leaves an
unset state untouched. An unset lock reads as false; unlocking persists false
in its place. Repeated requests skip matching Booleans. See also
`addons/sale/tests/test_sale_order.py:180–194,355–365`.

Only `locked` changes. Manual invoicing closure and stored status survive both
actions. Closing and reopening invoicing remain possible while locked. Neither
lock action changes totals, stored line state, invoice links or quantities.
Odoo stores related line state (`sale_order_line.py:68–70`); direct and nested
editability reads here use the current owner and still reject invalid owner
states. For a confirmed order, the lock disables product changes. Unlocking
leaves other restrictions in force. Protected edits still use the current
owner guard in every state; successful price edits recalculate totals
(`sale_order_line.py:1688–1706,1914–1954`). Evidence: `web.sale-lock.spec.ts`,
`web.reads.sale-editability*.spec.ts` and `web.writes.sale-order.locked.spec.ts`
in `apps/api/src/web/`.

**Gaps.** Odoo declares `tracking=True` and `copy=False`. These actions provide
no tracking, invoicing notes or email. Generic copy can still carry the writable
lock or accept a default override. Raw header writes remain available under
their existing policy. Odoo's confirmed pricelist guard, automatic locking at
confirmation and locked cancellation refusal (`sale_order.py:1501–1504,1647–1659,1795–1799`)
are outside these actions. See [access and concurrency limits](web-write.md#sale-lock-actions-wave-107).

### Independent Wave 107 verification (2026-12-31)

At Odoo `67611077d3eee3553491e6e6a8afe5d538dbeb7b`, the two actions and
line editability methods ran on record doubles. The 34 scenarios covered
134 actions, 225 order observations and 1,125 line observations, including
the initial states. The source lists nine protected line fields.

Before implementation, both actions were unavailable. All 38 PostgreSQL
controls passed. After implementation the same 38 cases passed on PostgreSQL
and HTTP. Each run checked 134 actions, 180 order observations after actions
and 720 nested line observations. Each run removed its 54 orders, 233 lines
and other fixtures. Neither action created notes. See the
[request and concurrency results](web-write.md#sale-lock-actions-wave-107).

The first run stopped at 36/38. Two test requests omitted the required
`web_save` specification (`addons/web/models/models.py:192–209`). A locked
edit failed before the readback and hid the omission in the baseline. The
corrected requests ask for `locked` and `amount_total`. Replaying the baseline
gave the same results. After unlock, both saves returned `false` for `locked`
and a total of 18, up from 12. The application code stayed unchanged.

Across 30 PostgreSQL suites, 12,314 of 12,418 executions passed. All 104
older failures had passing replacements: eight for nested reads, 88 for
ordering and limits, and eight for delivered quantities. All 31 PostgreSQL
and HTTP cleanup checks passed. All 25 local checks passed, including
3,438 API tests, 89 web tests and 628 workspace test tasks. The remote cache
returned HTTP 402; 627 test tasks used cached results. Live Odoo and browser
behavior remain unverified.

## Manual invoicing (Wave 106)

**Partially ported.** Odoo 20
`sale_order.py:98–102,367–373,865–917,1764–1787` and
`addons/sale/tests/test_sale_order.py:921–989` define the flag, stored status,
order aggregation and actions. Close rejects the whole selection if any state
is outside `sale`, listing invalid names in request order. Locked orders are
eligible. Close sets `invoiced` and can repair a stale status on repeat.
Reopen clears only true flags, even outside `sale`, and leaves state and lock
unchanged. Non-sale orders reopen to `no`.

Reopen uses `computeSaleOrderInvoiceStatus` on stored line selections. An unset
selection groups as `false`: it prevents all-invoiced and upselling results
and does not count as `no` for the special-line check. Display and down-payment
lines are excluded. The order's current company supplies the discount product
(even two absent IDs compare equal); missing delivery and loyalty sidecars mean
ordinary lines. See `sale_order_line.py:53–62,338–345,1438–1446` and the
`addons/delivery` and `addons/sale_loyalty` overrides in `models/sale_order_line.py`
at 16–17 and 28–31,67–68 respectively. This uses the public delivery and loyalty
hooks. Other addon overrides remain unknown.

The web API returns the stored status and a readonly `invoicing_closed` (null
reads as false). Ordinary saves do not schedule status updates. These actions
leave lines, quantities and totals untouched. There is no ORM dependency
invalidation or deferred recompute, so stale inputs can produce stale results.
Evidence: `packages/addon-sale/tests/order-invoice-status.test.ts` and
`apps/api/src/web/web.sale-invoicing*.spec.ts`. See [write limits](web-write.md#sale-invoicing-actions-wave-106).

### Independent Wave 106 verification (2026-12-31)

At Odoo `67611077d3eee3553491e6e6a8afe5d538dbeb7b`, the action and status
methods ran on record doubles in 638 scenarios. The 1,348 steps produced
1,238 note bodies and 50 expected errors. The existing status calculation
matched all 2,019 comparisons. Treating an unset selection as `no` changed
34 results. Before the change the public type rejected `false`, both actions
were unavailable, and 55 PostgreSQL controls passed without creating notes.

The local company has no discount product. Replaying the source with local
product and discount values preserved all 628 steps in the 278 selected
scenarios. Both PostgreSQL and HTTP passed the same 55 cases, including those
steps in 172 action calls. Each run matched 518 transition notes and 50
expected refusals. The readback controls added 12 notes. Each run removed
all 530 notes, 293 orders, 969 lines and the other captured fixtures.
See [access and concurrency checks](web-write.md#sale-invoicing-actions-wave-106).

Across 29 PostgreSQL suites, 12,276 of 12,380 executions passed. Each of the
104 older failures had a passing replacement: eight for nested line reads,
88 for ordering and limits, and eight for delivered quantities. All 30
PostgreSQL and HTTP cleanup checks passed. All 25 local checks passed,
including 3,412 API tests, 89 web tests and 628 workspace test tasks. The
remote cache returned HTTP 402; all 628 test tasks ran uncached. Live Odoo,
browser behavior and automatic status refresh remain unverified.
