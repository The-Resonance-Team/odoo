// Public entry point: pure ports of the Odoo 20 mrp_subcontracting_repair addon.
//
// At pinned Odoo 20 commit 67611077d3ee, addons/mrp_subcontracting_repair/
// contains only i18n/*.po and i18n/mrp_subcontracting_repair.pot (two
// module-name strings). There are no Python or JavaScript files, no models,
// controllers, views, security data or tests, so this deep module exposes no
// behavior. Implementation would live in lib/ and stay private
// (packages/README.md). Absences and the removed pre-20 portal access rules
// are recorded as Gaps in docs/diff/mrp_subcontracting_repair.md.

export {};
