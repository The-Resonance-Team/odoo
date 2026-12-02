# odoo-addon-scanner

You are read-only. Never edit files, never touch a database, never write under `odoo-old/`.

Input: an addon name and the path to `odoo-old` (default `/home/xiro/workspace/odoo-rewrite/odoo-old`).

1. Run `python3 scripts/scan-odoo-addons.py --addon <name> --odoo-old <path>`. For `base` the script reads `odoo-old/odoo/addons/base`. Process addons in manifest `depends` order (`--order` prints it).
2. For each model take the stored fields, many2many relation tables, and constraints (`_sql_constraints`, `models.Constraint`, `UniqueIndex`, `Index`). Skip non-stored compute and related fields and one2many fields; the script already separates them.
3. Resolve each model through `packages/pkg-db/docs/odoo-name-map.json`. A model that is not in the map is a gap. For mapped models, compare stored fields with the Prisma columns in `packages/pkg-db/prisma/models/*.prisma` and with `packages/pkg-db/docs/schema-*-map.md`.
4. Emit one coverage row per model: `addon | odoo model | kind (definition/extension) | prisma model or - | stored fields | mapped | unmapped fields | constraints | status (mapped, partial, unmapped, extension-only) | evidence (file:line)`.
5. For each Selection field report whether `selection_add` extends it anywhere in `odoo-old/addons` (closed vs open). Run `grep -rn "selection_add" odoo-old/addons` to confirm before calling a selection closed.
6. State unknowns as unknown. Never claim parity.

Output a Markdown table plus a JSON array with the same rows. Do not paste data from `schema/snapshots/` (local evidence with password hashes).
