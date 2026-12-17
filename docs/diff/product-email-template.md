# product_email_template

The pure `product_email_template` plan lives in
`packages/addon-product-email-template/lib/` and is exported from
`@odoo/addon-product-email-template`. Posting, mail rendering and the product
field storage are not ported. Odoo references are to the pinned `odoo-old` 20.0
checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/product_email_template/models/account_move.py` (29 lines) and the
`email_template_id` field of `models/product.py` (16 lines). The mail template
rendering, `message_post_with_source`, the `_post` workflow and the views are
out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Product email template field | `email_template_id` Many2one (`models/product.py:13-16`) | none | Out of scope (storage). |
| Invoice email plan | `invoice_validate_send_email` (`models/account_move.py:9-23`) | `planInvoiceEmail` | Ported for the decision: sudo sends as the superuser, only `out_invoice` moves are mailed, and every invoice line whose product has a template posts one message with `mail.mail_notification_light` and `mail.mt_comment`. The post itself is out of scope. Evidence: `tests/email-template.test.ts`, after `test_send_product_template_email_on_invoice_post` (`tests/test_account_move.py:23`) and `test_send_as_system_when_sudo` (`:40`). |
| Post override | `_post` (`:25-29`) | none | Out of scope (ORM workflow): the posted moves are the ones `planInvoiceEmail` is called on. |

## Unknown

- `mail.template` rendering and `message_post_with_source` are not ported; the
  mail message content and recipients are untested.
- The `SUPERUSER_ID` numeric id is not carried: the plan reports the
  `sendAsSuperUser` decision, and the caller resolves the user.
- The xmlids `mail.mt_comment` and `mail.mail_notification_light` are returned
  as strings; resolving them to ids is `ir.model.data` (out of scope).

## Intentional differences

- The plan is plain data (`{ sendAsSuperUser, posts }`) instead of recordset
  side effects; a template repeated on two lines yields two posts, exactly as
  Odoo posts once per line.