// Public entry point: pure ports of Odoo 20 sale_sms. Implementation lives in
// lib/ and is private (packages/README.md). At the pin, sale_sms has no Python
// model code: it only grants sale managers access to SMS templates through
// security/ir.access.csv, which the rewrite handles in its authorization layer
// (ADR 0016). There is no pure behavior to port, so this entry point exports
// nothing; docs/diff/sale-sms.md records the finding with evidence.

export {};
