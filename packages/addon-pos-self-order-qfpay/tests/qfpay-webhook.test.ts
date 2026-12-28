import { describe, expect, test } from "bun:test";

import {
  buildQfpayPaymentValues,
  decideQfpayWebhook,
  isKioskSelfOrderingMode,
} from "../index";

const baseInput = {
  selfOrderingMode: "kiosk" as const,
  notifyType: "payment" as const,
  status: "1" as const,
  orderUuid: "uuid-1",
  order: { id: 42, uuid: "uuid-1", amountTotal: 150.5 },
  paymentMethodId: 7,
  paymentDate: "2026-12-28 10:00:00",
  channelSerialNumber: "CHNL-001",
  systemSerialNumber: "SYS-999",
};

describe("isKioskSelfOrderingMode", () => {
  test("matches only kiosk", () => {
    expect(isKioskSelfOrderingMode("kiosk")).toBe(true);
    expect(isKioskSelfOrderingMode("mobile")).toBe(false);
    expect(isKioskSelfOrderingMode("nothing")).toBe(false);
    expect(isKioskSelfOrderingMode(null)).toBe(false);
    expect(isKioskSelfOrderingMode(undefined)).toBe(false);
  });
});

describe("buildQfpayPaymentValues", () => {
  test("maps the Odoo add_payment payload fields", () => {
    expect(
      buildQfpayPaymentValues({
        order: { id: 42, uuid: "uuid-1", amountTotal: 150.5 },
        paymentMethodId: 7,
        paymentDate: "2026-12-28 10:00:00",
        channelSerialNumber: "CHNL-001",
        systemSerialNumber: "SYS-999",
      }),
    ).toEqual({
      amount: 150.5,
      paymentDate: "2026-12-28 10:00:00",
      paymentMethodId: 7,
      paymentRefNo: "CHNL-001",
      transactionId: "SYS-999",
      posOrderId: 42,
    });
  });
});

describe("decideQfpayWebhook", () => {
  test("delegates to base handler outside kiosk mode", () => {
    expect(
      decideQfpayWebhook({ ...baseInput, selfOrderingMode: "mobile" }),
    ).toEqual({ kind: "delegate_to_base" });
    expect(
      decideQfpayWebhook({ ...baseInput, selfOrderingMode: null }),
    ).toEqual({ kind: "delegate_to_base" });
  });

  test("ignores non-payment notifications in kiosk mode", () => {
    expect(
      decideQfpayWebhook({ ...baseInput, notifyType: "refund" }),
    ).toEqual({ kind: "ignored" });
    expect(
      decideQfpayWebhook({ ...baseInput, notifyType: undefined }),
    ).toEqual({ kind: "ignored" });
  });

  test("records payment, marks paid, and notifies success for status 1", () => {
    expect(decideQfpayWebhook(baseInput)).toEqual({
      kind: "mark_paid",
      orderId: 42,
      payment: {
        amount: 150.5,
        paymentDate: "2026-12-28 10:00:00",
        paymentMethodId: 7,
        paymentRefNo: "CHNL-001",
        transactionId: "SYS-999",
        posOrderId: 42,
      },
      notify: "Success",
    });
  });

  test("does nothing when a successful payment has no matching order", () => {
    expect(decideQfpayWebhook({ ...baseInput, order: null })).toEqual({
      kind: "order_not_found",
    });
  });

  test("reports failure when payment status is not 1", () => {
    expect(decideQfpayWebhook({ ...baseInput, status: "0" })).toEqual({
      kind: "notify_failure",
      notify: "fail",
      sourceOrderLookupMissing: true,
    });
    expect(decideQfpayWebhook({ ...baseInput, status: "2" })).toEqual({
      kind: "notify_failure",
      notify: "fail",
      sourceOrderLookupMissing: true,
    });
  });

  test("treats missing status as failure (not success)", () => {
    expect(decideQfpayWebhook({ ...baseInput, status: undefined })).toEqual({
      kind: "notify_failure",
      notify: "fail",
      sourceOrderLookupMissing: true,
    });
  });
});
