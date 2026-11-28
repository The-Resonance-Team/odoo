# Synthetic-only oracle exploration in a disposable Odoo 20 stock database.
# No credentials, personal data, or data dumps are captured.
company = env.company
product = env["product.product"].create(
    {
        "name": "ORACLE SYNTHETIC PRODUCT",
        "type": "consu",
        "is_storable": True,
    }
)
supplier = env.ref("stock.stock_location_suppliers")
stock = env.ref("stock.stock_location_stock")
customer = env.ref("stock.stock_location_customers")
incoming = env.ref("stock.picking_type_in")
outgoing = env.ref("stock.picking_type_out")

receipt = env["stock.picking"].create(
    {
        "picking_type_id": incoming.id,
        "location_id": supplier.id,
        "location_dest_id": stock.id,
    }
)
move = env["stock.move"].create(
    {
        "picking_id": receipt.id,
        "product_id": product.id,
        "uom_id": product.uom_id.id,
        "product_uom_qty": 5.0,
        "location_id": supplier.id,
        "location_dest_id": stock.id,
    }
)
receipt.action_confirm()
move.quantity = 5.0
receipt.button_validate()

quants = env["stock.quant"].search(
    [
        ("product_id", "=", product.id),
        ("location_id", "=", stock.id),
    ]
)
print("ORACLE_RECEIPT_STATE=" + receipt.state)
print("ORACLE_RECEIPT_MOVE_STATE=" + move.state)
print("ORACLE_QUANT_COUNT=" + str(len(quants)))
print("ORACLE_QUANT_QTY=" + ",".join(str(q.quantity) for q in quants))

delivery = env["stock.picking"].create(
    {
        "picking_type_id": outgoing.id,
        "location_id": stock.id,
        "location_dest_id": customer.id,
    }
)
dmove = env["stock.move"].create(
    {
        "picking_id": delivery.id,
        "product_id": product.id,
        "uom_id": product.uom_id.id,
        "product_uom_qty": 2.0,
        "location_id": stock.id,
        "location_dest_id": customer.id,
    }
)
delivery.action_confirm()
dmove.quantity = 2.0
delivery.button_validate()
after = env["stock.quant"].search(
    [
        ("product_id", "=", product.id),
        ("location_id", "=", stock.id),
    ]
)
print("ORACLE_DELIVERY_STATE=" + delivery.state)
print("ORACLE_QUANT_QTY_AFTER=" + ",".join(str(q.quantity) for q in after))
env.cr.rollback()
