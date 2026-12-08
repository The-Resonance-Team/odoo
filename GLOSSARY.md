# Odoo Rewrite

An independent rewrite of Odoo Server 20.0. The domain language below is kept separate from implementation choices.

## Language

**Addon**:
A unit of Odoo functionality that groups data models, interface definitions, access rules, and scheduled jobs, and can be enabled or disabled independently.
_Avoid_: module, app

**Tenant**:
One customer deployment with its own isolated data. A tenant can contain several companies.

**Company**:
A business organization or branch that owns its own business records, such as its invoices. A branch can belong to a parent company without being a separate legal entity.
_Avoid_: department

**Partner**:
An identified party or address used in a business relationship. A partner can serve more than one role.

**Business partner**:
A partner that is a person or organization doing business with a company. It may be a customer, supplier, or both.

**Contact**:
A person associated with a business partner for communication.

**Partner address**:
An address used by a business partner, for example for billing or delivery. It does not have to identify a person.

**Invoice**:
A business document that records a charge for goods or services.
_Avoid_: journal entry

**Accounting move**:
An accounting record that can represent a journal entry, invoice, credit note, bill, or receipt. It can exist as a draft before posting.

**Posted**:
The state of an accounting move once it is committed to the ledger. A posted move is immutable; it can only be reversed or reset to draft by an authorized actor.

**Principal**:
The actor on whose behalf an operation runs: a user, the companies it may act in, and the capabilities it holds.

**Capability**:
A named permission for one business action, such as posting an entry or reversing it. Roles are labels that map to sets of capabilities.

**Journal entry**:
A record of a financial event in a company's accounts.
_Avoid_: invoice

**Accounting line**:
A line in an accounting move that records an accounting amount or document detail. An invoice line can be one of these lines.

**Delivery**:
The transfer of ordered goods to a customer. A delivery can cover part of an order.

**Customer return**:
Goods sent back by a customer after delivery, linked to the original order.

**Product**:
A good or service a business buys, sells, or otherwise manages. A product can have multiple variants.

**Product variant**:
A particular version of a product, such as a size and color, that can have its own identifier and stock.

**Stock reservation**:
Stock allocated to a demand but not yet moved.

**Fiscal position**:
A named set of rules that replaces the taxes and accounts a document would normally use, chosen for a business partner or situation such as a sale to another country. It can be selected manually or applied automatically when the partner's country, region or tax status matches.

**Tax rate version**:
The rate or amount of a tax during a stated period. A tax can have several versions in succession, and a document uses the one in effect on its relevant date.

**Tax option**:
A named variation in how a company's taxes are calculated or reported, such as withholding tax handling, that the company can turn on or off. Some options cannot be used together.

**Tax formula**:
A restricted arithmetic expression, written by an accountant, that gives the amount of a tax from the line's price, quantity, base amount, product and unit of measure.
