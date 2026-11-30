# Database

Terms for Odoo identities, references and database baselines.

## Language

**Source record**:
A record in the Odoo installation from which data may be imported.

**Legacy identity**:
The identity of a source record, consisting of its Odoo model and record ID.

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
