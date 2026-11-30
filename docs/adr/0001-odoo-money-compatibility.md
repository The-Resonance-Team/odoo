# Preserve Odoo monetary behavior

The rewrite uses Odoo 20's observable monetary results, rounding, and currency-rate fallback as the compatibility baseline. In particular, the source can use an earliest available rate or `1.0` for a missing individual currency rate; retaining this behavior favors compatibility over stricter missing-rate validation. Decimal storage or arithmetic may be used only when the resulting behavior is verified against Odoo.
