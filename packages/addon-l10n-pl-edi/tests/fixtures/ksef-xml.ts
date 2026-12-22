// FA(3) XML fixtures for the Poland localization tests.
//
// The bill documents are the Odoo 20 test files under
// odoo-old/addons/l10n_pl_edi/tests/{import,export}_xmls, trimmed to the nodes
// the ported helpers read (vendor, header and lines); every value used by a
// test is unchanged. QR_DOCUMENT is a minimal FA(3) with a seller NIP and P_1.

export const QR_DOCUMENT = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
  <Podmiot1>
    <DaneIdentyfikacyjne>
      <NIP>1234567883</NIP>
      <Nazwa>Test Seller</Nazwa>
    </DaneIdentyfikacyjne>
  </Podmiot1>
  <Fa>
    <P_1>2026-01-23</P_1>
    <P_2>FV/2026/00001</P_2>
  </Fa>
</Faktura>`;

// export_xmls/fa3_bill.xml
export const BILL_XML = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Podmiot1>
        <DaneIdentyfikacyjne>
            <NIP>7492091229</NIP>
            <Nazwa>HADRON FOR BUSINESS SP Z O O</Nazwa>
        </DaneIdentyfikacyjne>
        <Adres>
            <KodKraju>PL</KodKraju>
            <AdresL1>250 Executive Park Blvd, Suite 3400 94134 Kędzierzyn-Koźle Polska</AdresL1>
        </Adres>
    </Podmiot1>
    <Fa>
        <KodWaluty>PLN</KodWaluty>
        <P_1>2026-02-10</P_1>
        <P_2>FV/2026/00001-demo-test-005</P_2>
        <FaWiersz>
            <NrWierszaFa>1</NrWierszaFa>
            <P_7>[FURN_0006] Podstawka pod monitor</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>1.0</P_8B>
            <P_9A>3.19000000</P_9A>
            <P_11>3.19</P_11>
            <P_12>23</P_12>
        </FaWiersz>
        <FaWiersz>
            <NrWierszaFa>2</NrWierszaFa>
            <P_7>[FOOD_0001] Chleb pszenny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>2.5</P_8B>
            <P_9A>5.00000000</P_9A>
            <P_11>12.50</P_11>
            <P_12>8</P_12>
        </FaWiersz>
        <FaWiersz>
            <NrWierszaFa>3</NrWierszaFa>
            <P_7>[BOOK_0001] Podręcznik szkolny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>4.0</P_8B>
            <P_9A>5.00000000</P_9A>
            <P_11>20.00</P_11>
            <P_12>5</P_12>
        </FaWiersz>
        <Platnosc>
            <TerminPlatnosci>
                <Termin>2026-02-10</Termin>
            </TerminPlatnosci>
        </Platnosc>
    </Fa>
</Faktura>`;

// import_xmls/invoice_with_net_and_gross_unit_price.xml
export const NET_AND_GROSS_XML = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Podmiot1>
        <DaneIdentyfikacyjne>
            <NIP>7492091229</NIP>
            <Nazwa>HADRON FOR BUSINESS SP Z O O</Nazwa>
        </DaneIdentyfikacyjne>
        <Adres><KodKraju>PL</KodKraju></Adres>
    </Podmiot1>
    <Fa>
        <KodWaluty>PLN</KodWaluty>
        <P_1>2026-02-10</P_1>
        <P_2>FV/2026/00001-demo-test-005</P_2>
        <FaWiersz>
            <NrWierszaFa>1</NrWierszaFa>
            <P_7>[FURN_0006] Podstawka pod monitor</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>1.0</P_8B>
            <P_9A>3.19</P_9A>
            <P_11>3.19</P_11>
            <P_12>23</P_12>
        </FaWiersz>
        <FaWiersz>
            <NrWierszaFa>2</NrWierszaFa>
            <P_7>[FOOD_0001] Chleb pszenny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>2.5</P_8B>
            <P_9A>5.00</P_9A>
            <P_11>12.50</P_11>
            <P_12>8</P_12>
        </FaWiersz>
        <FaWiersz>
            <NrWierszaFa>3</NrWierszaFa>
            <P_7>[BOOK_0001] Podręcznik szkolny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>4.0</P_8B>
            <P_9B>5.25</P_9B>
            <P_11A>21.00</P_11A>
            <P_12>5</P_12>
        </FaWiersz>
    </Fa>
</Faktura>`;

// import_xmls/invoice_with_zero_value_line_missing_unit_prices.xml
export const ZERO_VALUE_XML = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Podmiot1><DaneIdentyfikacyjne><NIP>7492091229</NIP><Nazwa>Seller</Nazwa></DaneIdentyfikacyjne></Podmiot1>
    <Fa>
        <P_1>2026-02-10</P_1>
        <P_2>FV/1</P_2>
        <FaWiersz>
            <P_7>[FURN_0006] Podstawka pod monitor</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>1.0</P_8B>
            <P_9A>3.19</P_9A>
            <P_12>23</P_12>
        </FaWiersz>
        <FaWiersz>
            <P_7>[ZERO] Transport</P_7>
            <P_8A>usl.</P_8A>
            <P_8B>1.0</P_8B>
            <P_12>zw</P_12>
        </FaWiersz>
    </Fa>
</Faktura>`;

// import_xmls/invoice_with_discount.xml
export const DISCOUNT_XML = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Podmiot1><DaneIdentyfikacyjne><NIP>7492091229</NIP><Nazwa>Seller</Nazwa></DaneIdentyfikacyjne></Podmiot1>
    <Fa>
        <P_1>2026-02-10</P_1>
        <P_2>FV/1</P_2>
        <FaWiersz>
            <P_7>[FOOD_0001] Chleb pszenny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>2.5</P_8B>
            <P_9A>59.1</P_9A>
            <P_10>17.73</P_10>
            <P_11>103.42</P_11>
            <P_12>23</P_12>
        </FaWiersz>
        <FaWiersz>
            <P_7>[BOOK_0001] Podręcznik szkolny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>9</P_8B>
            <P_9A>169</P_9A>
            <P_10>50.7</P_10>
            <P_11>1064.7</P_11>
            <P_12>23</P_12>
        </FaWiersz>
    </Fa>
</Faktura>`;

// import_xmls/fa3_standard_bill.xml
export const STANDARD_BILL_XML = `<?xml version="1.0" encoding="utf-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
    <Podmiot1>
        <DaneIdentyfikacyjne><NIP>1111111111</NIP><Nazwa>Italian seller</Nazwa></DaneIdentyfikacyjne>
        <Adres><KodKraju>PL</KodKraju></Adres>
    </Podmiot1>
    <Fa>
        <KodWaluty>PLN</KodWaluty>
        <P_1>2026-02-10</P_1>
        <P_2>FV/1</P_2>
        <FaWiersz>
            <P_7>[FURN_0006] Podstawka pod monitor</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>1.0</P_8B>
            <P_9A>3.19</P_9A>
            <P_12>23</P_12>
        </FaWiersz>
        <FaWiersz>
            <P_7>[FOOD_0001] Chleb pszenny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>2.5</P_8B>
            <P_9A>5.00</P_9A>
            <P_12>0 WDT</P_12>
        </FaWiersz>
        <FaWiersz>
            <P_7>[BOOK_0001] Podręcznik szkolny</P_7>
            <P_8A>szt.</P_8A>
            <P_8B>4.0</P_8B>
            <P_9B>5.25</P_9B>
            <P_12>5</P_12>
        </FaWiersz>
    </Fa>
</Faktura>`;
