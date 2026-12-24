// Pure ports of the website_customer partner tag model.
// Source: odoo-old/addons/website_customer/models/res_partner.py (pinned
// 67611077d3ee):
//   res.partner.website_tag_ids      :10-17
//   get_backend_menu_id              :19-20
//   ResPartnerTag.get_selection_class :29-32
//   ResPartnerTag fields             :34-37
//   _default_is_published            :39-40
// The ORM fields, the m2m relation table and the website.published.mixin
// storage stay in the caller.

/** The five bootstrap colors of `classname`. */
export type PartnerTagClassname = 'info' | 'primary' | 'success' | 'warning' | 'danger';

/**
 * `get_selection_class` (:29-32): `str.title()` of each classname, in source
 * order.
 */
export const PARTNER_TAG_CLASSNAME_SELECTION: readonly (readonly [PartnerTagClassname, string])[] =
  [
    ['info', 'Info'],
    ['primary', 'Primary'],
    ['success', 'Success'],
    ['warning', 'Warning'],
    ['danger', 'Danger'],
  ];

/** `classname` help text (:36); the caller translates it. */
export const PARTNER_TAG_CLASSNAME_HELP = 'Bootstrap class to customize the color';

/** One `res.partner.tag` field declaration (:34-37). */
export interface PartnerTagField {
  readonly name: 'name' | 'partner_ids' | 'classname' | 'active';
  readonly type: 'char' | 'many2many' | 'selection' | 'boolean';
  readonly required?: true;
  readonly translate?: true;
  readonly comodel?: 'res.partner';
}

/** The `res.partner.tag` fields (:34-37), in source order. */
export const PARTNER_TAG_FIELDS: readonly PartnerTagField[] = [
  { name: 'name', type: 'char', required: true, translate: true },
  { name: 'partner_ids', type: 'many2many', comodel: 'res.partner' },
  { name: 'classname', type: 'selection', required: true },
  { name: 'active', type: 'boolean' },
];

/** The `res.partner.tag` defaults (:36-37 and :39-40). */
export const PARTNER_TAG_DEFAULTS = Object.freeze({
  /** `classname` default (:36). */
  classname: 'info' as PartnerTagClassname,
  /** `active` default (:37). */
  active: true,
  /** `_default_is_published` (:39-40) of `website.published.mixin`. */
  isPublished: true,
});

/**
 * The xmlid `get_backend_menu_id` resolves (:19-20). The menu id itself is the
 * caller's `env.ref` lookup.
 */
export const CONTACTS_MENU_XMLID = 'contacts.menu_contacts';
