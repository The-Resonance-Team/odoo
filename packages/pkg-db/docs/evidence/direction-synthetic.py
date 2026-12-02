company = env.company
product = env["product.product"].create(
    {
        "name": "DIRECTION SYNTHETIC PRODUCT",
        "type": "consu",
        "is_storable": True,
    }
)
unit = product.uom_id
src = env.ref("stock.stock_location_stock")
dst = env.ref("stock.stock_location_customers")
vals = {
    "product_id": product.id,
    "uom_id": unit.id,
    "company_id": company.id,
    "location_id": src.id,
    "location_dest_id": dst.id,
}
raw = env["stock.move.line"].create({**vals, "quantity": 1.0})
finished = env["stock.move.line"].create({**vals, "quantity": 2.0})
finished.consume_line_ids = [(4, raw.id)]
env.cr.flush()
env.cr.execute(
    "SELECT consume_line_id, produce_line_id FROM stock_move_line_consume_rel"
)
rows = env.cr.fetchall()
print("DIR_RAW_ID=" + str(raw.id))
print("DIR_FINISHED_ID=" + str(finished.id))
print("DIR_PHYSICAL_ROWS=" + ",".join("%s:%s" % row for row in rows))
print(
    "DIR_FINISHED_CONSUME_IDS=" + ",".join(str(l.id) for l in finished.consume_line_ids)
)
print("DIR_RAW_PRODUCE_IDS=" + ",".join(str(l.id) for l in raw.produce_line_ids))
env.cr.rollback()
