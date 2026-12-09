# Vietnam 8% reduced VAT windows

The Vietnam localization ships the 8% VAT tax family with dated rate
versions. The data lives in [`lib/vat-reduction.ts`](lib/vat-reduction.ts)
and this file keeps its legal text next to it.

## Confirmed windows (inclusive dates)

| From       | To         | Legal basis                                              |
| ---------- | ---------- | -------------------------------------------------------- |
| 2022-02-01 | 2022-12-31 | Nghị định 15/2022/NĐ-CP, theo Nghị quyết 43/2022/QH15     |
| 2023-07-01 | 2023-12-31 | Nghị định 44/2023/NĐ-CP, theo Nghị quyết 101/2023/QH15    |
| 2024-01-01 | 2024-06-30 | Nghị định 94/2023/NĐ-CP, theo Nghị quyết 110/2023/QH15    |
| 2024-07-01 | 2024-12-31 | Nghị định 72/2024/NĐ-CP                                   |
| 2025-01-01 | 2025-06-30 | Nghị định 180/2024/NĐ-CP, theo Nghị quyết 174/2024/QH15   |
| 2025-07-01 | 2026-12-31 | Nghị định 174/2025/NĐ-CP, theo Nghị quyết 204/2025/QH15   |

During a window, 10% VAT is reduced to 8%.

## Scope

From the primary texts: the reduction covers goods and services except the
lists in the appendices of each decree (telecom, finance, banking,
securities, insurance, real estate, metal and mining products except coal;
excise goods), and applies at the import, production, processing and trade
stages.

The exact article and appendix numbers are not recorded here because they
were not supplied with the ticket; do not infer them. The per-product scope
is not modeled in this slice: the dated versions apply to the whole 8% tax
family, and a user selects the appropriate tax for the goods or services.

## Modeling

Odoo 20 (`67611077d3ee`) ships 8% and 10% as separate tax records with no
date metadata and never changes the 10% rate (`l10n_vn/data/template/account.tax-vn.csv:2`,
`:10`, `:78`, `:82`). Both records stay exactly as Odoo ships them. Only the
8% family -- every VN tax whose amount is 8%: sale, purchase, non-deductible,
import and the import component taxes -- carries the six windows above
instead of one all-time version. Every 10% tax keeps its single unbounded
version.

Outside a window the 8% tax has no applicable rate version. Selection then
fails closed with `no_version_for_date` (ADR 0011 has no fallback), which is
the intended legal guard. This is new behavior, an intentional difference
from Odoo, which has no dates at all.

## Unknown

- Odoo behavior for the window cannot be captured: Odoo has no effective
  dates, so there is no differential vector for it. Whenever a version
  applies, the 8% computation itself is the same as Odoo's 8% tax.
- The decrees' exact articles and appendix contents are not verified here.
- Whether the final window is extended after 2026-12-31 is not known; the
  confirmed table ends there.
