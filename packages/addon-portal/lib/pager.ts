import { urlEncode } from './url';

/** One numbered pager link. */
export interface PagerLink {
  readonly url: string;
  readonly num: number;
}

/** One entry of the page list; the ellipsis has no URL and is never current. */
export interface PagerPage {
  readonly num: number | '…';
  readonly url: string | null;
  readonly is_current: boolean;
}

/** The dict rendered by the `website.pager` template. */
export interface PagerResult {
  readonly page_count: number;
  readonly offset: number;
  readonly page: PagerLink;
  readonly page_first: PagerLink;
  readonly page_previous: PagerLink;
  readonly page_next: PagerLink;
  readonly page_last: PagerLink;
  readonly pages: readonly PagerPage[];
}

/** Inputs of `pager` (controllers/portal.py:31-103). */
export interface PagerInput {
  readonly url: string;
  readonly total: number;
  /** Current page as given by the query string; non-digits fall back to 1. */
  readonly page?: number | string;
  readonly step?: number;
  /** Kept for parity with Odoo: the implementation never reads it. */
  readonly scope?: number;
  readonly urlArgs?: Readonly<Record<string, string | number>> | null;
}

/** Python `str(page).isdigit()` then `int(...)`, with Odoo's fallback to 1. */
function parsePage(page: number | string | undefined): number {
  const text = String(page ?? 1);
  if (!/^\d+$/.test(text)) return 1;
  return Number.parseInt(text, 10);
}

/**
 * `pager` (controllers/portal.py:31-103): clamps the page to
 * `[1, page_count]`, builds the first/previous/next/last links and the page
 * list with ellipses. `scope` is accepted but unused, like in Odoo; an empty
 * `total` gives `page_count` 0 and page 1.
 */
export function pager(input: PagerInput): PagerResult {
  const step = input.step ?? 30;
  const pageCount = Math.ceil(input.total / step);
  const page = Math.max(1, Math.min(parsePage(input.page), pageCount));
  const pagePrevious = Math.max(1, page - 1);
  const pageNext = Math.min(pageCount, page + 1);

  const hasUrlArgs =
    input.urlArgs !== null && input.urlArgs !== undefined && Object.keys(input.urlArgs).length > 0;
  const getUrl = (target: number): string => {
    let url = target > 1 ? `${input.url}/page/${target}` : input.url;
    if (hasUrlArgs) url = `${url}?${urlEncode(input.urlArgs!)}`;
    return url;
  };

  let pageList: (number | '…')[];
  if (pageCount <= 5) {
    pageList = [];
    for (let current = 1; current <= pageCount; current += 1) pageList.push(current);
  } else if (page <= 3) {
    pageList = [1, 2, 3, 4, '…', pageCount];
  } else if (page >= pageCount - 2) {
    pageList = [1, '…'];
    for (let current = pageCount - 3; current <= pageCount; current += 1) pageList.push(current);
  } else {
    pageList = [1, '…', page - 1, page, page + 1, '…', pageCount];
  }

  const pages = pageList.map((num) => ({
    num,
    url: num === '…' ? null : getUrl(num),
    is_current: num === page,
  }));

  return {
    page_count: pageCount,
    offset: (page - 1) * step,
    page: { url: getUrl(page), num: page },
    page_first: { url: getUrl(1), num: 1 },
    page_previous: { url: getUrl(pagePrevious), num: pagePrevious },
    page_next: { url: getUrl(pageNext), num: pageNext },
    page_last: { url: getUrl(pageCount), num: pageCount },
    pages,
  };
}
