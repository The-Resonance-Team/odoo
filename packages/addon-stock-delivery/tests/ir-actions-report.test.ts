import { describe, expect, test } from 'bun:test';

import {
  SHIPPING_DOCS_REPORT,
  SHIPPING_LABELS_REPORT,
  buildChatterAttachmentDomain,
  isShippingReport,
  planPrintJobs,
  planRenderQwebPdf,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/ir_actions_report.py
// (pinned 67611077d3ee), lines cited per describe. The ePOS/ZPL scenarios
// mirror test_printer_tour.py where they assert pure behavior.

describe('isShippingReport (:22)', () => {
  test('only the shipping labels and documents reports are shipping reports', () => {
    expect(isShippingReport(SHIPPING_LABELS_REPORT)).toBe(true);
    expect(isShippingReport(SHIPPING_DOCS_REPORT)).toBe(true);
    expect(isShippingReport('stock.report_picking')).toBe(false);
  });
});

describe('buildChatterAttachmentDomain (get_reports_from_chatter, :44-57)', () => {
  test('attachments of the picking, narrowed by label name', () => {
    // :49-51 name ilike Label%
    expect(buildChatterAttachmentDomain(SHIPPING_LABELS_REPORT, [1n, 2n])).toEqual([
      { field: 'res_model', operator: '=', value: 'stock.picking' },
      { field: 'res_id', operator: 'in', value: [1n, 2n] },
      { field: 'name', operator: 'ilike', value: 'Label%' },
    ]);
  });

  test('documents are narrowed by ShippingDoc name', () => {
    // :52-53
    expect(buildChatterAttachmentDomain(SHIPPING_DOCS_REPORT, [1n])[2]).toEqual({
      field: 'name',
      operator: 'ilike',
      value: 'ShippingDoc%',
    });
  });

  test('another report keeps the picking clauses only', () => {
    expect(buildChatterAttachmentDomain('stock.report_picking', [1n])).toHaveLength(2);
  });
});

describe('planPrintJobs (get_print_jobs, :16-42)', () => {
  const attachments = [
    { name: 'LabelShipping.png' },
    { name: 'LabelShipping.ZPL' },
    { name: 'LabelShipping.pdf' },
  ];
  const base = { reportName: SHIPPING_LABELS_REPORT, attachments };

  test('another report or no printer yields no job', () => {
    // :23-24 not in the shipping reports
    expect(
      planPrintJobs({ ...base, reportName: 'stock.report_picking', printerTypes: ['zpl'] }),
    ).toEqual([]);
    // :29-30 no zpl and no epos printer
    expect(planPrintJobs({ ...base, printerTypes: ['pdf'] })).toEqual([]);
  });

  test('a ZPL printer prints the .zpl attachments only', () => {
    // test_print_label_zpl
    expect(planPrintJobs({ ...base, printerTypes: ['zpl'] })).toEqual([
      { type: 'zpl', attachmentIndex: 1 },
    ]);
  });

  test('an ePOS printer prints the image attachments only', () => {
    // test_print_label_epos, limited to images
    expect(planPrintJobs({ ...base, printerTypes: ['epos'] })).toEqual([
      { type: 'epos', attachmentIndex: 0 },
    ]);
  });

  test('both printers print each attachment with its type', () => {
    expect(planPrintJobs({ ...base, printerTypes: ['zpl', 'epos'] })).toEqual([
      { type: 'epos', attachmentIndex: 0 },
      { type: 'zpl', attachmentIndex: 1 },
    ]);
  });

  test('jpeg and jpg images are ePOS jobs as well', () => {
    expect(
      planPrintJobs({
        reportName: SHIPPING_LABELS_REPORT,
        printerTypes: ['epos'],
        attachments: [{ name: 'a.JPEG' }, { name: 'b.jpg' }],
      }),
    ).toEqual([
      { type: 'epos', attachmentIndex: 0 },
      { type: 'epos', attachmentIndex: 1 },
    ]);
  });
});

describe('planRenderQwebPdf (_render_qweb_pdf, :59-85)', () => {
  const base = {
    reportName: SHIPPING_LABELS_REPORT,
    attachmentCount: 1,
    printerCount: 1,
    firstAttachmentMimetype: 'application/pdf',
  };

  test('another report uses the super rendering', () => {
    expect(planRenderQwebPdf({ ...base, reportName: 'stock.report_picking' })).toEqual({
      kind: 'super',
    });
  });

  test('no attachment, no printer or a non-PDF attachment is an error', () => {
    // :67-68, :72-74, :75-80
    expect(planRenderQwebPdf({ ...base, attachmentCount: 0 })).toEqual({
      kind: 'error',
      code: 'noAttachments',
    });
    expect(planRenderQwebPdf({ ...base, printerCount: 0 })).toEqual({
      kind: 'error',
      code: 'noPrinter',
    });
    expect(planRenderQwebPdf({ ...base, firstAttachmentMimetype: 'image/png' })).toEqual({
      kind: 'error',
      code: 'notPdf',
    });
  });

  test('a PDF attachment with a printer is downloaded', () => {
    // :81-82 return the first PDF
    expect(planRenderQwebPdf(base)).toEqual({ kind: 'download', attachmentIndex: 0 });
  });
});
