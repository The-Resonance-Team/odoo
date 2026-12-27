# POS sale loyalty

## Scope

Odoo 20 `pos_sale_loyalty` is a glue addon (auto-installed when `pos_sale`
and `pos_loyalty` are both installed) that prevents loyalty points from being
double-counted when a sale order is settled in POS, keeps reward-applied sale
order lines at their full quantity, and suppresses loyalty reward recomputation
while the sale order is being settled.

The rewrite adds `packages/addon-pos-sale-loyalty`: one root entry point,
`packages/addon-pos-sale-loyalty/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-sale` and `addon-pos-loyalty` sit in
tier 4, and `addon-pos-sale-loyalty` sits in tier 5 and depends on both.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sale_loyalty/`). Line numbers are that
checkout's.

"Ported" means the pure body is in `addon-pos-sale-loyalty` and unit-tested;
it does not mean the OWL store/components, RPC, ORM writes, record creation or
tour tests around it are ported. Record wiring is the caller's, and the
functions take plain values instead.

## Method mapping

### `sale.order.line` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_sale_order_fields` | `sale_order.py:8-12` | `getSaleOrderFields`, `SALE_ORDER_LINE_POS_SALE_LOYALTY_FIELDS` | **Ported**: appends `reward_id` to the base pos_sale field list so reward lines from a settled quotation are identifiable. Evidence: `tests/pos-sale-loyalty.test.ts`. |

### `loyalty.rule` (`models/loyalty_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_counts_for_points` | `loyalty_rule.py:9-11` | `countsForPoints` | **Ported**: a line with `sale_order_origin_id` does not count (points were already earned on the sale order); otherwise the base pos_loyalty decision applies (combo children and tips excluded). Evidence: `tests/pos-sale-loyalty.test.ts`. |

### POS frontend overrides (`static/src/overrides/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `LoyaltyRule._countsForPoints` | `static/src/overrides/models/loyalty_rule.js:4-9` | `countsForPoints` | **Ported**: same decision as the Python override. Evidence: `tests/pos-sale-loyalty.test.ts`. |
| `PosStore.updateRewards` | `static/src/overrides/models/pos_store.js:4-10` | `shouldSuppressRewardUpdate` | **Ported** for the suppression decision: when settling a sale order, reward recomputation is skipped. The store mutation is out of scope. Evidence: `tests/pos-sale-loyalty.test.ts`. |
| `PosStore.settleSO` | `static/src/overrides/models/pos_store.js:12-17` | `shouldSuppressRewardUpdate`, `shouldReapplyRewardsAfterSettle` | **Partially ported**: the contract is "suppress during settle, then reapply once"; the async settle flow and the actual `updateRewards` call are out of scope. Evidence: `tests/pos-sale-loyalty.test.ts`. |
| `PosStore.getConvertedQuantityFromSaleOrderline` | `static/src/overrides/pos_store.js:4-12` | `getConvertedQuantityFromSaleOrderLine` | **Ported**: a reward line uses `soLine.product_uom_qty`; a non-reward line delegates to the base pos_sale `product_uom_qty - qty_invoiced` conversion. Evidence: `tests/pos-sale-loyalty.test.ts`. |
| `ControlButtons.getPotentialRewards` | `static/src/overrides/components/control_buttons/control_buttons.js:4-12` | `getPotentialRewards` | **Ported** for the hide decision: no potential rewards while settling a sale order, otherwise the caller's computed rewards pass through. The OWL component wiring is out of scope. Evidence: `tests/pos-sale-loyalty.test.ts`. |

### Tests

| Odoo 20 test | Source | Status and evidence |
| --- | --- | --- |
| `test_pos_sale_loyalty_1` | `tests/test_pos_sale_loyalty.py:20-58` | **Not ported as a tour**. The backend-observable goal (no double-counted points / single card when settling an unconfirmed order) is covered by the pure decision `countsForPoints` excluding sale-order-origin lines and the settle suppression guards. The full HTTP tour is out of scope. |
| `test_pos_sale_loyalty_ignored_in_pos` | `tests/test_pos_sale_loyalty.py:60-105` | **Not ported as a tour**. Covered by the same pure decisions: origin-settled lines do not count for points and reward update is suppressed during settle. |
| `test_sale_order_loyalty_card_can_be_used_in_pos` | `tests/test_pos_sale_loyalty.py:107-170` | **Not ported as a tour**. The card-use flow is POS/ORM/runtime behavior; this addon only contributes the settle/reward guards above. |

## Intentional differences

- Odoo's empty many2one `False` is represented as `null` (`MaybeId`), and
  record ids accept `number | string | bigint` to match the surrounding POS
  packages.
- The settle/reward guards are exposed as small pure predicates/helpers rather
  than OWL store patches; the caller owns the store state and control flow.
- `getConvertedQuantityFromSaleOrderLine` takes the converted POS line and the
  source sale order line as plain values; the caller resolves records.
- The module is auto-install in Odoo (`pos_sale` + `pos_loyalty`); package
  installation/dependency is declared through `package.json` and
  `.dependency-cruiser.cjs` tiers instead.

## Verified versus unknown

**Verified** by `packages/addon-pos-sale-loyalty/tests/pos-sale-loyalty.test.ts`
(10 tests): sale order origin lines are excluded from point counting while
normal/combo/tip lines follow the base rule; reward sale order lines keep their
full quantity while non-reward lines use the base pos_sale converted quantity;
`reward_id` is appended to sale order fields; and settle-time reward
suppression/reapply/potential-reward hiding decisions.

**Unknown / not ported**: the real POS order/store field names and runtime
shape (`_isSettlingSO`, `sale_order_origin_id`, `reward_id` relation
wiring), OWL component/store patch behavior, RPC and ORM writes, the
end-to-end tour scenarios from `test_pos_sale_loyalty.py`, and any behavior in
an installed database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/pos_sale_loyalty/models/sale_order.py`,
`odoo-old/addons/pos_sale_loyalty/models/loyalty_rule.py`,
`odoo-old/addons/pos_sale_loyalty/static/src/overrides/`,
`odoo-old/addons/pos_sale_loyalty/tests/test_pos_sale_loyalty.py`, and
`packages/addon-pos-sale-loyalty/tests/pos-sale-loyalty.test.ts`.
