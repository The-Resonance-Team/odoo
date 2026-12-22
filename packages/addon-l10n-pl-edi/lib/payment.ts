// Pure port of the payment and transaction-block decisions of the FA(3)
// QWeb template of Odoo 20's l10n_pl_edi.
//
// Source: odoo-old/addons/l10n_pl_edi/data/fa3_template.xml
//   Platnosc block          (:285-335)
//   TerminPlatnosci         (:312-326)
//   RachunekBankowy         (:330-335)
//   DaneFaKorygowanej       (:244-253)
//   FakturaZaliczkowa       (:234-241)
import { floatRepr } from '@odoo/pkg-tax';

/** One reconciled payment (account.move._get_reconciled_payments). */
export interface Fa3Payment {
  readonly amount: number;
  /** Payment date, ISO. */
  readonly date: string;
  readonly journalType: string;
}

export interface Fa3TermLine {
  readonly nbDays: number;
  readonly delayType: string;
}

export interface Fa3BankAccount {
  readonly accountNumber: string;
  readonly bankName: string | null;
  readonly currencyName: string;
}

/** FormaPlatnosci (template:306-308): cash is 1, bank and everything else is 6. */
export function paymentMethodCode(journalType: string): '1' | '6' {
  return journalType === 'cash' ? '1' : '6';
}

/** ZdarzeniePoczatkowe (template:320-324): the delay type's start event. */
export function paymentTermStartEvent(delayType: string): string {
  if (delayType === 'days_after_end_of_month') {
    return 'Koniec miesiąca';
  }
  if (delayType === 'days_after_end_of_next_month') {
    return 'Koniec następnego miesiąca';
  }
  return 'Data wystawienia faktury';
}

export interface Fa3BankAccountValue {
  readonly NrRB: string;
  readonly NazwaBanku: string | null;
  readonly OpisRachunku: string;
}

/**
 * RachunekBankowy (template:330-335): the account number without spaces is
 * emitted only when it is 10 to 34 characters long.
 */
export function bankAccountDetails(bank: Fa3BankAccount | null): Fa3BankAccountValue | null {
  if (!bank) {
    return null;
  }
  const number = bank.accountNumber.replaceAll(' ', '');
  if (number.length < 10 || number.length > 34) {
    return null;
  }
  return { NrRB: number, NazwaBanku: bank.bankName, OpisRachunku: bank.currencyName };
}

export interface Fa3PaymentBlockValue {
  readonly Zaplacono?: '1';
  readonly DataZaplaty?: string;
  readonly ZnacznikZaplatyCzesciowej?: '1' | '2';
  readonly ZaplataCzesciowa?: readonly {
    readonly KwotaZaplatyCzesciowej: string;
    readonly DataZaplatyCzesciowej: string;
    readonly FormaPlatnosci: '1' | '6';
  }[];
  readonly TerminPlatnosci?: {
    readonly Termin: string;
    readonly TerminOpis?: {
      readonly Ilosc: number;
      readonly Jednostka: 'Dni';
      readonly ZdarzeniePoczatkowe: string;
    };
  };
  readonly RachunekBankowy?: Fa3BankAccountValue;
}

/**
 * The Platnosc block (template:285-335): a single payment marks the invoice
 * paid; several payments list each one and set the partial marker (1 partial,
 * 2 fully paid); an unpaid invoice with a due date emits the payment term and
 * the bank account when it is a valid one.
 */
export function buildPaymentBlock(input: {
  readonly paymentState: string;
  readonly payments: readonly Fa3Payment[];
  readonly invoiceDateDue: string | null;
  readonly termLine: Fa3TermLine | null;
  readonly bank: Fa3BankAccount | null;
}): Fa3PaymentBlockValue {
  const value: {
    Zaplacono?: '1';
    DataZaplaty?: string;
    ZnacznikZaplatyCzesciowej?: '1' | '2';
    ZaplataCzesciowa?: Fa3PaymentBlockValue['ZaplataCzesciowa'];
    TerminPlatnosci?: Fa3PaymentBlockValue['TerminPlatnosci'];
    RachunekBankowy?: Fa3BankAccountValue;
  } = {};

  if (input.paymentState === 'paid' && input.payments.length === 1) {
    value.Zaplacono = '1';
    value.DataZaplaty = input.payments[0].date;
  } else if (input.payments.length > 1) {
    if (input.paymentState === 'partial') {
      value.ZnacznikZaplatyCzesciowej = '1';
    } else if (input.paymentState === 'paid') {
      value.ZnacznikZaplatyCzesciowej = '2';
    }
    value.ZaplataCzesciowa = input.payments.map((payment) => ({
      KwotaZaplatyCzesciowej: floatRepr(payment.amount, 2),
      DataZaplatyCzesciowej: payment.date,
      FormaPlatnosci: paymentMethodCode(payment.journalType),
    }));
  }

  if (input.paymentState !== 'paid' && input.invoiceDateDue) {
    value.TerminPlatnosci = input.termLine
      ? {
          Termin: input.invoiceDateDue,
          TerminOpis: {
            Ilosc: input.termLine.nbDays,
            Jednostka: 'Dni',
            ZdarzeniePoczatkowe: paymentTermStartEvent(input.termLine.delayType),
          },
        }
      : { Termin: input.invoiceDateDue };
  }

  const bank = bankAccountDetails(input.bank);
  if (bank) {
    value.RachunekBankowy = bank;
  }
  return value;
}

/** DaneFaKorygowanej's KSeF reference (template:248-253). */
export function correctionReference(originKsefNumber: string | null): {
  readonly NrKSeF?: '1';
  readonly NrKSeFFaKorygowanej?: string;
  readonly NrKSeFN?: '1';
} {
  if (originKsefNumber) {
    return { NrKSeF: '1', NrKSeFFaKorygowanej: originKsefNumber };
  }
  return { NrKSeFN: '1' };
}

/** FakturaZaliczkowa rows for ZAL/ROZ (template:234-241). */
export function advanceInvoiceLinks(relatedInvoiceNumbers: readonly string[]): readonly {
  readonly NrKSeFZN: '1';
  readonly NrFaZaliczkowej: string;
}[] {
  return relatedInvoiceNumbers.map((number) => ({
    NrKSeFZN: '1' as const,
    NrFaZaliczkowej: number,
  }));
}
