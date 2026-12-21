/**
 * Qatar (l10n_qa) chart identity.
 *
 * Evidence: addons/l10n_qa/__manifest__.py (countries ['qa'], module
 * l10n_qa) and addons/l10n_qa/models/template_qa.py:8-13 (the 'qa'
 * template code and its code_digits).
 */

/** The Odoo module these values come from. */
export const QA_MODULE = 'l10n_qa';

/** The chart template code (@template('qa')). */
export const QA_TEMPLATE_CODE = 'qa';

/** The fiscal country the template points at (base.qa, template_qa.py:21). */
export const QA_COUNTRY_XMLID = 'base.qa';

/** ISO code of the fiscal country. */
export const QA_COUNTRY_CODE = 'QA';

/**
 * `_get_qa_template_data` `code_digits` (template_qa.py:10-13): active
 * account codes are padded on the right with zeroes to this width
 * (chart_template.py:548-553).
 */
export const QA_CODE_DIGITS = '6';
