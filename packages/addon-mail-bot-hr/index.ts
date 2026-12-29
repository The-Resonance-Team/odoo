// Public entry point: pure ports of Odoo 20 mail_bot_hr. Implementation lives in
// lib/ and is private (packages/README.md). At the pin, mail_bot_hr has no
// Python model code and no JavaScript: it is a bridge addon whose only
// artifacts are views that relocate the `notification_alert` widget between
// the hr user-preference forms. There is no pure behavior to port, so this
// entry point exports nothing; docs/diff/mail_bot_hr.md records the finding
// with evidence.

export {};
