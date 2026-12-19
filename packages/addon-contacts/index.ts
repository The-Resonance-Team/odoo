/**
 * Public entry point: pure ports of Odoo 20 contacts behavior. Implementation
 * lives in lib/ and is private (packages/README.md). The views, menus, action,
 * demo data, translations and assets are not ported;
 * docs/diff/contacts.md maps every item to ported, gap or out of scope.
 */

export type { ActivityGroup } from './lib/activity-groups';
export { applyContactsActivityIcon, CONTACTS_APP_ICON } from './lib/activity-groups';

export { backendRootMenuIds } from './lib/backend-menu';

export type { HierarchyType } from './lib/hierarchy-view';
export { HIERARCHY_TYPE_ICONS, hierarchyNodeColor, hierarchyTypeIcon } from './lib/hierarchy-view';
