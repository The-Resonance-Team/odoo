# Attachment and product-document schema coverage

The source is Odoo 20 `ir.attachment` and the `product.document` delegation
model. This mapping preserves stored metadata and canonical attachment identity;
it does not implement filestore/R2 storage, file serving, MIME/checksum
computation, indexing, access rules, or attachment migration.

| Odoo model         | Rewrite model     | Mapped fields                                                                                                                                                                                                                                             | Deferred                                                                                                                                                                                                 |
| ------------------ | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ir.attachment`    | `Attachment`      | Name, description, computed resource-name storage, polymorphic resource model/field/BigInt ID, company, URL/binary type, URL, public flag, access token, database bytes, stored filename, file size, SHA-1 field, MIME type, indexed content, timestamps. | File storage and serving, raw-content compute/inverse, checksum/size/MIME computation, search indexing, access checks, public/token authorization, circular-attachment validation, and binary migration. |
| `product.document` | `ProductDocument` | Canonical delegated attachment FK, active, sequence, timestamps.                                                                                                                                                                                          | Attachment copying/deletion lifecycle, computed variant attribute values, URL validation, and all inherited attachment behavior.                                                                         |

The source's `product.document` uses `_inherits` to delegate to
`ir.attachment`; the rewrite keeps one `Attachment` row and a product-document
facet rather than duplicating attachment data. This storage relationship does
not implement Odoo's document copy/unlink behavior.

`resourceId` is a BigInt representation of Odoo's polymorphic reference, not a
foreign key to a fixed model. Legacy Odoo IDs are not the rewrite's generated
IDs, so importing this column requires a separate mapping decision. `accessToken`
and `isPublic` are metadata only; storing them does not authorize public access.
No credential or data dump is included in this mapping.

The migration is additive, uses the source's URL length and checksum length,
and retains a resource-model/resource-ID index and non-null URL index. Prisma's
partial-index preview is already enabled for the product slice. Integration
tests verify byte storage, polymorphic references, delegated product-document
identity, uniqueness, and delete behavior; they do not test or assert secure
file serving.

## Modern rewrite (migration `20261128400000_modern_technical_product`)

`Attachment` and `ProductDocument` ids are `GENERATED ALWAYS AS IDENTITY` and their
timestamps are `timestamptz(6)`. `Attachment.attachment_type` stays open because
`cloud_storage` extends it. Details, evidence and status: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product).
