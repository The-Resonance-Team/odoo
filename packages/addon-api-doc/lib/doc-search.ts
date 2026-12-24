// Port of Odoo 20 api_doc's static/src/components/doc_modal_search.js
// virtualization math.
export interface VirtualWindowInput {
  scrollTop: number;
  viewportHeight: number;
  /** One row's height: item height plus its margin. */
  rowHeight: number;
  itemCount: number;
  nodePadding?: number;
}

export interface VirtualWindow {
  startIndex: number;
  visibleCount: number;
  scrollHeight: number;
  scrollOffsetY: number;
}

/** Port of SearchModal.onScroll: the slice of results to render for a scroll position. */
export function computeVirtualWindow({
  scrollTop,
  viewportHeight,
  rowHeight,
  itemCount,
  nodePadding = 10,
}: VirtualWindowInput): VirtualWindow {
  let startIndex = Math.floor(scrollTop / rowHeight) - nodePadding;
  startIndex = Math.max(0, startIndex);
  let visibleCount = Math.ceil(viewportHeight / rowHeight) + 2 * nodePadding;
  visibleCount = Math.min(itemCount - startIndex, visibleCount);
  return {
    startIndex,
    visibleCount,
    scrollHeight: itemCount * rowHeight,
    scrollOffsetY: startIndex * rowHeight,
  };
}
