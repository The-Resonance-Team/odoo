// Pure port of Odoo 20 mass_mailing_sale product snapshot snippet info
// (`static/src/builder/options/product_snapshot_snippet_info.js`).

export interface ProductSnapshotRecord {
  readonly id: number | bigint;
  readonly list_price: number;
  readonly currency_id: readonly [number | bigint] | number | bigint;
}

export interface ProductSnapshotRenderingContext {
  readonly listPrice: string | number;
  readonly coverUrl: string;
}

export const PRODUCT_SNAPSHOT_SNIPPET_INFO = {
  fields: ['id', 'display_name', 'name', 'description_sale', 'list_price', 'currency_id'] as const,
  get modelDisplayName() {
    return 'Product';
  },
  getSnippetName(key: string): string | undefined {
    switch (key) {
      case 'columns':
        return 'mass_mailing_sale.s_product_snapshot_columns_fragment';
      case 'card':
        return 'mass_mailing_sale.s_product_snapshot_card_fragment';
      case 'aside':
        return 'mass_mailing_sale.s_product_snapshot_aside_fragment';
      default:
        return undefined;
    }
  },
  async additionalRenderingContext(record: ProductSnapshotRecord): Promise<ProductSnapshotRenderingContext> {
    const currencyId = Array.isArray(record.currency_id) ? record.currency_id[0] : record.currency_id;
    return {
      listPrice: record.list_price,
      coverUrl: `/web/image/product.template/${record.id}/image_1024`,
    };
  },
};

export function productSnapshotSnippetInfo() {
  return PRODUCT_SNAPSHOT_SNIPPET_INFO;
}
