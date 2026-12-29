// Field lists and defaults of the lunch extensions that carry no compute:
// res.company, res.config.settings, res.groups and res.users
// (addons/lunch/models, pinned 67611077d3ee). The records are stored by the
// ORM; these are the values a caller needs to reproduce them.

export const LUNCH_NOTIFY_MESSAGE_DEFAULT = 'Your lunch has been delivered.\nEnjoy your meal!';

/** res.groups._get_light_group_xmlids appends this group. */
export const LUNCH_LIGHT_GROUP_XMLIDS = ['lunch.group_lunch_user'] as const;

/** The res.users fields the lunch module adds (last location, favorites). */
export const LUNCH_USER_FIELDS = ['last_lunch_location_id', 'favorite_lunch_product_ids'] as const;

/** res.config.settings related fields to res.company. */
export const LUNCH_SETTINGS_RELATED_FIELDS = {
  currency_id: 'company_id.currency_id',
  company_lunch_minimum_threshold: 'company_id.lunch_minimum_threshold',
  company_lunch_notify_message: 'company_id.lunch_notify_message',
} as const;
