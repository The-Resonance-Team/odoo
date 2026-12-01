# Database

Terms for Odoo identities, references and database baselines.

## Language

**Source installation**:
An Odoo installation whose records may be imported into the rewrite.

**Source record**:
A record in a source installation.

**Legacy identity**:
The identity of a source record within its source installation, consisting of
its Odoo model and record ID.

**Canonical identity**:
The single identity used for the same entity across the rewrite's addons.

**Unresolved reference**:
A source reference whose intended canonical identity has not been established
unambiguously.

**Reference profile**:
An isolated Odoo installation identified by its source version and addon set,
used to observe Odoo behavior without changing a source deployment.

**Rewrite baseline**:
The recorded migration state of a rewrite database used as a reference for
assessing later changes.

**Quarantine**:
Append-only retention of unresolved or invalid source values that keeps the
affected scope blocked without marking blocked items complete in a checkpoint.

**Cutover**:
The final switchover from a write-frozen **Source installation** to a verified
rewrite database.
