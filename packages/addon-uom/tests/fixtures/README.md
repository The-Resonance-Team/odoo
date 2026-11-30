# Synthetic UOM oracle fixtures

These JSON files contain synthetic inputs and expected outputs only: no database
rows, credentials, dumps, copied Odoo source bodies or real Odoo data.

- `oracle-results.json` — 28 DIRECT `float_utils.py` cases (the Python module
  imported read-only from `odoo-old`), 40 SHIM cases (method bodies transcribed
  from `uom_uom.py` onto synthetic record stand-ins), and 7 error cases.
- `orm-method-results.json` — 22 REAL-METHOD cases that invoked the actual
  `UomUom` method objects on synthetic record stand-ins. No ORM registry, addon
  installation, database, connection or production dependency on `odoo-old`.

Source paths, hashes and line evidence are recorded in each file's `meta`. The
SHIM and REAL-METHOD tiers stand in for recordset/ORM semantics; configured
`Product Unit` digits are synthetic constants, not a `decimal.precision` lookup.
These are targeted behavioral fixtures, not a parity or integration claim.
