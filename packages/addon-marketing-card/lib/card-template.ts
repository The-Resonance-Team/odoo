// Pure ports of the card.template constants.
// Source: odoo-old/addons/marketing_card/models/card_template.py

/**
 * `TEMPLATE_DIMENSIONS` (card_template.py:7): width and height of a rendered
 * card image, a ratio close to the 2:1 recommended by social networks.
 */
export const TEMPLATE_DIMENSIONS = Object.freeze([600, 315] as const);

/** `TEMPLATE_RATIO` (card_template.py:8). */
export const TEMPLATE_RATIO = 40 / 21;

/** `card.template` color defaults (card_template.py:19-22). */
export const CARD_TEMPLATE_COLOR_DEFAULTS = Object.freeze({
  primaryColor: '#f9f9f9',
  secondaryColor: '#000000',
  primaryTextColor: '#000000',
  secondaryTextColor: '#ffffff',
});
