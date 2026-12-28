// Odoo 20 source: addons/pos_bancontact_pay/static/src/app/*.js
// Pure decision ports of POS frontend behavior. OWL/UI/notification wiring is
// out of scope; these functions capture the decisions.

export type BancontactPosUsage = "display" | "sticker" | string;

export type PosPaymentLineLike = {
  uuid: string;
  amount: number;
  bancontactId?: string | null;
  qrCode?: string | null;
  paymentStatus?: string | null;
  paymentMethodId: number;
  paymentProvider: string;
  bancontactUsage?: BancontactPosUsage | null;
};

export type PosOrderLike = {
  paymentIds: PosPaymentLineLike[];
  finalized?: boolean;
};

export function isBancontactPaymentLine(line: { paymentProvider: string }): boolean {
  return line.paymentProvider === "bancontact_pay";
}

export function shouldCreateBancontactPayment(line: {
  bancontactId?: string | null;
  qrCode?: string | null;
  paymentStatus?: string | null;
}): boolean {
  return (
    !line.bancontactId ||
    !line.qrCode ||
    !["waiting", "waitingScan", "waitingCancel"].includes(line.paymentStatus ?? "")
  );
}

export function shouldDisplayQrForUsage(usage: BancontactPosUsage | null | undefined): boolean {
  return usage === "display";
}

export type CheckOrderResult = { status: boolean; message: string };

export function checkBancontactOrderPayment(args: {
  usage: BancontactPosUsage | null | undefined;
  amount: number;
  currentLineUuid?: string | null;
  orderPaymentLines: Array<{
    uuid: string;
    paymentMethodId: number;
    paymentProvider: string;
    bancontactUsage?: BancontactPosUsage | null;
    isProcessing: boolean;
  }>;
  paymentMethodId: number;
}): CheckOrderResult {
  if (args.amount <= 0) {
    return { status: false, message: "The amount must be positive to use this payment method." };
  }

  if (args.usage === "display") {
    return { status: true, message: "" };
  }

  if (args.usage === "sticker") {
    const hasProcessingSameSticker = args.orderPaymentLines.some(
      (pl) =>
        pl.paymentMethodId === args.paymentMethodId &&
        pl.uuid !== args.currentLineUuid &&
        pl.isProcessing,
    );
    if (hasProcessingSameSticker) {
      return { status: false, message: "This sticker is already processing another payment." };
    }
    return { status: true, message: "" };
  }

  // Unknown usage: caller should delegate to super.
  return { status: true, message: "" };
}

export function bancontactHandlePaymentResponse(isPaymentSuccessful: boolean): {
  nextStatus: "waitingScan" | "retry";
  shouldMarkDone: false;
} {
  return {
    nextStatus: isPaymentSuccessful ? "waitingScan" : "retry",
    // Odoo returns false to avoid auto-validating the order.
    shouldMarkDone: false,
  };
}

export function bancontactForceDonePatch(line: { paymentProvider: string }): { qrCode: null } | null {
  if (!isBancontactPaymentLine(line)) return null;
  return { qrCode: null };
}

export function bancontactForceCancelPatch(line: { paymentProvider: string }): {
  bancontactId: null;
  qrCode: null;
} | null {
  if (!isBancontactPaymentLine(line)) return null;
  return { bancontactId: null, qrCode: null };
}

export type BancontactNotification = {
  bancontactId: string;
  bancontactStatus: string;
};

export type NotificationDecision =
  | { kind: "ignore" }
  | {
      kind: "succeeded";
      closeQr: boolean;
      notify: string | null;
      shouldAutoValidate: boolean;
      paymentPatch: { paymentStatus: "done"; qrCode: null };
    }
  | {
      kind: "failed";
      closeQr: boolean;
      notify: string;
      paymentPatch: { paymentStatus: "retry"; bancontactId: null; qrCode: null };
    };

export function getBancontactErrorMessage(
  status: string,
  isCurrentOrder: boolean,
  orderName: string,
): string {
  if (status === "EXPIRED") {
    return isCurrentOrder
      ? "Payment expired"
      : `A payment for order ${orderName} has expired.`;
  }
  if (status === "CANCELLED") {
    return isCurrentOrder
      ? "Payment cancelled"
      : `A payment for order ${orderName} was cancelled.`;
  }
  return isCurrentOrder
    ? "Payment failed"
    : `A payment for order ${orderName} has failed.`;
}

export function decideBancontactNotification(input: {
  notification: BancontactNotification;
  paymentLine: {
    uuid: string;
    paymentStatus?: string | null;
    isDone: boolean;
    orderIsFinalized: boolean;
    orderIsCurrent: boolean;
    orderName: string;
    orderToBeValidated: boolean;
    selectedPaymentLineUuid?: string | null;
    qrCodePaymentLineUuid?: string | null;
  } | null;
}): NotificationDecision {
  const line = input.paymentLine;
  if (!line || line.isDone || line.orderIsFinalized) return { kind: "ignore" };

  const { bancontactStatus } = input.notification;
  if (bancontactStatus === "SUCCEEDED") {
    const closeQr = line.uuid === line.qrCodePaymentLineUuid;
    let notify: string | null = null;
    if (!line.orderIsCurrent) {
      notify = line.orderToBeValidated
        ? `The order ${line.orderName} has been fully paid.\nYou just need to validate it.`
        : `The order ${line.orderName} has been partially paid.`;
    } else if (line.uuid !== (line.selectedPaymentLineUuid ?? null)) {
      notify = "Payment received";
    }
    return {
      kind: "succeeded",
      closeQr,
      notify,
      shouldAutoValidate: line.orderIsCurrent,
      paymentPatch: { paymentStatus: "done", qrCode: null },
    };
  }

  if (
    line.paymentStatus !== "retry" &&
    ["AUTHORIZATION_FAILED", "FAILED", "EXPIRED", "CANCELLED"].includes(bancontactStatus)
  ) {
    return {
      kind: "failed",
      closeQr: line.uuid === line.qrCodePaymentLineUuid,
      notify: getBancontactErrorMessage(bancontactStatus, line.orderIsCurrent, line.orderName),
      paymentPatch: { paymentStatus: "retry", bancontactId: null, qrCode: null },
    };
  }

  return { kind: "ignore" };
}

export function getBancontactCancelForceDecision(errorMessage: string): {
  knownBlockingError: boolean;
  askForceCancel: boolean;
  confirmationMessage: string;
} {
  const blockingErrorCodes = [422];
  const errorCode = blockingErrorCodes.find((code) => errorMessage.includes(`ERR: ${code}`));
  if (errorCode === 422) {
    return {
      knownBlockingError: true,
      askForceCancel: true,
      confirmationMessage:
        "The customer is currently completing the payment, so it cannot be cancelled at this time.\n" +
        "If you need to cancel it, please ask the customer to do so on their device or force the cancellation.",
    };
  }
  return {
    knownBlockingError: false,
    askForceCancel: false,
    confirmationMessage:
      "The cancellation could not be completed. Do you want to force the cancellation?",
  };
}
