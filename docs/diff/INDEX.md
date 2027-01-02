# Odoo compatibility ledger

This index points to the canonical, evidence-backed differences and current implementation status. Storage maps document schema only; they do not establish import or behavioral parity. Update the focused ledger file for a change, and keep unknown behavior explicitly marked unknown.

## Ledger files

### Normalized delivery preparation and quantity state (Wave 125)

[Normalized delivery state](sale-order.md#normalized-delivery-preparation-and-quantity-state-wave-125)
adds only three public pure functions and four exact required readonly interfaces.
Preparation filters all supplied canonical line handles before one source-map
read, preserves analytic/reinvoice short circuits and lazy saved/origin lookup,
and distinguishes absent values from signed zero/NaN. Current state retains
truthy unprepared quantities without assignment; other current and all past
assignments expose final local default insertion. Nonpast skips preparation and
returns current assignments with prepared null. Object-key identity, order,
frozen facts and independent results are part of the normalized contract.
The focused ledger records pinned source bounds, approved reference/adapter
limits and local evidence paths. The sealed corpus has 384 cases / 1,536 source
operations and 24 separate adapter probes, including 17 errors; these are not
live ORM proof. Assignment maps intentionally replace setters. Actual Bun is
1.5.0; no manifests, stored/API quantities, schema, query, automatic integration
or existing exports change. All 12 ordered local gates passed once without
failure or retry: 628 fresh root checks (zero cached), 77 focused / 642 sale /
3,653 API / 89 web checked tests, and 3,072 sealed implementation invocations
plus 18 separate normalized probes. The required test split is 227 + 279
formatted lines. Evidence is under
`/home/xiro/.local/state/opencode/odoo-wave125-sale-delivered-state/worker/`.
The separately approved NEW exact-parent coordinator baseline passed 397 stored
plus 89 method controls per PostgreSQL/HTTP transport, 492 dataset calls, four
captured-only zero-residue cleanups, unchanged 36-count snapshots and zero
isolated sessions; separate APIs exited with unchanged throttling. This is not
helper integration. Exact staged-tree/commit approval, independent implementation
QA and exact-head CI were separate pending gates at the worker handoff.
A separate staging-evidence detector exited 1 before `git add`: `.strip()`
removed the first porcelain-status space. Its original script, traceback,
exit and preliminary receipts remain preserved. Coordinator reply
`msg_ca1327106bfa` approved only a new `stage-owned-v2.py` replacing that call
with `.rstrip(chr(10))`, with every other byte unchanged; this is not a local
gate failure or gate replay. The focused ledger records the approved hash,
review paths and preserved preliminary copies. No implementation or test bytes
changed after the gates; commit authorization was separate from this correction.

The [independent Wave 125 verification](sale-order.md#independent-wave-125-verification-2027-01-02)
records unchanged implementation commit `e83abcf546f9eb0fbc5d558ed7651241cf6e5183`,
its normal-hook exit 0 and all five mandatory phases, and a separate 13-gate
coordinator run. That run passed 628 fresh root checks (zero cached), the same
77/642/3,653/89 checked tests, 3,072 comparator invocations and 18 probes; the
derived harness typechecked 2,138 files from `apps/api` on its first execution.
Fresh independent PostgreSQL/HTTP results matched the exact-parent baseline:
486 controls per transport, 492 dataset calls, four captured-only cleanups
with all 23 residue classes zero, seven unchanged 36-count snapshots and zero
isolated sessions. Separate fresh APIs actually exited on SIGTERM. The owned
database container was stopped and removed; its named volume is preserved.
Original setup/review failures and bounded corrections remain separate evidence.
No successful gate or source expectation was replayed or regenerated. Exact-head
eight-check CI and publication remain separate later gates.

Historical Wave 123 session preservation stays false/unresolved. Full workflow,
ACL/record-rule/cross-company, ORM/context and live Odoo/browser parity remain
incomplete.

### Normalized analytic delivered-quantity aggregation (Wave 124)

[Normalized analytic delivered quantities](sale-order.md#normalized-analytic-delivered-quantity-aggregation-wave-124)
adds only public pure `computeSaleLineAnalyticDeliveredQty` and two required
readonly types for ordered normalized query groups. Pinned sale arithmetic
`:1215-1249` skips null source units, divides only one-distinct-move duplicate
groups before per-row public UoM HALF-UP conversion, and accumulates in supplied
order from positive zero without compensated summation or final rounding.
Callers own normalization, domain/query/eligibility, precision/factors, addon
resolution and company/access checks. Empty/null-source laziness and evaluated
Error identity are explicit normalized contracts, not live ORM read traces.
The focused ledger records source/adapter bounds, sealed 2,403-case evidence,
local gates and actual Bun 1.5.0 runtime. All 12 worker gates passed once:
628 fresh root checks (zero cached), 36 focused / 565 sale / 3,653 API / 89 web
checked tests, and 2,403 sealed source cases repeated on frozen inputs plus
four separate normalized lazy/Error probes. The focused ledger records the
coordinator-approved exception to retain the tested two-file split, not
required by final formatted line counts. No stored/API quantity, query, schema,
write or automatic recomputation changes are added. The coordinator-approved
486-control-per-transport exact-parent baseline is unchanged regression evidence,
not helper integration. Independent QA was pending at the implementation-commit
stage; the [later coordinator verification](sale-order.md#independent-wave-124-verification-2027-01-02)
completed 13 logical local gates, 2,403 source comparisons and fresh 486-control
PostgreSQL and HTTP runs with 492 dataset calls. Original harness-context failure
and its cwd-only replacement remain separate; no successful gate was repeated.
All four captured-fixture cleanups passed, 36 count fields stayed unchanged and
isolated sessions stayed zero. Owned services were removed; their volume remains.
Exact-head CI and publication are separate later gates, not attested by these
local results. Historical Wave 123 session preservation remains false/unresolved;
full delivery/workflow, ACL/record-rule/cross-company, ORM/context and live
Odoo/browser parity remain incomplete.

### Normalized line delivery-method selection (Wave 123)

[Normalized line delivery-method selection](sale-order.md#normalized-line-delivery-method-selection-wave-123)
adds only pure public `computeSaleLineQtyDeliveredMethod` and its required
six-field readonly input interface. Pinned `sale_order_line.py:1111-1138`
starts with manual, gives expenses precedence, selects already-resolved
service/consumable methods and promotes only manual candidates for present
products with a policy other than literal no. Unknown codes and false pass
through. The boundary preserves lazy/repeated normalized reads and Error
identity, not ORM relation or stored-selection behavior. Callers own product
truthiness, normalized facts, service tracking, hook/addon resolution and
access checks. No stored/API read, quantity compute, write, schema or automatic
recomputation changes are added; Wave 101 remains unchanged. Full delivery,
stock and analytic workflows, selection storage/coercion, fine-grained ACLs,
record rules, cross-company restrictions, ORM/context and live Odoo/browser
parity remain gaps. Independent coordinator regression evidence is complete
under the later approved mixed-target disposition; overall feature parity is
incomplete. The focused ledger records
exact source bounds, sealed-reference/baseline limits and worker evidence.
Local gates passed with 628 fresh root checks (0 cached), 48 focused / 529
sale / 3,653 API / 89 web checked tests and all 2,536 sealed source cases,
including exact normalized reads and repeated frozen inputs. Missing-command,
boundary-timeout, missing-client and server-restart generation failures remain
preserved with bounded passing replacements; the install retained one blocked
postinstall. No currency-test debt or historical suite replay is claimed.

[Interrupted independent QA and continuation](sale-order.md#interrupted-independent-qa-and-continuation-wave-123)
records the later partial integrated run at `dde8db1056c9528d8afdab38d04c3957de6c553e`:
13 gates and three control suites passed, but method HTTP had one pass and 88
throttled failures, and the older-session timestamp check fell from two to one.
At that incident-time point final proof was absent and publication/live QA were
held. The saved-evidence review and remaining-only plan did not waive or repair
that session loss; the original failure remains preserved.

[Approved isolated recovery](sale-order.md#approved-isolated-recovery-and-independent-evidence-2027-01-02)
records the user's later approval to continue without restoring/recreating the
missing session. All 13 original gates and 486 PostgreSQL controls remain retained.
Exactly 88 failed method controls passed on a new owned PostgreSQL 19 target,
using 92 dataset calls, with four real revoked-cookie 403 checks and a fifth
zero-residue fixture cleanup. Isolated sessions began/ended empty and all 26
bootstrap/business counts were unchanged. Combined HTTP coverage is 397 original
stored controls plus one original method snapshot plus 88 isolated replacements:
486 logical controls and 492 dataset calls, explicitly mixed-target, not a fresh
486-control run. The first readiness failure and short/full-ID shutdown-guard
failure remain preserved. The owned API exited on SIGTERM; the isolated container
and network were removed, its volume preserved, and ports 3000/55423 are clear.
The final offline review rechecked 15 manifests without replaying completed QA.
Historical session preservation remains false, deletion attribution remains
unknown, and recovery made no shared-database access. The original blocked proof
is not relabeled; publication and exact-head eight-check CI use separate guards.

### Normalized combo-item display price (Wave 122)

[Normalized combo-item display price](sale-order.md#normalized-combo-item-display-price-wave-122)
adds only pure public `computeSaleLineComboItemPrice` and its required readonly
input/base types. Pinned `sale_order_line.py:954-1012` allocates the supplied
linked combo product's resolved display price, not the item's own pricelist
price. Every ordered base is converted/rounded separately; both sums use
public Python-compensated summation. Zero totals share evenly; only the last
source combo absorbs the unrounded delta. Extras combine before conversion;
the final sum is unrounded. Python-truthy intermediate guards, signed values,
primitive errors and raw non-finite outcomes remain unchanged. Callers own
normalization, unique nonempty source relation/member identities, linked
records/pricing/no-variant resolution, currencies/root company/date and access.
Stored/stale API reads, writes and automatic recomputation are unchanged.
Coarse anonymous cross-company reads remain; fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent. Automatic
integration, full ORM/context behavior and live Odoo/browser parity remain
gaps; full feature parity is not claimed. Local gates passed with 628 fresh
root checks (0 cached), 44 focused / 481 sale / 5,922 tax / 3,653 API / 89 web
checked tests and 1,318 supplemental currency runtime tests. Worker comparison
matched all 4,569 exact source results/errors after a coordinator-owned
finite-negative classification correction; both comparator failures remain
preserved. Initial test-type and missing-generated-client setup failures,
bounded recovery and passing replacements are recorded in the focused ledger.
The retained five currency-test typecheck errors were not rerun or relabeled.
[Independent verification](sale-order.md#independent-wave-122-verification-2027-01-01)
matched all 4,569 source results/errors, repeated on frozen inputs. All 15
integrated gates passed, including 628 fresh local-only root checks (0 cached)
and the same checked-test counts above. PostgreSQL and authenticated HTTP each
passed 397/397 controls, identical in case order, results and stored projections
to the exact-parent baseline. Four HTTP variants made 400 calls: 340 expected
201s, 56 expected 400s and four expected 403s. All three captured-fixture cleanup
checks passed; both older sessions remain, the owned API exited and port 3000
is clear. The outer launcher's quoting failure occurred before any gate or
database call; its preserved replacement ran the sealed runner unchanged.
Actual normal worker hooks passed 628 checks (617 cached); five HTTP 402 cache
warnings remain without retry or remote-cache success claims. No new historical
suite replay or live Odoo parity is claimed. See the focused ledger for exact
commands, limits and durable logs.

### Sales line discount compute (Wave 121)

[Sales line discount compute](sale-order.md#sales-line-discount-compute-wave-121)
adds only pure public `computeSaleLineDiscount` and its twelve-field required
readonly input type. Pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`
`sale_order_line.py:231-238` declares the stored/precomputed editable Float
**Discount (%)**; exact compute bounds are `:1015-1046` (decorator `:1014`).
The boundary preserves eager feature/precision resolution, lazy source branch
reads, retained unrounded/signed-zero values, preliminary reset without early
return, combo override, rule visibility, price/base read and arithmetic order,
surcharge suppression and accepted negative/above-100 results. It reuses public
currency HALF-UP rounding with the source factor-zero branch and propagates
primitive errors. Callers own normalized facts, canonical precision, feature,
rule, linked-line and company pricing/context resolution and access checks.
No API field, stored/stale read, automatic recomputation or write changes.
Coarse anonymous cross-company reads remain; fine-grained accounting ACLs,
record rules and cross-company restrictions remain absent. Automatic
integration, full ORM/context behavior and live Odoo/browser parity remain
gaps; overall parity is incomplete. Exact local commands/results are recorded
in the focused ledger. [Independent verification](sale-order.md#independent-wave-121-verification-2027-01-01)
matched all 4,742 results/errors and normalized read sequences, including
203 negative zeros and 132 expected overflow errors. All 14 effective
integrated gates passed, with 628 fresh local-only root checks (0 cached),
55 focused / 437 sale / 5,922 tax / 3,653 API / 89 web checked tests and
1,318 supplemental currency runtime tests. PostgreSQL and authenticated HTTP
each passed 397/397 controls. Three fixture-cleanup checks passed, both older
sessions remain, and the owned API exited. Temporary evidence loss is recorded:
the QA manifest and six files were recovered against original hashes, while
the source reference and exact-parent baseline are explicitly new replacements.
Full original worker logs were not restored; original excerpts remain in saved
transcripts. The mistaken web invocation's 14 vendor collection errors and its
passing canonical-script replacement remain recorded; 11 completed gates were
not rerun. No new 43-suite historical replay is claimed. Retained currency-test
typecheck debt is not rerun, fixed or relabeled; full Odoo parity is not claimed.

### Reduced line unit prices (Wave 120)

[Reduced line unit prices](sale-order.md#reduced-line-unit-prices-wave-120)
adds two independent pure public functions and two readonly numeric input
shapes for stored/precomputed Monetary **Price Reduce Tax excl** and
**Price Reduce Tax incl**. Pinned source fields are at
`sale_order_line.py:249-260`, source totals at `:240-248`, and independent
computes/dependencies at `:1091-1103`. Quantity zero lazily returns positive
zero; otherwise read guard, supplied subtotal/total, then quantity again and
divide directly. Negative/signed-zero results and raw underflow/overflow stay
unchanged before Monetary coercion/storage. Callers own discount/tax-resolved
totals, canonical units, normalization, alignment and access checks. No new API
field, stored/stale read, recomputation or write change is added. Coarse
anonymous cross-company reads remain; fine-grained accounting ACLs, record
rules and cross-company restrictions remain absent. Automatic integration,
Monetary storage/coercion, full ORM/context behavior and live Odoo/browser
parity remain gaps. Overall project parity is not complete. Exact final local
commands/results are in the focused ledger: format, full lint, boundaries,
69 focused / 382 sale / 5,922 tax / 3,653 API checked tests, 1,318 supplemental
currency runtime tests, sale/API typechecks and 628 fresh local-only root tasks
(0 cached) passed. Known currency-test typecheck debt was not rerun or relabeled.
[Independent verification](sale-order.md#independent-wave-120-verification-2027-01-01)
matched all 752 exact results, including 66 negative zeros, 16 raw infinities
and six getter observations, and preserved all five earlier comparisons.
All 54 integrated gates passed; PostgreSQL and HTTP controls each passed
397/397. Historical replay passed 15,843/15,947 assertions with the same 104
verified supersessions. All 44 suite cleanup checks passed; both older
sessions remain and the owned API exited. The worker used real normal hooks;
five HTTP 402 cache warnings remain recorded without retry/success claims.
The coordinator timeout occurred after all 54 gates passed. Its partial
Wave 96 log is preserved; only captured fixtures were cleaned, followed by
a separate complete historical replacement and the unfinished suites/HTTP.
No completed integrated gate was rerun. Full Odoo parity is not claimed.

### Untaxed remaining amount compute (Wave 119)

[Untaxed remaining amount compute](sale-order.md#untaxed-remaining-amount-compute-wave-119)
adds only pure public `computeSaleLineUntaxedToInvoice` and three readonly
input/context types. Pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:358-360,1507-1583`, declares Monetary
**Untaxed Amount To Invoice** and the separate raw untaxed remaining compute.
The normalized caller supplies quantities, raw top-level tax inclusion flags,
source tax/company precision/context, canonical bigint identities, rates and
dates. The invoice-date cutoff (`:1354-1361`) precedes both discount branches.
Same-discount balances are unclamped; any mismatch aggregates all retained
links in order, converting unit price before quantity multiplication, without
invoice discounts. Linked tax calls use quantity 1 and the independently
resolved tax-company default currency, not an assumed sale/invoice currency.
Python-style clamp preserves negative zero. Existing public currency/tax
primitives are reused; no new API field, stored/stale recomputation or write
change is introduced. Coarse anonymous cross-company reads remain, while
fine-grained accounting ACLs, record rules and cross-company restrictions
remain absent. Automatic integration, tax record/context selection, accrual
domain/entries, invoice creation/posting, full ORM/context behavior and live
Odoo/browser parity remain gaps. Exact local commands/results are in the
focused ledger: all local gates passed, including 62 focused, 313 sale,
5,922 tax and 3,653 API checked tests, 1,318 supplemental currency runtime
tests, sale/API typechecks and 628 fresh local-only root checks (0 cached).
[Independent checks](sale-order.md#independent-wave-119-verification-2027-01-01)
passed all 22,092 exact source-composed results (222 negative zeros), both
totals of 537 source-compatible retained tax captures and all 52 integrated
gates. Earlier four amount comparisons remain unchanged. Stored-read controls
passed 397/397 on PostgreSQL and 397/397 over HTTP; historical replays passed
15,446/15,550 assertions with the same 104 verified supersessions. All 43
cleanup checks passed; both unrelated sessions remain and the owned API exited.
The worker commit used no bypass, but its configured hook entry was absent:
commit-time hooks did not execute. Later clean-index hook-body validation
passed and is supplemental, not a normal-hook-commit claim. The independent
evidence commit remains separate and uses the coordinator's existing hooks.
Five HTTP 402 cache warnings remain recorded without retry/success claims.
The known five currency-test TS2307 errors were not rerun or relabeled.
No remaining-project parity completion is claimed.

### Accrual-date uninvoiced amount compute (Wave 118)

[Accrual-date uninvoiced amount compute](sale-order.md#accrual-date-uninvoiced-amount-compute-wave-118)
adds only pure public `computeSaleLineAmountAtDate` and readonly
`SaleLineAmountAtDateInput`. The three readonly numeric inputs are
caller-resolved `qtyDeliveredAtDate` and `qtyInvoicedAtDate` at the
same accrual date and sales-line unit, plus supplied `priceUnit`.
Pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:366-368`, declares Float
**Amount**, not Monetary **Un-invoiced Balance**. Dependencies/context
are at `:1598-1599` and the raw compute at `:1600-1604`.
Subtract invoiced from delivered first, then multiply by price; always read
price even at zero difference. Negative and signed-zero results, raw binary
operation order and finite-input underflow/overflow remain unchanged.
Date/context handling, quantity resolution, normalization, unit/identity
alignment and access checks stay with the caller. No rounding, coercion,
clamp, tax/currency engine, validation or extra gates are added. Stored/stale
reads and writes remain unchanged, with no new API fields or automatic
recomputation. Coarse anonymous cross-company reads remain; fine-grained
accounting ACLs, record rules and cross-company restrictions remain absent.
The complex untaxed remaining compute, automatic integration, accrual
domain/entry creation, invoice creation/posting, full ORM/context behavior
and live Odoo/browser parity remain gaps. Local format/lint/boundaries, 48
focused and 251 addon checked tests, 3,653 API checked tests, addon/API
typechecks and 628 fresh local-only root checks passed. Supplemental currency
runtime tests passed 1,318 cases. Exact commands/results are recorded in the
focused ledger. The known five TS2307 currency-test errors
are not rerun or relabeled; runtime coverage is supplemental. Independent
source/PostgreSQL/HTTP checks **passed**.

[Independent checks](sale-order.md#independent-wave-118-verification-2027-01-01)
matched all 3,536 raw source results, including 371 negative-zero results,
234 zero-difference cases and 48 operation-order witnesses. The earlier
12,917 untaxed, 25,790 tax-inclusive invoiced and 2,756 remaining-total
results remain unchanged. All 48 integrated gates passed. Stored-read
controls passed 397/397 on PostgreSQL and 397/397 over HTTP, without
refreshing stored values. Historical replays passed 15,049/15,153 assertions;
the same 104 superseded assertions retain verified passing replacements.
All 42 captured-fixture cleanup checks passed; both existing sessions were
preserved. No live Odoo/browser parity is claimed.

### Tax-inclusive uninvoiced balance compute (Wave 117)

[Tax-inclusive uninvoiced balance compute](sale-order.md#tax-inclusive-uninvoiced-balance-compute-wave-117)
adds only pure public `computeSaleLineAmountToInvoice` and readonly
`SaleLineAmountToInvoiceInput`. The normalized boundary supplies ordered
quantity, posted-invoiced quantity in the same sales-line unit, and the
supplied tax-inclusive total. Pinned Odoo 20
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`addons/sale/models/sale_order_line.py:1585-1596`, subtracts quantity
first, divides total by ordered quantity, then multiplies; zero ordered
quantity returns positive zero without reading the other inputs. The
`amount_to_invoice` field label is **Un-invoiced Balance** (`:361-365`),
not the separate **Invoiced Amount** field (`:353-357`). Signed negative
and raw signed-zero results remain, before separate Monetary coercion
(`odoo/orm/fields_numeric.py:271-296`). No rounding, clamp, tax/currency
engine, validation, quantity-policy selection or new gates are added.
All stored/stale reads and writes stay unchanged, with no new API fields or
automatic recomputation. Coarse anonymous cross-company reads remain;
fine-grained accounting ACLs, record rules and cross-company restrictions
remain absent. The complex untaxed remaining compute, automatic integration,
invoice creation/posting, full ORM/context behavior and live Odoo/browser
parity remain gaps. Local format/lint/boundaries, 42 focused and 203 addon
checked tests, 3,653 API checked tests, addon/API typechecks and all 628 fresh
local-only root checks passed. Approved supplemental currency runtime tests
passed 1,318 cases; the known five TS2307 currency test-typecheck errors were
not rerun or relabeled. Exact commands/results are in the focused ledger;
independent source/PostgreSQL/HTTP checks **passed**.

[Independent checks](sale-order.md#independent-wave-117-verification-2027-01-01)
matched all 2,756 raw source results, including 254 negative-zero results and
48 operation-order witnesses. The earlier 12,917 untaxed and 25,790
tax-inclusive invoiced results remain unchanged. All 46 integrated gates
passed. Stored-read controls passed 397/397 on PostgreSQL and 397/397 over
HTTP without refreshing stored values. Historical replays passed
14,652/14,756 assertions; the same 104 superseded assertions retain passing
replacements. All 41 captured-fixture cleanup checks passed, and both
existing sessions were preserved. No live Odoo/browser parity is claimed.

### Tax-inclusive invoiced amount compute (Wave 116)

[Tax-inclusive invoiced amount compute](sale-order.md#tax-inclusive-invoiced-amount-compute-wave-116)
adds pure public `computeSaleLineAmountInvoiced` and readonly input/line types.
Pinned Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`sale_order_line.py:1354-1361,1489-1505`, uses tax-inclusive `price_total`
and caller-normalized `-directionSign`, with no move-type filter, unlike
Wave 115's untaxed subtotal compute. Source sign classification stays outside
this function (`account_move.py:1196-1201,7418-7422`). Public
`@odoo/pkg-currency` `convert` is reused separately per eligible line, then
contributions are added in supplied order without final Monetary coercion.
Callers retain canonical identity, positive rounding, finite amount/date
normalization, sign/root-company resolution and access checks. All existing
stored/stale API reads and writes remain unchanged; there are no new exposed
fields or automatic recomputation. Coarse anonymous cross-company reads
remain; fine-grained accounting ACLs, record rules and cross-company
restrictions remain absent. Remaining-amount computes, automatic integration,
invoice creation/posting, full ORM/context behavior and live Odoo/browser
parity remain unverified/unported. Independent source/PostgreSQL/HTTP checks
**passed**. The known five TS2307 currency-test
typecheck errors remain unchanged; approved runtime coverage is separate.
See the focused ledger and worker report for local evidence and limitations.

[Independent checks](sale-order.md#independent-wave-116-verification-2027-01-01)
matched 25,790 tax-inclusive source results and preserved all 12,917 Wave 115
untaxed results. All 44 integrated gates passed. Stored-read controls passed
397/397 on PostgreSQL and 397/397 over HTTP; no stored values were refreshed.
Historical replays passed 14,255/14,359 assertions, with the same 104 documented
supersessions covered by passing replacements. All 40 captured-fixture cleanup
checks passed, and both existing sessions were preserved.

### Untaxed invoiced amount compute (Wave 115)

[Untaxed invoiced amount compute](sale-order.md#untaxed-invoiced-amount-compute-wave-115)
adds a pure public sales-line calculation for caller-normalized linked invoice
lines, currencies, root-company rates and canonical dates. It reuses public
`@odoo/pkg-currency` `convert` per accepted subtotal, then adds/subtracts in
supplied order without final Monetary field coercion. Callers retain identity,
finite-input/date normalization, company resolution and access checks. The
source is Odoo 20 `67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`sale_order_line.py:1354-1361,1454-1486` and
`res_currency.py:174-216,225-240,289-296,348-378`.
Wave 114 stored/stale reads remain unchanged; no automatic stored recomputation,
remaining-amount compute or invoice creation/posting is added. Coarse anonymous
cross-company reads remain; fine-grained accounting ACLs, record rules and
cross-company restrictions remain absent. Local gates passed format/lint,
boundaries, 23 focused and 136 addon tests, 3,653 API tests, addon/API typechecks
and 628 fresh local-only root checks. Existing currency test typechecking failed
with five TS2307 errors; approved supplemental runtime coverage passed 1,318
tests, without claiming that failed typecheck passed. Independent source
comparison and PostgreSQL/HTTP checks passed. The sealed source reference
uses record doubles and SQL over
supplied JSON rows, not live Odoo ORM/ACL verification; no live Odoo/browser
claim is made. See the focused ledger for exact commands, results and limits.

[Independent checks](sale-order.md#independent-wave-115-verification-2027-01-01)
matched all 12,917 source results and passed all 42 integrated gates. Stored-read
controls passed 397/397 on PostgreSQL and 397/397 over HTTP, without refreshing
stored values. Historical replays passed 13,858/13,962 assertions; the same
104 superseded assertions retain passing replacements. All 39 captured-fixture
cleanup checks passed, and both existing sessions were preserved.

### Stored line invoice amounts (Wave 114)

[Stored line invoice amounts](sale-order.md#stored-line-invoice-amounts-wave-114)
exposes readonly stored untaxed invoiced/remaining Monetary values through
existing sales-line read, scalar-domain and nested save-response surfaces.
Null reads as zero; finite signed/fractional values are not rounded on reads.
These reads do not port the compute methods or refresh stale stored values.
Public callModel tests cover metadata, real Decimal conversion, lazy validation,
projection, domains, bounded queries and mutation/snapshot boundaries.
Local gates passed: 76 focused, 2,479 related and 3,653 full API tests;
format/lint/boundaries, API typecheck and 628 fresh local-only workspace checks.
Independent PostgreSQL/HTTP checks passed; no live Odoo/browser claim is
made. Coarse anonymous cross-company reads remain; fine-grained accounting
ACLs, record rules and cross-company restrictions remain absent.

[Independent checks](sale-order.md#independent-wave-114-verification-2026-12-31)
passed 397/397 cases on each transport and all 39 integrated gates. Each run
checked 6,144 stored amount observations and 128 searches with 3,736 matches.
Historical replays retain the same 104 superseded assertions with passing
replacements. All 38 captured-fixture cleanup checks passed; both existing
sessions were preserved. The source Monetary oracle does not port the computes.

### Sales line invoice links (Wave 113)

[Sales line invoice links](sale-order.md#sales-line-invoice-links-wave-113)
adds raw stored accounting-line IDs to the existing sales line reads, with
bounded id-only direct/nested web projection and model-scoped full-set domains.
Readonly metadata is an intentional rewrite restriction, not Odoo parity.
Public callModel tests cover identity, raw membership, projection, domains,
query boundaries and mutation refusals. Local gates passed: 2,403 related
API tests, all 3,577 API tests, lint/boundaries, API typecheck and 628 fresh
local-only workspace checks. Independent PostgreSQL/HTTP verification passed;
live Odoo/browser behavior is unverified. Coarse anonymous cross-company reads
remain; fine-grained accounting ACLs/record rules are gaps.

[Independent checks](sale-order.md#independent-wave-113-verification-2026-12-31)
passed 337/337 cases on each transport and all 37 integrated gates. Supplemental
review passed 1,300 line domains and 660 preserved Wave 112 move domains.
Historical replays retain the same 104 superseded assertions with passing
replacements. All 37 captured-fixture cleanup checks passed; both existing
sessions were preserved.

### Sales order invoice links (Wave 112)

[Sales order invoice links](sale-order.md#sales-order-invoice-links-wave-112)
adds readonly, non-stored invoice IDs and count to the existing model reads,
with bounded id-only web expansion and sale-only set domains. Public
`callModel` tests cover linked moves, states, ordering, empty/negative searches
and mutation refusals. Status: implemented against pinned source; independent
PostgreSQL/HTTP verification passed. Live Odoo remains unverified. The approved read-dispatch
scope extension passes model identity to domain matching only. Evidence:
62 focused and 3,500 API tests passed, with 628 fresh workspace checks.

[Independent checks](sale-order.md#independent-wave-112-verification-2026-12-31)
passed 217/217 cases on each transport and all 35 integrated gates. Historical
replays retain 104 superseded assertions with passing replacements. All 36
captured-fixture cleanup checks passed; two existing sessions were preserved.

Wave 111 (2026-12-31): [invoice grouping](sale-order.md#invoice-grouping-wave-111)
combines prepared headers and lines, handles empty selections and resequences
invoices before persistence. References and origins use first appearance.
[Independent checks](sale-order.md#independent-wave-111-verification-2026-12-31)
matched 1,292 batch results, including 86 expected errors. All 49 projection
and snapshot cases passed on both PostgreSQL and HTTP.

Wave 110: [invoice header preparation](sale-order.md#invoice-header-preparation-wave-110)
maps one order and selects eligible payment transactions.
[Independent checks](sale-order.md#independent-wave-110-verification-2026-12-31)
matched 8,192 headers. All 49 projection and snapshot cases passed on
both PostgreSQL and HTTP.

Wave 109: [invoice line preparation](sale-order.md#invoice-line-preparation-wave-109)
returns ordered drafts before grouping or persistence.
[Independent checks](sale-order.md#independent-wave-109-verification-2026-12-31)
matched 4,374 batches with 73,647 output lines. All 49 projection and
snapshot cases passed on both PostgreSQL and HTTP.

Wave 108: [invoiceable lines](sale-order.md#invoiceable-lines-wave-108) selects
ordered line IDs from supplied quantities and Product Unit precision.
[Independent checks](sale-order.md#independent-wave-108-verification-2026-12-31)
matched 43,362 selections. All 49 projection and snapshot cases passed on
both PostgreSQL and HTTP. Invoice creation remains separate.

Wave 107: [manual order locking](sale-order.md#manual-order-locking-wave-107)
adds [lock and unlock actions](web-write.md#sale-lock-actions-wave-107) across
order states. Existing line reads and protected edits use the current lock.
[Independent checks](sale-order.md#independent-wave-107-verification-2026-12-31)
passed 38/38 cases on PostgreSQL and HTTP. All eight concurrent request pairs
left the orders in the requested lock state.

Wave 106: [manual invoicing](sale-order.md#manual-invoicing-wave-106) adds
[close and reopen actions](web-write.md#sale-invoicing-actions-wave-106), stored
status updates and internal notes. [Independent checks](sale-order.md#independent-wave-106-verification-2026-12-31)
passed 55/55 cases on both PostgreSQL and HTTP. Eight pairs of concurrent
requests produced one note per transition.

Wave 105: [linked invoice quantities](sale-order.md#linked-invoice-quantities-wave-105)
computes ordinary, posted and at-date quantities from supplied links. Stored
web projections are unchanged. [Independent checks](sale-order.md#independent-wave-105-verification-2026-12-31)
matched 22,656 Odoo results and 2,304 additional precision results. All 49
projection and snapshot cases passed on both PostgreSQL and HTTP.

Wave 104: [base line invoicing](sale-order.md#base-line-invoicing-wave-104)
computes quantity and status from supplied values. Web reads still use stored
fields. [Independent checks](sale-order.md#independent-wave-104-verification-2026-12-31)
matched 7,009 pairs of Odoo results and 336 combo batches. All 216 projection
and snapshot cases passed on both PostgreSQL and HTTP.

Wave 103: [line invoicing reads](sale-order.md#line-invoicing-reads-wave-103)
expose current policy and stored quantity and status, including in
[save responses](web-write.md#line-invoicing-in-save-responses-wave-103).
[Independent verification](sale-order.md#independent-wave-103-verification-2026-12-31)
passed 38/38 baseline cases on PostgreSQL. The same 1,126 main cases and
142 extra cases passed on PostgreSQL and HTTP.

Wave 102: [order overage indicators](sale-order.md#order-overage-indicators-wave-102)
exposes read-only overage presence and stored invoicing opt-in, including in
[save responses](web-write.md#order-overages-in-save-responses-wave-102).
[Independent verification](sale-order.md#independent-wave-102-verification-2026-12-31)
passed 36/36 baseline cases on PostgreSQL. The same 939 main and 204 extra
cases passed on both PostgreSQL and HTTP.

Wave 101: [delivery progress and service overage](sale-order.md#delivery-progress-and-service-overage-wave-101)
adds the delivered fraction, service overage and stored delivery method to
read-only sales line projections and [save responses](web-write.md#delivery-progress-in-save-responses-wave-101).
[Independent verification](sale-order.md#independent-wave-101-verification-2026-12-31)
passed the 32-case baseline on PostgreSQL. All 1,135 projection and mutation
cases and 175 overflow cases passed on both PostgreSQL and HTTP.

Wave 100: [stored sales line facts](sale-order.md#stored-sales-line-facts-wave-100)
exposes `is_downpayment`, `qty_delivered` and `qty_invoiced` as read-only fields,
including in [save responses](web-write.md#stored-sales-line-facts-in-save-responses-wave-100).
Quantities can be stale. [Independent verification](sale-order.md#independent-wave-100-verification-2026-12-31)
passed the 24-case baseline and 1,027/1,027 cases on both PostgreSQL and HTTP.
Eight new checks confirm the field values where Wave 98 expected refusals.

Wave 99: [nested sales line ordering and expansion](sale-order.md#nested-sales-line-ordering-and-expansion-wave-99)
supports `id` and `sequence` ordering and a per-parent detail limit, including
[save responses](web-write.md#nested-sales-save-responses-wave-98). Trailing
records keep `{id}`. Relation `context` remains unsupported (400).
[Independent verification](sale-order.md#independent-wave-99-verification-2026-12-30)
passed the 23-case baseline and 946/946 cases on both PostgreSQL and HTTP.
All 88 replacements for earlier option refusals passed.

Wave 98: [nested sales order line reads](sale-order.md#nested-sales-order-line-reads-wave-98)
expands `order_line.fields` in structured reads and [save responses](web-write.md#nested-sales-save-responses-wave-98).
Plain reads and `{}` retain ids. [Independent verification](sale-order.md#independent-wave-98-verification-2026-12-30)
passed 16/16 baseline cases and the same 1,023/1,023 cases on PostgreSQL and
HTTP. Eight historical Wave 97 assertions required ids for nested fields;
all eight replacement assertions passed with the requested records.

Wave 97: [persisted sales-line editability reads](sale-order.md#persisted-sales-line-editability-reads-wave-97)
adds readonly Boolean line flags to the four supported read dispatchers, shares
the Wave 96 decision, and preserves the write boundary. Wave 98 supersedes
the earlier restriction on nested line reads.
Independent [Wave 97 verification](sale-order.md#independent-wave-97-verification-2026-12-30)
passed the same 1,639-case matrix on PostgreSQL and authenticated HTTP, the
14-case baseline and unchanged Wave 94/95/96 regressions, with captured-resource
cleanup. Completed earlier-wave evidence remains complete.

Wave 96: [sales line product-change safety](sale-order.md#sales-line-product-change-safety-wave-96)
adds the stored/current-owner changed-product check before locked-field refusal,
with permanent real-dispatch red/green evidence, strict data-validation limits
and explicit immediate-versus-deferred command differences. Independent
[Wave 96 verification](sale-order.md#independent-wave-96-verification-2026-12-30)
passed 1,935/1,935 PostgreSQL cases and the same 1,935/1,935 HTTP cases,
with unchanged Wave 94/95 regressions, explicit CHECK/FK error-response limits
and captured-resource cleanup. Completed Wave 94/95 evidence remains unchanged.

Wave 95 follow-up: [inverse UPDATE affected-parent correction](web-write.md#inverse-update-affected-parent-correction-wave-95-follow-up)
records the pre-existing unselected-destination totals gap, shared fix and exact
permanent unit evidence. Sales and purchase expose the affected inverse UPDATE;
accounting retains readonly `move_id` with compatibility coverage. Independent
[Wave 95 PostgreSQL/HTTP verification](sale-order.md#independent-verification-after-the-correction-2026-12-30)
is complete on the corrected integration tree, including cross-path checks and
captured-resource cleanup. Completed Wave 94 evidence is unchanged.

| File | Scope |
| --- | --- |
| [Foundation storage](foundation-storage.md) | Base, UI, mail, sales-team, UTM, stock, product and metadata storage |
| [Mail activity core](mail-activity.md) | `mail.activity` state, deadline, assignment, phone and display-name computes; `mail.activity.type` delay helpers and model-change flag |
| [Phone validation](phone-validation.md) | Phone number parse/format decisions, blacklist plans, `mail.thread.phone` computes and search decisions, activity phone helpers |
| [Barcode nomenclatures](barcodes.md) | `barcode.nomenclature` parse decisions (GS1 check digit/encoding, pattern matching, UPC/EAN conversion, URI conversion, default-delete check), `barcode.rule` defaults and pattern validation, `res.company` default nomenclature id, `ir.http` barcode key timeout |
| [SMS core](sms-core.md) | `sms.sms` state mappings, tracker and send plans, queue, resend and garbage-collection decisions; `sms.template` defaults, render model, unrestricted rendering and access checks; `_message_sms` recipient resolution |
| [Base partner](base-partner.md) | Partner display name, commercial entity, address formatting and validators |
| [Base address extended](base-address-extended.md) | Street split/join helpers, `res.city` display name and `res.partner` city/country onchange decisions |
| [Calendar event core](calendar-event.md) | `calendar.event` pure computes: start/stop dates, duration, stop, date inverse, display name and privacy check, default alarm links, weekday occurrence |
| [Event core](event-core.md) | `event.event` pure computes: default dates, seats and registration open/sold-out decisions, ongoing/finished and one-day dates, date timezone and relative range, seats maximum/limitation, tags/note/kanban/ticket instructions/URL/display name, slot and closing-date and URL checks, seat availability and verification; `event.type` mail defaults and seats maximum; `event.stage` defaults; `event.tag` sequence/color defaults; `digest` KPI settings; `res.partner` Google Maps signed image; `res.config.settings` Google Maps helpers |
| [Survey core](survey-core.md) | `survey.survey` computes, defaults, onchanges and checks; `survey.question` computes, defaults, validation, statistics; `survey.question.answer` display and domain helpers |
| [Survey answers and scoring](survey-scoring.md) | `survey.user_input` scoring values and success, `survey.user_input.line` answer score, answer-type check, value and matching domain, statistics buckets and totals; `survey.question` scored flag; `survey.question.answer` matching domain; survey scoring maximum, type, certification, session leaderboard, after-page check, validity and global success statistics |
| [Analytic behavior](base-analytic.md) | Analytic distribution format, parsing, normalization, validation and plan columns |
| [Currency and units](currency-uom.md) | Currency rate selection, rounding and unit conversion |
| [Vietnam localization](l10n-vn.md) | VietQR payload builder, proxy types, QR error messages and the Form 01/GTGT report structure |
| [Product master data](base-product.md) | Product template/variant fields, UoM selection, price fields and pure pricelist arithmetic |
| [Stock master data](stock-master.md) | Location hierarchy and constraints, warehouse assignment, group/resupply rules, picking move/state/date and availability |
| [Stock picking web write](stock-picking.md) | `stock.picking` header defaults from the operation type, `move_line_ids` one2many commands 0-6 over `StockMoveLine.pickingId`, minimal `stock.move.line` descriptor, and no reservation/quant/lot/workflow effects |
| [Sale order behavior](sale-order.md) | Sale order and line computes, web write totals and parent deletion state guard; wave 94 parent-command line safety with subsection-to-section, down-payment/invoice-link and exact analytic/context exceptions, unit and independent PostgreSQL/HTTP evidence, captured-fixture cleanup; wave 95 protected locked-line writes with stored-down-payment name exemption, LINK/SET inverse-write semantics, unit red/green evidence and explicit immediate-order/corruption limits |
| [Purchase order behavior](purchase-order.md) | Purchase order and line amounts, company-currency total, invoice status, bill matching, tax ids, UoM and price unit computes; web write totals and parent deletion guard; wave 93 parent-command purchase line deletion/display-type guards with unit and independent PostgreSQL/HTTP evidence, captured-fixture cleanup, stricter corruption validation and known deferred-command ordering gaps |
| [Account master data](account-master.md) | Account and journal codes, constraints, placeholder and parent paths, accounting date |
| [Account move line](account-move-line.md) | Currency, name, account, balance and amount-currency computes, tax lines and tax totals; minimal `account.move.line_ids` comodel command target, command amount intent, related parent-field refresh and old-parent immutability guards |
| [Account ledger](account-ledger.md) | Partner ledger opening balance, running balance and per-partner/account totals |
| [Account reports](account-reports.md) | P&L and balance-sheet aggregation, account-type split, periods and previous-period comparison |
| [Modern schema](modern-schema-rewrite.md) | Identity, timestamps, selections, schema migrations and PostgreSQL features |
| [Port stack S1–S10](schema-port-stack-s01-s10.md) | Initial port slices |
| [Port stack S11–S24](schema-port-stack-s11-s24.md) | Later port slices and cross-cutting decisions |
| [Tax storage and behavior](tax.md) | Tax schema, computation, fiscal positions, formulas, and remaining gaps |
| [Account move behavior](account-move.md) | `account.move` core fields, totals, sequences and accounting dates; apps/api web write surface, `line_ids` one2many commands 0-6, journal-derived defaults, command amount intent, stored related-field refresh, affected-parent totals and ADR 0016 immutability |
| [Account posting behavior](account-posting.md) | Posting state machine, immutable posted moves (including generic write/unlink and old-parent relation command guards) and service-layer authorization |
| [Account payment behavior](account-payments.md) | `account.payment` name, journal, company, method-line, state and signed amount computes |
| [Account payment addon](account-payment.md) | `account_payment` provider integration: method-line selection and guards, register defaults, partner-bank validation, amounts and differences, token/transaction link and refund decisions, move payment computes |
| [Stock move and quant behavior](stock-move-quant.md) | `stock.move` quantity and availability computes, `stock.quant` available and inventory computes |
| [Stock reservation](stock-reservation.md) | Reservation quantities: available/reserved on gathered quants, per-quant allocation, move-line grouping and assignment decisions |
| [Stock account valuation](stock-account-valuation.md) | `stock_account` pure valuation: quant cost method, owner exclusion and value; move in/out/dropship/return direction, remaining value, valued quantity, price unit and value sources; product lot valuation, AVCO replay, FIFO stack value, standard price updates and change rows; product category selections |
| [Stock account valuation layers and unit prices](stock-account-valuation-layers.md) | `stock_account` valuation arithmetic: AVCO running average, FIFO layers, lot value and standard price, move/delivery/dropship price units, COGS price unit, remaining value and quant value; the Odoo 20 `stock.move.value`/`product.value` successors of `stock.valuation.layer` |
| [MRP workorder](mrp-workorder.md) | Workorder expected duration (cycle/capacity), state, remaining time, progress and time-tracking totals |
| [MRP production](mrp-production.md) | `mrp.production` core computes: product quantity, state decision, dates, components availability and raw/finished move generation |
| [MRP master data](mrp-master.md) | BoM counts, cycle and validation, workcenter capacity/load/OEE, routing durations and dependencies |
| [MRP explosion](mrp-explosion.md) | `mrp.bom` quantity explosion: phantom BoM (kit) expansion, UoM conversion and flattened component quantities |
| [MRP read service](mrp-read.md) | apps/api MRP production aggregate: applied, partial and unapplied computes, stored fields and unknowns |
| [HR master data](hr-master.md) | Department complete/display names, hierarchy and company propagation, member counts; job employee counts, recruiter, company and recruitment checks |
| [HR skills master data](hr-skills-master.md) | Skill type color/order/display/count/content check/default-level onchange/copy; skill sequence/order/display/color; skill level order/progress/default selection/exclusivity; job skill linked field, defaults and display; `hr.job` current skills, search domain and skill ids |
| [HR fleet extensions](hr-fleet.md) | Employee car count and license plates, vehicle/assignation driver employee computes and writes, purchaser employee relations, attachment preview and departure car cleanup |
| [HR recruitment master data](hr-recruitment-master.md) | Recruitment stage sequence, warning visibility, default context and defaults; refuse reason template domain, active link and defaults; category color draw and unique name; degree score range and unique name; source has-domain, alias name, defaults and domain |
| [HR recruitment applicant core](hr-recruitment-applicant.md) | `hr.applicant` contact, talent-pool, application-count, day/delay, meeting-display, status, company/department/stage/recruiter and display-name computes |
| [HR recruitment job and talent pool](hr-recruitment-job.md) | `hr.job` recruitment applicant and employee counts, extended interviewers, favorites and recruiter defaults, company partner, alias defaults, first stage and salary onchange; `hr.talent.pool` talent count, color and required-title check |
| [HR recruitment skills](hr-recruitment-skills.md) | `hr.applicant.skill` current-skills selection; `hr.applicant` skill-id union, matching/missing skills, matching scores, display name and name-search ranking, employee-skill values and the talent-pool command mapping; `hr.job` applicant matching score, display name, name-search ordering and matching-applicant/move contexts |
| [HR recruitment SMS](hr-recruitment-sms.md) | `hr.applicant` SMS composer action: the mass-send context (`default_res_ids`, `default_composition_mode`, `default_mass_keep_log`) and the action dict it returns |
| [Resource master data](resource-master.md) | Calendar full-time target, days/hours per week/day, work time rate, hours checks and attendance computes/validations |
| [HR version](hr-version.md) | `hr.version` date start/end computes, contract date and overlap checks, wage helpers and company/employee consistency |
| [HR address extended](hr-address-extended.md) | `hr_address_extended` extensions: `hr.version` private city compute and inverse plan, and the `hr.employee` private-city onchange delegation |
| [HR skills employee skills and resume lines](hr-skills-employee-resume.md) | `hr.employee.skill` current-skills selection; `hr.employee` skill, certification and current-skill computes, certification page flag and internal resume-line intervals with the access guard; `hr.resume.line` date check, URL-derived name, external URL and course color, and `_order`; `hr.resume.line.type` `_order`; `resource.resource` first-employee skill visibility; the active skill-type domain shared by `hr.employee` and `hr.employee.public` |
| [HR work entry version generation](hr-work-entry-version.md) | `hr.version` work entry values generation: default/interval/leave types, real attendances and leaves, static/flexible/attendance-based branches, date periods, merge keys and work days data by period |
| [HR work entry master data](hr-work-entry-master.md) | Work entry type code unicity and country checks, copy code, selectable flag; company default attendance type and allowed types; calendar reference hours and absence removal; attendance allowed types, display name and duration format, country check, work period; leave type defaults and copy; employee generate work entries entry point |
| [HR attendance](hr-attendance.md) | `hr.attendance` record computes and checks: day/date/color/display name, manager and own rights, allowed time types and domain, worked hours, break duration, check-in/check-out order, overlap validity and localized break proration |
| [HR presence](hr-presence.md) | `hr_presence` pure behavior: the IP/email presence check flags, the employee and public presence state, the state values and labels, the manual presence access check and write values, and the settings check trigger |
| [HR holidays attendance bridge](hr-holidays-attendance.md) | `hr_holidays_attendance` extensions: attendance write credit reversal and work entry type domains; employee month-to-date overtime and attendance-data overtime; `worked_hours` accrual frequency check/fallback/yearly gain and attendance prorata; time-rule leave display name; attendance output credit plan; version attendance interval mapping, sequence resolution, attendance work entry plan, real attendances and valid leave cuts; menu blacklist; company attendance type domain; public holiday time-rule affected employees |
| [HR expense](hr-expense.md) | `hr.expense` record computes and behavior: currency and rate, tax-included totals and tax parts through pkg-tax, job-position limits, payment method and journal, product-derived UoM/taxes/account, state, employee and approver, duplicate and same-receipt grouping, attachments, security flags, required-field and payment checks, and the submit/approve/refuse/pay/reset/cap action plans |
| [HR timesheet line](hr-timesheet-line.md) | `account.analytic.line` timesheet computes: display name, calendar display name, readonly flag, encoding UoM, partner/project/task/user/department propagation, message partners, and the hours-to-days, hourly cost, default user and amount split helpers |
| [HR timesheet applicability and helpers](hr-timesheet-applicability.md) | `account.analytic.applicability` score and plan relevance with the timesheet domain; `hr.employee` timesheet flag, display name, unlink check and action create flag; `project.project` timesheet UoM, allow flag, internal flag, remaining hours, stat values, total time, display name, analytic account selection, allow check and template toggle; calendar employee filter defaults |
| [Project timesheet holidays bridge](project-timesheet-holidays.md) | `project_timesheet_holidays` extensions: public holiday and time off timesheet values, calendar leave merging and work time per day, leave/global/employee timesheet generation plans, the timesheet readonly and protected write/unlink/create checks, the time off task computes and search, and the company time off task with its settings onchanges |
| [HR Holidays leave request core](hr-holidays-leave.md) | `hr.leave` request date bounds, duration in worked days/hours, working schedule, company/department, timezone fields and pure contract/absence/date checks |
| [Resource mixin and resource core](resource-mixin.md) | `resource.mixin` field, create and copy values, calendar reads and batch grouping; `resource.resource` defaults, timezone, calendar, flexibility and pure checks; `resource.calendar` hour computes |
| [Fleet vehicle core](fleet-vehicle.md) | `fleet.vehicle` name, odometer, service activity, model-field copy, contract reminder and search decisions, count mapping and driver plan-to-change; `fleet.vehicle.model` display name, vehicle count and CO2 unit; brand model count; category/state/tag unique-name checks; fleet `mail.activity.type` model-info override |
| [Stock account bridge](stock-account-account-move.md) | `stock_account` extensions: account.move COGS line filtering, copy, post/draft/cancel revaluation plans and product-value action; account.move.line COGS quantity, value and correction plan; common stock.move price-unit and valued-quantity helpers; settings constants |
| [Account fleet bridge](account-fleet.md) | `account_fleet` extensions: account vehicle flag onchange, move service count and vendor-bill service plan, bill-line vehicle propagation after purchase order matching, need-vehicle and vehicle tax-matching helpers, service vehicle/amount/unlink checks, vehicle bill count, tax grouping-key vehicle fields and the automatic entry wizard vehicle propagation |
| [IAP account and service core](iap.md) | `iap.account` balance, warning threshold and alerts, account info, create name/token, domain/selection, credits fallback and config URL; `iap.service` and `iap.service.pack` display and unique checks; token hashing, server-info params/matching and service-pack values |
| [IAP mail](iap-mail.md) | `iap_mail` iap.account extension: success/error/status/no-credit bus notification payload builders; the tracked fields are storage only, and bus delivery, views, data and assets are out of scope |
| [Bus core](bus.md) | `bus.bus` channel normalization and imbus payload splitting, notification write planning and channel merging, poll grouping/sorting, subscription data (string validation, last-id clamping, channel expansion) and the dispatcher channel topic (history safety window, waiting-room catch-up, claim/release, fetch plan); presence, kept in mail by Odoo 20: update values, away/online state, GC cutoff, presence channel parsing, close plan and notification shapes. The websocket transport, SQL/NOTIFY and ORM hooks are out of scope |
| [SMS misc](sms-misc.md) | `sms` tracker state mapping, provider-error and notification update plans, SMS write; company SMS API provider; server-action name, available model, template reset, warnings and run plan; `ir.model` SMS-capable compute/search; IAP account wizard actions and account-info sender name |
| [Maintenance core](maintenance-core.md) | `maintenance.equipment.category` fold/counts/unlink, `maintenance.mixin` team/MTTR/MTBF/counts, `maintenance.equipment` display name/owner/assignment/serial/search, `maintenance.request` schedule/duration/checks/team/users/stage/recurrence/close dates/followers, `maintenance.team` dashboard counts and alias defaults |
| [HR read service](hr-read.md) | apps/api HR employee aggregate: display name, department complete/display name, job title, version company, dates, period state and contract wage |
| [HR Work Entry time rule](hr-work-entry-time-rule.md) | `hr.time.rule` computes and checks, timing windows, work intervals, period and rule evaluation, output resolution and application planning; the pure parts of `hr.time.rule.source.mixin` |
| [HR Holidays time rule and work entry type](hr-holidays-time.md) | `hr.time.rule` output merging/values and allocation credit planning; `hr.work.entry.type` fields, constraints, valid allocations, display names, balances, search helpers and expiration; the work-entry-type helpers of `hr.leave` |
| [CRM probability](crm-probability.md) | Lead probability (naive Bayes core, stage and manual override), won status, expected and recurring revenue and their date computes |
| [Mail message behavior](mail-message.md) | `mail.message` preview, author fields and resolution, tracking-values domain, notification recipient computes and message construction helpers |
| [Mail followers](mail-followers.md) | Follower display name, subscribe access decision and active filter, default/customer subtypes, subscription data filter, follower add/update diff and unsubscribe rows |
| [Mail thread posting](mail-thread.md) | `mail.thread` message computes (author, subject, parent, real author, tracking body) and the pure posting decisions: To/Cc split, subtype, author subscription and notification recipients |
| [SMS mail integration](sms-mail.md) | SMS parts of `mail.message`, `mail.notification`, `mail.thread`, `mail.followers` and `mail.scheduled.message`, plus `sms_content_to_rendered_html`: SMS error flags, sms_id resolution, recipient notif rewrite, SMS body rendering, recipient/number planning, notification plans and scheduled SMS send/edit plans |
| [Mail template](mail-template.md) | Placeholder parsing and static rendering, partner list parsing and conversion, category compute/search, field defaults, render plan and the QWeb boundary |
| [Mail read service](mail-read.md) | apps/api mail aggregate of one record: message preview and notification flags, follower display name, activity state, done date, summary, display name and delay label |
| [Event mail scheduling, tickets and slots](event.md) | `event.mail` scheduled dates, mail state and execution plans, template filtering, author selection, composer values and error logging; `event.mail.registration` scheduled dates, skip domains and execute plans; `event.mail.slot` scheduled dates; `event.event.ticket` sale window, seats, limits, display name and checks; `event.slot` datetimes, display name, seats and checks; `event.type.mail`/`event.type.ticket` template values; the event `mail.template` search filter and unlink cleanup |
| [Calendar attendee and mail integration](calendar-attendee.md) | `calendar.attendee` state, invitation and notification decisions; `calendar.event` attendee computes and mailing helpers; `mail.activity` meeting integration; attendee details |
| [CRM master data](crm-master.md) | Stage ordering, folding and visibility; team capacity, members, alias and company checks |
| [CRM read service](crm-read.md) | apps/api CRM lead aggregate: stage/team, probability and won status, expected and prorated revenue, stored fields and unknowns |
| [CRM lead behavior](crm-lead.md) | `crm.lead` core computes: allowed companies, company currency and coherency, sales team, stage, assignment and day dates, name/contact/company fields, language, partner address, email_from and phone |
| [CRM lead conversion](crm-convert.md) | Conversion values, partner creation inputs, salesman assignment, won-stage forcing, lost reason and stage probability reset |
| [Project master data](project-master.md) | Task counters, favorite flag, milestone selection and progress, company/team-member/working-time computes, status, rating, collaborator, feature-group, stage and tag pure behavior |
| [Resource intervals](resource-intervals.md) | Interval engine (union, intersection, difference, inversion), attendance date matching and selection, days data, closest work time and unusual days |
| [Project task behavior](project-task.md) | `project.task` core computes: project propagation and display, dependency-driven state and is-closed, personal stage, task dependencies, recurrence, elapsed working time and sub-task allocated hours; apps/api web write surface, `tag_ids` many2many commands 0-6 and stored-data stage/state defaults |
| [HR timesheet task](hr-timesheet-task.md) | `project.task` timesheet computes: effective, remaining, total and sub-task hours, progress and overtime, allow-timesheets and allocated-hours parsing; the shared project encode UoM |
| [Calendar recurrence, alarms and user/partner extensions](calendar.md) | `calendar.recurrence` names, RRULE parse/serialize checks, rrule parameters and period starts; `calendar.alarm` duration/template/search/onchange; `calendar.alarm_manager` alert selection and notification formatting; `res.users` calendar sets, primary calendar values, selected partner ids and systray domain; `res.partner` meeting aggregation/display, attendee details and busy events |
| [Approved target differences](approved-targets.md) | Deliberate target differences |
| [Database design decisions](db-design.md) | Database architecture decisions and their status |
| [Open points and scope](open-points.md) | Unresolved questions and compatibility goals |
| [Project miscellaneous](project-misc.md) | Milestone ordering, deadline status, task counts, completion, display name and search domain; recurrence period, next-occurrence predicate and checks; task type defaults, ordering, rating deadline, owner compute and personal-stage check; role color and user domain |
| [HR holidays allocation](hr-holidays-allocation.md) | `hr.leave.allocation` duration, dates, employee/company/department propagation, negative and state checks; `hr.leave.accrual.plan` and `hr.leave.accrual.level` pure computes, accrual dates, boundaries, caps and carry-over |
| [HR skills individual skill mixin](hr-skills-mixin.md) | `hr.individual.skill.mixin` related computes (level progress, color, level count, certification), default skill type and level selection, display name, validity warning and certification onchange, `_order` comparator, date/skill-type/skill-level checks, overlap matching and message, expire planning and create dedupe/archive selection |
| [Fleet vehicle logs, partner and settings](fleet-logs.md) | `fleet.vehicle.log.contract` name, days left, state and order; contract reminder and renewal searches; `fleet.vehicle.log.services` date check, odometer get/set and normalization; `fleet.vehicle.odometer` order, driver and log name; assignment-log order and display name; partner cars count; the `delay_alert_contract` setting |
| [HR maintenance](hr-maintenance.md) | `hr_maintenance` extensions: equipment assign fields, assigned compute and search, owner methods and handlers, track-log subtype; request employee default, owner, subscriptions and message_new; employee equipment count; departure equipment cleanup plan; the update wizard activity filter is out of scope |
| [HR skills e-learning bridge](hr-skills-slides.md) | `hr_skills_slides` extensions: employee courses completion text and courses URL action with the public delegation; resume-line course duration, channel name onchange, channel clearing and elearning color; completion hook resume-line plan; completed/subscribed/left course chatter messages, member plans and the partner employee selection |
| [HR timesheet attendance](hr-timesheet-attendance.md) | `hr_timesheet_attendance`: the attendance report menu blacklist for users without the timesheet group; the report SQL view is out of scope |
| [Event registration and questions](event-registration.md) | `event.registration` partner sync, dates, seat/entry counts, checks, scan status and attendance plans; `event.question` computes, checks and window actions; registration and question answer display and checks |
| [Survey user input, invites and mail](survey.md) | `survey.user_input` scoring, time limits, attempts, line display/scoring/checks/domains, answer saving branches, statistics and conditional/post-submit flow; `survey.invite` recipient checks, existing-answer warnings, subject, answer reuse and mail values; the email address helpers; `survey_mail.py` and `survey_mail_registration.py` absence |
| [Digest core](digest.md) | `digest.digest` selections, defaults, subscription computes and decisions, available KPI fields, KPI company parameters, next run dates, timeframe windows, preference paragraphs, margin and currency display, KPI discovery/settings/icons/ordering/domain/read-group/value resolution; `digest.tip` defaults, order and tip search domain; `res.config.settings` digest parameters; `res.users` default-digest subscription plan |
| [UTM](utm.md) | Name uniqueness, find-or-create, tracking fields and defaults, protected references and unlink checks, source display name, tag color and the UTM cookie dispatch plan |
| [Stock SMS](stock-sms.md) | `stock_sms` delivery bridge: the pre-validation SMS warning decision and warning picking selection, the delivery confirmation SMS plan (company template, partner, no queue), and the company/settings template fields; the confirm wizard, hooks, data and views are out of scope |
| [Sale SMS](sale-sms.md) | `sale_sms` at the pin: no Python model code, only manifest and access rules; nothing to port, the access rules stay with the authorization layer |
| [Project SMS](project-sms.md) | `project_sms` stage bridge: project and task stage-change SMS plans (partner, stage template, template-task skip) and the `stage_id` write trigger; stage template fields, views and migration are out of scope |
| [Sale stock bridges](sale-stock.md) | `sale_stock` pure bridges: sale order delivery status, effective and delivery dates, late availability compute/search, expected date selection, warehouse compute and check, shipping-partner warning, portal return window, invoice delivery date; sale line warehouse from routes, quantity to deliver, forecast, MTO, delivered quantity, invoice status, product updatable, customer lead, procurement dates and quantity, outgoing/incoming move classification, returnable line; stock move origin company and order partner, packaging UoM, picking description, sale line creation values, merge fields, procurement sale values, sale line reassignment plan, return data; picking sale and move type, custom move fields, lot on invoice, return reason and return defaults; account move delivery date, protected delivery date, COGS move selection, reinvoice candidate; product template reinvoice policy and service type; security lead onchange; default warehouse |
| [Sale Gelato stock bridge](sale_gelato_stock.md) | `sale_gelato_stock` bridge: route gelato orders through warehouse delivery and force Gelato send for stock-validated gelato orders; ORM side effects unported |
| [Purchase stock](purchase-stock.md) | `purchase_stock` pure ports: PO arrival date, shipped and receipt status, promised dates, dashboard OTD, destination locations, move sequences; PO line received quantities, move preparation, price unit, procurement quantity, picking choice, merge candidate, bill balance, week grouping; stock move description, order synch, return chain, bill and quotation valuation; picking arrival/delay/returns; warehouse buy route and orderpoint vendor behavior; stock rule buy routing, lead days, supplier criteria, procurement merging, PO preparation and date grouping; product suggestions, demand and supplier helpers; partner on-time rate; replenish mixin vendor flag; COGS move ids |
| [Purchase repair bridge](purchase-repair.md) | \`purchase_repair\` pure bridge: purchase order / repair ids+counts and action payloads; ORM graph traversal and views unported |
| [MRP account](mrp-account.md) | `mrp_account` pure valuation and analytic bridges: production show-valuation, extra cost, finish-date guard, finished/byproduct price and labour posting plan; workcenter analytic accounts and workorder analytic entries; stock move production value, finished revalue plan and kit price units; product production account, BoM cost price, BoM cost template selection and kit valuation split; kit invoiced quantity; analytic account counts; company production cost default |
| [Project stock bridge](project-stock.md) | `project_stock` extensions: the project picking actions (domain, context, view mode, action values) and the `stock.picking` project link domain |
| [Project account bridge](project-account.md) | `project_account` extension: the analytic items action (analytic account domain and merged context) |
| [Project sale expense](project_sale_expense.md) | `project_sale_expense` pure behavior: expense billable types, category selection and report, invoice-type and cost decisions, sale-order mapping merge, analytic line category, expense/project analytic distribution merge and move distribution plan |
| [Project MRP sale bridge](project_mrp_sale.md) | `project_mrp_sale` analytic billable-type bridge: adds manufacturing-order billable type and classifies manufacturing cost lines; ORM/translation wiring unported |
| [Sale project margin](sale_project_margin.md) | \`sale_project_margin\` pure bridge: estimated cost/margin totals and forecast-margin action payload/domain; ORM fetch/views/report wiring unported |
| [Product expiry](product-expiry.md) | `product_expiry` stock-side bridges: lot expiration, expiry alert, date computes and the alert activity plan; template tracking write and quantity context; settings and group onchanges; move-line and move expiration values, date-format guessing and reservation context; picking expiry confirmation; quant GS1 barcode, FEFO order, fresh availability and view context; scheduler plan |
| [Sale stock product expiry](sale_stock_product_expiry.md) | \`sale_stock_product_expiry\` bridge: fresh quantity forecast context for expirable products and extra invoiced-lot expiration dates; ORM/UI wiring unported |
| [Stock fleet](stock-fleet.md) | `stock_fleet` extensions: vehicle model category display name with capacities; batch end date, vehicle category/driver, dock compute, capacity percentages, zip ordering, dock destination plan and merged values; picking-type dock clear, picking zip search, batch write plan, location reset selection and CMR autoprint plan; warehouse picking-type update values |
| [Stock maintenance](stock-maintenance.md) | `stock_maintenance` extensions: equipment serial matching and matched-serial action; stock location equipment counts and equipment action domain |
| [Sale CRM bridge](sale-crm.md) | `sale_crm` extensions: lead sale data and the quotation/order state domains, opportunity quotation context and action, expected revenue update and merge order commands; team dashboard button and primary channel action; sale order confirmation context filter |
| [Sale purchase bridge](sale-purchase.md) | `sale_purchase` extensions: subcontracting service tracking on product templates, generated purchase order and line values (dates, quantities, price and taxes, origin), purchase/sale order counts and view actions, and cancellation activity grouping and filters |
| [Purchase alternative sale bridge](purchase_alternative_sale.md) | `purchase_alternative_sale` bridge: keeps `sale_line_id` on alternative RFQ lines created from a sale-generated PO; base `purchase_alternative` wizard is not ported |
| [Sale management](sale-management.md) | `sale_management` quotation templates: template computes, checks and visibility, template line computes, section layout, labels and order line values, sale order template computes, onchange plans and template create values, and the All Sales digest KPI |
| [Event sale](event-sale.md) | `event_sale` pure behavior: event sale price totals and linked orders action; registration sale status and state, sale order line synchronization, summary and registration ids; ticket description; product template event tracking; sale order line event/ticket/slot computes, ticket validation, UoM readonly, registration initialization, display name, multiline description and display price; sale order attendee count, partner sync, confirmation check, attendee domain and catalog domain |
| [Account EDI](account-edi.md) | `account_edi` pure behavior: EDI document content and job batching, post/cancel result postprocessing, mailing attachment selection, format defaults and error formatting, journal format selections and the deactivation guard, move EDI state/error/button computes and post/cancel/draft/retry plans, attachment unlink guard and the invoice-report embedding predicate |
| [Account EDI UBL/CII](account-edi-ubl-cii.md) | `account_edi_ubl_cii` pure behavior: float formatting, VAT comparison, tax category and exemption reasons, UBL/CII grouping keys and special-line extraction, document type/shape decisions, import file identification, export filenames and Peppol customization ids, party/address node values, line amount helpers, import line helpers and document sign, partner routing identifiers, format suggestions and UN/ECE codes |
| [Account QR code EMV](account-qr-code-emv.md) | `account_qr_code_emv`: EMVCo field serialization, CRC-16, currency codes, payload assembly and QR error checks |
| [Account QR code SEPA](account-qr-code-sepa.md) | `account_qr_code_sepa`: SEPA Credit Transfer QR values, barcode params, error messages and the structured reference validators |
| [Account check printing](account-check-printing.md) | `account_check_printing`: check number, label, sequence, layout, print plan and stub page decisions and values |
| [Account debit note](account-debit-note.md) | `account_debit_note`: wizard validation, move type and journal type, copy defaults, action shape and journal/move sequence decisions |
| [Account tax Python](account-tax-python.md) | `account_tax_python` account.tax formula layer: field predicate, decoded info, product/UoM field collection, evaluation context guards and the fixed-amount dispatch; the AST engine is `pkg-tax`'s formula entry |
| [Account update tax tags](account-update-tax-tags.md) | `account_update_tax_tags` wizard decisions: date_from and lock-date warning, shared child-tax refusal and the base-line repartition document type the tag-update SQL selects |
| [Auth signup](auth-signup.md) | `auth_signup` pure behavior: signup/reset token generation, expiration defaults, payload validity; invitation scope and auth config; signup values and template checks; form context/validation and page gates; reset-password target, access, template and message decisions; user state, web-create-users plan and reminder values |
| [Product margin](product-margin.md) | `product_margin` computes: context defaults, invoice-state filters, the per-product margin values (averages, quantities, turnover, cost, gaps, margins and rates) and the special sum aggregates |
| [Product email template](product-email-template.md) | `product_email_template` invoice email plan: customer invoices only, one post per invoice line with a product template, sudo as superuser, and the mail layout/subtype xmlids |
| [Product matrix](product-matrix.md) | `product_matrix` template values: combination count and the too-many-combinations warning, grid header cells, and the matrix header/rows from attribute lines |
| [Base import](base-import.md) | Import mapping suggestions (exact and fuzzy header matching, hierarchy paths, deduplication), header type heuristics, date/time pattern detection, preview planning, import data conversion (translated fields, empty rows, skip), date/float parsing with separator inference and currency stripping, multi-mapping concatenation, fallback values, CSV separator/quoting decisions, reference resolution for relational fields and the value converters (boolean, integer, float, date, datetime, selection, JSON, many2one, many2many) |
| [Delivery](delivery.md) | `delivery` pure behavior: carrier address/tag/weight/volume matching and availability, price rules, margins, rate pipeline, display and cost computes, onchanges and write reset; price-rule name and unit computes; zip prefix normalization; sale order delivery lines, weights, wizard actions and line values; sale line quantity, accrual, invalid-weight and unlink decisions; choose-carrier and delivery-note wizard decisions; Cash on Delivery provider and transaction decisions; module action, frontend translation and delivery category guard |
| [Gamification](gamification.md) | `gamification` pure behavior: badge grant rules, owners and monthly stats; karma gain, tracking values, latest-karma compute and gain rankings; karma rank thresholds and the per-user/bulk rank plans; challenge periods, report dates, state effects, cron transitions, user domain plans, goal generation, ranking serialization, top-N users and reward plans; goal completeness, color, write values and guards; goal definition checks; action and context builders |
| [Base automation](base-automation.md) | `base_automation` trigger tables and hook decisions, trigger-dependent computes and domains, pre/post filter decisions, watched-field change detection, process de-duplication and order, time-based scheduling values and search windows, validation checks and the `ir.actions.server` extensions |
| [Event product](event-product.md) | `event_product` bridge: ticket price/description/price-reduce computes and the ticket field whitelist; sale availability with the product active check; tax-included ticket and additional-product totals; registration sale status; the ticket-product service-tracking constraint and service-tracking blacklist |
| [Data recycle](data-recycle.md) | `data_recycle` rule domain and search plan, recycle record planning and batch sizes, notification schedule and recipient selection, model and record pure computes, constraint, onchange and action context |
| [CRM sale project bridge](crm-sale-project.md) | `crm_sale_project` extensions: the lead project/task counters and project-creation context, the project lead defaults, template whitelist and lead action, the sale order project reinvoice link, and the project template wizard customer action and creation plans |
| [Fleet maintenance bridge](fleet-maintenance.md) | `fleet_maintenance` extensions: `fleet.vehicle` equipment count; `maintenance.equipment` vehicle assign-to default, assign fields, owner, assignment handler, is-assigned and search domain |
| [Contacts](contacts.md) | `contacts` pure behavior: the `res.partner` backend root menu append, the `res.users` activity-group contacts icon override, and the hierarchy card color/type icon expressions; views, action, menus, demo data, translations, assets and UI tests are out of scope |
| [Event CRM](event-crm.md) | `event_crm` pure behavior: lead rule defaults, sales team onchange and registration filtering; registration contact, description, tracked values, grouping and lead values; the create/confirm/done generation flow and order grouping; the `event.lead.request` batching; event and registration lead window actions and counts; the generation request decision and notifications; the question answer rule context; lead merge fields and registration dependencies |
| [Calendar SMS](calendar-sms.md) | `calendar_sms` extensions: the SMS alarm type and template compute, the event SMS reminder recipients and fallback body, the Send SMS composer action, trigger alarm types, and the alarm-manager dispatch plan |
| [Event SMS](event-sms.md) | `event.mail` and `event.type.mail` SMS notification type and template model; event-based SMS composer plan; `event.mail.registration` SMS grouping, send plan and marking; `sms.template` event-filtered search and unlink cleanup |
| [Event booths](event-booth.md) | `event_booth` pure behavior: booth contact computes, availability compute and search domain, state and category defaults; the event booth synchronization plan from the event type, grouped booth counts and the booth/category computes; the type-booth default category and copied-field whitelist |
| [CRM SMS](crm-sms.md) | crm_sms bridge: the SMS composer contexts for crm.lead (mass send from list/kanban, comment on one lead) and the SMS template sale-manager record-rule domain; no Python model code at the pin, the shipped phone test belongs to crm/phone_validation |
| [Base setup](base-setup.md) | `res.config.settings` company information text, root-company flag and window actions; `res.users` web-create plan and deactivated-user domain; `ir.http` show_effect session flag; `kpi.provider` base summary and KPI provider hook parsing, version guard, summary collection and credential limit |
| [Board](board.md) | Dashboard arch parsing and serialization, action grouping, layout and action mutations, add-to-board context and menu visibility, board action view props, add-to-dashboard arch insertion |
| [HR calendar](hr-calendar.md) | `hr_calendar` extensions: attendee schedules and business hours/days (interval clamping, FullCalendar entries, unusual days), event availability intervals, work locations and the homework location wizard reads |
| [Base geolocalize](base-geolocalize.md) | Partner geocoding: address query normalization, provider selection, Nominatim/Google request builders and response parsing, reverse-geocoding localisation merge, partner geolocalization flags, write plans and cron progress |
| [CRM IAP lead enrichment](crm-iap-enrich.md) | `crm_iap_enrich`: enrich button compute, cron cutoff and search domain, lead enrichment classification and request plan, response-to-lead values and lookups, merge flag, auto/manual cron decisions, generic mail providers |
| [Auth OAuth](auth-oauth.md) | `auth_oauth` pure behavior: provider defaults, required fields and ordering; forced-init client id; signin URI and Google settings values/write; auth link and state generation/parsing; Python-compatible URL encoding and state JSON; enabled provider filter; userinfo error/merge/subject normalization; RPC request shape and WWW-Authenticate response decisions; signup values and signin plan; access token credential check and auth result; token visibility/removal guards and session token fields; login redirect, error messages/fallbacks, signup timezone and post-login URL adjustment |
| [Auth TOTP](auth-totp.md) | `auth_totp` pure behavior: HOTP/TOTP primitives and matching window, secret generation/normalization, 2FA credential checks and reuse guard, enable/disable decisions and notification actions, rate-limit thresholds, trusted-device age/credential/cookie/name decisions, otpauth key URIs and the totp-enabled search decision |
| [Auth password policy](auth-password-policy.md) | `auth_password_policy` pure behavior: policy limits and summary text, per-policy scoring (length, word runs, character classes), recommended policies and the combined meter score, strength bands and meter title, the installed minimum-length default and settings clamp, and the password-check failure messages and error |
| [Auth timeout](auth-timeout.md) | auth_timeout pure behavior: timeout delay/unit display and onchange defaults, group timeout computation, user inactivity timeout, trusted TOTP device age, session expiry/logout decisions, inactivity plans and session-info metadata |
| [Auth LDAP](auth-ldap.md) | `auth_ldap` pure behavior: LDAP URI and connection options, filter formatting and entry selection, authentication and identity-check decisions, attribute mapping and user creation plans, password-change permissions and modify payloads, connection-test notifications, and the `res.users` login/credential/password fallbacks |
| [Auth passkey](auth-passkey.md) | `auth_passkey` pure behavior: WebAuthn credential/options parsing and verification decisions, sign-count and user-handle checks, registration validation and encodings, session challenge, allowed origins, Android app-link hashes, auth-method defaults, passkey login/identity-check decisions and action dictionaries |
| [Google reCAPTCHA](google-recaptcha.md) | `google_recaptcha` pure behavior: config parameter keys and defaults, session public-key decision, siteverify payload and response classification (score, action, error codes, malformed responses), request token pop and result-to-exception mapping, and the frontend script URL, token result and form-submit plan |
| [Google account](google-account.md) | Google OAuth authorize URI, client id/secret parameter keys, request host/method/secret-redaction/response/date decisions, token-response parsing and OAuth callback state/redirect URL helpers |
| [Google address autocomplete](google-address-autocomplete.md) | `google_address_autocomplete`: Google Places field mapping and address translation, house-number guessing, search/details request parameters and response normalization, the partner field update plan and the Places session token lifecycle |
| [Google Calendar sync](google-calendar.md) | `google_calendar` pure behavior: Google event/calendar value semantics, event Odoo and Google value builders, attendee and reminder command plans, synchronization domains and last-updated-wins decisions, recurrence google ids and RRULE transforms, calendar list access roles and import values, user/settings sync status, token validity and the sync-data status |
| [Cloud storage](cloud-storage.md) | `cloud_storage` pure behavior: settings save plan and provider configuration selection, attachment blob names, expiry and HTTP stream plans, cloud post-create values, remote-to-local migration, unsupported attachment models, session payload and recording feature, web-client cloud text and upload decisions |
| [Google Gmail](google-gmail.md) | Gmail OAuth authorize URI and state, token refresh threshold and XOAUTH2 SASL strings, mail/fetchmail server Gmail onchanges and constraints, res.users setup values, OAuth callback state/CSRF/redirect/email-check/token-storage decisions and IAP error messages |
| [HR Calendar Google](hr-calendar-google.md) | `hr_calendar_google` bridge: Google working-location parsing and grouping, the `hr.work.location` create and employee weekday plan, and the current-week search window and parameters |
| [Portal](portal.md) | `portal.mixin` access URL/token plans and access action; mail-thread token signing/validation, portal partner and recipient groups; `res.partner`/`res.country` address field and mandatory-field decisions; portal and share wizard email states, guards and partner splits; `mail.message` portal formatting helpers; frontend session/QWeb/API-key/portal-entry helpers; the pager |
| [Payment engine](payment.md) | Provider, payment method and transaction availability and report reasons; transaction state machine, processing, reference and amount validation; access tokens, signatures, sensitive-data masking and idempotency keys; token display names; capture wizard amounts and distribution; payment link building; res.company/country/config-settings/partner computes; ir.http and ir.websocket channel decisions; ISO currency and country tables |
| [Loyalty](loyalty.md) | `loyalty` pure behavior: program type defaults, computes and checks; reward descriptions, product domains and values; rule code/mode and product domains; card code/points/format/search/milestone decisions; point history arithmetic, award drawing, debt settlement and movement lines; generate and balance wizards; partner merge plan; product/pricelist archive guards and active card counts |
| [Point of Sale](point-of-sale.md) | `point_of_sale` pure backend behavior: order-line amounts, discounts, margins and onchange values; order tax totals, prices, paid checks and invoicing flags; order naming; refund values and plans; payment checks and aggregation; session, config and payment-method decisions; receipt/ticket values; POS category, preset and product master data |
| [Web tour](web-tour.md) | `web_tour` pure behavior: tour and step JSON, sharing URL and exported JS file, tour search domains and user availability, the step active filter and run-command parsing, interactive action expansion, tour config/start/resume/validation decisions, macro step sequencing and failure report, and the localStorage tour and recorder states |
| [Cloud storage Google](cloud-storage-google.md) | `cloud_storage_google` pure behavior: Google URL parse and generation, V4 signed URL canonicalization and signing, credential cache decision, settings key encoding, provider configuration, bucket setup and CORS decisions, uninstall plans |
| [Cloud storage Azure](cloud-storage-azure.md) | `cloud_storage_azure` pure behavior: Azure blob URL parse/validation and generation, SAS token signing and query assembly, user delegation key cache and invalidation, auth request descriptors and response classification, provider configuration and setup checks, uninstall guard, cleanup script helpers |
| [Account EDI proxy client](account-edi-proxy-client.md) | `account_edi_proxy_client` pure behavior: signed request payloads and HMAC token signatures, auth config and header plan, JSON-RPC request envelope and demo guard, response error classification and `proxy_error` decisions, IAP registration params and values, server urls and EDI modes, renewed-token read, and the neutralize decision; HTTP transport, ORM writes, cryptography and views are out of scope |
| [Base import module](base-import-module.md) | `base_import_module` archive validation, manifest parsing decisions, dependency checks, import modes, asset and attachment xmlids, cloc exclusions, imported-module registry and webclient translation helpers |
| [Account Peppol](account-peppol.md) | `account_peppol` pure behavior: participant checks, Peppol error classification and rendering, company/journal/partner selections, registration wizard values and validations, move states and business responses, EDI proxy message plans, sending and import decisions |
| [Certificate](certificate.md) | `certificate.certificate` and `certificate.key` pure behavior: content format detection (DER/PEM/PKCS12 seam), PEM bundle ordering by private key, leaf fields (subject, serial, validity), SKI/AKI chain filtering, issuer selection, missing-CA planning, validity compute and search domain, key/certificate constraints, byte getters, signing guards, key parsing/normalization, sign/verify/decrypt and key generation |
| [Event booth sale](event-booth-sale.md) | `event_booth_sale` extensions: booth multiline description and unlink guard, registration contact computes, confirmation values and pending-registration cancellation, category price/image computes and product check, product service-tracking checks and onchanges, sale order booth count, confirmation check and domains, sale line pending-booth compute/inverse/search/check/onchanges, booth update plan and display price, type booth whitelist and configurator wizard |
| [Event CRM Sale](event-crm-sale.md) | `event_crm_sale` bridge: the `event.registration._get_lead_grouping` override that groups registrations by sale order per rule, keeps the base event/create-date groups for the others, and matches the existing leads whose registrations target the group's sale order |
| [Mail tracking](mail-tracking.md) | mail.tracking.value access filters, mail.message tracking copy/create plans and empty filter, mail.thread tracking field names and render parameters, ir.model.fields unlink tracking plan, composer source propagation |
| [Partnership](partnership.md) | `partnership` membership behavior: partner-grade defaults, partner/pricelist counts and labels, grade-pricelist write decision, service-tracking selection and saleable types, sale order assigned-grade compute and uniqueness constraint, partnership assignment plan, and settings menu rename |
| [POS self-order event](pos-self-order-event.md) | pos_self_order_event: event questions, seat/quantity selection, event product/cart/confirmation decisions, registration helpers and controller checks |
| [Website partnership](website-partnership.md) | website_partnership: partner grade listing/detail decisions, members list and pager, grade metadata and access fields |
| [Website sale Gelato](website_sale_gelato.md) | \`website_sale_gelato\` pure decisions: cart mixed Gelato guard/warning, publish/print-image removal guards and delivery-address limit bridge; QWeb/controller/ORM runtime unported |
| [Website mass mailing event](website-mass-mailing-event.md) | \`website_mass_mailing_event\` pure snapshot decisions: field/model/fragment mapping, cover URL fallback, address formatting, register URL and snippet metadata; ORM/QWeb/runtime unported |
| [Website mass mailing](website-mass-mailing.md) | `website_mass_mailing` pure decisions: subscriber/opt-out/private-list plans and website-form list-id/self-subscribe guards; HTTP/ORM/recaptcha runtime unported |
| [Account payment custom](account-payment-custom.md) | Odoo 20 `account_payment_custom` is the bridge between `payment_custom` and `account_payment`. Its Python is small: `models/account_bank_statement_line.py` (61 lines, the wire tran |
| [Account payment interco](account-payment-interco.md) | Odoo 20 `account_payment_interco` reconciles intercompany payments with their invoices when the invoice is posted. Its Python side is `models/account_move.py` (138 lines), `models/ |
| [Account test](account_test.md) | Odoo 20 `account_test` adds manual accounting consistency checks (Reporting > Accounting > Accounting Tests). It stores `accounting.assert.test` definitions (name, description, act |
| [API documentation (`api_doc`)](api-doc.md) | Odoo 20 `api_doc` is a hidden, auto-installed addon that serves a single-page API documentation client at `/doc`: JSON reflection endpoints for the model index and one model's fiel |
| [Passkeys portal (auth_passkey_portal)](auth-passkey-portal.md) | Odoo 20 `auth_passkey_portal` is a small bridge addon: it adds passkey management to the portal security page through two public interactions. At the pin it has no Python model, co |
| [Password policy portal](auth-password-policy-portal.md) | Odoo 20 `auth_password_policy_portal` is a small auto-install bridge between `auth_password_policy` and `portal`. It adds the configured minimum password length to the customer por |
| [Password policy signup](auth-password-policy-signup.md) | Odoo 20 `auth_password_policy_signup` is a small auto-installed bridge: it puts the `auth_password_policy.minlength` system parameter into the signup config, adds `auth_password_po |
| [Auth TOTP mail](auth-totp-mail.md) | Odoo 20 `auth_totp_mail` is the auto-installed bridge that adds a mail-based second factor on top of `auth_totp`: it invites users to enable 2FA, mails a one-hour code when a login |
| [auth_totp_portal](auth-totp-portal.md) | Odoo 20 `auth_totp_portal` is a hidden auto-install addon of `portal` and `auth_totp`: it sends non-internal users to the portal security page, embeds the TOTP wizard in the portal |
| [Barcode GS1 nomenclature](barcodes-gs1-nomenclature.md) | Odoo 20 `barcodes_gs1_nomenclature` extends `barcodes` with GS1-128 nomenclature support: GS1 date conversion, extended barcode decomposition, FNC1 separator handling, EPC (SGTIN/S |
| [Base install request](base-install-request.md) | Odoo 20 `base_install_request` lets a user outside the Settings group ask a Settings user to install an app, and lets that user review the app and its dependencies before installin |
| [Base report paper muncher](base-report-paper-muncher.md) | Odoo 20 `base_report_paper_muncher` is a hidden tools addon that renders reports with the in-house [Paper Muncher](https://odoo.github.io/paper-muncher/) engine. It extends `ir.act |
| [Report engine: wkhtmltopdf/wkhtmltoimage](base-report-wkhtmltox.md) | Odoo 20 `base_report_wkhtmltox` implements the wkhtmltopdf and wkhtmltoimage rendering engine for reports. This slice adds the pure behavior in `packages/addon-base-report-wkhtmlto |
| [Sparse fields](base-sparse-field.md) | Odoo 20 `base_sparse_field` makes a field "sparse": its value lives in a shared `Serialized` field instead of its own column, which circumvents PostgreSQL's column limit for tables |
| [Cloud storage migration](cloud-storage-migration.md) | Odoo 20 `cloud_storage_migration` extends `ir.attachment` and `res.config.settings` to migrate locally stored attachment binaries to a cloud storage provider, and adds a SQL-view r |
| [CRM IAP lead mining](crm-iap-mine.md) | Odoo 20 `crm_iap_mine` ("Lead Generation", version 1.2) depends on `iap_crm` and `iap_mail`. Its Python side is seven model files, 511 lines in the pinned checkout: `crm_iap_lead_m |
| [CRM Livechat](crm-livechat.md) | Odoo 20 `crm_livechat` ("CRM Livechat") bridges `crm` and `im_livechat`: a chatbot step can create a lead, the `/lead` livechat command creates a lead linked to the discuss channel |
| [CRM mail plugin](crm-mail-plugin.md) | Odoo 20 `crm_mail_plugin` is the auto-installed bridge between `crm` and `mail_plugin`. It extends `mail_plugin`'s `MailPluginController` so the mail plugin addin can search leads, |
| [CRM Gamification behavior](gamification-sale-crm.md) | Pure `gamification_sale_crm` behavior lives in `packages/addon-gamification-sale-crm/lib/` and is exported from `@odoo/addon-gamification-sale-crm`. The functions take plain values |
| [HR gamification](hr-gamification.md) | Odoo 20 `hr_gamification` extends `gamification` and `hr` so badges are granted to employees: it adds an employee to `gamification.badge.user`, an employee column to the badge wiza |
| [HR recruitment survey](hr-recruitment-survey.md) | Odoo 20 `hr_recruitment_survey` (Hr Recruitment Interview Forms) extends `hr.applicant`, `hr.job`, `survey.survey`, `survey.user_input` and the `survey.invite` wizard with intervie |
| [HR skills event](hr-skills-event.md) | Odoo 20 `hr_skills_event` ("Skills Events", hidden, auto-install; depends on `hr_skills` and `event`) links training events to employee resume lines: it registers the current emplo |
| [HR skills survey certification](hr-skills-survey.md) | Odoo 20 `hr_skills_survey` ("Skills Certification", depends on `hr_skills` and `survey`) turns a passed certification survey into an employee resume line: it extends `hr.resume.lin |
| [HR livechat bridge](hr_livechat.md) | Odoo 20 `hr_livechat` is a small bridge between HR and Livechat. It depends on `hr` and `im_livechat` and is `auto_install = True` (it installs when both are installed). The addon  |
| [HTML editor](html-editor.md) | Odoo 20 `html_editor` is the WYSIWYG editor: a Python addon with history, QWeb field converters, attachment/media helpers, an svg shape controller and collaboration channels, plus  |
| [HTTP Routing](http-routing.md) | Odoo 20 `http_routing` (Web Routing) is the small bridge addon that upgrades `ir.http` with slugged URLs, language-prefixed URLs, the multilingual `_match` flow, frontend error pag |
| [IAP CRM](iap-crm.md) | Odoo 20 `iap_crm` is the auto-installed bridge between `iap_mail` and `crm` (`__manifest__.py:8-13`). The whole Python side is `models/crm_lead.py`, 13 lines: it adds the `reveal_i |
| [Live chat (im_livechat)](im_livechat.md) | Odoo 20 `im_livechat` provides live chat channels, chatbot scripts/steps, visitor sessions, operator assignment, ratings, transcripts, digest KPIs and the public/embed frontend. Th |
| [IoT drivers](iot_drivers.md) | Odoo 20 `iot_drivers` is the IoT Box hardware proxy runtime: it discovers devices (USB/serial/printer/display), runs driver threads, exposes HTTP/ longpolling controllers, maintain |
| [IoT WebSerial](iot_webserial.md) | Odoo 20 `iot_webserial` adds browser-side Web Serial device support (no IoT box): a generic `WebSerialDevice` wrapper and a `WebSerialScale` protocol implementation, plus a `Connec |
| [Account EDI UBL/CII tests](l10n-account-edi-ubl-cii-tests.md) | Odoo 20 `l10n_account_edi_ubl_cii_tests` has no models and no data: it is a test addon whose manifest only depends on `account_edi_ubl_cii` and six localizations. It contains `test |
| [Withholding tax POS localization behavior](l10n-account-withholding-tax-pos.md) | `packages/addon-l10n-account-withholding-tax-pos` ports the pure part of Odoo 20's `l10n_account_withholding_tax_pos`. The addon depends on `l10n_account_withholding_tax` and `poin |
| [Withholding tax localization behavior](l10n-account-withholding-tax.md) | `packages/addon-l10n-account-withholding-tax` ports the pure behavior of Odoo 20's `l10n_account_withholding_tax` addon: the withholding tax configuration, the withholding line seq |
| [United Arab Emirates point of sale localization behavior](l10n-ae-pos.md) | `packages/addon-l10n-ae-pos` ports the pure, database-free behavior of Odoo 20's `l10n_ae_pos` addon: the AE company predicate, the `code_ae` receipt condition and the receipt head |
| [United Arab Emirates UBL PINT behavior](l10n-ae-ubl-pint.md) | `packages/addon-l10n-ae-ubl-pint` ports the pure part of Odoo 20's `l10n_ae_ubl_pint`, the United Arab Emirates specialization of the Peppol PINT billing builder (`account.edi.ubl_ |
| [United Arab Emirates localization behavior](l10n-ae.md) | `packages/addon-l10n-ae` ports the pure, database-free behavior of Odoo 20's `l10n_ae` addon: the chart-template defaults and emirate selection from `models/template_ae.py`, the in |
| [Australia & New Zealand UBL PINT behavior](l10n-anz-ubl-pint.md) | `packages/addon-l10n-anz-ubl-pint` ports the pure part of Odoo 20's `l10n_anz_ubl_pint`, the Australia & New Zealand specialization of the Peppol PINT billing builder (`account.edi |
| [Argentina Point of Sale localization behavior](l10n-ar-pos.md) | `packages/addon-l10n-ar-pos` ports the pure behavior of Odoo 20's `l10n_ar_pos` addon (Odoo 20 @ 67611077d3ee): the POS field and model mapping, the anonymous final consumer (`l10n |
| [Argentina stock localization behavior](l10n-ar-stock.md) | `packages/addon-l10n-ar-stock` ports the pure behavior of Odoo 20's `l10n_ar_stock` addon: the delivery guide flags on transfers, the creation and sending validations, the Argentin |
| [Argentinean eCommerce (l10n_ar_website_sale) behavior](l10n-ar-website-sale.md) | `packages/addon-l10n-ar-website-sale` ports the pure part of Odoo 20's `l10n_ar_website_sale` addon and the tax helpers its `product.template` overrides reach through `website_sale |
| [Argentina withholding localization behavior](l10n-ar-withholding.md) | `packages/addon-l10n-ar-withholding` ports the pure behavior of Odoo 20's `l10n_ar_withholding` addon: the withholding tax computation of the earnings and IIBB regimes, the earning |
| [Argentina localization behavior](l10n-ar.md) | `packages/addon-l10n-ar` ports the pure behavior of Odoo 20's `l10n_ar` addon (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-ar/index.ts`; every implement |
| [Austria localization behavior](l10n-at.md) | `packages/addon-l10n-at` ports the pure behavior of Odoo 20's `l10n_at` addon (version 3.2.1). The public entry point is `packages/addon-l10n-at/index.ts`; everything under `lib/`  |
| [Australia localization behavior](l10n-au.md) | `packages/addon-l10n-au` ports the pure, DB-free behavior of Odoo 20's `l10n_au` addon. The public entry point is `packages/addon-l10n-au/index.ts`; everything under `lib/` is priv |
| [Bangladesh localization behavior](l10n-bd.md) | `packages/addon-l10n-bd` ports the pure part of Odoo 20's `l10n_bd`. The public entry point is `packages/addon-l10n-bd/index.ts`; the bundle data, template mappings, demo data and  |
| [Belgian POS restaurant localization behavior](l10n-be-pos-restaurant.md) | `packages/addon-l10n-be-pos-restaurant` ports the pure part of Odoo 20's `l10n_be_pos_restaurant`, whose Python is two small model extensions: `pos.config` (`_create_takeaway_fisca |
| [Belgium POS sale localization behavior](l10n-be-pos-sale.md) | `packages/addon-l10n-be-pos-sale` ports the pure part of Odoo 20's `l10n_be_pos_sale`, the link module between `pos_sale` and `l10n_be`. Its whole behavior is one `pos.config` data |
| [Belgium POS localization behavior](l10n-be-pos.md) | `packages/addon-l10n-be-pos` ports the pure part of Odoo 20's `l10n_be_pos`, whose only Python is the `pos.config.create` override. The public entry point is `packages/addon-l10n-b |
| [Belgium localization behavior](l10n-be.md) | `packages/addon-l10n-be` ports the pure, DB-free behavior of Odoo 20's `l10n_be` addon (pinned at `odoo-old/addons/l10n_be`, commit 67611077d3ee). The public entry point is `packag |
| [Burkina Faso localization behavior](l10n-bf.md) | `packages/addon-l10n-bf` ports the pure, DB-free part of Odoo 20's `l10n_bf` addon. The public entry point is `packages/addon-l10n-bf/index.ts`; the bundle, chart-template defaults |
| [Bulgaria localization ledger behavior](l10n-bg-ledger.md) | `packages/addon-l10n-bg-ledger` ports the pure behavior of Odoo 20's `l10n_bg_ledger` addon. The addon only extends `account.journal` and `account.move` with Bulgarian VAT document |
| [Bulgaria localization behavior](l10n-bg.md) | `packages/addon-l10n-bg` ports the pure behavior of Odoo 20's `l10n_bg` addon (`odoo-old/addons/l10n_bg`). The public entry point is `packages/addon-l10n-bg/index.ts`; the data sur |
| [Bahrain POS localization behavior](l10n-bh-pos.md) | `packages/addon-l10n-bh-pos` ports the pure behavior of Odoo 20's `l10n_bh_pos` at `odoo-old` commit 67611077d3ee. The addon is a small POS bridge that depends on `l10n_gcc_pos` an |
| [Bahrain localization behavior](l10n-bh.md) | `packages/addon-l10n-bh` ports the pure, DB-free part of Odoo 20's `l10n_bh` addon. The public entry point is `packages/addon-l10n-bh/index.ts`; the bundle, chart-template defaults |
| [Benin localization behavior](l10n-bj.md) | `packages/addon-l10n-bj` ports the pure, DB-free part of Odoo 20's `l10n_bj` addon. The public entry point is `packages/addon-l10n-bj/index.ts`; the bundle, chart-template defaults |
| [Bolivia localization behavior](l10n-bo.md) | `packages/addon-l10n-bo` ports the pure part of Odoo 20's `l10n_bo` addon. The public entry point is `packages/addon-l10n-bo/index.ts`; `lib/` stays private. The package carries th |
| [Brazil sale localization behavior](l10n-br-sales.md) | `packages/addon-l10n-br-sales` ports the pure behavior of Odoo 20's `l10n_br_sales` addon. The addon only overrides two `sale.order` methods that choose Brazil-specific QWeb templa |
| [Brazil website sale](l10n-br-website-sale.md) | `packages/addon-l10n-br-website-sale` ports the pure part of Odoo 20's `l10n_br_website_sale`. At the pinned source the addon has no Python model code: `__init__.py` imports nothin |
| [Brazil localization behavior](l10n-br.md) | `packages/addon-l10n-br` ports the pure part of Odoo 20's `l10n_br` addon (odoo-old @67611077d3ee, `addons/l10n_br`) plus the Brazilian branch of the base VAT validator (`odoo/addo |
| [Canada localization behavior](l10n-ca.md) | `packages/addon-l10n-ca` ports the pure part of Odoo 20's `l10n_ca` addon. The public entry point is `packages/addon-l10n-ca/index.ts`; every implementation module stays private un |
| [DR Congo localization behavior](l10n-cd.md) | `packages/addon-l10n-cd` ports the pure part of Odoo 20's `l10n_cd` accounting localization. The public entry point is `packages/addon-l10n-cd/index.ts`; `lib/bundle.json` and `lib |
| [Central African Republic localization behavior](l10n-cf.md) | `packages/addon-l10n-cf` ports the pure, DB-free part of Odoo 20's `l10n_cf` addon. The public entry point is `packages/addon-l10n-cf/index.ts`; the chart bundles, chart-template d |
| [Congo localization behavior](l10n-cg.md) | `packages/addon-l10n-cg` ports the pure part of Odoo 20's `l10n_cg` accounting localization. The public entry point is `packages/addon-l10n-cg/index.ts`; `lib/bundle.json` and `lib |
| [Switzerland Point of Sale localization behavior](l10n-ch-pos.md) | `packages/addon-l10n-ch-pos` ports the pure part of Odoo 20's `l10n_ch_pos` addon (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-ch-pos/index.ts`; the imp |
| [Switzerland localization behavior](l10n-ch.md) | `packages/addon-l10n-ch` ports the pure parts of Odoo 20's `l10n_ch` addon. The public entry point is `packages/addon-l10n-ch/index.ts`; the modules under `lib/` stay private. The  |
| [Ivory Coast localization behavior](l10n-ci.md) | `packages/addon-l10n-ci` ports the pure, DB-free part of Odoo 20's `l10n_ci` addon. The public entry point is `packages/addon-l10n-ci/index.ts`; the bundle, chart-template defaults |
| [Chile localization behavior](l10n-cl.md) | `packages/addon-l10n-cl` ports the pure part of Odoo 20's `l10n_cl` localization. The public entry point is `packages/addon-l10n-cl/index.ts`; implementation lives in `lib/` and is |
| [Cameroon localization behavior](l10n-cm.md) | `packages/addon-l10n-cm` ports the pure, DB-free part of Odoo 20's `l10n_cm` addon. The public entry point is `packages/addon-l10n-cm/index.ts`; the chart bundles, chart-template d |
| [Colombia Point of Sale localization behavior](l10n-co-pos.md) | `packages/addon-l10n-co-pos` ports the pure part of Odoo 20's `l10n_co_pos` addon. The public entry point is `packages/addon-l10n-co-pos/index.ts`; the modules under `lib/` stay pr |
| [Colombia localization behavior](l10n-co.md) | `packages/addon-l10n-co` ports the pure behavior of Odoo 20's `l10n_co` (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-co/index.ts`; the implementation un |
| [Costa Rica localization behavior](l10n-cr.md) | `packages/addon-l10n-cr` ports the pure, database-free behavior of Odoo 20's `l10n_cr` addon (odoo-old commit `67611077d3ee`). The public entry point is `packages/addon-l10n-cr/ind |
| [Cyprus localization behavior](l10n-cy.md) | `packages/addon-l10n-cy` ports the pure part of Odoo 20's `l10n_cy`. In the pinned source the addon is chart data plus one `AbstractModel` (`models/template_cy.py`); it adds no dat |
| [Czech localization behavior](l10n-cz.md) | Odoo 20 `l10n_cz` is a chart addon: one Python chart template, four small model extensions, one data CSV per chart concept and a 925-line VAT Return XML. `packages/addon-l10n-cz` p |
| [Germany localization behavior](l10n-de.md) | `packages/addon-l10n-de` ports the pure, database-free part of Odoo 20's `l10n_de` addon (reference `odoo-old/addons/l10n_de` at commit `67611077d3ee`). The public entry point is ` |
| [DIN 5008 expense localization behavior](l10n-din5008-expense.md) | `packages/addon-l10n-din5008-expense` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008_expense` addon, which layers the DIN 5008 document layout over the expense report. |
| [DIN 5008 purchase localization behavior](l10n-din5008-purchase.md) | `packages/addon-l10n-din5008-purchase` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008_purchase` addon, which layers the DIN 5008 document layout over the purchase repo |
| [DIN 5008 repair localization behavior](l10n-din5008-repair.md) | `packages/addon-l10n-din5008-repair` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008_repair` addon, which layers the DIN 5008 document layout over the repair-order repo |
| [DIN 5008 sale localization behavior](l10n-din5008-sale.md) | `packages/addon-l10n-din5008-sale` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008_sale` addon, which layers the DIN 5008 document layout over the sale order and quotat |
| [DIN 5008 stock localization behavior](l10n-din5008-stock.md) | `packages/addon-l10n-din5008-stock` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008_stock` addon, which layers the DIN 5008 document layout over the stock delivery slip |
| [DIN 5008 localization behavior](l10n-din5008.md) | `packages/addon-l10n-din5008` ports the pure, DB-free behavior of Odoo 20's `l10n_din5008` addon, the German/Swiss accounting document layout. The public entry point is `packages/a |
| [Denmark FIK localization](l10n-dk-fik.md) | Odoo 20 `l10n_dk_fik` extends `account.journal` (two invoice reference model values, the FIK creditor number compute and constraint) and `account.move` (FIK 71/75 payment reference |
| [Denmark localization behavior](l10n-dk.md) | `packages/addon-l10n-dk` ports the pure, DB-free behavior of Odoo 20's `l10n_dk` addon. The public entry point is `packages/addon-l10n-dk/index.ts`; implementation is private under |
| [Dominican Republic localization behavior](l10n-do.md) | `packages/addon-l10n-do` ports the pure, DB-free behavior of Odoo 20's `l10n_do` addon (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-do/index.ts`; everyt |
| [Algeria localization behavior](l10n-dz.md) | `packages/addon-l10n-dz` ports the pure, database-free parts of Odoo 20's `l10n_dz` addon. The public entry point is `packages/addon-l10n-dz/index.ts`; the generated data lives in  |
| [Ecuador sale localization](l10n-ec-sale.md) | `packages/addon-l10n-ec-sale` ports the pure behavior of Odoo 20's `l10n_ec_sale` addon (manifest dependencies `l10n_ec` and `sale`). The public entry point is `packages/addon-l10n |
| [Ecuador localization behavior](l10n-ec.md) | `packages/addon-l10n-ec` ports the pure, DB-free behavior of Odoo 20's `l10n_ec` addon. The public entry point is `packages/addon-l10n-ec/index.ts`; every module stays private unde |
| [Estonia localization behavior](l10n-ee.md) | `packages/addon-l10n-ee` ports the pure part of Odoo 20's `l10n_ee` addon (chart/tax data, chart-template defaults, KMD report structure and the KMD arithmetic). The public entry p |
| [Egypt ETA e-invoicing behavior](l10n-eg-edi-eta.md) | `packages/addon-l10n-eg-edi-eta` ports the pure, DB-free part of Odoo 20's `l10n_eg_edi_eta` addon. The public entry point is `packages/addon-l10n-eg-edi-eta/index.ts`; the modules |
| [Egypt E-Receipts Point of Sale localization behavior](l10n-eg-edi-pos.md) | `packages/addon-l10n-eg-edi-pos` ports the pure part of Odoo 20's `l10n_eg_edi_pos` addon (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-eg-edi-pos/index. |
| [Egypt localization behavior](l10n-eg.md) | `packages/addon-l10n-eg` ports the pure, DB-free behavior of Odoo 20's `l10n_eg` at the pinned commit 67611077d3ee. The public entry point is `packages/addon-l10n-eg/index.ts`; imp |
| [Spain Facturae EDI behavior](l10n-es-edi-facturae.md) | `packages/addon-l10n-es-edi-facturae` ports the pure part of Odoo 20's `l10n_es_edi_facturae` addon (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-es-edi- |
| [Spain SII EDI behavior](l10n-es-edi-sii.md) | `packages/addon-l10n-es-edi-sii` ports the pure part of Odoo 20's `l10n_es_edi_sii` (Suministro Inmediato de Información): the invoice payload builder sent to the SII web service,  |
| [Spain POS TicketBAI localization behavior](l10n-es-edi-tbai-pos.md) | `packages/addon-l10n-es-edi-tbai-pos` ports the pure, database-free behavior of Odoo 20's `l10n_es_edi_tbai_pos` addon. The public entry point is `packages/addon-l10n-es-edi-tbai-p |
| [Spain - TicketBAI EDI behavior](l10n-es-edi-tbai.md) | `packages/addon-l10n-es-edi-tbai` ports the pure, database-free behavior of Odoo 20's `l10n_es_edi_tbai` addon (and the `l10n_es` helpers it calls). The public entry point is `pack |
| [Spain Veri*Factu POS localization](l10n-es-edi-verifactu-pos.md) | Odoo 20 `l10n_es_edi_verifactu_pos` extends `l10n_es_edi_verifactu` and `point_of_sale`: it validates POS orders, builds the Veri*Factu record values for an order, decides when to  |
| [Spain Veri*Factu EDI](l10n-es-edi-verifactu.md) | Odoo 20 `l10n_es_edi_verifactu` is the Spanish Veri*Factu localization: it builds the AEAT JSON record from an invoice, computes the record fingerprint, validates it, chains docume |
| [Spain Point of Sale localization behavior](l10n-es-pos.md) | `packages/addon-l10n-es-pos` ports the pure part of Odoo 20's `l10n_es_pos` addon (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-es-pos/index.ts`; the imp |
| [Spain stock batch DeCA](l10n-es-stock-batch.md) | Odoo 20 `l10n_es_stock_batch` (Spain - Stock - DeCA Batch Transfers) adds a DeCA attachment aggregate and a DeCA print action to `stock.picking.batch`. The addon is 25 lines of Pyt |
| [Spain stock DeCA](l10n-es-stock.md) | Odoo 20 `l10n_es_stock` (Spain - Stock - DeCA) generates the DeCA (Documento electrónico de Control Administrativo) from deliveries. It depends on `l10n_es` and `stock` and extends |
| [Spain eCommerce ID types](l10n-es-website-sale-id-type.md) | `packages/addon-l10n-es-website-sale-id-type` ports the pure part of Odoo 20's `l10n_es_website_sale_id_type` addon. The public entry point is `packages/addon-l10n-es-website-sale- |
| [Spain eCommerce behavior](l10n-es-website-sale.md) | `packages/addon-l10n-es-website-sale` ports the pure part of Odoo 20's `l10n_es_website_sale` addon. The public entry point is `packages/addon-l10n-es-website-sale/index.ts`; `lib/ |
| [Spain localization behavior](l10n-es.md) | `packages/addon-l10n-es` ports the pure, DB-free behavior of Odoo 20's `l10n_es` addon. The public entry point is `packages/addon-l10n-es/index.ts`; the modules under `lib/` stay p |
| [Ethiopia localization behavior](l10n-et.md) | `packages/addon-l10n-et` ports the pure, DB-free part of Odoo 20's `l10n_et` addon. The public entry point is `packages/addon-l10n-et/index.ts`; the bundle, chart-template defaults |
| [VAT VIES validation behavior](l10n-eu-account-vies.md) | `packages/addon-l10n-eu-account-vies` ports the pure part of Odoo 20's `l10n_eu_account_vies`. The public entry point is `packages/addon-l10n-eu-account-vies/index.ts`; every modul |
| [EU One Stop Shop (OSS) localization behavior](l10n-eu-oss.md) | `packages/addon-l10n-eu-oss` ports the pure part of Odoo 20's `l10n_eu_oss` addon. The public entry point is `packages/addon-l10n-eu-oss/index.ts`; implementation stays private und |
| [Finland sale localization behavior](l10n-fi-sale.md) | Odoo 20 `l10n_fi_sale` (Finland - Sale) has one Python model file, `models/sale.py`, which extends `sale.order` with the Finnish payment-reference helpers, plus `__manifest__.py` a |
| [Finland localization behavior](l10n-fi.md) | `packages/addon-l10n-fi` ports the pure, DB-free behavior of Odoo 20's `l10n_fi` addon (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-fi/index.ts`; everyt |
| [France localization (l10n_fr_account)](l10n-fr-account.md) | `packages/addon-l10n-fr-account` ports the pure, DB-free behavior of Odoo 20's `l10n_fr_account` and the `l10n_fr` helpers it calls. The public entry point is `packages/addon-l10n- |
| [France - BIS3 integration for Chorus Pro](l10n-fr-facturx-chorus-pro.md) | Odoo 20 `l10n_fr_facturx_chorus_pro` extends the UBL BIS3 invoice export of `account_edi_ubl_cii` for French public-sector customers reachable through Chorus Pro: it adds export co |
| [France time off behavior](l10n-fr-hr-holidays.md) | Odoo 20 `l10n_fr_hr_holidays` adapts time off for French part-time workers: it pushes a leave's end date to the end of the company working block, counts the legal duration in compa |
| [France payment branding](l10n-fr-payment.md) | Odoo 20 `l10n_fr_payment` applies CAWL/Worldline branding to the payment providers of French companies. Its Python side is `models/payment_provider.py` (45 lines), `models/res_comp |
| [France PDP late payment penalty rate behavior](l10n-fr-pdp-penalty-rate.md) | `packages/addon-l10n-fr-pdp-penalty-rate` ports the pure part of Odoo 20's `l10n_fr_pdp_penalty_rate` addon (`odoo-old/addons/l10n_fr_pdp_penalty_rate`). The public entry point is  |
| [France PDP POS e-reporting behavior](l10n-fr-pdp-pos.md) | `packages/addon-l10n-fr-pdp-pos` ports the pure decisions of Odoo 20's `l10n_fr_pdp_pos`, which extends `account.move` and `res.company` from `l10n_fr_pdp` so POS invoices and POS  |
| [France - E-Invoicing (Approved Platform)](l10n-fr-pdp.md) | Odoo 20 `l10n_fr_pdp` connects a French company to the Approved Platform (PDP): it builds UBL 2.1 FR and Factur-X payloads, exchanges CDAR lifecycle messages, and produces the Flow |
| [France Point of Sale certification (l10n_fr_pos_cert)](l10n-fr-pos-cert.md) | `packages/addon-l10n-fr-pos-cert` ports the pure, DB-free behavior of Odoo 20's `l10n_fr_pos_cert` (Odoo 20 @ 67611077d3ee). The public entry point is `packages/addon-l10n-fr-pos-c |
| [France localization behavior](l10n-fr.md) | `packages/addon-l10n-fr` ports the pure, DB-free behavior of Odoo 20's French localization from `l10n_fr` and the pure parts of its accounting companion `l10n_fr_account` (the addo |
| [Gabon localization behavior](l10n-ga.md) | `packages/addon-l10n-ga` ports the pure part of Odoo 20's `l10n_ga`. The addon has no business logic of its own: its Python is two chart-template inherits (`template_ga.py`, `templ |
| [GCC invoice stock account](l10n-gcc-invoice-stock-account.md) | Odoo 20 `l10n_gcc_invoice_stock_account` extends the invoice report for a GCC company: it inherits the bilingual invoice document from `l10n_gcc_invoice` and appends Arabic or Engl |
| [Gulf Cooperation Council invoice](l10n-gcc-invoice.md) | Odoo 20 `l10n_gcc_invoice` makes an invoice bilingual: Arabic as the secondary language next to English, for a company whose country belongs to the GCC country group. The Python si |
| [GCC Point of Sale localization behavior](l10n-gcc-pos.md) | `packages/addon-l10n-gcc-pos` ports the pure part of Odoo 20's `l10n_gcc_pos`: the receipt conditions it adds to `pos.order.receipt`, the client settlement check, the GCC country p |
| [Georgia localization behavior](l10n-ge.md) | `packages/addon-l10n-ge` ports the pure, DB-free part of Odoo 20's `l10n_ge`. The addon has no business logic of its own: its Python is one chart-template inherit (`models/template |
| [Guyana localization](l10n-gf.md) | Odoo 20 `l10n_gf` (Guyana - Accounting) is a metadata addon. At the pin its whole tree is `__init__.py` (empty), `__manifest__.py` and `i18n/`: it defines no model, field, method o |
| [Guinea localization behavior](l10n-gn.md) | `packages/addon-l10n-gn` ports the pure, database-free part of Odoo 20's `l10n_gn` (Guinea). The addon is thin: two chart-template extensions (the company chart `gn` on SYSCOHADA a |
| [Guadeloupe localization behavior](l10n-gp.md) | `packages/addon-l10n-gp` ports the pure behavior of Odoo 20's `l10n_gp`. The pinned addon (`odoo-old/addons/l10n_gp`) contains only `__manifest__.py`, an empty `__init__.py` and `i |
| [Equatorial Guinea localization behavior](l10n-gq.md) | `packages/addon-l10n-gq` ports the pure, DB-free part of Odoo 20's `l10n_gq` addon. The public entry point is `packages/addon-l10n-gq/index.ts`; `lib/` stays private. The addon has |
| [Greece myDATA delivery note](l10n-gr-edi-delivery-note.md) | `packages/addon-l10n-gr-edi-delivery-note` ports the pure behavior of Odoo 20's `l10n_gr_edi_delivery_note`, the bridge between `l10n_gr_edi` myDATA sending and the `stock`/`sale_s |
| [Greece e-invoo direct bridge behavior](l10n-gr-edi-e-invoo-bridge.md) | `packages/addon-l10n-gr-edi-e-invoo-bridge` ports the pure part of Odoo 20's `l10n_gr_edi_e_invoo_bridge`, the direct Methodoos API bridge on top of `l10n_gr_edi` and `l10n_gr_edi_ |
| [Greece e-invoo localization behavior](l10n-gr-edi-e-invoo.md) | `packages/addon-l10n-gr-edi-e-invoo` ports the pure part of Odoo 20's `l10n_gr_edi_e_invoo`, the Greek myDATA e-invoicing provider bridge. The public entry point is `packages/addon |
| [Greece localization behavior](l10n-gr-edi.md) | `packages/addon-l10n-gr-edi` ports the pure behavior of Odoo 20's `l10n_gr_edi` (myDATA) and its Greek CIUS UBL export helpers. The public entry point is `packages/addon-l10n-gr-ed |
| [Greece localization behavior](l10n-gr.md) | `packages/addon-l10n-gr` ports the pure part of Odoo 20's `l10n_gr` addon (Odoo 20 @67611077d3ee): the chart/tax data bundle, the chart-template defaults of `template_gr.py`, the F |
| [Guatemala localization behavior](l10n-gt.md) | `packages/addon-l10n-gt` ports the pure, DB-free parts of Odoo 20's `l10n_gt`. The public entry point is `packages/addon-l10n-gt/index.ts`; `lib/` stays private. The addon is small |
| [Guinea-Bissau localization behavior](l10n-gw.md) | `packages/addon-l10n-gw` ports the pure, database-free part of Odoo 20's `l10n_gw`. The addon is declarative: two chart-template overlays (`gw` on SYSCOHADA, `gw_syscebnl` on SYSCE |
| [Hong Kong localization behavior](l10n-hk.md) | `packages/addon-l10n-hk` ports the pure part of Odoo 20's `l10n_hk` addon. The public entry point is `packages/addon-l10n-hk/index.ts`; `lib/fps.ts` (FPS QR decisions), `lib/templa |
| [Honduras localization behavior](l10n-hn.md) | `packages/addon-l10n-hn` ports the pure part of Odoo 20's `l10n_hn` addon. The public entry point is `packages/addon-l10n-hn/index.ts`; `lib/` stays private. The package carries th |
| [Croatia e-invoicing (l10n_hr_edi)](l10n-hr-edi.md) | `packages/addon-l10n-hr-edi` ports the pure behavior of Odoo 20's `l10n_hr_edi` addon (reference `odoo-old/addons/l10n_hr_edi` at commit `67611077d3ee`). The public entry point is  |
| [Croatia-Kuna localization behavior](l10n-hr-kuna.md) | `packages/addon-l10n-hr-kuna` ports the pure part of Odoo 20's `l10n_hr_kuna` addon: the chart-template defaults, the RRIF account/tax/group/fiscal-position deployment data, the ac |
| [Croatia localization behavior](l10n-hr.md) | `packages/addon-l10n-hr` ports the pure part of Odoo 20's `l10n_hr` addon: the chart-template defaults, the RRIF chart/tax deployment data and the PDV tax-report structure. The pub |
| [Hungary EDI localization behavior](l10n-hu-edi.md) | `packages/addon-l10n-hu-edi` ports the pure, DB-free behavior of Odoo 20's `l10n_hu_edi` addon: the NAV 3.0 invoice XML payload, the pre-send checks, the NAV flow actions and statu |
| [Hungary localization behavior](l10n-hu.md) | `packages/addon-l10n-hu` ports the pure, DB-free behavior of Odoo 20's `l10n_hu` addon, plus the core HU VAT helpers that its `res.partner` extension calls. The public entry point  |
| [Indonesia e-Faktur (Coretax)](l10n-id-efaktur-coretax.md) | Odoo 20 `l10n_id_efaktur_coretax` extends Indonesian accounting with the Coretax e-Faktur export: XML values per invoice and per good/service line, the download pre-checks, and the |
| [Indonesia POS self-order QRIS behavior](l10n-id-pos-self-order-qris.md) | `packages/addon-l10n-id-pos-self-order-qris` ports the pure, DB-free behavior of Odoo 20's `l10n_id_pos_self_order_qris`, the kiosk QRIS layer installed on top of `pos_self_order`  |
| [Indonesia Point of Sale localization behavior](l10n-id-pos.md) | `packages/addon-l10n-id-pos` ports the pure part of Odoo 20's `l10n_id_pos`, the Point of Sale bridge to the Indonesian QRIS payment flow. The public entry point is `packages/addon |
| [Indonesia localization behavior](l10n-id.md) | `packages/addon-l10n-id` ports the pure, DB-free behavior of Odoo 20's `l10n_id` addon. The public entry point is `packages/addon-l10n-id/index.ts`; the implementation (`lib/`) sta |
| [Ireland localization behavior](l10n-ie.md) | `packages/addon-l10n-ie` ports the pure, DB-free behavior of Odoo 20's `l10n_ie` addon, plus the core IE VAT helper that Odoo's base module exposes for Irish partners. The public e |
| [Israel localization behavior](l10n-il.md) | `packages/addon-l10n-il` ports the pure part of Odoo 20's `l10n_il` addon (pinned `odoo-old` commit `67611077d3ee`): the chart data, the chart-template defaults and the VAT report  |
| [Indian Bill of Entry behavior](l10n-in-boe.md) | Odoo 20 `l10n_in_boe` is the Indian Bill of Entry (BOE) bridge on top of `l10n_in` and `stock_landed_costs`. Its Python is two small files: `models/account_move.py` (22 lines, the  |
| [Indian e-invoice behavior](l10n-in-edi.md) | Odoo 20 `l10n_in_edi` is the Indian e-invoice (IRN) bridge on top of `l10n_in`. Its Python is `models/account_move.py` (848 lines), `models/account_move_line.py` (49), `models/res_ |
| [India E-waybill through IRN behavior](l10n-in-ewaybill-irn.md) | `packages/addon-l10n-in-ewaybill-irn` ports the pure part of Odoo 20's `l10n_in_ewaybill_irn` addon. The public entry point is `packages/addon-l10n-in-ewaybill-irn/index.ts`; the i |
| [Indian e-waybill for stock behavior](l10n-in-ewaybill-stock.md) | Odoo 20 `l10n_in_ewaybill_stock` is the Indian GST e-waybill bridge for inventory: it lets a `stock.picking` produce an e-waybill or a delivery challan without an invoice. Its Pyth |
| [Indian e-waybill behavior](l10n-in-ewaybill.md) | Odoo 20 `l10n_in_ewaybill` is the Indian GST e-waybill bridge on top of `l10n_in`. Its Python is `models/l10n_in_ewaybill.py` (790 lines), `tools/ewaybill_api.py` (209), `models/er |
| [India Time Off localization behavior](l10n-in-hr-holidays.md) | `packages/addon-l10n-in-hr-holidays` ports the pure behavior of Odoo 20's `l10n_in_hr_holidays` addon, which extends `hr_holidays` for Indian companies: sandwich leaves (weekends a |
| [India Point of Sale localization behavior](l10n-in-pos.md) | `packages/addon-l10n-in-pos` ports the pure, database-free behavior of Odoo 20's `l10n_in_pos` addon (and the `l10n_in` HSN helper its receipt calls). The public entry point is `pa |
| [India purchase and stock bridge](l10n-in-purchase-stock.md) | Odoo 20 `l10n_in_purchase_stock` (India Purchase and Warehouse Management) extends three models so a purchase order supplies the values the Indian GST documents need: the warehouse |
| [India sale and stock bridge](l10n-in-sale-stock.md) | Odoo 20 `l10n_in_sale_stock` (India Sales and Warehouse Management) extends three models so a sale order supplies the values the Indian GST documents need: the warehouse address on |
| [India sale localization behavior](l10n-in-sale.md) | Odoo 20 `l10n_in_sale` is small: `models/sale_order.py` (79 lines), `models/sale_order_line.py` (15), `wizard/sale_make_invoice_advance.py` (14), one view, a demo product XML and t |
| [India stock (GST) localization](l10n-in-stock.md) | Odoo 20 `l10n_in_stock` (Indian - Stock Report (GST)) is a small bridge between the Indian GST localization and the stock modules. It extends `stock.move` with the price unit and t |
| [India localization behavior](l10n-in.md) | `packages/addon-l10n-in` ports the pure, DB-free behavior of Odoo 20's `l10n_in` addon. The public entry point is `packages/addon-l10n-in/index.ts`; every module under `lib/` is pr |
| [Iraq localization behavior](l10n-iq.md) | `packages/addon-l10n-iq` ports the pure, DB-free part of Odoo 20's `l10n_iq` addon: its chart-template defaults and the account/tax/tax-group template data. The public entry point  |
| [Italy Declaration of Intent (l10n_it_edi_doi)](l10n-it-edi-doi.md) | Odoo 20 `l10n_it_edi_doi` adds the Italian *Dichiarazione di Intento* to e-invoicing: a declaration record with a protocol number, a validity period and a threshold; a special 0% e |
| [Italy sale e-invoicing (`l10n_it_edi_sale`)](l10n-it-edi-sale.md) | The pure behavior of Odoo 20's `l10n_it_edi_sale` lives in `packages/addon-l10n-it-edi-sale` and is exported from `@odoo/addon-l10n-it-edi-sale`. The addon only extends `sale.order |
| [Italy e-invoicing (l10n_it_edi)](l10n-it-edi.md) | Odoo 20 `l10n_it_edi` exchanges FatturaPA XML with the Italian exchange system (SdI), through the Odoo IAP proxy, and imports the invoices the SdI delivers. The rewrite adds `packa |
| [Italy stock DDT](l10n-it-stock-ddt.md) | Odoo 20 `l10n_it_stock_ddt` bridges Italian transport documents (DDT, Documento di Trasporto) and the invoices they belong to. Its Python side is three files: `models/account_invoi |
| [Italy localization behavior](l10n-it.md) | `packages/addon-l10n-it` ports the pure, DB-free behavior of Odoo 20's `l10n_it` addon, read from the pinned checkout at commit `67611077d3ee` (`odoo-old/addons/l10n_it`). The publ |
| [Jordan POS localization behavior (l10n_jo_edi_pos)](l10n-jo-edi-pos.md) | `packages/addon-l10n-jo-edi-pos` ports the pure, DB-free behavior of Odoo 20's `l10n_jo_edi_pos` addon (Jordan JoFotara e-invoicing in the Point of Sale) at commit 67611077d3ee. Th |
| [Jordan localization behavior (l10n_jo_edi)](l10n-jo-edi.md) | `packages/addon-l10n-jo-edi` ports the pure, DB-free behavior of Odoo 20's `l10n_jo_edi` addon (Jordan JoFotara e-invoicing, UBL 2.1) at commit 67611077d3ee. The public entry point |
| [Jordan localization behavior](l10n-jo.md) | `packages/addon-l10n-jo` ports the pure part of Odoo 20's `l10n_jo` addon (`odoo-old` @67611077d3ee): the `jo_standard` chart-template data, its chart-template defaults and the GST |
| [Japan UBL PINT behavior](l10n-jp-ubl-pint.md) | `packages/addon-l10n-jp-ubl-pint` ports the pure part of Odoo 20's `l10n_jp_ubl_pint`, the Japanese implementation of Peppol PINT Billing on top of UBL BIS3. The public entry point |
| [Japan localization behavior](l10n-jp.md) | `packages/addon-l10n-jp` ports the pure parts of Odoo 20's `l10n_jp` addon (version 2.3, `depends: ['account']`). The public entry point is `packages/addon-l10n-jp/index.ts`; every |
| [Kenya Tremol EDI localization behavior](l10n-ke-edi-tremol.md) | `packages/addon-l10n-ke-edi-tremol` ports the pure part of Odoo 20's `l10n_ke_edi_tremol` (pinned source `odoo-old @ 67611077d3ee`). The addon depends on `l10n_ke` for the Kenyan c |
| [Kenya localization behavior](l10n-ke.md) | `packages/addon-l10n-ke` ports the pure, DB-free part of Odoo 20's `l10n_ke` addon. The public entry point is `packages/addon-l10n-ke/index.ts`; implementation stays private under  |
| [Cambodia localization behavior](l10n-kh.md) | `packages/addon-l10n-kh` ports the pure part of Odoo 20's `l10n_kh` addon (odoo-old commit 67611077d3ee). The public entry point is `packages/addon-l10n-kh/index.ts`; `lib/khqr.ts` |
| [Comoros localization behavior](l10n-km.md) | Odoo 20 `l10n_km` is a thin country layer over the SYSCOHADA charts: two chart template models (`models/template_km.py`, 30 lines; `models/template_km_syscebnl.py`, 30 lines), six  |
| [Korea localization - sales](l10n-kr-sale.md) | Odoo 20 `l10n_kr_sale` is a bridge between the Korean localization (`l10n_kr`) and Sales. Its whole Python surface is one `sale.order` extension, `models/sale_order.py`: a `l10n_kr |
| [Korea localization behavior](l10n-kr.md) | `packages/addon-l10n-kr` ports the pure, DB-free behavior of Odoo 20's `l10n_kr` addon (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-kr/index.ts`; everyt |
| [Kuwait localization behavior](l10n-kw.md) | `packages/addon-l10n-kw` ports the pure part of Odoo 20's `l10n_kw`. The addon is small: one Python model that extends the chart template (`models/template_kw.py`), one account CSV |
| [Kazakhstan localization behavior](l10n-kz.md) | `packages/addon-l10n-kz` ports the pure, DB-free parts of Odoo 20's `l10n_kz` addon. The public entry point is `packages/addon-l10n-kz/index.ts`; `lib/` stays private. `l10n_kz` ha |
| [Laos localization behavior](l10n-la.md) | `packages/addon-l10n-la` ports the pure, DB-free behavior of Odoo 20's `l10n_la` (Laos accounting: chart of accounts, VAT taxes and the monthly VAT return). The addon depends only  |
| [LATAM checks](l10n-latam-check.md) | Odoo 20 `l10n_latam_check` manages own checks and third-party checks: the `l10n_latam.check` model, extensions of `account.payment`, `account.journal`, `account.payment.method`, `a |
| [LATAM invoice document](l10n-latam-invoice-document.md) | Odoo 20 `l10n_latam_invoice_document` is the shared base of the Latin American localizations. It adds the `l10n_latam.document.type` model and the journal "Use Documents?" flag, an |
| [Lebanon localization behavior](l10n-lb-account.md) | `packages/addon-l10n-lb-account` ports the pure, DB-free part of Odoo 20's `l10n_lb_account`. The addon has one Python model (`models/template_lb.py`), four template CSVs and demo  |
| [Sri Lanka localization behavior](l10n-lk.md) | `packages/addon-l10n-lk` ports the pure, DB-free parts of Odoo 20's `l10n_lk` addon (pinned odoo-old commit `67611077d3ee`). The public entry point is `packages/addon-l10n-lk/index |
| [Lithuania localization behavior](l10n-lt.md) | `packages/addon-l10n-lt` ports the pure part of Odoo 20's `l10n_lt` addon: the chart/tax/tag data, the chart-template defaults, the liquidity and utility-bank account tag decisions |
| [Luxembourg localization](l10n-lu.md) | `packages/addon-l10n-lu` ports the pure parts of Odoo 20's `l10n_lu` addon (pinned `odoo-old` @67611077d3ee). The public entry point is `packages/addon-l10n-lu/index.ts`; every imp |
| [Latvia localization behavior](l10n-lv.md) | `packages/addon-l10n-lv` ports the pure, DB-free behavior of Odoo 20's `l10n_lv` addon (odoo-old commit 67611077d3ee). The addon has no Python model code beyond the chart template  |
| [Morocco localization behavior](l10n-ma.md) | `packages/addon-l10n-ma` ports the pure, DB-free behavior of Odoo 20's `l10n_ma` addon. The public entry point is `packages/addon-l10n-ma/index.ts`; the typed chart/tax bundle (`li |
| [Monaco localization](l10n-mc.md) | Odoo 20 `l10n_mc` at the pin has no Python models or data of its own. Its whole tree (`odoo-old/addons/l10n_mc/`) is `__init__.py` (the license header only), `__manifest__.py` and  |
| [North Macedonia localization behavior](l10n-mk.md) | `packages/addon-l10n-mk` ports the pure, DB-free parts of Odoo 20's `l10n_mk` addon. The public entry point is `packages/addon-l10n-mk/index.ts`; `lib/` (bundle, defaults, report,  |
| [Mali localization behavior](l10n-ml.md) | `packages/addon-l10n-ml` ports the pure, database-free part of Odoo 20's `l10n_ml` addon. The public entry point is `packages/addon-l10n-ml/index.ts`; everything under `lib/` stays |
| [Myanmar localization behavior](l10n-mm.md) | `packages/addon-l10n-mm` ports the pure part of Odoo 20's `l10n_mm` addon. The public entry point is `packages/addon-l10n-mm/index.ts`; `lib/mmqr.ts` (MMQR overrides), `lib/templat |
| [Mongolia localization behavior](l10n-mn.md) | `packages/addon-l10n-mn` ports the pure data and decisions of Odoo 20's `l10n_mn` addon. The public entry point is `packages/addon-l10n-mn/index.ts`; the generated data and the ent |
| [Martinique localization behavior](l10n-mq.md) | `packages/addon-l10n-mq` ports the pure behavior of Odoo 20's `l10n_mq`. The pinned addon (`odoo-old/addons/l10n_mq`) contains only `__manifest__.py`, an empty `__init__.py` and `i |
| [Mauritania localization behavior](l10n-mr.md) | `packages/addon-l10n-mr` ports the pure, database-free part of Odoo 20's `l10n_mr` addon. The public entry point is `packages/addon-l10n-mr/index.ts`; the implementation modules un |
| [Malta POS compliance letter behavior](l10n-mt-pos.md) | `packages/addon-l10n-mt-pos` ports the pure part of Odoo 20's `l10n_mt_pos`. The addon declares `point_of_sale` as its only dependency but adds no POS model code: its whole Python  |
| [Malta localization behavior](l10n-mt.md) | `packages/addon-l10n-mt` ports the pure, DB-free behavior of Odoo 20's `l10n_mt` addon (pinned `odoo-old` commit 67611077d3ee). The addon is small: one Python file (`models/templat |
| [Mauritius accounting localization behavior](l10n-mu-account.md) | `packages/addon-l10n-mu-account` ports the pure, DB-free behavior of Odoo 20's Mauritius accounting addon `l10n_mu_account` (pinned `odoo-old` commit 67611077d3ee). |
| [Mauritius localization behavior](l10n-mu.md) | `packages/addon-l10n-mu` ports the pure, DB-free behavior of Odoo 20's Mauritius addon (pinned `odoo-old` commit 67611077d3ee). |
| [Mexico localization behavior](l10n-mx.md) | `packages/addon-l10n-mx` ports the pure part of Odoo 20's `l10n_mx` addon (odoo-old @67611077d3ee, `addons/l10n_mx`). The public entry point is `packages/addon-l10n-mx/index.ts`; t |
| [Malaysia PoS e-invoicing (MyInvois) behavior](l10n-my-edi-pos.md) | `packages/addon-l10n-my-edi-pos` ports the pure behavior of Odoo 20's `l10n_my_edi_pos` on top of the already-ported `l10n_my_edi` (`packages/addon-l10n-my-edi`). The public entry  |
| [Malaysia e-invoicing (MyInvois) behavior](l10n-my-edi.md) | `packages/addon-l10n-my-edi` ports the pure behavior of Odoo 20's `l10n_my_edi` (plus the MyInvois-specific parts of its `l10n_my` and `l10n_my_ubl_pint` companions). The public en |
| [Malaysia UBL PINT behavior](l10n-my-ubl-pint.md) | `packages/addon-l10n-my-ubl-pint` ports the pure part of Odoo 20's `l10n_my_ubl_pint`, the Malaysian specialization of the Peppol PINT billing builder (`account.edi.xml.pint_my`) o |
| [Malaysia localization behavior](l10n-my.md) | `packages/addon-l10n-my` ports the pure, database-free behavior of Odoo 20's `l10n_my` addon at commit `67611077d3ee`. The public entry point is `packages/addon-l10n-my/index.ts`;  |
| [Mozambique localization behavior](l10n-mz.md) | `packages/addon-l10n-mz` ports the pure, DB-free part of Odoo 20's `l10n_mz` (pinned source `odoo-old/addons/l10n_mz` @67611077d3ee). The addon carries no Python model beyond the c |
| [Niger localization behavior](l10n-ne.md) | `packages/addon-l10n-ne` ports the pure part of Odoo 20's `l10n_ne` addon. The public entry point is `packages/addon-l10n-ne/index.ts`; the typed data surfaces (`lib/bundle.ts`, `l |
| [Nigeria localization behavior](l10n-ng.md) | `packages/addon-l10n-ng` ports the pure part of Odoo 20's `l10n_ng` addon. The public entry point is `packages/addon-l10n-ng/index.ts`; the modules under `lib/` stay private. The p |
| [Netherlands localization behavior](l10n-nl.md) | `packages/addon-l10n-nl` ports the pure, DB-free part of Odoo 20's `l10n_nl` accounting localization (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-nl/ind |
| [Norway localization behavior](l10n-no.md) | `packages/addon-l10n-no` ports the pure part of Odoo 20's `l10n_no` addon plus the Norway-specific rules of the base and `account_edi_ubl_cii` code it relies on. The public entry p |
| [New Zealand localization behavior](l10n-nz.md) | `packages/addon-l10n-nz` ports the pure, database-free part of Odoo 20's `l10n_nz` addon at odoo-old commit `67611077d3ee`. The public entry point is `packages/addon-l10n-nz/index. |
| [Oman localization behavior](l10n-om.md) | `packages/addon-l10n-om` ports the pure, DB-free part of Odoo 20's `l10n_om` at commit 67611077d3ee. The public entry point is `packages/addon-l10n-om/index.ts`; everything under ` |
| [Panama localization behavior](l10n-pa.md) | `packages/addon-l10n-pa` ports the pure, DB-free part of Odoo 20's `l10n_pa` addon from `odoo-old/addons/l10n_pa` at commit `67611077d3ee`. The public entry point is `packages/addo |
| [Peru POS localization behavior](l10n-pe-pos.md) | `packages/addon-l10n-pe-pos` ports the pure, database-free behavior of Odoo 20's `l10n_pe_pos` addon. The public entry point is `packages/addon-l10n-pe-pos/index.ts`; implementatio |
| [Peru localization behavior](l10n-pe.md) | `packages/addon-l10n-pe` ports the pure, DB-free behavior of Odoo 20's `l10n_pe` addon at commit `67611077d3ee`. The public entry point is `packages/addon-l10n-pe/index.ts`; every  |
| [Philippines invoice discount privileges](l10n-ph-invoice.md) | `packages/addon-l10n-ph-invoice` ports the pure behavior of Odoo 20's `l10n_ph_invoice` addon ("Philippines - Discount Privileges on Invoice"): the SC/PWD/special discount privileg |
| [Philippines sale discount privileges](l10n-ph-sale.md) | `packages/addon-l10n-ph-sale` ports the pure part of Odoo 20's `l10n_ph_sale` addon ("Philippines - Discount Privileges on Sale Orders", which depends on `l10n_ph_invoice` and `sal |
| [Philippines localization behavior](l10n-ph.md) | `packages/addon-l10n-ph` ports the pure, DB-free behavior of Odoo 20's `l10n_ph` addon, plus the chart/tax bundle and the two BIR tax report structures it ships. The public entry p |
| [Pakistan FBR Point of Sale behavior](l10n-pk-edi-pos.md) | `packages/addon-l10n-pk-edi-pos` ports the pure part of Odoo 20's `l10n_pk_edi_pos` addon, the POS side of Pakistan's FBR e-invoicing built on `l10n_pk_edi`. The public entry point |
| [Pakistan EDI](l10n-pk-edi.md) | Odoo 20 `l10n_pk_edi` is Pakistan's FBR e-invoicing: the invoice fields and status, the FBR JSON payload (envelope plus per-line items), the export validation alerts, the IAP respo |
| [Pakistan localization behavior](l10n-pk.md) | `packages/addon-l10n-pk` ports the pure part of Odoo 20's `l10n_pk` addon (odoo-old @67611077d3ee). The public entry point is `packages/addon-l10n-pk/index.ts`; the implementation  |
| [Poland KSeF batch download behavior](l10n-pl-edi-batch.md) | `packages/addon-l10n-pl-edi-batch` ports the pure part of Odoo 20's `l10n_pl_edi_batch`: the batch state machine, the today and historic request windows, the status-check and downl |
| [Poland JST (FA(3) local government unit) behavior](l10n-pl-edi-jst.md) | `packages/addon-l10n-pl-edi-jst` ports the pure part of Odoo 20's `l10n_pl_edi_jst`. The addon's Python behavior is one extension of `account.move._l10n_pl_edi_get_xml_values`, plu |
| [Poland KSeF Offline24 behavior](l10n-pl-edi-offline.md) | `packages/addon-l10n-pl-edi-offline` ports the pure part of Odoo 20's `l10n_pl_edi_offline` addon. The public entry point is `packages/addon-l10n-pl-edi-offline/index.ts`; the modu |
| [Poland KSeF (FA(3)) localization behavior](l10n-pl-edi.md) | `packages/addon-l10n-pl-edi` ports the pure, DB-free behavior of Odoo 20's `l10n_pl_edi` (pinned source `odoo-old/addons/l10n_pl_edi`). The public entry point is `packages/addon-l1 |
| [Poland localization behavior](l10n-pl.md) | `packages/addon-l10n-pl` ports the pure, DB-free behavior of Odoo 20's `l10n_pl` addon at commit 67611077d3ee (the same pinned source as the Vietnam port). The public entry point i |
| [Portugal localization behavior](l10n-pt.md) | `packages/addon-l10n-pt` ports the pure part of Odoo 20's `l10n_pt`. The public entry point is `packages/addon-l10n-pt/index.ts`; `lib/bundle.ts`, `lib/template-defaults.ts`, `lib/ |
| [Qatar localization behavior](l10n-qa.md) | `packages/addon-l10n-qa` ports the pure part of Odoo 20's `l10n_qa` addon. The public entry point is `packages/addon-l10n-qa/index.ts`; the implementation (`lib/bundle.ts`, `lib/ac |
| [Réunion localization behavior](l10n-re.md) | Odoo 20's `l10n_re` addon is manifest-only: `__init__.py` is empty, the manifest declares `countries: ['re']`, dependencies on `l10n_fr_account` and `account`, and `auto_install: [ |
| [Romania eTransport (l10n_ro_edi_stock) behavior](l10n-ro-edi-stock.md) | `packages/addon-l10n-ro-edi-stock` ports the pure behavior of Odoo 20's `l10n_ro_edi_stock` (which extends `l10n_ro_edi` and `stock_delivery`). The public entry point is `packages/ |
| [Romania e-invoicing (CIUS-RO / E-Factura) behavior](l10n-ro-edi.md) | `packages/addon-l10n-ro-edi` ports the pure part of Odoo 20's `l10n_ro_edi`. The public entry point is `packages/addon-l10n-ro-edi/index.ts`; every implementation file under `lib/` |
| [Romania localization behavior](l10n-ro.md) | `packages/addon-l10n-ro` ports the pure part of Odoo 20's `l10n_ro` (addons/l10n_ro at commit 67611077d3ee). The public entry point is `packages/addon-l10n-ro/index.ts`; the deploy |
| [Serbia eFaktura EDI behavior](l10n-rs-edi.md) | `packages/addon-l10n-rs-edi` ports the pure part of Odoo 20's `l10n_rs_edi` addon: the Serbian UBL 2.1 node contributions, the VAT split and party identifiers, the `account.move` c |
| [Serbia localization behavior](l10n-rs.md) | `packages/addon-l10n-rs` ports the pure, DB-free part of Odoo 20's `l10n_rs` addon (chart data, chart-template defaults and the VAT report structure). The public entry point is `pa |
| [Rwanda localization behavior](l10n-rw.md) | `packages/addon-l10n-rw` ports the pure part of Odoo 20's `l10n_rw` addon (odoo-old @ 67611077d3ee). The reference addon is one chart-template model (`models/template_rw.py`, 35 li |
| [Saudi Arabia POS e-invoicing behavior](l10n-sa-edi-pos.md) | Odoo 20 `l10n_sa_edi_pos` is the Saudi ZATCA bridge for the Point of Sale on top of `l10n_sa_pos` and `l10n_sa_edi`. Its Python side is five small model files (`account_edi_xml_ubl |
| [Saudi Arabia EDI (ZATCA) behavior](l10n-sa-edi.md) | `packages/addon-l10n-sa-edi` ports the pure part of Odoo 20's `l10n_sa_edi` addon: ZATCA UBL export decisions, tax-id and tax-category helpers, document state and submission decisi |
| [Saudi Arabia POS localization behavior](l10n-sa-pos.md) | Odoo 20 `l10n_sa_pos` is the Saudi POS localization on top of `l10n_gcc_pos` and `l10n_sa`. Its Python side is three small files: `models/pos_config.py` (28 lines), `models/pos_ord |
| [Saudi Arabia localization behavior](l10n-sa.md) | `packages/addon-l10n-sa` ports the pure, DB-free behavior of Odoo 20's `l10n_sa` addon (pinned at `odoo-old` commit 67611077d3ee). The only public entry point is `packages/addon-l1 |
| [Sweden localization behavior](l10n-se.md) | `packages/addon-l10n-se` ports the pure, database-free behavior of Odoo 20's `l10n_se` addon. The public entry point is `packages/addon-l10n-se/index.ts`; implementation stays priv |
| [Singapore UBL PINT behavior](l10n-sg-ubl-pint.md) | `packages/addon-l10n-sg-ubl-pint` ports the pure part of Odoo 20's `l10n_sg_ubl_pint`, the Singapore specialization of the Peppol PINT billing builder (`account.edi.xml.pint_sg`) o |
| [Singapore localization behavior](l10n-sg.md) | `packages/addon-l10n-sg` ports the pure, DB-free parts of Odoo 20's `l10n_sg` addon plus the Singapore UEN validator it relies on from `odoo/tools/partner_identifier_validation.py` |
| [Slovenia localization behavior](l10n-si.md) | `packages/addon-l10n-si` ports the pure part of Odoo 20's `l10n_si` addon (commit 67611077d3ee). The public entry point is `packages/addon-l10n-si/index.ts`; everything under `lib/ |
| [Slovakia localization behavior](l10n-sk.md) | `packages/addon-l10n-sk` ports the pure, DB-free behavior of Odoo 20's `l10n_sk` (odoo-old @ `67611077d3ee`). The public entry point is `packages/addon-l10n-sk/index.ts`; the gener |
| [Senegal localization behavior](l10n-sn.md) | `packages/addon-l10n-sn` ports the pure part of Odoo 20's `l10n_sn` addon at commit 67611077d3ee. The addon is a child chart of `l10n_syscohada`: `sn` (SYSCOHADA for companies) and |
| [OHADA (SYSCOHADA/SYSCEBNL) localization behavior](l10n-syscohada.md) | `packages/addon-l10n-syscohada` ports the pure part of Odoo 20's `l10n_syscohada` addon. The addon is two chart-template extensions (`syscohada` for companies, `syscebnl` for non-p |
| [Chad localization behavior](l10n-td.md) | `packages/addon-l10n-td` ports the pure, database-free part of Odoo 20's `l10n_td` addon: the Chad (TD) chart-template defaults for the SYSCOHADA company chart and the SYSCEBNL ass |
| [POS QR payment test addon](l10n-test-pos-qr-payment.md) | `packages/addon-l10n-test-pos-qr-payment` ports the pure part of Odoo 20's `l10n_test_pos_qr_payment` addon (Odoo 20 @ 67611077d3ee). The addon is a test addon: `__manifest__.py` d |
| [Togo localization behavior](l10n-tg.md) | `packages/addon-l10n-tg` ports the pure part of Odoo 20's `l10n_tg` at commit 67611077d3ee. The addon is data-only: two `account.chart.template` model files, six template CSVs and  |
| [Thailand localization behavior](l10n-th.md) | `packages/addon-l10n-th` ports the pure, database-free behavior of Odoo 20's `l10n_th` addon (pinned at `67611077d3ee`). The public entry point is `packages/addon-l10n-th/index.ts` |
| [Tunisia localization behavior](l10n-tn.md) | `packages/addon-l10n-tn` ports the pure, DB-free parts of Odoo 20's `l10n_tn` addon: the chart/tax bundle, the chart-template defaults and the Tax Report structure. The public entr |
| [Türkiye localization behavior](l10n-tr.md) | `packages/addon-l10n-tr` ports the pure, DB-free behavior of Odoo 20's `l10n_tr` addon (pinned `odoo-old` commit `67611077d3ee`). The public entry point is `packages/addon-l10n-tr/ |
| [Taiwan ECPay e-invoicing POS (l10n_tw_edi_ecpay_pos)](l10n-tw-edi-ecpay-pos.md) | `packages/addon-l10n-tw-edi-ecpay-pos` ports the pure, DB-free behavior of Odoo 20's ECPay e-invoice bridge for Point of Sale. Its public entry point is `packages/addon-l10n-tw-edi |
| [Taiwan ECPay e-invoicing sale (l10n_tw_edi_ecpay_sale)](l10n-tw-edi-ecpay-sale.md) | `packages/addon-l10n-tw-edi-ecpay-sale` ports the pure, DB-free behavior of Odoo 20's ECPay e-invoice bridge for Sales. Its public entry point is `packages/addon-l10n-tw-edi-ecpay- |
| [Taiwan ECPay e-invoicing website sale (l10n_tw_edi_ecpay_website_sale)](l10n-tw-edi-ecpay-website-sale.md) | `packages/addon-l10n-tw-edi-ecpay-website-sale` ports the pure, DB-free behavior of Odoo 20's ECPay e-invoice bridge for the website checkout. Its public entry point is `packages/a |
| [Taiwan ECPay e-invoicing (l10n_tw_edi_ecpay)](l10n-tw-edi-ecpay.md) | `packages/addon-l10n-tw-edi-ecpay` ports the pure, DB-free behavior of Odoo 20's ECPay e-invoice connector. Its public entry point is `packages/addon-l10n-tw-edi-ecpay/index.ts`; e |
| [Taiwan localization behavior](l10n-tw.md) | `packages/addon-l10n-tw` ports the pure content of Odoo 20's `l10n_tw` (Odoo commit `67611077d3ee`). The public entry point is `packages/addon-l10n-tw/index.ts`; the typed data sur |
| [Tanzania localization behavior](l10n-tz-account.md) | `packages/addon-l10n-tz-account` ports the pure, DB-free behavior of Odoo 20's `l10n_tz_account` (pinned odoo-old commit `67611077d3ee`). The public entry point is `packages/addon- |
| [Ukraine localization behavior](l10n-ua.md) | `packages/addon-l10n-ua` ports the pure parts of Odoo 20's `l10n_ua`: the chart template's defaults and its account, tax, tax-group and account-tag definitions as generated data. T |
| [Uganda localization behavior](l10n-ug.md) | `packages/addon-l10n-ug` ports the pure part of Odoo 20's `l10n_ug`. The addon is data-only: its only Python model code is the `account.chart.template` defaults in `models/template |
| [United States accounting localization behavior](l10n-us-account.md) | `packages/addon-l10n-us-account` ports the pure, DB-free behavior of Odoo 20's `l10n_us_account` (pinned odoo-old commit `67611077d3ee`). The public entry point is `packages/addon- |
| [Uruguay localization behavior](l10n-uy.md) | `packages/addon-l10n-uy` ports the pure behavior of Odoo 20's `l10n_uy` addon, plus the Uruguay branch of the base RUT check it exercises. The public entry point is `packages/addon |
| [Uzbekistan localization behavior](l10n-uz.md) | `packages/addon-l10n-uz` ports the pure behavior of Odoo 20's `l10n_uz`. The addon is small: two Python models (`account.chart.template` defaults and a `res.partner` company heuris |
| [Venezuela localization behavior](l10n-ve.md) | `packages/addon-l10n-ve` ports the pure part of Odoo 20's `l10n_ve` at the pinned commit 67611077d3ee. At that commit the addon is a chart-template definition (`models/template_ve. |
| [Vietnam POS e-invoicing behavior](l10n-vn-edi-viettel-pos.md) | `packages/addon-l10n-vn-edi-viettel-pos` ports the pure behavior of Odoo 20's `l10n_vn_edi_viettel_pos` (pinned at `67611077d3ee`), the bridge that lets the Vietnam SInvoice e-invo |
| [Vietnam delivery e-invoicing (l10n_vn_edi_viettel_stock)](l10n-vn-edi-viettel-stock.md) | `packages/addon-l10n-vn-edi-viettel-stock` ports the pure behavior of Odoo 20's `l10n_vn_edi_viettel_stock` (pinned at `67611077d3ee`), the stock bridge that sends internal transfe |
| [Vietnam SInvoice E-invoicing (l10n_vn_edi_viettel)](l10n-vn-edi-viettel.md) | `packages/addon-l10n-vn-edi-viettel` ports the pure, DB-free behavior of Odoo 20's Viettel SInvoice connector. Its public entry point is `packages/addon-l10n-vn-edi-viettel/index.t |
| [Mayotte localization behavior](l10n-yt.md) | `packages/addon-l10n-yt` ports the pure surface of Odoo 20's `l10n_yt`. At the pin the addon contains only `__manifest__.py`, an empty `__init__.py` and `i18n/`: there is no `model |
| [South Africa localization behavior](l10n-za.md) | `packages/addon-l10n-za` ports the pure parts of Odoo 20's `l10n_za`. The public entry point is `packages/addon-l10n-za/index.ts`; the implementation under `lib/` stays private. Th |
| [Zambia localization behavior](l10n-zm-account.md) | `packages/addon-l10n-zm-account` ports the pure, DB-free behavior of Odoo 20's `l10n_zm_account` at the pinned commit `67611077d3ee`. The public entry point is `packages/addon-l10n |
| [Link tracker](link-tracker.md) | Odoo 20 `link_tracker` shortens URLs into `/r/<code>` links, counts clicks and injects UTMs, and extends `mail.render.mixin` and `utm.campaign`. The Python side is `models/link_tra |
| [Lunch](lunch.md) | Odoo 20 `lunch` keeps meals, vendors and orders in `addons/lunch/`. This slice ports its pure, database-free behavior into `packages/addon-lunch`: two root entry points, `packages/ |
| [Mail Bot HR](mail-bot-hr.md) | Odoo 20 `mail_bot_hr` (OdooBot - HR) is a bridge addon between `mail_bot` and `hr`. Its tree is `__init__.py` (the license header only), `__manifest__.py` (`depends: ['mail_bot', ' |
| [Mail bot](mail-bot.md) | Odoo 20 `mail_bot` adds OdooBot to Discuss: an onboarding state machine on `res.users`, the `mail.bot` abstract model that answers in chat channels, two `discuss.channel` hooks and |
| [Mail group](mail-group.md) | Odoo 20 `mail_group` manages mailing lists: a `mail.group` record owns an alias, members, moderated messages and per-email moderation rules, and the portal lets visitors subscribe, |
| [Mail plugin](mail-plugin.md) | Odoo 20 `mail_plugin` connects Odoo to the Gmail and Outlook browser addins. Its whole Python side is three files: the `ir.http` Outlook bearer authentication method, the authoriza |
| [mail_tracking_mass_mailing](mail-tracking-mass-mailing.md) | The pure `mail_tracking_mass_mailing` behavior lives in `packages/addon-mail-tracking-mass-mailing/lib/` and is exported from `@odoo/addon-mail-tracking-mass-mailing`. ORM wiring,  |
| [Mail tracking SMS](mail-tracking-sms.md) | Odoo 20 `mail_tracking_sms` (SMS Message Tracking) tracks the SMS template that generated a message. This slice adds the pure behavior in `packages/addon-mail-tracking-sms`: one ro |
| [Marketing card for events](marketing-card-event.md) | Odoo 20's `marketing_card_event` addon extends `card.campaign` and `mailing.mailing` with event-scoped behavior. This slice ports the pure decision helpers of `models/card_campaign |
| [Marketing Card](marketing-card.md) | Odoo 20 `marketing_card` (Marketing Card) generates personalised shareable cards for campaign records, renders them as images and sends them through mailings. This slice adds the p |
| [Mass mailing CRM SMS](mass-mailing-crm-sms.md) | Odoo 20 `mass_mailing_crm_sms` (Mass mailing sms on lead / opportunities) extends the SMS A/B-test winner selection on `utm.campaign` so CRM lead count can be chosen as the winner  |
| [mass_mailing_crm](mass-mailing-crm.md) | The pure `mass_mailing_crm` behavior lives in `packages/addon-mass-mailing-crm/lib/` and is exported from `@odoo/addon-mass-mailing-crm`. Models, tables, controllers, views, assets |
| [Mass mailing event SMS](mass-mailing-event-sms.md) | Odoo 20 `mass_mailing_event_sms` (Event Attendees SMS Marketing) extends `event.event` with two methods, `action_mass_mailing_attendees` and `action_invite_contacts`, each of which |
| [Mass mailing event track SMS](mass-mailing-event-track-sms.md) | Odoo 20 `mass_mailing_event_track_sms` (Track Speakers SMS Marketing) is an auto-install bridge with a single Python model extension. Its only behavior is to swap the form view on  |
| [Mass mailing on track speakers](mass-mailing-event-track.md) | Odoo 20 `mass_mailing_event_track` is a bridge between `website_event_track` and `mass_mailing`. It adds one method on `event.event` that opens the mass-mailing composer targeting  |
| [Mass Mailing Sale SMS](mass-mailing-sale-sms.md) | Odoo 20 `mass_mailing_sale_sms` (Mass mailing sms on sale orders) extends `utm.campaign` so SMS A/B tests can pick a winner by sale quotations or revenues. This slice adds the pure |
| [mass_mailing_sale](mass-mailing-sale.md) | The pure `mass_mailing_sale` behavior lives in `packages/addon-mass-mailing-sale/lib/` and is exported from `@odoo/addon-mass-mailing-sale`. ORM wiring, SQL execution, views, asset |
| [mass_mailing_slides](mass-mailing-slides.md) | The pure `mass_mailing_slides` bridge lives in `packages/addon-mass-mailing-slides/lib/` and is exported from `@odoo/addon-mass-mailing-slides`. The ORM action dispatch, `ir.model. |
| [Mass mailing SMS](mass-mailing-sms.md) | Odoo 20 `mass_mailing_sms` extends mass mailing with SMS mailings, SMS statistics and the SMS opt-out/short-link flow. This slice adds the pure behavior in `packages/addon-mass-mai |
| [Mass mailing themes](mass-mailing-themes.md) | Odoo 20 `mass_mailing_themes` is a data-only addon that registers email designer theme templates and their image attachments. It has no Python models, controllers, computes, constr |
| [Microsoft account](microsoft-account.md) | Odoo 20 `microsoft_account` is a small hidden addon: 293 Python lines in the pinned checkout, `addons/microsoft_account/models/microsoft_service.py` (183), `controllers/main.py` (5 |
| [Microsoft Calendar sync](microsoft_calendar.md) | Odoo 20 `microsoft_calendar` extends `calendar` and `microsoft_account` with two-way synchronization between Odoo events/recurrences and Microsoft Outlook (Microsoft Graph). This s |
| [Microsoft Outlook](microsoft_outlook.md) | Odoo 20 `microsoft_outlook` adds Outlook/Office365 OAuth2 to `ir.mail_server` (outgoing SMTP) and `fetchmail.server` (incoming IMAP) through the `microsoft.outlook.mixin`, plus the |
| [Delivery and MRP management](mrp-delivery.md) | Odoo 20 `mrp_delivery` is a bridge addon (`depends: mrp, stock_delivery`, `auto_install`). Its only model extension is `stock.move.line._compute_sale_price` (`addons/mrp_delivery/m |
| [MRP landed costs](mrp-landed-costs.md) | Pure `mrp_landed_costs` behavior lives in `packages/addon-mrp-landed-costs/lib/` and is exported from `@odoo/addon-mrp-landed-costs`. The functions take plain values: no ORM, recor |
| [MRP product expiry](mrp-product-expiry.md) | Odoo 20 `mrp_product_expiry` extends `mrp.production` and the product-expiry confirmation wizard so that marking a manufacturing order done warns about expired component lots. Its  |
| [MRP repair bridge](mrp-repair.md) | Odoo 20 `mrp_repair` keeps its behavior in `addons/mrp_repair/models/` (`repair.py`, `production.py`, `stock_move.py`). This slice ports the pure computes, decisions, value shaping |
| [MRP subcontracting account](mrp-subcontracting-account.md) | Pure `mrp_subcontracting_account` behavior lives in `packages/addon-mrp-subcontracting-account/lib/` and is exported from `@odoo/addon-mrp-subcontracting-account`. The functions ta |
| [MRP subcontracting dropshipping](mrp-subcontracting-dropshipping.md) | Odoo 20 `mrp_subcontracting_dropshipping` pure behavior ported into `packages/addon-mrp-subcontracting-dropshipping`. Storage, ORM, views, data and controllers are out of scope; th |
| [MRP subcontracting purchase](mrp-subcontracting-purchase.md) | Pure `mrp_subcontracting_purchase` behavior lives in `packages/addon-mrp-subcontracting-purchase/lib/` and is exported from `@odoo/addon-mrp-subcontracting-purchase`. The functions |
| [MRP Subcontracting Repair](mrp-subcontracting-repair.md) | Odoo 20 `mrp_subcontracting_repair` is an empty bridge addon at the pinned `odoo-old` checkout (commit `67611077d3ee`). Its directory `addons/mrp_subcontracting_repair/` contains o |
| [MRP subcontracting](mrp-subcontracting.md) | Pure `mrp_subcontracting` behavior lives in `packages/addon-mrp-subcontracting/lib/` and is exported from `@odoo/addon-mrp-subcontracting`. The functions take plain values: no ORM, |
| [Partner autocomplete](partner-autocomplete.md) | Odoo 20 `partner_autocomplete` enriches partners/companies via IAP, provides autocomplete widgets and company auto-enrichment. This slice ports the pure behavior into `packages/add |
| [Payment Adyen](payment-adyen.md) | Odoo 20 `payment_adyen` is the Adyen payment provider: a `payment.provider` extension (credentials and request building), a `payment.token` shopper reference, a `payment.transactio |
| [Payment APS](payment-aps.md) | Odoo 20 `payment_aps` is the Amazon Payment Services (PayFort) provider: a `payment.provider` extension with four credential fields, a `payment.transaction` extension for the redir |
| [Payment AsiaPay](payment-asiapay.md) | Odoo 20 `payment_asiapay` is a payment provider addon (about 300 Python lines): `models/payment_provider.py` (112), `models/payment_transaction.py` (139), `controllers/main.py` (45 |
| [Authorize.Net payment provider (payment_authorize)](payment-authorize.md) | Odoo 20 `payment_authorize` adds the Authorize.Net payment provider (`code authorize`), extends `payment.token` and `payment.transaction`, and serves a direct-payment controller pl |
| [Payment Buckaroo](payment-buckaroo.md) | Odoo 20 `payment_buckaroo` is the Buckaroo payment provider. The Python side is `const.py` (50 lines), `models/payment_provider.py` (98 lines), `models/payment_transaction.py` (105 |
| [payment_demo](payment-demo.md) | Pure `payment_demo` behavior lives in `packages/addon-payment-demo/lib/` and is exported from `@odoo/addon-payment-demo`. Models, tables, controllers, views, assets and translation |
| [Payment DPO](payment-dpo.md) | Odoo 20 `payment_dpo` integrates DPO Pay (API v6) into the generic payment framework with the redirection flow. This slice adds the pure behavior in `packages/addon-payment-dpo`: o |
| [Payment ECPay](payment-ecpay.md) | Odoo 20 `payment_ecpay` is the ECPay (Taiwan) payment provider: a redirect (AIO checkout) flow with CheckMacValue-signed form payloads, a return route and a webhook that both verif |
| [Payment Flutterwave](payment-flutterwave.md) | Odoo 20 `payment_flutterwave` is the Flutterwave payment provider: `models/payment_provider.py` (109 lines), `models/payment_transaction.py` (211 lines), `models/payment_token.py`  |
| [Payment Iyzico](payment-iyzico.md) | Odoo 20 `payment_iyzico` is a payment provider addon: `const.py` (27 lines), `models/payment_provider.py` (120 lines), `models/payment_transaction.py` (146 lines) and `controllers/ |
| [Mercado Pago payment provider](payment-mercado-pago.md) | Odoo 20 `payment_mercado_pago` integrates Mercado Pago (Checkout Pro for the redirect flow, the Checkout API for payments, and the Card Payment Brick for the direct card flow). It  |
| [payment_mollie](payment-mollie.md) | Pure `payment_mollie` behavior lives in `packages/addon-payment-mollie` and is exported from `@odoo/addon-payment-mollie`. One root entry point, `index.ts`, exposes the constants,  |
| [Payment Paymob](payment-paymob.md) | Odoo 20 `payment_paymob` is the Paymob payment provider for the Middle East. The Python side is `const.py` (59 lines), `models/payment_provider.py` (281 lines), `models/payment_tra |
| [PayPal](payment-paypal.md) | Odoo 20 `payment_paypal` is a `payment` provider addon: PayPal models, routes, webhook handlers, OAuth onboarding, a payment-form JavaScript patch and the payment-method data recor |
| [Payment PayU](payment-payu.md) | Odoo 20 `payment_payu` is a payment provider addon: it adds the `payu` code and two credential fields to `payment.provider`, builds the signed redirect form payload for `payment.tr |
| [Payment QFPay](payment-qfpay.md) | Odoo 20 `payment_qfpay` is the QFPay payment provider for the Hong Kong market. `const.py` holds the routes, supported currencies, payment method mappings, SDK configuration and st |
| [Payment Razorpay](payment-razorpay.md) | Odoo 20 `payment_razorpay` is a Razorpay payment provider: it registers the provider code, its credentials and OAuth flow, builds order/customer/refund payloads, signs redirect and |
| [Payment Stripe](payment-stripe.md) | Odoo 20 `payment_stripe` is the Stripe payment provider: the provider feature flags, onboarding and webhook actions, the Stripe Connect payloads, the PaymentIntent/SetupIntent/cust |
| [Payment Worldline](payment-worldline.md) | Odoo 20 `payment_worldline` integrates the Worldline Direct API v2 as a `payment.provider`. The Python is `models/payment_provider.py` (129 lines), `models/payment_transaction.py`  |
| [Payment Custom (payment_custom)](payment_custom.md) | Odoo 20 `payment_custom` provides a custom payment provider for flows that do not integrate with an API (wire transfer and pay on invoice): it renders provider-specific processing  |
| [Populate](populate.md) | Odoo 20 `populate` (Hidden/Tools) generates synthetic data for performance testing. The addon defines blueprint models (XML/JSON definitions), session/job orchestration, a generato |
| [Portal Discuss](portal_discuss.md) | Odoo 20 `portal_discuss` is a small bridge addon that exposes Discuss conversations in the customer portal. It adds a portal home entry, an unread counter, two `/my/conversations`  |
| [Portal rating](portal_rating.md) | Odoo 20 `portal_rating` is an auto-installed bridge between `portal` and `rating`: it adds publisher-comment fields to `rating.rating`, exposes rating data through the portal chatt |
| [POS account python tax bridge](pos-account-tax-python.md) | Odoo 20 `pos_account_tax_python` is the auto-installed bridge between `account_tax_python` and `point_of_sale`: it lets POS evaluate python-formula taxes by loading the decoded for |
| [POS Adyen](pos-adyen.md) | Odoo 20 `pos_adyen` integrates Point of Sale with an Adyen payment terminal. It extends `pos.payment.method` (Adyen terminal config, request validation and proxy), `pos.payment` (c |
| [pos_discount](pos-discount.md) | Pure Odoo 20 `pos_discount` behavior lives in `packages/addon-pos-discount/` and is exported from `@odoo/addon-pos-discount` through its root entry point. Odoo references are to th |
| [POS Event (`pos_event`)](pos-event.md) | Odoo 20's `pos_event` addon links Point of Sale and Event: it loads event data into the POS, computes ticket/slot availability, edits registration answers from the order, cancels r |
| [POS Glory Cash](pos-glory-cash.md) | Odoo 20 `pos_glory_cash` integrates a Glory automatic cash machine with POS. The addon extends `pos.payment.method` with Glory connection fields and a `glory` cash-machine provider |
| [POS HR](pos-hr.md) | Odoo 20 `pos_hr` links Point of Sale with HR: employees log into a POS by PIN or barcode, get role-based access, become the cashier of orders, payments, sessions and cash moves, an |
| [POS loyalty](pos-loyalty.md) | Odoo 20 `pos_loyalty` extends `loyalty` and `point_of_sale` with loyalty programs, rules, rewards and cards on the POS order: point scoring on the server and in the cart, reward po |
| [POS MRP](pos-mrp.md) | `pos_mrp` is the link module between Point of Sale and MRP. Its pure behavior lives in `packages/addon-pos-mrp/lib/` and is exported from `@odoo/addon-pos-mrp`. The functions take  |
| [POS online payment](pos-online-payment.md) | Odoo 20 `pos_online_payment` lets a Point of Sale order be paid through a payment provider: the cashier requests an amount, the customer pays on the `/pos/pay` portal, the transact |
| [POS restaurant loyalty](pos-restaurant-loyalty.md) | Odoo 20 `pos_restaurant_loyalty` is a bridge module between `pos_restaurant` and `pos_loyalty` (`depends: ['pos_restaurant', 'pos_loyalty']`, `auto_install: True`). It contains no  |
| [POS restaurant](pos-restaurant.md) | Pure ports of Odoo 20's `pos_restaurant` addon live in `packages/addon-pos-restaurant` (implementation in `lib/`, exported from `@odoo/addon-pos-restaurant`). Odoo references are t |
| [POS sale loyalty](pos-sale-loyalty.md) | Odoo 20 `pos_sale_loyalty` is a glue addon (auto-installed when `pos_sale` and `pos_loyalty` are both installed) that prevents loyalty points from being double-counted when a sale  |
| [POS sale margin](pos-sale-margin.md) | Odoo 20 `pos_sale_margin` is a link module between Point of Sale and Sales Margin (`depends: ['pos_sale', 'sale_margin']`, `auto_install: True`). It extends the sales analysis repo |
| [POS sale stock bridges](pos-sale-stock.md) | Odoo 20 `pos_sale_stock` links the PoS to sales and stock: it extends `pos.order`, `pos.order.line`, `sale.order`, `sale.order.line`, `stock.picking`, `sale.report` and the PoS fro |
| [POS sale](pos-sale.md) | Odoo 20 `pos_sale` is the link module between Point of Sale and Sales (`depends: ['point_of_sale', 'sale_management']`). It links POS order lines to sale orders and sale order line |
| [POS self order sale](pos-self-order-sale.md) | Odoo 20 `pos_self_order_sale` is an auto-installed bridge between `pos_sale` and `pos_self_order`. At the pin it has one Python file with one `res.config.settings` onchange, one in |
| [POS self order SMS](pos-self-order-sms.md) | Odoo 20 `pos_self_order_sms` (POS Self Order SMS) sends an SMS receipt to the customer after a self-order is paid. It extends `pos.preset` with an SMS receipt template and hooks `p |
| [pos_self_order](pos-self-order.md) | Pure `pos_self_order` behavior lives in `packages/addon-pos-self-order/lib/` and is exported through the package root entry points `@odoo/addon-pos-self-order` (`index.ts`: models, |
| [PoS stock](pos-stock.md) | Odoo 20 `pos_stock` links the Point of Sale to stock: it creates pickings and moves for PoS orders, handles lot/serial numbers in the PoS UI, plans refund pickings, values stock at |
| [POS Bancontact Pay & Wero](pos_bancontact_pay.md) | Odoo 20 `pos_bancontact_pay` extends `point_of_sale` with Bancontact Pay / Wero QR payments via Payconiq: payment method fields and constraints, Bancontact payment create/cancel HT |
| [POS Cashdro](pos_cashdro.md) | Odoo 20 `pos_cashdro` integrates POS cash payments with a Cashdro automatic cash machine. It extends `pos.payment.method` with Cashdro connection fields and a `cashdro` cash-machin |
| [POS Cashmatic](pos_cashmatic.md) | Odoo 20 `pos_cashmatic` integrates Point of Sale with a Cashmatic cash machine (`depends: ['point_of_sale']`). It extends `pos.payment.method` with Cashmatic connection fields and  |
| [POS DPO Pay](pos_dpopay.md) | Odoo 20 `pos_dpopay` integrates DPO Pay POS payment terminals with Point of Sale (`depends: ['point_of_sale']`). It adds DPO Pay configuration and transaction fields on `pos.paymen |
| [Point of Sale UBL](pos_edi_ubl.md) | Odoo 20 `pos_edi_ubl` (pinned ref `67611077d3ee`, `addons/pos_edi_ubl/`) is a small bridge addon that exports a Point of Sale order as a UBL 2.1 document by inheriting `account.edi |
| [pos_hr_restaurant (Odoo 20 -> addon-pos-hr-restaurant)](pos_hr_restaurant.md) | - Odoo source: `odoo-old/addons/pos_hr_restaurant` (pinned ref `67611077d3ee`). - Manifest: `POS HR Restaurant`, depends on `pos_hr` and `pos_restaurant`, `auto_install: true`, ass |
| [POS iMin](pos_imin.md) | Odoo 20 addon `pos_imin` extends Point of Sale to support iMin ePOS printers without the IoT Box. It adds an `imin` printer type on `pos.printer`, blocks non-receipt use for that t |
| [POS Mercado Pago](pos_mercado_pago.md) | Odoo 20 `pos_mercado_pago` integrates POS payment methods with Mercado Pago Point Smart terminals: it adds Mercado Pago fields on `pos.payment.method`, builds Orders API requests,  |
| [POS Mollie](pos_mollie.md) | Odoo 20 `pos_mollie` integrates Mollie point-of-sale terminals with the POS payment flow. The addon extends `pos.payment.method` with Mollie terminal fields and API calls, adds a p |
| [POS online payment / self order](pos_online_payment_self_order.md) | Odoo 20 `pos_online_payment_self_order` bridges `pos_online_payment` and `pos_self_order`: it selects the self-order online payment method for self-order POS orders, guards the sel |
| [POS partner autocomplete](pos_partner_autocomplete.md) | Odoo 20 `pos_partner_autocomplete` is a link module between `partner_autocomplete` and `point_of_sale` (`depends: ['partner_autocomplete', 'point_of_sale']`, `auto_install: True`). |
| [pos_pine_labs](pos_pine_labs.md) | Odoo 20 `pos_pine_labs` (pinned ref `67611077d3ee`) adds Pine Labs terminal integration to POS. |
| [pos_qfpay](pos_qfpay.md) | Odoo 20 `pos_qfpay` (pinned ref `67611077d3ee`) adds QFPay terminal support to POS. |
| [POS Razorpay](pos_razorpay.md) | Odoo 20 `pos_razorpay` integrates Point of Sale with a Razorpay payment terminal (`depends: ['point_of_sale']`). It extends `pos.payment.method` with Razorpay credentials/mode fiel |
| [POS repair bridge](pos_repair.md) | Odoo 20 `pos_repair` links Point of Sale and Repairs (`depends: ['pos_stock', 'repair']`, `auto_install: True`). It prevents POS from creating duplicate stock moves for repair-link |
| [POS Safaricom](pos_safaricom.md) | Odoo 20 `pos_safaricom` integrates Point of Sale with Safaricom M-Pesa (`depends: ['point_of_sale']`). It adds M-Pesa Express (STK Push) and Lipa na M-PESA (C2B QR/transaction list |
| [pos_sale_delivery — Odoo parity diff](pos_sale_delivery.md) | > Compared against Odoo 20 addon `pos_sale_delivery` at pinned ref `67611077d3ee`. > Source: `odoo-old/addons/pos_sale_delivery/` (manifest, `models/sale_order.py`, `models/pos_ord |
| [pos_self_order_bancontact_pay (Odoo 20 -> addon-pos-self-order-bancontact-pay)](pos_self_order_bancontact_pay.md) | Source: `odoo-old/addons/pos_self_order_bancontact_pay` (pinned ref `67611077d3ee`). |
| [POS Self Order Pine Labs](pos_self_order_pine_labs.md) | Odoo 20 `pos_self_order_pine_labs` bridges self-order kiosk payments to Pine Labs (`depends: ['pos_pine_labs', 'pos_self_order']`, `auto_install: True`). It adds a Pine-Labs-specif |
| [POS self-order QFPay](pos_self_order_qfpay.md) | Odoo 20 `pos_self_order_qfpay` is a bridge addon that depends on `pos_qfpay` and `pos_self_order` (`auto_install: True`). It extends `pos.payment.method` so QFPay webhooks received |
| [POS self-order Razorpay](pos_self_order_razorpay.md) | Odoo 20 `pos_self_order_razorpay` bridges `pos_self_order` (kiosk/mobile self ordering) with the Razorpay POS terminal payment provider: it computes a deterministic Razorpay refere |
| [POS SMS](pos_sms.md) | Odoo 20 `pos_sms` (POS - SMS) links the Point of Sale to SMS so an order receipt can be sent by text (`depends: ['point_of_sale', 'sms']`). It adds an SMS receipt template on `pos. |
| [`pos_stripe` (Odoo 20) parity and port status](pos_stripe.md) | Source: `odoo-old/addons/pos_stripe` (pinned ref `67611077d3ee`). |
| [POS SumUp](pos_sumup.md) | Odoo 20 `pos_sumup` integrates Point of Sale with a SumUp payment terminal: it extends `pos.payment.method` with SumUp credentials and reader pairing, and adds a webhook controller |
| [POS Viva.com](pos_viva_com.md) | Odoo 20 `pos_viva_com` integrates Viva.com payment terminals with Point of Sale: it extends `pos.payment.method` with Viva.com credentials and API calls, extends `pos.payment` with |
| [POS Worldline parity ledger](pos_worldline.md) | This ledger covers the Odoo 20 `pos_worldline` addon at pinned ref `67611077d3ee` (`addons/pos_worldline/`): |
| [Printer](printer.md) | Odoo 20 `printer` defines `printer.printer`, extends `ir.actions.report` with printer links and print-job generation, and adds a `select.printers.wizard` for choosing printers. Thi |
| [privacy_lookup](privacy-lookup.md) | Pure `privacy_lookup` decisions live in `packages/addon-privacy-lookup/lib/` and are exported from `@odoo/addon-privacy-lookup`. The SQL lookup, ORM models, transient wizard action |
| [Project expenses bridge](project-hr-expense.md) | Odoo 20 `project_hr_expense` is the bridge between Project and HR Expense: it lets an expense created or computed in a project context take the project's analytic distribution, ope |
| [Project HR skills](project-hr-skills.md) | Odoo 20 `project_hr_skills` (Project - Skills) adds the assignees' HR skills to project tasks and to the task analysis report, and a skills filter to the task search view. At the p |
| [Project mail plugin](project-mail-plugin.md) | Odoo 20 `project_mail_plugin` is the auto-installed bridge between `project` and `mail_plugin`. The whole Python side is one controller, `controllers/mail_plugin.py` (192 lines): i |
| [Project MRP account bridge](project-mrp-account.md) | Odoo 20 `project_mrp_account` links manufacturing orders and their analytic costs to projects: it propagates a project's analytic account/distribution to MO raw/finished moves and  |
| [Project MRP Stock Landed Costs](project-mrp-stock-landed-costs.md) | Odoo 20 `project_mrp_stock_landed_costs` (Project MRP Landed Costs) is an auto-installed technical bridge: its entire Python side is one 13-line file extending `stock.valuation.adj |
| [Project MRP bridge](project-mrp.md) | Odoo 20 `project_mrp` links manufacturing to projects: `project_id` on `mrp.bom` and `mrp.production`, project-aware production computes and actions, BoM and manufacturing-order co |
| [Project purchase stock bridge](project-purchase-stock.md) | Odoo 20 `project_purchase_stock` (Project - Purchase - Stock) links purchase orders and their generated stock pickings to projects. At the pinned checkout (`67611077d3ee`) it has n |
| [Project purchase bridge](project-purchase.md) | Odoo 20 `project_purchase` links purchase orders to projects and feeds the project's analytic accounts into purchase order line distributions. At the pin it has three model files,  |
| [Project stock account](project-stock-account.md) | Odoo 20 `project_stock_account` bridges stock pickings, projects and analytic accounting: the analytic lines of a picking take the project's analytic distribution, and the mandator |
| [Project stock landed costs](project-stock-landed-costs.md) | Odoo 20 `project_stock_landed_costs` is an auto-install technical bridge that puts the picking project's analytic distribution on the account move lines generated by landed costs.  |
| [Project To-Do](project-todo.md) | Odoo 20 `project_todo` (To-Do) is the private-task app on top of `project`: a to-do is a `project.task` without a project, the systray activity group is split into To-Do and Task,  |
| [Purchase alternative stock](purchase-alternative-stock.md) | Odoo 20 `purchase_alternative_stock` bridges `purchase_alternative` and `purchase_stock`: it shows the vendor on-time delivery rate on alternative PO lines and carries stock pickin |
| [Purchase alternative behavior](purchase-alternative.md) | Pure `purchase_alternative` behavior lives in `packages/addon-purchase-alternative/lib/` and is exported from `@odoo/addon-purchase-alternative`. The functions take plain values: n |
| [purchase_edi_ubl_bis3](purchase-edi-ubl-bis3.md) | The pure `purchase_edi_ubl_bis3` decisions live in `packages/addon-purchase-edi-ubl-bis3/lib/` and are exported from `@odoo/addon-purchase-edi-ubl-bis3`. XML building/parsing, tax  |
| [Purchase and MRP](purchase-mrp.md) | Pure `purchase_mrp` behavior lives in `packages/addon-purchase-mrp/lib/` and is exported from `@odoo/addon-purchase-mrp`. The functions take plain values: no ORM, recordset, databa |
| [purchase_product_matrix](purchase-product-matrix.md) | Pure `purchase_product_matrix` behavior lives in `packages/addon-purchase-product-matrix/lib/` and is exported from `@odoo/addon-purchase-product-matrix`. The purchase order record |
| [Purchase requisition stock](purchase-requisition-stock.md) | Pure `purchase_requisition_stock` behavior lives in `packages/addon-purchase-requisition-stock/lib/` and is exported from `@odoo/addon-purchase-requisition-stock`. The functions ta |
| [Purchase requisition behavior](purchase-requisition.md) | Pure `purchase.requisition`, `purchase.requisition.line`, the `purchase.order` bridge and the `product.product` seller filter live in `packages/addon-purchase-requisition/lib/` and |
| [Rating](rating.md) | Odoo 20 `rating` adds customer ratings on top of `mail`: the `rating.rating` model, the `rating.mixin` and `rating.parent.mixin` abstract mixins, extensions of `mail.message` and ` |
| [Resource mail](resource-mail.md) | Odoo 20 `resource_mail` is a small bridge between `resource` and `mail`: it lets the mail avatar widgets and the avatar card show `resource.resource` records, adds the resource typ |
| [RPC endpoints](rpc.md) | Odoo 20 `rpc` is the HTTP surface of the XML-RPC, JSON-RPC and JSON-2 endpoints: four controllers, no models and no data. This slice ports its pure behavior into `packages/addon-rp |
| [Sale EDI UBL](sale-edi-ubl.md) | Odoo 20 `sale_edi_ubl` imports electronic orders in UBL BIS3 (Peppol Order 3.5) and exports sale orders in the same syntax. It also stores customer product references (partner + re |
| [Sale expense margin](sale-expense-margin.md) | Pure `sale_expense_margin` behavior lives in `packages/addon-sale-expense-margin/lib/` and is exported from `@odoo/addon-sale-expense-margin`. The functions take plain values: no r |
| [Sale expense](sale-expense.md) | Pure `sale_expense` behavior lives in `packages/addon-sale-expense/lib/` and is exported from `@odoo/addon-sale-expense`. The functions take plain values: no ORM, recordset, databa |
| [sale_gelato](sale-gelato.md) | Pure `sale_gelato` behavior lives in `packages/addon-sale-gelato/lib/` and is exported from `@odoo/addon-sale-gelato`. Recordsets, ORM writes, HTTP calls, post-commit hooks, mail a |
| [Sale loyalty delivery behavior](sale-loyalty-delivery.md) | Pure, database-free behavior of Odoo 20's `sale_loyalty_delivery` lives in `packages/addon-sale-loyalty-delivery/lib/` and is exported from the single root entry point `packages/ad |
| [Sale loyalty behavior](sale-loyalty.md) | Pure `sale_loyalty` behavior lives in `packages/addon-sale-loyalty/lib/` and is exported from `@odoo/addon-sale-loyalty`. The functions take plain values: no ORM, recordset, databa |
| [sale_margin](sale-margin.md) | Pure `sale_margin` behavior lives in `packages/addon-sale-margin/lib/` and is exported from `@odoo/addon-sale-margin`. The ORM fields, views, report, demo data, assets and translat |
| [Sale MRP margin](sale-mrp-margin.md) | Odoo 20 `sale_mrp_margin` (Sale Mrp Margin, "Handle BoM prices to compute sale margin") is a glue addon at the pinned commit `67611077d3ee`. Its tree is `__init__.py` (2 lines, lic |
| [Sale MRP bridges](sale-mrp.md) | Odoo 20 `sale_mrp` links `sale_stock` and `mrp`. It extends `mrp.bom`, `mrp.production`, `sale.order`, `sale.order.line`, `stock.move`, `stock.warehouse.orderpoint` and `stock.rule |
| [Sale PDF quotation builder behavior](sale-pdf-quote-builder.md) | The pure `sale_pdf_quote_builder` behavior lives in `packages/addon-sale-pdf-quote-builder/lib/` and is exported from `@odoo/addon-sale-pdf-quote-builder`. The functions take plain |
| [sale_product_matrix](sale-product-matrix.md) | Pure `sale_product_matrix` behavior lives in `packages/addon-sale-product-matrix/lib/` and is exported from `@odoo/addon-sale-product-matrix`. Recordsets, onchanges, `default_get`, |
| [sale_project_stock_account (Odoo 20 -> rewrite)](sale-project-stock-account.md) | - Odoo source (pinned): `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/sale_project_stock_account/` (commit `67611077d3ee`) - Rewrite package: `packages/addon-sale-project-stoc |
| [Sale project stock bridges](sale-project-stock.md) | Odoo 20 `sale_project_stock` adds inventory-transfer traceability to the project profitability report and reinvoices stock pickings onto the project's sales order. Its Python code  |
| [Sale purchase project bridge](sale-purchase-project.md) | Odoo 20 `sale_purchase_project` is an `auto_install` technical bridge between `sale_purchase`, `project_purchase` and `sale_project`. Its pure behavior lives in `packages/addon-sal |
| [Sale purchase stock behavior](sale-purchase-stock.md) | Pure `sale_purchase_stock` behavior lives in `packages/addon-sale-purchase-stock/lib/` and is exported from `@odoo/addon-sale-purchase-stock`. The functions take plain values: no O |
| [Sale service](sale-service.md) | Odoo 20 `sale_service` (Sales - Service) extends `sale.order.line` so that service lines are named with their order, partner and unit price in the services apps, and so that the se |
| [Sale stock margin](sale-stock-margin.md) | Pure `sale_stock_margin` behavior lives in `packages/addon-sale-stock-margin/lib/` and is exported from `@odoo/addon-sale-stock-margin` through its root `index.ts`. The functions t |
| [sale_timesheet_margin](sale-timesheet-margin.md) | Pure `sale_timesheet_margin` behavior lives in `packages/addon-sale-timesheet-margin/lib/` and is exported from `@odoo/addon-sale-timesheet-margin`. The functions take plain values |
| [Sale timesheet](sale-timesheet.md) | Odoo 20 `sale_timesheet` sells time: it links timesheet lines to sales order items, derives the billable type and pricing of a project, keeps employee mappings and tasks in sync wi |
| [Sales team addon](sales-team.md) | Odoo 20 `sales_team` addon: `crm.tag`, `crm.team` (sales-team inherited part), `crm.team.member` and `res.users` sales-team fields, plus the `crm_team_form` JS controller. Pure beh |
| [SMS Twilio](sms-twilio.md) | Odoo 20 `sms_twilio` (Twilio SMS) adds Twilio as an SMS provider: a company chooses between the IAP service and Twilio, stores its Account SID and auth token, and manages the Twili |
| [Snailmail Account](snailmail-account.md) | Odoo 20 `snailmail_account` (Snail Mail - Account) adds postal sending to account moves: it exposes the `snailmail` sending method, warns when a snailmail-selected invoice partner  |
| [Snailmail](snailmail.md) | Odoo 20 `snailmail` posts documents as physical letters through the IAP Snailmail (Pingen) service: it renders a report PDF, creates a `snailmail.letter`, sends it, tracks its stat |
| [Social media behavior](social-media.md) | Odoo 20's `social_media` addon only adds eight Char fields to `res.company` (`social_twitter`, `social_facebook`, `social_github`, `social_linkedin`, `social_youtube`, `social_inst |
| [Stock delivery](stock-delivery.md) | Odoo 20 `stock_delivery` (Delivery - Stock) bridges stock transfers with delivery carriers: packages and commodities for the provider API, carrier propagation, shipping weights, la |
| [Stock dropshipping](stock-dropshipping.md) | Odoo 20 `stock_dropshipping` (Drop Shipping) adds a dropship operation type and a procurement route that sends goods straight from a vendor to the customer. This slice ports its pu |
| [Stock landed costs](stock-landed-costs.md) | Odoo 20 `stock_landed_costs` adds landed cost documents that allocate extra costs over the moves of selected transfers and push the result into stock valuation, plus the vendor bil |
| [Survey CRM](survey-crm.md) | Odoo 20 `survey_crm` is the bridge between `survey` and `crm`: it flags lead-generating answers and questions, creates a `crm.lead` from the answers of a submitted survey, builds t |
| [Website blog](website-blog.md) | Odoo 20's `website_blog` addon holds the blog, tag and post models, the public blog controllers, the website search integration, the blog snippet filter and the frontend/blog-build |
| [Cloudflare Turnstile](website-cf-turnstile.md) | Odoo 20 `website_cf_turnstile` puts a Cloudflare Turnstile widget on website forms: an `ir.http` override verifies the submitted token against Cloudflare's siteverify API, two `res |
| [Website CRM partner assign behavior](website-crm-partner-assign.md) | Pure `website_crm_partner_assign` behavior lives in `packages/addon-website-crm-partner-assign/lib/` and is exported from `@odoo/addon-website-crm-partner-assign`. The functions ta |
| [Website CRM SMS](website-crm-sms.md) | Odoo 20 `website_crm_sms` ("Send SMS to Visitor with leads") extends `website.visitor` with two methods, `_check_for_sms_composer` and `_prepare_sms_composer_context`. The whole ad |
| [Website CRM (Contact Form)](website-crm.md) | Odoo 20 `website_crm` ("Contact Form") generates CRM leads from website forms. Its Python side is three model files (`models/crm_lead.py`, `models/website_visitor.py`, `models/webs |
| [Website customer](website-customer.md) | Odoo 20 `website_customer` publishes customers as references on the website: the `/customers` list and detail pages, industry/country/tag filters, a sitemap and a small `res.partne |
| [Website event booth sale](website-event-booth-sale.md) | Odoo 20 `website_event_booth_sale` bridges website booth registration with eCommerce checkout: it lets visitors register a booth through the cart, adds booth registrations to sale  |
| [Website event booth](website-event-booth.md) | Odoo 20 `website_event_booth` is the website layer of `event_booth`: it adds a booth menu to the event website, an exhibitor registration flow (booth selection, contact details, co |
| [Website event CRM behavior](website-event-crm.md) | Pure `website_event_crm` behavior lives in `packages/addon-website-event-crm/lib/` and is exported from `@odoo/addon-website-event-crm`. The functions take plain values: no ORM, re |
| [Website event exhibitors](website-event-exhibitor.md) | Odoo 20's `website_event_exhibitor` addon manages event sponsors and exhibitors: the sponsor and sponsor-type models, the exhibitor website menu on events, and the exhibitor list a |
| [Website event sale](website-event-sale.md) | Odoo 20 `website_event_sale` sells event tickets through the eCommerce cart: it links cart lines to tickets and slots, limits ticket quantities to the seats left, plans the cancell |
| [website_event_track_live](website-event-track-live.md) | Pure `website_event_track_live` behavior lives in `packages/addon-website-event-track-live/lib/` and is exported from `@odoo/addon-website-event-track-live`. Recordsets, the ORM, t |
| [Website event track quiz](website-event-track-quiz.md) | Odoo 20 `website_event_track_quiz` adds quizzes to event tracks: `event.quiz` with questions and answers, quiz fields on `event.track` and `event.track.visitor`, a community-menu c |
| [Website event track](website-event-track.md) | Odoo 20 `website_event_track` ("Advanced Events") extends the website event with tracks (talks), speakers, an agenda, a proposal form, a location display and a PWA. The rewrite add |
| [Website event](website-event.md) | Odoo 20 `website_event` is the website layer of the `event` addon: it extends `event.event`, `event.registration`, `event.slot`, `event.tag`, `event.tag.category`, `event.type`, `w |
| [Website form](website-form.md) | Odoo 20 folded the former `website_form` addon into the `website` module, so the reference path `addons/website_form` does not exist in the pinned checkout. The behavior is read fr |
| [Website forum](website-forum.md) | Odoo 20 `website_forum` is the forum addon: forums, posts (questions and answers), tags, votes, comments, moderation queues, karma rights, website search, structured data and the p |
| [Website Google Map](website-google-map.md) | Odoo 20 `website_google_map` (Google Maps) is a website addon with no model of its own. Its only Python code is the `GoogleMap` HTTP controller, which builds partner map data and r |
| [Website HR recruitment](website-hr-recruitment.md) | Odoo 20 `website_hr_recruitment` extends `hr.job`, `hr.applicant`, `hr.department`, `hr.recruitment.source`, `website.published.multi.mixin` and `website` with the online jobs page |
| [Website links](website-links.md) | Odoo 20 `website_links` extends `link.tracker` with a website-aware short URL host and a statistics action, and adds the `WebsiteUrl` controller behind `/r`, `/website_links/new`,  |
| [Website Live Chat](website-livechat.md) | Odoo 20 `website_livechat` (Website Live Chat) bridges website visitors and `im_livechat`: it links livechat channels to website visitors, lets operators send chat requests to visi |
| [Website mail](website-mail.md) | Odoo 20 `website_mail` is the auto-installed bridge between `website` and `mail`: it loads mail's frontend translations on the website, flags the publisher warranty message as a we |
| [Website mass mailing SMS](website-mass-mailing-sms.md) | Odoo 20 `website_mass_mailing_sms` (Newsletter Subscribe SMS Template) adds a mobile subscription option to the newsletter block. Its Python code is a single 23-line file, `addons/ |
| [Website partner](website-partner.md) | Odoo 20 `website_partner` extends `res.partner` with website publication fields, a partner page controller and Schema.org structured data. This slice ports its pure behavior into ` |
| [Website payment](website-payment.md) | Odoo 20 `website_payment` is a bridge module that adds multi-website support to payment providers. It inherits `payment.provider`, `res.config.settings` and the payment portal cont |
| [Website profile](website-profile.md) | Odoo 20 `website_profile` lets website visitors see user profiles, ranks and badges, and validates a user's email to grant karma. It extends `res.users` (website-related inherited  |
| [Website project](website-project.md) | Odoo 20 `website_project` (Online Task Submission) adds a task submission form to the website and portal templates for the submitted task. This slice adds the pure behavior in `pac |
| [Website sale collect (Click & Collect)](website-sale-collect.md) | Odoo 20 `website_sale_collect` is the Click & Collect addon: it lets a customer pick a store as the delivery location, checks the store's stock, shows opening hours, and enables th |
| [Website sale delivery behavior](website-sale-delivery.md) | Pure `website_sale_delivery` behavior lives in `packages/addon-website-sale-delivery/lib/` and is exported from `@odoo/addon-website-sale-delivery`. The functions take plain values |
| [Website sale loyalty](website-sale-loyalty.md) | Odoo 20 `website_sale_loyalty` is the e-commerce bridge on top of `website_sale`, `website_links` and `sale_loyalty`: it restricts loyalty programs and triggers to the order's webs |
| [website_sale_mass_mailing](website-sale-mass-mailing.md) | Pure `website_sale_mass_mailing` (Checkout Newsletter) decisions live in `packages/addon-website-sale-mass-mailing/lib/` and are exported from `@odoo/addon-website-sale-mass-mailin |
| [Website sale MRP](website-sale-mrp.md) | Odoo 20 `website_sale_mrp` is the "Kit Availability" bridge between eCommerce and manufacturing kits. Its only Python model code is `sale.order._get_unavailable_quantity_from_kits` |
| [website_sale_project](website-sale-project.md) | Odoo 20 `website_sale_project` (Website Sale - Project) is a bridge addon that adds `project_id` and `task_id` to `withdrawal.request`, creates a `project.task` when a withdrawal r |
| [Sell courses bridge (website_sale_slides)](website-sale-slides.md) | Odoo 20 `website_sale_slides` ("Sell Courses", depends on `website_slides` and `website_sale`) sells courses as products: it extends `product.product`, `product.template`, `sale.or |
| [Website sale stock](website-sale-stock.md) | Odoo 20 `website_sale_stock` connects `website_sale` with `sale_stock` and `stock_delivery`: it makes shop availability warehouse-aware, attaches pickup point addresses to delivery |
| [Website sale behavior](website-sale.md) | Pure `website_sale` behavior lives in `packages/addon-website-sale/lib/` and is exported from `@odoo/addon-website-sale`. The functions take plain values: no ORM, recordset, reques |
| [website_slides_forum](website-slides-forum.md) | Pure, database-free ports of Odoo 20 `website_slides_forum` bridge behavior (`odoo-old/addons/website_slides_forum`, pinned `67611077d3ee`). |
| [Website slides survey (course certifications)](website-slides-survey.md) | Odoo 20 `website_slides_survey` ("Course Certifications", `auto_install`, depends on `website_slides` and `survey`) turns a course slide into a certification backed by a survey. It |
| [Website slides](website-slides.md) | Odoo 20 `website_slides` ("eLearning", depends on `website`, `slides`, `survey`, `digest`, `mail`, `utm`, `gamification`, `rating` and `portal`) turns the base `slides` addon into  |
| [Website SMS](website-sms.md) | Odoo 20 `website_sms` (Send SMS to Visitor) extends `website.visitor` with the three methods that open the SMS composer for a visitor linked to a partner with a phone number. It is |
| [Website timesheet](website-timesheet.md) | Odoo 20 `website_timesheet` is the "Hide Portal Timesheet Information" addon. It depends on `website` and `hr_timesheet` and auto-installs. Its entire Python side is `models/accoun |
| [Website (core)](website.md) | Odoo 20 `website` is the CMS foundation: page URL management, menus, SEO metadata, publishing, visitors, languages, themes, redirects and the sitemap. This slice ports its pure, DB |
| [Website address autocomplete](website_address_autocomplete.md) | Odoo 20 `website_address_autocomplete` bridges `website` and `google_address_autocomplete`: it stores a Google Places API key per website, exposes it in website settings, makes the |
| [Website CRM IAP Reveal](website_crm_iap_reveal.md) | Odoo 20 `website_crm_iap_reveal` ("Lead Generation From Website Visits") creates CRM leads/opportunities from website visitor IPs by matching reveal rules, calling the IAP reveal s |
| [Website CRM Livechat (Lead Livechat Sessions)](website_crm_livechat.md) | Odoo 20 `website_crm_livechat` ("Lead Livechat Sessions") links leads to livechat/website visitors: it names chatbot-created leads after the visitor, links the visitor to the lead, |
| [website event booth exhibitor](website_event_booth_exhibitor.md) | Ledger present; see file for scope and parity status. |
| [Website event booth sale exhibitor](website_event_booth_sale_exhibitor.md) | Odoo 20 `website_event_booth_sale_exhibitor` is a small bridge between `website_event_exhibitor` and `website_event_booth_sale`: it adds sponsor fields to `event.booth.registration |
| [Website event track live quiz](website_event_track_live_quiz.md) | Odoo 20 `website_event_track_live_quiz` (bridge: "Quiz on Live Event Tracks") glues `website_event_track_live` and `website_event_track_quiz` so a quiz can be taken from the live t |
| [Website HR recruitment livechat](website_hr_recruitment_livechat.md) | Odoo 20 `website_hr_recruitment_livechat` is a bridge addon with no Python logic (only `__manifest__.py` and demo data). It depends on `website_hr_recruitment` and `im_livechat` an |
| [Website mail group](website_mail_group.md) | Odoo 20 `website_mail_group` is the auto-installed bridge between `mail_group` and `website`: it adds a "Go to Website" action on `mail.group`, exposes a public JSON-RPC endpoint t |
| [Attachment indexation](attachment-indexation.md) | `attachment_indexation` pure decisions: indexable type detection, text cleaning, CSV escaping and checksum cache-key policy; binary parser/ORM runtime unported |
| [Onboarding](onboarding.md) | `onboarding` pure decisions: progress states, completion computation, just_done consolidation/setting and panel-state result shaping; ORM/actions/UI runtime unported |
| [Web-client track addons](web-track.md) | Web/html_builder/web_hierarchy/web_unsplash/theme_default handled via apps/web refactor track; no fake empty packages; parity unknown |
| [Spreadsheet](spreadsheet.md) | `spreadsheet` pure helpers: column/cell refs, strftime format mapping and date serial conversion; ORM/o_spreadsheet runtime unported |
| [My Subscription](mysubscription.md) | `mysubscription` pure decisions: subscription-active check, dashboard payload shaping/visibility and IAP-data gate; external services/ORM/UI unported |
| [Spreadsheet dashboard](spreadsheet_dashboard.md) | Spreadsheet dashboard base addon (ORM/file/ACL/runtime coupled); no fake package; unported |
| [Spreadsheet dashboard child addons](spreadsheet_dashboard_children.md) | Spreadsheet dashboard data-only child addons; no fake packages; unported pending runtime/domain parity |
| [Website](website.md) | `website` core pure behavior: URL/domain normalization, unique page paths and template keys, IDNA and indexable URL decisions, page/homepage matching and most-specific selection, menu URL/tree/active/visibility/hierarchy rules, SEO metadata and JSON-LD values, publishing state and write plans, visitor token/statistics/inactivity decisions, hreflang and language defaults, current-website and cookie decisions, CDN/Plausible/client-action URLs, third-party tracker blocking, template/theme selection, redirect validation and serving, sitemap entries, priorities, chunking and index locations, and the website search text/threshold helpers |
| [Mail plugin](mail-plugin.md) | `mail_plugin` partner lookup/create payloads, record search domain and terms, log-email plan and attachments, auth code encode/decode and access-token decisions, authorization redirect, Outlook bearer decision, model/translation whitelists and translation merge |
| [Payment Stripe](payment-stripe.md) | `payment_stripe` pure behavior: provider feature flags, connection/onboarding constraints and onboarding/webhook plans, Connect account and account-link payloads, inline payment form values, PaymentIntent/SetupIntent/customer/refund payloads, mandate options, transaction lookup and status update plans, amount and token extraction, webhook routing, refund decisions and HMAC-SHA256 signature verification, shipping address payload |
| [POS loyalty](pos-loyalty.md) | `pos_loyalty` pure behavior: POS program/config filtering, loyalty payload fields and domains, rule scoring and product grouping, reward point costs and domain normalization, card status and get-or-create plans, order-line loyalty prices, program points (earned, available, spent), refund reversal, order reward-cost allocation and history movement grouping, code application plans and receipt/report payload extras |
| [POS sale](pos-sale.md) | `pos_sale` pure behavior: sale order ↔ POS line amounts and invoiced quantities, sale line conversion and read, POS order invoice values and sync decisions, down payment defaults and matching, report rows, load hooks and the pure frontend helpers |
| [Website CRM Contact Form](website-crm.md) | crm.lead website form values, visitor page views and merge fields, website default-team domain, lead confidence order, website.visitor lead count, contact fallback, inactivity domain and message composer decisions |
| [Website event](website-event.md) | `website_event` pure behavior: event website cover defaults, share/register/website URLs, participation and visibility decisions and search domains, time data, company check, tracking subtype, menu state/entries/update, unlink and save plans, page view keys and copies; event registration website fields and base URL; slot open filter; tag/category/type website defaults; website CTA, search scopes/controllers/details and event page template; visitor event statistics, display name, email/phone, registered ids, search and inactive domains and merge plan; snippet filter event samples |
| [Website sale](website-sale.md) | `website_sale` pure behavior: checkout alerts and step completion, breadcrumb selection, public category display/search helpers, pricelist availability and website selection, product ribbon assignment, wishlist current/merge/gc, withdrawal form normalization and order lookup, attribute display grouping and extra price, cart readiness and quantity helpers, cart line display helpers, and Google Merchant Center feed values |
| [Website slides](website-slides.md) | `website_slides` pure behavior: slugs and website paths; channel enroll/visibility/membership, upload/publish and karma rights; member and slide statistics, completion percentages, new content and prerequisites; partner completion state machine, next slide, invitation link/expiry and completion karma; slide category ordering and navigation; video URL parsing, slide types, embed codes and embed referers; quiz answer validation, reward selections, quiz info and earned karma; resource values, download URLs and constraints; search details; defaults and create/write value preparation; the invitation wizard plan |
| [Website event sale](website-event-sale.md) | `website_event_sale` pure behavior: ticket discount display and the JSON-LD offer price, the pricelist-item event warning, product image/placeholder/zero-price extensions, cart line lookup and creation values, ticket quantity limits and errors, the registration cancellation plan, and the abandoned-cart, customer-address and checkout seat-readiness decisions |
| [Website form](website-form.md) | `website_form` (folded into `website` in Odoo 20): signature payload and HMAC, writable/authorized field decisions, compatible form models, blacklist default and whitelist plan, field-in-use scan, controller error/success values, input filters, form data extraction, mail.mail and custom-content insertion plans, attachment plans, form builder cache/model/type helpers and file-upload validation |
| [Website HR recruitment](website-hr-recruitment.md) | `website_hr_recruitment` pure behavior: job website/full URLs, publication onchange, archive write plan, open-website action, breadcrumbs, applicant base URL and form stage selection, tracker URL, website search detail/results/scopes/controllers and JobPosting JSON-LD |
| [Website links](website-links.md) | `website_links` pure behavior: the `link.tracker` short-URL host compute and statistics action, the `WebsiteUrl` controller decisions (empty URL, page values, code rename plan, statistics render/redirect), and the `get_base_url` priority chain and safe `urljoin` they rely on |
| [Website mail](website-mail.md) | `website_mail` follow widget subscription decisions, effective partner and follower info, frontend translation modules and the publisher warranty website flag |
| [Website payment](website-payment.md) | Website-aware provider filtering and the incompatible-website report; base URL priority over the request url root; provider copy website propagation; the installed-providers settings domain; payment snippet method expansion, display order, code deduplication, Python limit slicing and cache control; website id forwarding |
| [Website profile](website-profile.md) | `website_profile` pure behavior: profile access and avatar visibility, karma minimum default, email-validation token/params/URL and karma grant, URL-from info, user value builders, badge/rank page domains and ordering, leaderboard domain/paging/gain boundaries/positions, rank progress and karma-gain display, profile edit checks and portal email-reset predicate |
| [Website sale delivery](website-sale-delivery.md) | `website_sale_delivery` (merged into `website_sale`) pure behavior: delivery estimate settings and day window, delivery amount and rate display, delivery method domain/selection and delivery-line plans, express checkout pricing, and checkout delivery values |
| [Website sale stock](website-sale-stock.md) | `website_sale_stock` pure extensions: warehouse-aware free quantity and availability warehouse, website order warehouse compute, pickup address parent/domain/plan, checkout and delivery wizard defaults, carrier pickup support and location responses, settings warehouse domain |
| [Website slides survey](website-slides-survey.md) | `website_slides_survey` course certifications: slide certification name, mark-complete lock, preview flag, icon and type overrides; certification counts and channel mapping; challenge category plan; certification URL plan; failed-attempt membership plan and slide-partner detach; scoring-success, completed and certified-member plans; certified-members and survey-channels actions; the survey unlink guard message |
| [Website SMS](website-sms.md) | `website_sms` visitor SMS composer: the partner-phone check, the composer context and the send action with its singleton and no-phone guards; views, i18n and the composer itself stay out |
| [Website event booth](website-event-booth.md) | `website_event_booth` extensions: event and event-type booth menu computes, menu update fields and type matching, exhibitor menu entry, booth menu domain and selection value; booth registration contact defaults, additional partner values with the active language, registration contact values, error checks and success payload; booth selection values, requested-booth domain and plan, availability payload, available-booth domain and choices, register redirect URL |
| [Website event CRM](website-event-crm.md) | `website_event_crm` extensions: registration answer lead description markup, description field list and visitor/language lead values |
| [Website event track](website-event-track.md) | `website_event_track` pure behavior: track speaker/contact sync, date and duration resolution, track/CTA time data, one-day, stage legends and publication, wishlist/reminder decisions, visitor matching, search details and tag grouping, suggestion ranking, calendar description/urls/iCal values, track count and website menu propagation, website app name/webmanifest, website visitor wishlist and merge plans, location display schedule |
| [Website Google Map](website-google-map.md) | website_google_map controller pure behavior: partner id parsing, map domains and limit, partner map payload (address, coordinates), customer/partner URL and script-safe JSON template values |
| [Website project](website-project.md) | `website_project` pure behavior: the project.task customer and company name related fields, the website form project.task partner defaults, the custom content assembly (email label, Other Information title, default field content, metadata, Markup escaping) and the write/log plan, and the email-based extraction that moves partner fields into the custom text |
| [Website sale collect](website-sale-collect.md) | `website_sale_collect` Click & Collect pure behavior: pickup location formatting and Haversine distance, stock values widget data, delivery method defaults and constraints, Pay on site provider filtering and status message, sale order stock checks and pickup/delivery plans, warehouse opening hours and closing dates, website in-store method selection and available quantity, and the product combination-info decisions |
| [Website sale loyalty](website-sale-loyalty.md) | `website_sale_loyalty` pure behavior: website program/trigger domains and timezone, nominative program access, reward/coupon auto-claim and pending-coupon plans, claimable card domain and reward filters, merged website reward lines, cart quantity and tracking helpers, free shipping/threshold line selection, abandoned coupon collection, promo code uniqueness per website, coupon share wizard URL/validations, promotion progress bars and reward product display |
| [Website sale MRP](website-sale-mrp.md) | `website_sale_mrp` kit availability: the unavailable quantity from kit cart lines, and the `sale_mrp` component quantity aggregation it calls |
| [Website timesheet](website-timesheet.md) | `website_timesheet` portal timesheet visibility: the `account.analytic.line._show_portal_timesheets` override gated on the `hr_timesheet.portal_timesheets` portal entry and its `show_in_portal` flag |
| [Brazil localization](l10n-br.md) | CPF/CNPJ validation, address and zip-range helpers, fiscal-position selection, document-type and journal decisions, Pix QR payload and validation, chart template data/defaults and the tax report structure |
| [France localization](l10n-fr.md) | France/DOM country helpers, accounting unalterability and closing sequence, SIREN/SIRET/TVA identifiers and validation, chart-template defaults and data, tax report structure, FEC export decisions |
| [Germany localization](l10n-de.md) | SKR03/SKR04 chart and tax bundle, chart-template defaults, UStVA tax report structure and account tags, Steuernummer validation, company/account/move/DATEV decisions |
| [Italy localization](l10n-it.md) | Italian chart and tax bundle, chart-template defaults, exoneration and split-payment decisions, monthly/annual/withholding report structure and the VP14 carryover override |
| [Netherlands localization](l10n-nl.md) | Dutch chart data, VAT report structure, chart-template defaults and hooks, partner identifiers / SBR OB number |
| [Poland localization](l10n-pl.md) | Chart/tax bundle, chart-template defaults, VAT tax report structure, taxable supply date decisions, bank-verification payment checks, API response parsing and merge plan, GTU codes, tax office display name |
| [Spain localization](l10n-es.md) | Partner identification (NIF/IDOtro priority, freelancer VAT, is_company), invoice-type classification, VAT regime codes and applicability, chart-template defaults and the Canary tax/fiscal-position switch |
| [Switzerland localization](l10n-ch.md) | Swiss QR-bill payload and checks, QRR/SCOR references, invoice and wizard decisions, chart-template defaults and the VAT report structure |
| [Austria localization](l10n-at.md) | Austrian chart/tax bundle, U1/U30 report structure, chart template defaults, liquidity and utility-bank tag plans, 3.2 tag migration decision |
| [Belgium localization](l10n-be.md) | Belgian chart data and template defaults, OGM-VCS structured communication, selections, the VAT-disabled toggle and the VAT Return report structure |
| [Denmark localization](l10n-dk.md) | Danish chart/tax/report data, chart defaults, Nemhandel endpoint/mode/send/response decisions and OIOUBL export helpers |
| [Finland localization](l10n-fi.md) | Finnish payment references, chart/tax bundle, VAT report structure and chart-template defaults |
| [Mexico localization](l10n-mx.md) | Chart, tax, tag and asset bundle, chart-template defaults and parent mapping, balance-tag and credit-note account rules, SAT tax selections and the DIOT report structure |
| [Norway localization](l10n-no.md) | Chart template defaults, account/tax/group data, tax report structure, KID references, organisation/VAT checks, partner country deduction and Norway UBL export rules |
| [Portugal localization](l10n-pt.md) | Chart, tax, group and fiscal-position bundle data, chart-template defaults, the PT price-included rounding policy and the VAT report structure |
| [Romania localization](l10n-ro.md) | Chart-template defaults, account/tax/group/fiscal-position bundle, D300 report structure, NRC partner field, fiscal-position mapping and 1.1 migration targets |
| [Sweden localization](l10n-se.md) | OCR payment references (Luhn, OCR2/3/4, vendor OCR checks), organization number from VAT, chart/tax data bundle, Skatterapport structure and chart-template defaults |
| [Greece localization](l10n-gr.md) | Greek chart/tax bundle, chart-template defaults, VAT (ΑΦΜ) validation and the FPA tax report structure |
| [Hungary localization](l10n-hu.md) | Chart template defaults, HU VAT/TIN helpers, delivery-date decisions and the HU tax report structure |
| [India localization](l10n-in.md) | GSTIN/PAN/TAN identity and warnings, GST treatment/registration/tax activation, place of supply and fiscal state, GSTR-1/2 section mapping, invoice label and GST sequence rule, HSN helpers and summary, GST tax types and line codes, self-invoice totals/sequence/posting checks, chart-template defaults and fiscal tax lists, settings and wizard decisions |
| [Indonesia localization](l10n-id.md) | Indonesian chart/tax bundle, chart-template defaults, 11/12 DPP tax-totals display and QRIS QR decisions |
| [Ireland localization](l10n-ie.md) | Chart template defaults, the account/tax/tag/group/fiscal-position bundle, cash-tag decisions, IE VAT validation and the VAT3/VIES tax report structure |
| [Argentina localization](l10n-ar.md) | ARCA identification codes and CUIT/DNI/CBU checks, partner AFIP identification, document-type formatting and letters, journal POS/letters/codes, invoice concepts/dates/VAT checks/amount mapping, chart-template bundle and defaults |
| [Australia localization](l10n-au.md) | Chart template defaults, the account/tax/tag/group/fiscal-position/depreciation bundle, ABA account-number detection, DGST balancing and invoice-report decisions, the res.company fields and the ten BAS report structures |
| [Chile localization](l10n-cl.md) | RUT/RUN validation and partner identifiers, chart-template defaults, document-type decisions and domains, SII tax-total decisions, the chart/tax bundle and the F29 report structure |
| [Ecuador localization](l10n-ec.md) | Ecuadorian chart/tax bundle, Reports 104/103/105 structures, partner identification and ATS codes, cédula/RUC validation, document numbering and domains, invoice sequences, journal/company/tax-group helpers and chart-template defaults |
| [Japan localization](l10n-jp.md) | `l10n_jp` chart-template defaults, chart/tax bundle (accounts, tags, groups, fiscal positions, depreciation models, taxes) and the JCT tax report structure |
| [Peru localization](l10n-pe.md) | Chart/tax/document-type bundle, chart-template defaults, SUNAT partner identification (DNI/RUC), address helpers, document domain and number formatting, EDI tax selections |
| [Thailand localization](l10n-th.md) | Chart data bundle and template defaults, PromptPay QR payload and checks, partner/Tax ID helpers, tax invoice amounts and printed lines, credit/debit note amounts, withholding and 50 Tawi decisions, P.P. 30 VAT report structure |
| [Uruguay localization](l10n-uy.md) | Uruguayan chart/tax bundle, template defaults, document number formatting, document families and domain builder, company document flag, CI/NIE identifiers, portal whitelist, RUT check and the tax report structure |
| [Dominican Republic localization](l10n-do.md) | DO chart bundle and template defaults, cedula/RNC identifiers, e-CF document types and domain, DGII 606 selections and NCF, IT-1 tax report structure |
| [Guatemala localization](l10n-gt.md) | GT CUI validation, partner identifier metadata and portal whitelist; chart template defaults; account, tax, tax-group and depreciation data |
| [Bolivia localization](l10n-bo.md) | Chart template defaults, account/tax/tax-group/fiscal-position data, account-code padding and family match, price-include, tax-group and tax-closing decisions, account closure and the Form 200 v.5 report structure |
| [Costa Rica localization](l10n-cr.md) | Chart template defaults, account/tax/tax-group bundle data, account xmlid convention, tax account closure and country helper |
| [Honduras localization](l10n-hn.md) | Chart template defaults, account/tax/tax-group data, account-code padding and family match, price-include, tax-group and tax-closing decisions, account closure |
| [Panama localization](l10n-pa.md) | Chart, tax-group, tax, fiscal-position, document-type and depreciation definitions; chart template defaults; country address data; partner identifier metadata, corregimiento domain/onchanges and address fields; company documents decision; city/corregimiento constraint rules |
| [Bahrain localization](l10n-bh.md) | Chart of accounts, tax groups, taxes with repartition lines, fiscal positions, chart-template defaults, GCC invoice-title decision, fiscal-position matching and the full/simplified VAT return structures |
| [Bangladesh localization](l10n-bd.md) | Chart-template defaults, account/tax/group data, parent-prefix mapping and demo withholding tax |
| [Benin localization](l10n-bj.md) | SYSCOHADA/SYSCEBNL chart template defaults, tax groups, taxes with repartition lines, fiscal positions and the VAT report structure |
| [Bulgaria localization](l10n-bg.md) | BG chart/tax bundle, tax report structure and formula references, chart-template defaults, fiscal-position binding and taxable-supply-date decisions |
| [Burkina Faso localization](l10n-bf.md) | SYSCOHADA/SYSCEBNL chart template defaults, tax groups, taxes with repartition lines, fiscal positions and the VAT report structure |
| [Canada localization](l10n-ca.md) | Chart-template defaults and province tax selection, fiscal-position sequencing, PST/QST display decisions, the chart/tax bundle and the GST/HST and provincial tax report structures, Canadian business-number validation |
| [Congo localization](l10n-cg.md) | SYSCOHADA/SYSCEBNL chart-template defaults, CG tax/tax-group/fiscal-position data and the VAT report structure |
| [DR Congo localization](l10n-cd.md) | SYSCOHADA/SYSCEBNL chart-template defaults, CD tax/tax-group/fiscal-position data and the VAT report structure |
| [Algeria localization](l10n-dz.md) | Chart-template defaults and account-code padding, the Algerian chart/tax bundle counts, and the tax report structure |
| [Cameroon localization](l10n-cm.md) | SYSCOHADA (companies) and SYSCEBNL (associations) chart-template defaults, tax groups, taxes, fiscal positions and the VAT report structure |
| [Colombia localization](l10n-co.md) | DIAN partner identification and code table, additional identifier metadata, portal whitelist, and the CO account/tax/group/depreciation bundle with chart-template defaults |
| [Equatorial Guinea localization](l10n-gq.md) | gq/gq_syscebnl chart template defaults, CSV tax bundles (groups, taxes, repartition lines, fiscal positions) and the VAT report structure |
| [Estonia localization](l10n-ee.md) | EE chart/tax/fiscal-position bundle, chart-template defaults, KMD report structure and KMD arithmetic, KMD INF codes |
| [Ethiopia localization](l10n-et.md) | Ethiopian chart-template defaults, the chart/tax bundle and the Tax Report structure |
| [Gabon localization](l10n-ga.md) | SYSCOHADA (companies) and SYSCEBNL (associations) chart-template defaults, the GA/GA_SYSCEBNL tax, tax-group and fiscal-position definitions, and the VAT report structure |
| [Georgia localization](l10n-ge.md) | Georgian chart-template defaults, the chart/tax/fiscal-position bundle and the VAT Report structure |
| [Ivory Coast localization](l10n-ci.md) | CI chart tax data, chart-template defaults and the VAT report structure |
| [Croatia localization](l10n-hr.md) | `l10n_hr` chart-template defaults, the RRIF account/tax/group/fiscal-position bundle, the tax-account closure and the PDV tax-report structure |
| [Kenya localization](l10n-ke.md) | Chart template defaults and chart data bundle, KRA item-code catalog and domains, tax item-code onchange, OSCU flag, withholding-certificate visibility and the VAT/WH report structures |
| [Korea localization](l10n-kr.md) | KR chart/tax/tag bundle, chart-template defaults, proof-of-issuance decisions, address layout and the two VAT report structures |
| [Kuwait localization](l10n-kw.md) | KW chart bundle (169 account rows) and chart-template defaults (`code_digits` 6, 20 company account fields), account-code normalization |
| [Latvia localization](l10n-lv.md) | Latvian chart template defaults and code padding, the account/tax-group/tax/fiscal-position/tag bundle, and the PVN VAT report structure |
| [Lithuania localization](l10n-lt.md) | Lithuanian chart/tax/tag bundle, chart-template defaults, liquidity and utility-bank tag decisions and the FR0600 VAT declaration report structure |
| [Luxembourg localization](l10n-lu.md) | LU chart/tax/tag/fiscal-position bundle, chart-template and reconcile defaults, account code padding, and the tax report structure |
| [Morocco localization](l10n-ma.md) | Chart/tax data, chart-template defaults, VAT report structure and the ICE header/portal helpers |
| [Malta localization](l10n-mt.md) | Chart-template defaults, the chart/tax/fiscal-position bundle, the VAT report structure and the 1.1 tax-grid migration plan |
| [Mauritius localization](l10n-mu.md) | Chart-template defaults, the chart/tax/fiscal-position bundle, the VAT3 report structure, invoice report selection and company-details BRN |
| [Nigeria localization](l10n-ng.md) | Chart-template mappings over the generic COA, tax/group/fiscal-position data and the VAT + withholding VAT report structures |
| [Philippines localization](l10n-ph.md) | Partner name split and BIR identifiers, CAS invoice values and report selection, payment aggregation, chart/tax bundle and template defaults, 2550Q/2551Q report structure |
| [Pakistan localization](l10n-pk.md) | Chart-template defaults, the PK chart/tax bundle data, NTN/CNIC identifier validation and e-invoicing onboarding decisions |
| [Türkiye localization](l10n-tr.md) | Turkish tax number validation, partner/company/tax-office helpers, sales return account decisions, fiscal position tax map, chart-template defaults and the KDV and stamp tax report structures |
| [Taiwan localization](l10n-tw.md) | Chart-template defaults, account/tax/group/fiscal-position/city data, country and TWD settings, and the 401/403/404 tax report structures |
| [Cyprus localization](l10n-cy.md) | Cyprus chart template defaults, the account/tax/group/fiscal-position bundle and the VAT tax report structure |
| [Czech localization](l10n-cz.md) | Czech chart and tax bundle, chart-template defaults, VAT Return structure, tax office registry, CZK QR payload and CZ move date decisions |
| [New Zealand localization](l10n-nz.md) | NZ chart template defaults, chart/tax/group/fiscal-position bundle, GST report structure, invoice report selection, activated currencies and v1.2 label migration helpers |
| [United Arab Emirates localization](l10n-ae.md) | Chart template defaults, emirate selection, the chart/tax bundle and the VAT201 report structure |
| [Cambodia localization](l10n-kh.md) | KHQR/Bakong payload and bank helpers, chart-template defaults, and the chart/tax bundle (accounts, tax groups, taxes, fiscal positions) |
| [Egypt localization](l10n-eg.md) | ETA tax code selection, chart template defaults, outstanding accounts, chart/tax data, tax and withholding report structure, EDI and journal onboarding decisions |
| [Guyana localization](l10n-gf.md) | The l10n_gf manifest descriptor and the gf chart template override from l10n_fr_account (six code digits, fr_comp parent, tax-tag template rewrite); the French chart data, identifier helpers and i18n stay out of scope |
| [Hong Kong localization](l10n-hk.md) | FPS QR payload and proxy validation, chart template defaults, the HK chart of accounts, tags and depreciation models |
| [Iraq localization](l10n-iq.md) | Chart-template defaults (code_digits 6 and the res.company account mapping), the IQ account/tax/tax-group template bundle, account-code normalization and parents-first account closure |
| [Jordan localization](l10n-jo.md) | Chart/tax/fiscal-position bundle, chart-template defaults and the GST Return report structure |
| [Kazakhstan localization](l10n-kz.md) | Chart/tax bundle (280 accounts, 4 groups, 3 fiscal positions, 24 taxes, 15 tags), chart template defaults and code padding, Form 300.00 report structure and formula reference readers |
| [Laos localization](l10n-la.md) | Chart-template defaults and account parent prefixes, the chart/tax/group/fiscal-position/depreciation bundle and the Form 01/ອມພ VAT return structure |
| [Monaco localization](l10n-mc.md) | Monaco manifest metadata, six-digit account codes on the French company chart parent, French tax-tag reuse, and the out-of-scope parent chart |
| [Martinique localization](l10n-mq.md) | MQ chart template chain and code digits, tag-template rewrite, country facts and groups, France/DOM-TOM company helpers, FEC legal-data decision, MQ fiscal positions |
| [Mongolia localization](l10n-mn.md) | Chart/tax bundle, chart-template defaults and the VAT repayment report structure |
| [Mozambique localization](l10n-mz.md) | Chart/tax/group/fiscal-position bundle counts and references, template defaults, account code padding, ancestor and tax-account closure, tax tag cross-reference and the 23-expression MZ tax report structure |
| [Myanmar localization](l10n-mm.md) | MMQR payload builder, merchant id/terminal id constraints, QR error messages, chart-template defaults and the MM chart/tax bundle |
| [Niger localization](l10n-ne.md) | NE chart-template defaults, SYSCOHADA/SYSCEBNL tax, tax-group and fiscal-position data, and the VAT Report structure |
| [Sri Lanka localization](l10n-lk.md) | Tax invoice sequence format and qualification, VAT registration detection, chart-template defaults and bundle, VAT-001/WHT-001 report structure and invoice-report display decisions |
| [Israel localization](l10n-il.md) | Chart data (accounts, taxes, tax groups, fiscal positions, account tags), chart-template defaults and the VAT report (PCN874) structure |
| [Malaysia localization](l10n-my.md) | Partner `IG` Tax ID classification, chart-template defaults and account-parent prefixes, SST-02 report structure, chart/tax/tag bundle data and the 1.1 migration filter |
| [North Macedonia localization](l10n-mk.md) | Chart-template defaults and account code padding, the deployment bundle (accounts, tax groups, taxes, fiscal positions, tag names), the VAT-04 report structure, and the `account.move` taxable supply date / currency rate date decisions |
| [Qatar localization](l10n-qa.md) | Chart template defaults, account template data, code normalization and the account hierarchy closure |
| [Oman localization](l10n-om.md) | Oman chart/tax/fiscal-position bundle, chart-template defaults, account-code normalization and the VAT Return report structure |
| [Réunion localization](l10n-re.md) | Réunion chart-template alias to the French company plan, tag dereference, France/DOM-TOM country helpers and French fiscal identifier decisions |
| [Rwanda localization](l10n-rw.md) | Chart template defaults, the chart/tax bundle (accounts, tax groups, fiscal positions, taxes) and the tax report structure |
| [Saudi Arabia localization](l10n-sa.md) | ZATCA Phase 1 QR and adjustment reasons, invoice type/title/delivery/reason decisions, confirmation datetime normalization, partner identifier metadata/TIN/exclusivity/company decision, chart and tax deployment data, chart-template defaults and schema gaps, attachment unlink guard, VAT and withholding report structures |
| [Serbia localization](l10n-rs.md) | Serbian chart data, chart-template defaults, account code padding, fiscal-position mapping and the VAT report structure |
| [Singapore localization](l10n-sg.md) | Chart/tax/group bundle, chart-template defaults, GST tax report structure, UEN validation and partner helpers, PayNow QR payload, customer-accounting GST, invoice-report and Peppol decisions |
| [Slovakia localization](l10n-sk.md) | PAY by square QR data model, framing and eligibility, the DPHv25 report structure, chart-template defaults, the SK chart/tax bundle, taxable supply date, SK_TIN identifier sync and print decisions |
| [Slovenia localization](l10n-si.md) | SI payment references, taxable supply date decisions, chart template defaults and data, address format and the DDV-O/IR/PD-O/PR report structures |
| [Chad localization](l10n-td.md) | SYSCOHADA/SYSCEBNL Chad chart-template defaults, tax groups, taxes, fiscal positions and the VAT report structure |
| [Senegal localization](l10n-sn.md) | `sn`/`sn_syscebnl` chart-template defaults, tax groups, taxes, fiscal positions and their tax maps, and the VAT report structure |
| [Togo localization](l10n-tg.md) | Chart template declarations, company defaults, tax/group/fiscal-position definitions and the VAT report structure |
| [Tunisia localization](l10n-tn.md) | Chart/tax bundle, chart-template defaults and Tax Report structure |
| [Ukraine localization](l10n-ua.md) | Chart-template defaults and the account/tax/tax-group/VAT-tag bundle |
| [Uzbekistan localization](l10n-uz.md) | Chart/tax/tag bundle data, chart-template defaults and the partner company heuristic |
| [Bulgaria localization ledger](l10n-bg-ledger.md) | Bulgarian VAT document type selections, journal document defaults and the account.move document type/number computes |
| [Croatia-Kuna localization](l10n-hr-kuna.md) | Chart template defaults and code padding, RRIF account/tax/group/fiscal-position bundle, account closure and the PDV tax report structure |
| [Denmark FIK localization](l10n-dk-fik.md) | FIK creditor number derivation and validation, FIK 71/75 payment reference generation and the reference model selection data |
| [DIN 5008 expense localization](l10n-din5008-expense.md) | DIN 5008 expense-report document title override and the shared h2 title chain |
| [DIN 5008 localization](l10n-din5008.md) | Paper formats and the PDF-export switch, document layout defaults, preview dates, address blocks, information rows, document titles, footer sections and the position-column setting |
| [DIN 5008 purchase localization](l10n-din5008-purchase.md) | DIN 5008 purchase-report model guard, information block rows, shipping address block and document title |
| [EU One Stop Shop (OSS)](l10n-eu-oss.md) | `l10n_eu_oss` maps and pure decisions: EU tax-rate, tag, account and field maps; OSS tax/group naming and creation plan; repartition lines; fiscal-position sequence placement; VAT-prefix country selection and the `base.europe` membership |
| [France - BIS3 for Chorus Pro](l10n-fr-facturx-chorus-pro.md) | `l10n_fr_facturx_chorus_pro` UBL BIS3 export extensions: Chorus Pro constraints (customer SIRET, French supplier SIRET, non-French supplier VAT), invoice header BuyerReference and OrderReference replacement, party identification by SIRET/scheme 0009 or VAT, party legal entity replacement; the France/DOM-TOM country code list and membership test; the `account.move` reference fields and the module-install alert are out of scope |
| [France - E-Invoicing (Approved Platform)](l10n-fr-pdp.md) | Flow 10 scope, reporting periods and validation, PDP statuses and CDAR responses, UBL 2.1 FR / Factur-X export decisions, partner and company helpers |
| [France payment branding](l10n-fr-payment.md) | France/DOM-TOM country codes, Worldline/CAWL provider branding selection and values, rebrand plans for created providers, company country changes, post-init and uninstall |
| [France PDP late payment penalty rate](l10n-fr-pdp-penalty-rate.md) | Semester start decisions, e-invoicing applicability, rate grouping and snapshot plan, IAP rate parsing/cache, note and warning formatting |
| [France time off](l10n-fr-hr-holidays.md) | French part-time leave applicability, pushed date bounds, legal-day duration with public holidays, company reference time type and work-entry gap filling |
| [Gulf Cooperation Council invoice](l10n-gcc-invoice.md) | `l10n_gcc_invoice` pure decisions: GCC country-group company helper, invoice report selection, invoice-title hook, bilingual line name, per-line tax amount and section totals, product display-name Arabic numeral spacing |
| [India E-waybill through IRN](l10n-in-ewaybill-irn.md) | IRN payload builders, process-through-IRN decision, partner details, IRN response values and error decisions |
| [Indian Bill of Entry](l10n-in-boe.md) | BOE eligibility and selected-bill checks, transfer selection and domains, currency rate, assessable line values, line amounts and totals, BOE bill, landed cost, valuation and custom-duty product values |
| [Indian e-waybill](l10n-in-ewaybill.md) | E-waybill JSON payload (document, partners, addresses, transportation, item lines and tax totals), GSTIN/state-code/pincode resolution, HSN/UoM/rounding helpers, validation checks, government error codes and cancellation payload |
| [India Time Off localization](l10n-in-hr-holidays.md) | Sandwich leave day counting and policies, full-day request decision, linked-leave walks, duration and neighbour write plans, optional holiday display, company guard, unlink domain and date check, calendar events |
| [LATAM invoice document](l10n-latam-invoice-document.md) | Document type display and formatting hooks, journal and move "Use Documents?" decisions, document-type domain and selection, name and sequence decisions, posted-document checks, reversal and debit-note wizard values and invoice report columns |
| [Mayotte localization](l10n-yt.md) | Manifest contract, Mayotte country applicability and chart delegation; l10n_yt has no models or data of its own |
| [OHADA (SYSCOHADA/SYSCEBNL) localization](l10n-syscohada.md) | Chart template names and code digits, company account defaults for both templates, SYSCOHADA/SYSCEBNL account definitions, SYSCEBNL account groups, account-code padding and matching, chart data verification |
| [Philippines invoice discount privileges](l10n-ph-invoice.md) | SC/PWD/special privilege master data and category scopes, wizard scoping and previews, privilege discount amounts, tax and price-unit adjustments, discount allocation plan, BIR CAS invoice report values |
| [South Africa localization](l10n-za.md) | Chart template defaults, account/tax/group/tag template data and the VAT tax report structure |
| [Uganda localization](l10n-ug.md) | Chart/tax bundle, chart-template defaults, tax-reference account closure, account-code padding and the Sections C/D/F tax report structure |
| [Venezuela localization](l10n-ve.md) | Venezuelan chart-template defaults and the account/tax/tax-group bundle; the addon has no report, fiscal-validation or partner/company helper code |
| [Australia & New Zealand UBL PINT](l10n-anz-ubl-pint.md) | `l10n_anz_ubl_pint` pure behavior: PINT A-NZ filename and customization id, billing profile id, GST-registration tax category remap and `O` percent clearing, AU/NZ party legal entity identifiers, the A-NZ export constraints, import file identification and the partner format/builder selections |
| [Central African Republic localization](l10n-cf.md) | SYSCOHADA/SYSCEBNL chart-template defaults composed over the ported parent chart, tax groups, taxes, fiscal positions and the VAT report structure |
| [Comoros localization](l10n-km.md) | Chart template defaults and parent merge order, tax groups, fiscal positions and taxes for the km and km_syscebnl charts, the shared VAT report structure and its tag/aggregation references |
| [Guadeloupe localization](l10n-gp.md) | Manifest-only French chart wrapper: the gp chart template, parent chain, tag rewrite, country fallback, Guadeloupe country data, French overseas helpers, VAT/SIREN identifiers, FEC legal-id decision and fiscal position rows |
| [Guinea-Bissau localization](l10n-gw.md) | Chart-template defaults for the SYSCOHADA/SYSCEBNL overlays, tax group/tax/fiscal position definitions and the VAT report structure |
| [Guinea localization](l10n-gn.md) | GN chart/tax bundle for the SYSCOHADA and SYSCEBNL templates, chart-template defaults, VAT report structure and the fiscal-position decision |
| [Indonesia e-Faktur (Coretax)](l10n-id-efaktur-coretax.md) | Coretax codes, partner TKU/is_company helpers, tax-group validation, download and document linking decisions, invoice/line/XML payload builders |
| [LATAM checks](l10n-latam-check.md) | Check and payment decisions, operation chains, blocking warnings and undo guards, liquidity lines, payment register and mass transfer wizards, journal payment methods and chart template fragments |
| [Mauritania localization](l10n-mr.md) | Chart/tax bundle, chart template defaults, fiscal position tax alternatives and the Tax Report structure |
| [Mauritius accounting](l10n-mu-account.md) | Chart-template defaults, chart/tax/fiscal-position definitions, the VAT3 report structure, invoice report selection and company-details BRN |
| [Tanzania localization](l10n-tz-account.md) | Chart-template defaults, account/tax/group/fiscal-position template data and the Tax Report structure |
| [UAE UBL PINT](l10n-ae-ubl-pint.md) | PINT AE customization ids, document type codes, party/legal-entity and routing identifier nodes, payment means, order and billing references, tax category nodes, AE document constraints, exchange rate and invoice period values, line price/extension/classification nodes, move/partner/line error decisions, transaction type flags, import decoding and file identification, Peppol document types and alerts aggregation |
| [US accounting localization](l10n-us-account.md) | Chart-template defaults and state tax map, US chart/tax/depreciation bundle, jurisdiction onchange and form domains/contexts, parent-tax constraint, zero-line report predicate, partner-bank BIC and direct-deposit settings, tax report structure |
| [Zambia localization](l10n-zm-account.md) | Chart-template defaults, ZM chart/tax/tag data, the VAT Return report structure and the invoice-report selection |
| [DIN 5008 repair localization](l10n-din5008-repair.md) | DIN 5008 repair-order model guard, information block rows, document title, address block plan and printing-date default |
| [Kenya Tremol EDI localization](l10n-ke-edi-tremol.md) | Tremol fiscal-device message serialisers (open receipt, sale lines, close receipt, read datetime), invoice configuration checks, Send & Print warnings/alerts/proforma decisions, client-action descriptor, device reply parsing, discount redistribution and proxy/commercial defaults |
| [Lebanon localization](l10n-lb-account.md) | Chart bundle (585 accounts, 3 tax groups, 2 fiscal positions, 8 taxes), company template defaults, fiscal-position tax map and auto-apply, account code normalization |
| [Croatia e-invoicing](l10n-hr-edi.md) | CIUS HR UBL export decisions and extension node, fiscalization numbers and sequence format, payment-unreported predicates, import profile and rejection reference, sending constraints, MojEracun state and API planning |
| [Greece localization](l10n-gr-edi.md) | myDATA invoice and expense-classification payload values, pre-send validation, classification tables and helpers, Greek CIUS (UBL GR) node helpers and business rules, send/state decisions, partner and VAT helpers |
| [Hungary EDI localization](l10n-hu-edi.md) | NAV 3.0 invoice XML payload, pre-send checks, NAV flow actions and status transitions, tax audit export selection, VAT/bank/UoM helpers and request signing |
| [Italy e-invoicing](l10n-it-edi.md) | FatturaPA TDxx document type selection and mapping, partner and company EDI values and export checks, Italian VAT and codice fiscale validation, payment methods, withholding/pension tax kinds, SdI notification state machine, export formatters, filename generation, line/tax-line payload builders and the PKCS#7 signature removal |
| [Poland KSeF (FA(3)) localization](l10n-pl-edi.md) | KSeF FA(3) payload values and tax-tag amounts, invoice type, VAT/NIP helpers, QR link, bill importer, status and send decisions, payment block, KSeF API decisions and the metadata window walk |
| [Romania e-invoicing](l10n-ro-edi.md) | CIUS-RO UBL party/address/document values and SPV constraints, E-Factura state and message plans, E-Factura request values, ANAF OAuth token decoding, partner routing and CPV display name |
| [Spain Veri*Factu EDI](l10n-es-edi-verifactu.md) | AEAT Veri*Factu record rendering (IDFactura, operation, Desglose, totals, chaining and fingerprint), validation, ClaveRegimen catalogs, QR URL, endpoints, batch response parsing and sending decisions, document/move state decisions |
| [Egypt ETA e-invoicing](l10n-eg-edi-eta.md) | ETA canonical serialization and document UUID, client domains/URLs/request decisions, document type and export decisions, partner tax type and address validators, ETA address payload, invoice JSON builder and line data, submission state/QR/response decisions, attachment guards, currency-rate warning |
| [India e-waybill for stock](l10n-in-ewaybill-stock.md) | Stock e-waybill document mapping (company, document, seller/buyer partners), picking-state and HSN checks, reset/challan/print guards, stock move tax details and item payload, picking create/name/unlink decisions |
| [India sale localization](l10n-in-sale.md) | Sale-order fiscal-position state selection and grouping, reseller partner domain and invoice value propagation, price-adjustment qty-invoiced decision |
| [Jordan localization](l10n-jo-edi.md) | JoFotara e-invoicing: invoice type codes, UBL 2.1 export values and 9-decimal precision, refund line matching, submission validation and send decisions |
| [Malaysia e-invoicing](l10n-my-edi.md) | MyInvois export decisions: document types and originals, TIN/party identification, address subentity codes, tax grouping, exchange rate and prepaid amounts, constraints and messages, consolidation domains/lines/batches, document state and error mapping, proxy/branch/sequence decisions |
| [Pakistan EDI](l10n-pk-edi.md) | FBR e-invoice payload builders, per-line tax grouping and rate decisions, export validation alerts, FBR response parsing, sandbox scenario preparation and SRO uniqueness checks |
| [Saudi Arabia EDI](l10n-sa-edi.md) | ZATCA UBL export decisions, tax-id/category helpers, invoice-type codes, document state and submission outcomes, QR TLV payloads, CSR values and API/portal/attachment decisions |
| [Taiwan ECPay e-invoicing](l10n-tw-edi-ecpay.md) | ECPay tax types, invoice/allowance checks and payloads, item-list amounts, send/allowance applicability and file decisions, state/button decisions, API response mappings and reversal values |
| [Vietnam SInvoice E-invoicing](l10n-vn-edi-viettel.md) | SInvoice service requests and responses, ZIP XML extraction and phone/date formatting; invoice JSON payload (general, buyer/seller, items, tax breakdowns), pre-send validation, state and symbol decisions, payment-status and reversal plans |
| [Indian e-invoice behavior](l10n-in-edi.md) | E-invoice JSON payload builders, GSTIN and HSN helpers, partner/line validators, export and state decisions, action/context builders and error handling |
| [Italy Declaration of Intent](l10n-it-edi-doi.md) | Declaration state machine and amounts, threshold and validity warnings, move/sale-order amount replay, selection and copy decisions, window actions, unlink guards and chart-template payload values |
| [Mali localization](l10n-ml.md) | Chart-template defaults for the ml/ml_syscebnl charts, tax/tax-group/fiscal-position definitions and the VAT report structure |
| [Spain TicketBAI EDI](l10n-es-edi-tbai.md) | Spain localization TicketBAI: agency URLs, Spanish tax-id and recipient identification, sequence/number, CRC-8 and TBAI ID/QR, licences, regime codes, state and send decisions, pre-send validators and domains, DesgloseIVA breakdown and totals, line amounts, agency responses, LROE values and vendor-bill IVA grouping |
| [Belgium POS localization](l10n-be-pos.md) | `pos.config` create mapping: the Belgian company check, the 'Round to 0.05' cash rounding search order and the three rounding values |
| [DIN 5008 sale localization](l10n-din5008-sale.md) | DIN 5008 sale-report model guard, quotation/order information rows, secondary and main address blocks with the VAT line, document title, position column and unit-price monetary options |
| [Ecuador sale localization](l10n-ec-sale.md) | SRI payment method mapping and defaults, sale-to-invoice SRI payment propagation, portal payment-method filtering |
| [Finland sale localization](l10n-fi-sale.md) | Finnish payment reference normalization (3..19 digits), the 7/3/1 check digit, the payment reference builder and the sale-order reference write mapping |
| [Italy sale e-invoicing](l10n-it-edi-sale.md) | `l10n_it_edi_sale` pure behavior: the sale-order origin-document/CIG/CUP values copied to the invoice, the public-administration partner flag and the origin-document-type selection; the sidecar columns are storage and the view is out of scope |
| [Italy stock DDT](l10n-it-stock-ddt.md) | DDT document-type mapping and direct-invoice flag, FIFO picking-to-invoice links, DDT set/action/template values, DDT print predicate, transport selections and sequence values |
| [Spain eCommerce](l10n-es-website-sale.md) | Simplified-invoice limit comparisons, checkout VAT requirement, website simplified-journal field domain and selection, chart-template simplified journal values |
| [Spain stock batch DeCA](l10n-es-stock-batch.md) | DeCA attachments of a batch's pickings, fiscal country code, and the DeCA print action plan (deliveries only, draft/cancel refusal, wizard context) |
| [Spain stock DeCA](l10n-es-stock.md) | `l10n_es_stock` pure ports: the DeCA print validation and wizard action, the attachment DeCA picking domain and per-attachment count, the attachment pickings window action, the wizard attachment name/values, access-token URL, report data and download action, and the report destination grouping (sale consignee) |
| [United Arab Emirates POS localization](l10n-ae-pos.md) | POS receipt AE condition and header title flags |
| [GCC POS localization](l10n-gcc-pos.md) | POS receipt conditions, settlement detection, GCC country predicate and dual-language label/title decisions |
| [Spain eCommerce ID types](l10n-es-website-sale-id-type.md) | Checkout identification requirement by country, state, amount limit and EU OSS; VAT optional billing fields; identifier presence; ID-type selector form values, stored-identifier resubmission and address validation |
| [Spain SII EDI](l10n-es-edi-sii.md) | SII invoice payload builder and tax breakdown, configuration validators, export/state decisions, journal dashboard domains, batch grouping and Spanish partner identification |
| [Indonesia POS localization](l10n-id-pos.md) | QRIS payment-status verification, QRIS transaction model and uuid lookup extension, pos.order link field, QR popup props and confirm decisions, QR context |
| [Spain Facturae EDI](l10n-es-edi-facturae.md) | Facturae invoice and line payload values, tax nodes and totals, party and administrative-center values, GLN/residence checks, import field mapping and tax domains, export readiness checks and send/reversal decisions |
| [Spain Point of Sale localization](l10n-es-pos.md) | Spanish POS configuration, simplified invoice decisions, invoice type/partner/journal mapping, receipt invoice name and payment-validation plan |
| [Spain POS TicketBAI](l10n-es-edi-tbai-pos.md) | POS TicketBAI refund reasons and config payload, data fields and EDI mode, order state/posting/QR/chain-retry decisions, saved-order and consolidated-invoice validations, document/attachment/credit-note values, VAT regime code, EDI values with sign handling, receipt QR data and web-client decisions |
| [Spain Veri*Factu POS](l10n-es-edi-verifactu-pos.md) | POS order Veri*Factu document state, warning and QR selection; simplified invoice names; record values; refund reasons; invoicing plans; POS data loading and receipt data |
| [Switzerland Point of Sale localization](l10n-ch-pos.md) | Swiss POS invoice bank partner: the pay-later (journal-less payment method) decision of `pos.order._get_partner_bank_id` |
| [Account EDI UBL/CII tests](l10n-account-edi-ubl-cii-tests.md) | `l10n_account_edi_ubl_cii_tests` pure test helpers: expected XML adaptation, xpath fixture patching, XML tree comparison, attachment encoding checks, record-value comparison, invoice attachment pipeline, import file description and AttachedDocument unwrapping, plus the transcribed import/export/filename/document-value cases |
| [Argentina Point of Sale localization](l10n-ar-pos.md) | POS field/model mapping, anonymous final consumer defaults and unlink protection, AFIP responsibility default, partner/invoicing decisions and ticket-validation layout |
| [Argentina stock localization](l10n-ar-stock.md) | Delivery guide flags, creation/send validation, CAI payload and range check, Remito document types, picking-type sequence mapping, batch buttons, cron domain/grouping and notification payloads |
| [Argentinean eCommerce](l10n-ar-website-sale.md) | Both-price shop and product-page display for Argentine websites, the tax-excluded price from mapped taxes (price-unit adaptation and price-included decisions), and the ARCA responsibility address-field decisions |
| [Chile localization](l10n-cl.md) | RUT validation and dotted VAT, SII taxpayer types and CL_RUN metadata, document-type classification and padding, the chart/tax/tag/document-type/report data, chart-template defaults, move document domains and post checks, sequences, SII totals and the DTE amount helpers |
| [Colombia localization](l10n-co.md) | DIAN partner identification, identifier metadata and portal whitelist, chart-template defaults, and the chart/tax/tax-group/depreciation bundle |
| [DIN 5008 stock localization](l10n-din5008-stock.md) | DIN 5008 delivery-report model guard, picking-type report names, delivery-address print decision and main address, secondary address block cells (vendor, warehouse, beneficiary, customer) with the VAT identifier line, and the document title |
| [Egypt E-Receipts POS](l10n-eg-edi-pos.md) | POS ETA state mapping and labels, auth request/credentials/token cache, receipt payload (header, buyer, seller, items, tax totals), QR URL and receipt QR decision, ETA response write plans, receipt validation and the POS frontend guards |
| [France localization](l10n-fr-account.md) | France/DOM-TOM country helpers, SIREN/SIRET validation, FR_SIRET/FR_SIREN partner identifiers, chart-template defaults and child-template delegation, FEC export formatting and decisions, tax report structure |
| [France PDP POS e-reporting](l10n-fr-pdp-pos.md) | POS transaction-entry and sale decisions, matched-transaction suppression, UBL CII XML need, and the POS entry branch of the Flow 10 move query |
| [France POS certification](l10n-fr-pos-cert.md) | POS order hash fields, Python value rendering, canonical hash string, SHA-256 chain and previous-order sequence, write/unlink guards, sales-closing intervals and totals, hash-integrity report, receipt line visibility and French POS session decisions |
| [GCC invoice stock account](l10n-gcc-invoice-stock-account.md) | SN/LN table bilingual header payloads of `l10n_gcc_invoice_stock_account`: the Arabic/English captions appended per column and the template identity; QWeb inheritance, report rendering and the `stock_account` lot values are out of scope |
| [Greece e-invoo direct bridge](l10n-gr-edi-e-invoo-bridge.md) | Methodoos direct API endpoint/headers/response reading, missing-token pre-error and error documents, `send_invoice` multipart form, final-PDF upload plan/outcome and the invoice send-loop decisions |
| [Indonesia POS self-order QRIS](l10n-id-pos-self-order-qris.md) | Kiosk QRIS payment-method predicates, field and domain builders; QR create/poll/settle decisions; client deadline, poll, countdown and failure plans |
| [Korea localization - sales](l10n-kr-sale.md) | Proof-of-issuance compute, invoice grouping keys and invoice value propagation |
| [Malaysia PoS e-invoicing](l10n-my-edi-pos.md) | PoS consolidated MyInvois invoices: receipt-line splitting, consolidation domain/batches, refund and invoicing guards, PoS order state, consolidated XML values (base-line aggregation, header, parties, monetary totals), portal address form decisions |
| [Pakistan FBR POS](l10n-pk-edi-pos.md) | FBR POS payload values, line selection, cart and data validation, answer handling, payment and credential mapping, invoice QR and the receipt QR decision |
| [Philippines sale discount privileges](l10n-ph-sale.md) | Sale-order bridge of the Philippine SC/PWD discount-privilege wizard: privileged-line button state, wizard action payload and create values, product-line autopopulation, draft/sent order guard, available-filter extension, line source and invoice-propagation values |
| [Poland JST localization](l10n-pl-edi-jst.md) | JST buyer/subordinate values, JST flag, Podmiot3 block and the VAT/address helpers they read |
| [Poland KSeF batch download](l10n-pl-edi-batch.md) | Batch state/kind/error/expiry computes, today and historic request windows, status-check and download retries, import planning, per-company cron orchestration, KSeF export payloads and part decryption |
| [Poland KSeF Offline24](l10n-pl-edi-offline.md) | Working-day deadline arithmetic and Warsaw dates, Latarnia announcement reconciliation and queue pause, offline queue batch/retry/deferral plans, KSeF status mapping, Offline24 preparation validation and payload values, certificate QR path, offline submission decisions |
| [POS QR payment tests](l10n-test-pos-qr-payment.md) | POS QR payment method mapping (SEPA/Swiss/FPS/Pix), QR value assembly with eligibility and checks, error messages, the nine transcribed scenarios and the FPS payload vector |
| [Romania eTransport](l10n-ro-edi-stock.md) | `l10n_ro_edi_stock` operation/scope/location selections, document ordering and state mapping, enable flags, route partner values, eTransport data validation, ANAF template payload values, ANAF request/response values and send/fetch outcome plans |
| [Saudi Arabia POS e-invoicing](l10n-sa-edi-pos.md) | ZATCA POS decisions: payment means code, QR clearing for settlement/deposit orders, phase-2 applicability, deferred-PDF ZATCA restore, POS data fields and alerts, receipt conditions, and the frontend invoice/settlement/validation plans |
| [Serbia eFaktura EDI](l10n-rs-edi.md) | `l10n_rs_edi`: Serbian UBL 2.1 header and party node contributions, VAT split, move eligibility and e-invoice state decisions, eFaktura request values and response interpretation, send options, submission plan and wizard checkbox onchange |
| [Singapore UBL PINT](l10n-sg-ubl-pint.md) | `l10n_sg_ubl_pint` pure behavior: PINT SG filename and customization id, header nodes (billing profile id, derived document UUID, accounting-currency totals), the GST category sets and seller-address requirement, the export constraints, import file identification, partner format routing and Peppol document types |
| [VAT VIES validation](l10n-eu-account-vies.md) | VIES VAT validation decisions: applicability, batch validity plan, IAP endpoint/credentials/payloads/statuses, webhook and uninstall plans, foreign fiscal position domain |
| [Withholding tax](l10n-account-withholding-tax.md) | `l10n_account_withholding_tax`: withholding tax onchanges, amount-type check and label; withholding line placeholders, original/base/tax amounts, account default, constraints, refund flag, grouping key, create/update/delete diff and journal-item payload; withholding tax domain and display decisions; payment, register payment, move and product withholding totals, residuals, paid factors and wizard amount decisions |
| [Withholding tax POS localization](l10n-account-withholding-tax-pos.md) | POS `account.tax` field list extension for withholding taxes and the Boolean payload read |
| [Argentina withholding](l10n-ar-withholding.md) | `l10n_ar_withholding`: earnings scale brackets and progressive amount, withholding line amount (ARS conversion, accumulation, non-taxable, rate or scale, minimum), tax regime alignment and cleaning, partner regime and accumulation domains, certificate-number validation, payment register default withhold, secant amount adjustment, actionable errors, outstanding account and withholding base decisions |
| [Bahrain POS localization](l10n-bh-pos.md) | Bahrain POS receipt conditions and title flags, POS partner field extension and the Bahrain company check |
| [Belgian POS restaurant localization](l10n-be-pos-restaurant.md) | Takeaway fiscal position and tax-copy plan, bar cocktail tax assignment, restaurant onboarding delegation, tax CSV parsing, tag dereference and existing-name filter |
| [Belgium POS sale localization](l10n-be-pos-sale.md) | Intracom tax ids on the POS config data read and the payment-screen invoice-required decisions |
| [Brazil sale localization](l10n-br-sales.md) | Brazil-specific sale portal and tax totals view selection |
| [Brazil website sale](l10n-br-website-sale.md) | Order-total row display decisions of the Brazil website-sale bridge: untaxed total and tax lines hidden for a Brazilian company, order-total border for any other country |
| [Colombia POS](l10n-co-pos.md) | Colombian POS country predicate, push-order wait, receipt conditions and order name, and the DIAN credit description code of POS refunds |
| [Greece e-invoo localization](l10n-gr-edi-e-invoo.md) | `l10n_gr_edi_e_invoo` pure behavior: IAP proxy URLs and identification, `invoice_pending` move/document state overrides, submission request values and proxy result classification, final PDF upload decisions, and e-invoo invoice-report values |
| [Greece myDATA delivery note](l10n-gr-edi-delivery-note.md) | Delivery-note myDATA payload values, stock UoM mapping, picking address and onchange values, pre-send validation, document state and template mapping, invoice correlation and send strings |
| [India POS localization](l10n-in-pos.md) | POS field lists and bill/UoM domains, HSN code propagation and the HSN summary, GST registration decisions, GSTR section merge for POS closing/reversal entries, UPI QR payload, receipt title/layout decisions |
| [India purchase and stock bridge](l10n-in-purchase-stock.md) | `l10n_in_purchase_stock` pure ports: the warehouse address on bills from purchase-line moves, stock move price unit (tax-included or excluded line price, quantity, UoM and company-currency conversion at the move date) and taxes from purchase lines, picking dropship destination and fiscal position, and the account tax flatten/price-include guard they read |
| [India sale and stock bridge](l10n-in-sale-stock.md) | `l10n_in_sale_stock` extensions: warehouse address on invoices from sale order warehouses; stock move price unit and taxes from sale lines; picking invoice partner and fiscal position from the sale order; the tax hierarchy flattening they read |
| [India stock (GST) localization](l10n-in-stock.md) | `l10n_in_stock` stock bridge: move price unit from the company-scoped product standard price and UoM conversion, incoming supplier versus customer tax selection with the empty-recordset fallback, the commercial-invoice constant and the three picking hooks; the HSN report view, demo data and i18n are out of scope |
| [Japan UBL PINT](l10n-jp-ubl-pint.md) | JP PINT customization/profile ids, export filename, document-node overlays, tax-total keys, constraint filtering and partner/import format decisions |
| [Jordan POS localization](l10n-jo-edi-pos.md) | `l10n_jo_edi_pos`: POS JoFotara codes and payment-type decisions, 9-decimal UBL export values, refund line matching, receipt/QR and frontend guards, field validation and send decisions |
| [Malaysia UBL PINT](l10n-my-ubl-pint.md) | `l10n_my_ubl_pint` pure behavior: PINT MY filename and customization id, billing profile id, SST-driven tax category grouping (SA/SE/E/O) with the VAT scheme, the zero tax total, SST/VAT party tax schemes, the export constraints and their node-comparison quirk, import file identification and customer VAT, and the partner format/builder selections |
| [Malta POS compliance letter](l10n-mt-pos.md) | Compliance letter company check, English date format, report data and action, Odoo version |
| [Saudi Arabia POS](l10n-sa-pos.md) | ZATCA Phase 1 QR payload and timestamp, receipt data and display conditions, refund reasons, ZATCA reason values and consolidated-invoice values |
| [Taiwan ECPay e-invoicing POS](l10n-tw-edi-ecpay-pos.md) | POS data loading, carrier choices and validation, invoice month and uniform-invoice mapping, invoice values, receipt data and POS frontend decisions |
| [Taiwan ECPay e-invoicing sale](l10n-tw-edi-ecpay-sale.md) | Sale-order ECPay carrier computes (print flag, love code, carrier type and numbers), the ECPay tab visibility and the sale-to-invoice ECPay value mapping guarded by the TW ECPay company check |
| [Taiwan ECPay e-invoicing website sale](l10n-tw-edi-ecpay-website-sale.md) | ECPay checkout step completion and breadcrumb domain, carrier API payloads and response decisions, invoicing-info defaults/validation/write values/render context, address phone and VAT checks, paper-format partner and order plan, and the checkout interaction state transitions |
| [Vietnam delivery e-invoicing](l10n-vn-edi-viettel-stock.md) | SInvoice transfer-note picking computes, payload values, configuration and required-field validation, send/file-fetch decisions and wizard values |
| [Vietnam POS e-invoicing](l10n-vn-edi-viettel-pos.md) | POS data mapping, POS symbol precedence, invoice values for normal and refund orders, walk-in buyer payload, legal-document selection, unlink guard, payment/refund UI decisions |
| [Peru POS localization](l10n-pe-pos.md) | POS partner loading, server-data models and fields, final-consumer master data, receipt and printer VAT/label selection, store defaults, order identification validation, invoice and refund screen decisions |
| [Web write surface](web-write.md) | apps/api web write dispatcher: create/write/unlink/web_unlink/name_create/web_save/copy/archive/toggle_active and default_get for writable models including res.partner, product.template, sale.order and purchase.order; strict scalar/date/float/many2one validation, translated Json name as {en_US: value}, the uom.product_uom_unit reference UoM create default, session group policies, stored partner computes, res.partner.category_id many2many and child_ids plus sale.order.order_line and purchase.order.order_line one2many commands 0-6 (cascade-aware), stored order/line total recomputation, Odoo-faithful res.partner onchange and safe echo elsewhere; other models' onchange handlers, other x2many/one2many fields, language-context translations, product-manager ACLs, pending attachments, next_id, web_save_multi/offline, web_unlink FK pinpointing and res.users write are gaps |
| [Web write surface](web-write.md) | apps/api web write dispatcher: create/write/unlink/web_unlink/name_create/web_save/copy/archive/toggle_active and default_get for writable models including res.partner, product.template, sale.order and stock.picking; strict scalar/date/float/many2one validation, translated Json name as {en_US: value}, the uom.product_uom_unit reference UoM create default, picking-type-derived stock.picking defaults, session group policies, stored partner computes, res.partner.category_id many2many and child_ids plus sale.order.order_line and stock.picking.move_line_ids one2many commands 0-6 (cascade-aware), stored order/line total recomputation, Odoo-faithful res.partner onchange and safe echo elsewhere; other models' onchange handlers, other x2many/one2many fields, stock reservations/quants/lots/workflow buttons, language-context translations, product-manager ACLs, pending attachments, next_id, web_save_multi/offline, web_unlink FK pinpointing and res.users write are gaps |
| [Web write surface](web-write.md) | apps/api web write dispatcher: create/write/unlink/web_unlink/name_create/web_save/copy/archive/toggle_active and default_get for writable models including res.partner, product.template, sale.order, purchase.order and project.task; strict scalar/date/float/many2one validation, translated Json name as {en_US: value}, the uom.product_uom_unit reference UoM create default, session group policies, stored partner computes, res.partner.category_id and project.task.tag_ids many2many and child_ids plus sale.order.order_line and purchase.order.order_line one2many commands 0-6 (cascade-aware), stored order/line total recomputation, stored-data project.task stage/state defaults, Odoo-faithful res.partner onchange and safe echo elsewhere; other models' onchange handlers, other x2many/one2many fields, language-context translations, product-manager/project ACLs, project recurrence/sub-task/milestone/timesheet/mail side effects, pending attachments, next_id, web_save_multi/offline, web_unlink FK pinpointing and res.users write are gaps |
| [CRM lead web write](crm-lead-web.md) | `crm.lead` web write surface: mapped scalar/many2one fields and `tag_ids` many2many over `CrmLeadTag`/`CrmTag`, stored-data defaults for `user_id`, `type` and `stage_id`, probability CHECK and won-stage validity, won-stage forcing, stage/assignment/closed dates and `won_status` from stored `CrmStage.isWon`, strict 400 validation, session policy and rollback; automated probability scoring, lead/opportunity conversion, partner/address computes, mail/activity side effects and detailed sales-team ACLs are documented limits |
| [Web write surface](web-write.md) | apps/api web write dispatcher: create/write/unlink/web_unlink/name_create/web_save/copy/archive/toggle_active and default_get for writable models including res.partner, product.template, sale.order, purchase.order, stock.picking, project.task and account.move; strict scalar/date/float/many2one validation, translated Json name as {en_US: value}, uom reference UoM, picking-type, project-stage and journal-derived stored-data defaults, session group policies, stored partner computes, many2many and one2many commands 0-6 including `account.move.line_ids` over `AccountMoveLine.moveId` (cascade-aware, with old-parent affected sets), command debit/credit/balance intent, stored related parent-field refresh and ADR 0016 `checkMoveEdit` guards for write/web_save/unlink/foreign line commands, stored order/line and journal-entry/line total recomputation, Odoo-faithful res.partner onchange and safe echo elsewhere; other models' onchange handlers, other x2many/one2many fields, language-context translations, fine-grained ACLs, posting/tax repartition/fiscal-position/cash-rounding/sequence/amount_currency-rate effects, storno, pending attachments, next_id, web_save_multi/offline, web_unlink FK pinpointing and res.users write are gaps; regression evidence uses transactional fake delegates, not real PostgreSQL or browser parity |
| [Web controller paths](web-controller-paths.md) | apps/api web controller paths: call_button delegation to call_kw (URL and body forms), action/load id/xmlid/path forms, load_breadcrumbs decisions, and action/run answering Odoo's False without a server-action runner; the server-action branches, check_access and unexposed display names are gaps |
| [Web session](web-session.md), [Web bootstrap](web-bootstrap.md), [Web write surface](web-write.md) | Wave 90 HTTP dispatcher session propagation: `@Authenticate({ optional: true })` on the four call_kw/call_button handlers passes the real `@nestjs/authentication` 1.0.0 session user into `callModel` and `authorizeWriteAccess`, with a red-then-green HTTP regression at the guard/provider/controller boundary; anonymous reads stay allowed, anonymous/revoked writes stay 403, logout still revokes the presented session, and ir.model.access/record rules/global ACL behavior remain gaps |
| [Web session](web-session.md), [Web bootstrap](web-bootstrap.md) | Wave 92 frontend named-template registration: `apps/web/src/template-registration.ts` applies the pinned `AssetsBundle.xml` rules (direct wrapper children, default-primary inheritance, explicit-only extensions, source-path errors), with a red→green unit seam regression and separate real-Chrome `getTemplate` checks for `web.ListCogMenu`, `web.ActionDialog` and `web.ActionDialog.header`; the original contact list now renders and fixture create/edit/reload/read/delete passed, with 1280/768px audit evidence; avatar 404s, a fresh-login home User-menu observation, accessibility findings and broader UI/modal-action parity remain limits |

- [Web PWA service worker](web-service-worker.md) | /web/service-worker.js controller route and dev static asset path mapping; offline cache and PWA install flow unverified
