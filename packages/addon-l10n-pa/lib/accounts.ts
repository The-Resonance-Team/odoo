// Chart of accounts of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/template/account.account-pa.csv:2-148
// (147 rows). The embedded table keeps the CSV columns in order,
// `|`-separated, one row per line:
//   xmlid|code|name|name_es|account_type|reconcile(1/0)|tax_xmlids|
//   depreciation_model_xmlid|description|description_es
// Odoo loads the CSV through the chart template; this module only keeps the
// definitions and performs no ORM work.

/** One account of the Panama chart. */
export interface PaAccountRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly nameEs: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
  readonly description: string;
  readonly descriptionEs: string;
}

const ACCOUNT_TABLE = `
1_1_01_01|1.1.01.01|Remittances in Transit|Remesas en Tránsito|asset_cash|0||||
1_1_01_02|1.1.01.02|Collections to be Deposited|Recaudaciones a Depositar|asset_cash|0||||
1_1_02_01|1.1.02.01|Accounts Receivable|Cuentas por Cobrar|asset_receivable|1||||
1_1_02_02|1.1.02.02|Accounts Receivable (PoS)|Cuentas por Cobrar (PoS)|asset_receivable|1||||
1_1_02_03|1.1.02.03|Non-Performing Receivables|Cuentas por Cobrar Morosas|asset_receivable|1||||
1_1_02_04|1.1.02.04|Receivables in Judicial Collection|Cuentas por Cobrar en Gestión Judicial|asset_receivable|1||||
1_1_02_05|1.1.02.05|Sundry Receivables|Cuentas por Cobrar Varias|asset_receivable|1||||
1_1_02_06|1.1.02.06|(-) Allowance for Doubtful Accounts|(-) Provisión para Cuentas Incobrables|asset_current|0||||
1_1_03_01|1.1.03.01|Loans Granted|Préstamos Otorgados|asset_current|0||||
1_1_03_02|1.1.03.02|Advances to Suppliers|Anticipos a Proveedores|asset_current|0||||
1_1_03_03|1.1.03.03|Advances to Employees|Anticipos al Personal|asset_current|0||||
1_1_03_04|1.1.03.04|Shareholders' Current Account|Cuenta Corriente de Accionistas|asset_current|0||||
1_1_03_05|1.1.03.05|(-) Allowance for Discounts|(-) Provisión para Descuentos|asset_current|0||||
1_1_03_06|1.1.03.06|(-) Interest to be Accrued|(-) Intereses no Devengados|asset_current|0||||
1_1_04_01|1.1.04.01|Prepaid Rent|Alquileres Pagados por Adelantado|asset_current|0||||
1_1_04_02|1.1.04.02|Prepaid Interest|Intereses Pagados por Adelantado|asset_current|0||||
1_1_05_01|1.1.05.01|Tax Advances|Anticipos de Impuestos|asset_current|0||||
1_1_05_02|1.1.05.02|ITBMS Tax Credit|Crédito Fiscal ITBMS|asset_current|0||||
1_1_06_01|1.1.06.01|Short-Term Share Investments|Inversiones en Acciones a Corto Plazo|asset_current|0||||
1_1_06_02|1.1.06.02|Government Securities|Títulos Valores del Estado|asset_current|0||||
1_1_06_03|1.1.06.03|(-) Allowance for Investment Impairment|(-) Provisión para Deterioro de Inversiones|asset_current|0||||
1_1_07_01|1.1.07.01|Merchandise Inventory|Inventario de Mercancías|asset_current|0||||
1_1_07_02|1.1.07.02|Goods in Transit|Mercancías en Tránsito|asset_current|0||||
1_1_07_03|1.1.07.03|Raw Materials|Materias Primas|asset_current|0||||
1_1_07_04|1.1.07.04|Work in Progress|Productos en Proceso|asset_current|0||||
1_1_07_05|1.1.07.05|Finished Goods|Productos Terminados|asset_current|0||||
1_1_07_06|1.1.07.06|Sundry Materials|Materiales Varios|asset_current|0||||
1_1_07_07|1.1.07.07|(-) Allowance for Inventory Write-Downs|(-) Provisión para Desvalorización de Inventarios|asset_current|0||||
1_2_01_01|1.2.01.01|Permanent Share Investments|Inversiones Permanentes en Acciones|asset_non_current|0||||
1_2_02_01|1.2.02.01|Real Estate|Bienes Inmuebles|asset_fixed|0|itbms_7_purchase|asset_30_year_linear|Construction of buildings and costs associated to buildings|Construcción de edificios y costos asociados a edificaciones
1_2_02_02|1.2.02.02|Machinery|Maquinaria|asset_fixed|0|itbms_7_purchase|asset_5_year_linear|Machinery and tools directly related to your business|Maquinaria y herramientas directamente relacionadas con tu actividad
1_2_02_03|1.2.02.03|Equipment|Equipos|asset_fixed|0|itbms_7_purchase|asset_5_year_linear|Large expenses related to workplaces (furniture and equipment)|Gastos importantes relacionados con los espacios de trabajo (mobiliario y equipo)
1_2_02_04|1.2.02.04|Vehicles|Vehículos|asset_fixed|0|itbms_7_purchase|asset_5_year_linear|Purchase of a car, including second hand or after-lease contract|Compra de un vehículo, incluyendo usados o adquiridos al finalizar un contrato de arrendamiento
1_2_02_05|1.2.02.05|Technology|Equipos Tecnológicos|asset_fixed|0|itbms_7_purchase|asset_3_year_linear|Technological products or services bought for your business|Productos o servicios tecnológicos adquiridos para tu negocio
1_2_02_06|1.2.02.06|Land|Terrenos|asset_fixed|0|itbms_7_purchase||Purchases of lands without buildings|Compra de terrenos sin construcciones
1_2_02_07|1.2.02.07|Installations|Instalaciones|asset_fixed|0|itbms_7_purchase|asset_10_year_linear|Purchases of installations related to buildings, like solar panels or heater|Compra de instalaciones relacionadas con edificios, como paneles solares o sistemas de calefacción
1_2_02_08|1.2.02.08|Vehicle accessories|Accesorios de Vehículos|asset_fixed|0|itbms_7_purchase|asset_5_year_linear|All accessories purchases related to your professional vehicle|Compras de accesorios relacionados con tu vehículo de trabajo
1_2_02_09|1.2.02.09|Other property|Otros Bienes|asset_fixed|0|itbms_7_purchase|asset_5_year_linear|Other type of property, like plants, machinery or various equipment|Otros tipos de bienes, como maquinaria, plantas o equipo diverso
1_2_02_99|1.2.02.99|(-) Accumulated Depreciation|(-) Depreciación Acumulada|asset_fixed|0||||
1_2_03_01|1.2.03.01|Goodwill|Crédito Mercantil|asset_non_current|0||||
1_2_03_02|1.2.03.02|Concessions and Franchises|Concesiones y Franquicias|asset_non_current|0||||
1_2_03_03|1.2.03.03|Trademarks and Patents|Marcas y Patentes|asset_non_current|0||||
1_2_03_99|1.2.03.99|(-) Accumulated Amortization|(-) Amortización Acumulada|asset_non_current|0||||
1_2_04_01|1.2.04.01|Severance Fund|Fondo de Cesantía|asset_non_current|0||||
2_1_01_01|2.1.01.01|Suppliers|Proveedores|liability_payable|1||||
2_1_01_02|2.1.01.02|Advances from Customers|Anticipos de Clientes|liability_payable|1||||
2_1_01_03|2.1.01.03|(-) Unearned Interest on Credit Purchases|(-) Intereses no Devengados por Compras al Crédito|liability_payable|1||||
2_1_02_01|2.1.02.01|Bank Overdrafts|Sobregiros Bancarios|liability_current|0||||
2_1_02_02|2.1.02.02|Loans|Préstamos por Pagar|liability_current|0||||
2_1_02_03|2.1.02.03|Notes Payable|Documentos por Pagar|liability_current|0||||
2_1_02_04|2.1.02.04|Interest Payable|Intereses por Pagar|liability_current|0||||
2_1_02_05|2.1.02.05|Bonds Payable|Bonos por Pagar|liability_current|0||||
2_1_03_01|2.1.03.01|ITBMS Payable|ITBMS por Pagar|liability_current|0||||
2_1_03_02|2.1.03.02|Income Tax Payable|Impuesto sobre la Renta por Pagar|liability_current|0||||
2_1_03_03|2.1.03.03|ITBMS Withholding Payable|Retenciones de ITBMS por Pagar|liability_current|0||||
2_1_03_04|2.1.03.04|Income Tax Withholding Payable|Retenciones de Impuesto sobre la Renta por Pagar|liability_current|0||||
2_1_03_05|2.1.03.05|ISC Payable|ISC por Pagar|liability_current|0||||
2_1_04_01|2.1.04.01|Salaries Payable|Sueldos por Pagar|liability_current|0||||
2_1_04_02|2.1.04.02|Social Security (CSS) and Educational Insurance Payable|Cuotas de la CSS y Seguro Educativo por Pagar|liability_current|0||||
2_1_04_03|2.1.04.03|Provision for 13th Month Salary|Provisión para Décimo Tercer Mes|liability_current|0||||
2_1_04_04|2.1.04.04|Payroll Withholdings Payable|Retenciones sobre Planilla por Pagar|liability_current|0||||
2_1_05_01|2.1.05.01|Sundry Creditors|Acreedores Varios|liability_current|0||||
2_1_05_02|2.1.05.02|Dividends Payable|Dividendos por Pagar|liability_current|0||||
2_1_05_03|2.1.05.03|Deferred Income|Ingresos Diferidos|liability_current|0||||
2_1_05_04|2.1.05.04|Directors' and Officers' Fees Payable|Honorarios de Directores y Dignatarios por Pagar|liability_current|0||||
2_2_01_01|2.2.01.01|Provision for Severance Payments|Provisión para Indemnizaciones|liability_current|0||||
2_2_01_02|2.2.01.02|Provision for Pending Lawsuits|Provisión para Juicios Pendientes|liability_current|0||||
2_2_01_03|2.2.01.03|Provision for Service Warranties|Provisión para Garantías de Servicio|liability_current|0||||
2_2_01_04|2.2.01.04|Provision for Seniority Premium|Provisión para Prima de Antigüedad|liability_current|0||||
3_1_01_01|3.1.01.01|Share Capital|Capital en Acciones|equity|0||||
3_1_01_02|3.1.01.02|Outstanding Shares|Acciones en Circulación|equity|0||||
3_1_01_03|3.1.01.03|Stock Dividends to be Distributed|Dividendos en Acciones por Distribuir|equity|0||||
3_1_01_04|3.1.01.04|(-) Share Issuance Discount|(-) Descuento en Emisión de Acciones|equity|0||||
3_1_02_01|3.1.02.01|Share Premium|Prima en Emisión de Acciones|equity|0||||
3_1_02_02|3.1.02.02|Contributions for Future Capitalization|Aportes para Futura Capitalización|equity|0||||
3_1_03_01|3.1.03.01|Revaluation Surplus|Superávit por Revaluación|equity|0||||
3_1_04_01|3.1.04.01|Legal Reserve|Reserva Legal|equity|0||||
3_1_04_02|3.1.04.02|Statutory Reserve|Reserva Estatutaria|equity|0||||
3_1_04_03|3.1.04.03|Voluntary Reserve|Reserva Voluntaria|equity|0||||
3_1_04_04|3.1.04.04|Fixed Asset Renewal Reserve|Reserva para Renovación de Activo Fijo|equity|0||||
3_1_05_01|3.1.05.01|Retained Earnings|Utilidades Retenidas|equity|0||||
3_1_05_02|3.1.05.02|Prior Year Results|Resultados de Ejercicios Anteriores|equity|0||||
3_1_05_03|3.1.05.03|Profit and Loss for the Year|Utilidad o Pérdida del Ejercicio|equity|0||||
4_1_01_01|4.1.01.01|Sales|Ventas|income|0||||
4_2_01_01|4.2.01.01|Interest Income|Ingresos por Intereses|income_other|0||||
4_2_01_02|4.2.01.02|Rental Income|Ingresos por Alquileres|income_other|0||||
4_2_01_03|4.2.01.03|Commission Income|Ingresos por Comisiones|income_other|0||||
4_2_01_04|4.2.01.04|Discounts Earned|Descuentos Ganados|income_other|0||||
4_2_01_05|4.2.01.05|Investment Income|Ingresos por Inversiones|income_other|0||||
4_2_01_06|4.2.01.06|Fee Income|Ingresos por Honorarios|income_other|0||||
4_2_02_01|4.2.02.01|Gain on Sale of Shares|Ganancia en Venta de Acciones|income_other|0||||
4_2_02_02|4.2.02.02|Gain on Sale of Fixed Assets|Ganancia en Venta de Activo Fijo|income_other|0||||
4_2_02_03|4.2.02.03|Gain on Sale of Permanent Investments|Ganancia en Venta de Inversiones Permanentes|income_other|0||||
4_2_03_01|4.2.03.01|Other Recoveries|Otras Recuperaciones|income_other|0||||
4_2_03_02|4.2.03.02|Bad Debt Recoveries|Recuperación de Cuentas Incobrables|income_other|0||||
4_2_03_03|4.2.03.03|Donations Received|Donaciones Recibidas|income_other|0||||
4_2_04_01|4.2.04.01|Foreign Exchange Gain|Ganancia por Diferencial Cambiario|income_other|0||||
5_1_01_01|5.1.01.01|Cost of Goods Sold|Costo de Ventas|expense_direct_cost|0||||
5_1_01_02|5.1.01.02|Purchases|Compras|expense_direct_cost|0|itbms_7_purchase||Goods and services purchased for resale or production|Bienes y servicios adquiridos para reventa o producción
5_1_01_03|5.1.01.03|Goods for resale|Mercancías para Reventa|expense_direct_cost|0|itbms_7_purchase||Goods you buy to resale later, as part of your activity|Bienes que compras para revender como parte de tu actividad
5_1_01_04|5.1.01.04|Raw materials|Materia Prima|expense_direct_cost|0|itbms_7_purchase||All goods purchased as raw materials used by your activity|Bienes adquiridos como materia prima utilizada en tu actividad
5_1_01_05|5.1.01.05|Consumables|Materiales y Suministros|expense_direct_cost|0|itbms_7_purchase||Consumables bought and used in the context of your activity|Consumibles adquiridos y utilizados en el desarrollo de tu actividad
5_1_02_01|5.1.02.01|Production Costs|Costos de Producción|expense_direct_cost|0||||
5_2_01_01|5.2.01.01|Salaries Expense|Gastos de Sueldos y Salarios|expense|0||||
5_2_01_02|5.2.01.02|Social Security Expense|Gastos de Cuotas Patronales (CSS)|expense|0||||
5_2_01_03|5.2.01.03|Employees compensation|Compensación a Empleados|expense|0|||Compensation costs for employees and manual workers employed by the company|Costos de compensación para empleados y trabajadores contratados por la empresa
5_2_01_04|5.2.01.04|Other personnel costs|Otros Costos de Personal|expense|0|||Company's personnel costs excluding compensations, contributions and vouchers|Costos de personal de la empresa, excluyendo compensaciones, aportes y vales
5_2_02_01|5.2.02.01|Administrative Expenses|Gastos de Administración|expense|0||||
5_2_02_02|5.2.02.02|Professional insurance|Seguro Profesional|expense|0|itbms_7_purchase||All fees related to insurance taken in the context of your business|Pagos de seguros contratados en el contexto de tu actividad empresarial
5_2_02_03|5.2.02.03|Fire insurance|Seguro contra Incendios|expense|0|itbms_7_purchase||Fees related to insurance to protect your property (building and content) against fire or other natural catastrophes|Pagos de seguros para proteger tus bienes (edificios y contenido) contra incendios u otras catástrofes naturales
5_2_02_04|5.2.02.04|Professional Liability Insurance|Seguro de Responsabilidad Civil|expense|0|itbms_7_purchase||Insurance for damage caused to third parties|Seguro por daños causados a terceros
5_2_02_05|5.2.02.05|Office supplies|Suministros de Oficina|expense|0|itbms_7_purchase||Various supplies bought for your workplace or office, like pencils, paper etc|Suministros diversos comprados para tu oficina o lugar de trabajo, como lápices, papel, etc.
5_2_02_06|5.2.02.06|Office services|Servicios de Oficina|expense|0|itbms_7_purchase||All expenses made for your office or workplace that are not material goods|Gastos realizados para tu oficina o lugar de trabajo que no corresponden a bienes materiales
5_2_02_07|5.2.02.07|Office Maintenance services|Servicios de Mantenimiento|expense|0|itbms_7_purchase||Services related to the maintenance of your workplace, like repair or cleaning fees|Servicios relacionados con el mantenimiento de tu lugar de trabajo, como reparación o limpieza
5_2_02_08|5.2.02.08|Office Rent|Alquiler de Oficina|expense|0|itbms_7_purchase||Rental fees related to your workplace|Pagos de alquiler relacionados con tu lugar de trabajo
5_2_02_09|5.2.02.09|Studies & works|Estudios y Trabajos Profesionales|expense|0|itbms_7_purchase||Compensation and fees paid to other parties|Honorarios y compensaciones pagados a terceros
5_2_02_10|5.2.02.10|General subcontracting|Subcontratación General|expense|0|itbms_7_purchase||Compensation and fees with other partners that act as subcontractors or consultants for your activity|Honorarios y compensaciones pagados a socios que actúan como subcontratistas o consultores en tu actividad
5_2_02_11|5.2.02.11|Software|Software y Servicios Informáticos|expense|0|itbms_7_purchase||Licenses or computer services (like repairs or upgrades)|Licencias o servicios informáticos (como reparaciones o actualizaciones)
5_2_02_12|5.2.02.12|Administration fees|Servicios Administrativos|expense|0|itbms_7_purchase||Services incurred for the administration of your business (excluding supplies)|Servicios incurridos para la administración de tu negocio (excluye suministros)
5_2_02_13|5.2.02.13|Accounting|Servicios Contables|expense|0|itbms_7_purchase||Bills from your accountant or accounting firm|Facturas de tu contador o firma contable
5_2_02_14|5.2.02.14|Legal expenses|Servicios Legales|expense|0|itbms_7_purchase||Bills from lawyers, fees paid to the justice system|Facturas de abogados y pagos realizados al sistema judicial
5_2_02_15|5.2.02.15|Training and documentation|Capacitación y Documentación|expense|0|itbms_7_purchase||Training fees not including food and drinks|Gastos de capacitación que no incluyen alimentos ni bebidas
5_2_02_16|5.2.02.16|Membership fees|Membresías Profesionales|expense|0|itbms_7_purchase||Subscriptions to clubs and associations related to your business|Suscripciones a clubes y asociaciones relacionadas con tu actividad
5_2_02_17|5.2.02.17|Fuel|Combustible|expense|0|itbms_7_purchase||All fuel expenses for a car|Todos los gastos de combustible para un vehículo
5_2_02_18|5.2.02.18|Vehicle maintenance|Mantenimiento de Vehículos|expense|0|itbms_7_purchase||Expenses made for the repair and maintenance of a vehicle|Gastos realizados para la reparación y mantenimiento de un vehículo
5_2_02_19|5.2.02.19|Vehicle rent|Alquiler de Vehículos|expense|0|itbms_7_purchase||Rental of cars, including shared services, but excluding leasing|Alquiler de vehículos, incluyendo servicios compartidos, pero excluyendo arrendamiento financiero (leasing)
5_2_02_20|5.2.02.20|Flights|Pasajes Aéreos|expense|0|||All expenses related to travel by plane|Todos los gastos relacionados con viajes en avión
5_2_02_21|5.2.02.21|Hotels|Hospedaje|expense|0|itbms_7_purchase||Hotel or B&B bills incurred during business trips|Facturas de hotel o alojamiento durante viajes de trabajo
5_2_02_22|5.2.02.22|Public Transportation|Transporte Público|expense|0|||Travel expenses done using public transportation (metro, bus, ...)|Gastos de viaje realizados mediante transporte público (metro, bus, etc.)
5_2_02_23|5.2.02.23|Other travel costs|Otros Gastos de Viaje|expense|0|itbms_7_purchase||Expenses incurred during business trips (excluding flights, hotels, daily expenses, public transportation)|Gastos incurridos durante viajes de trabajo (excluye vuelos, hoteles, gastos diarios y transporte público)
5_2_02_24|5.2.02.24|Bar & Restaurant|Restaurantes y Bares|expense|0|itbms_7_purchase||Expenses incurred when eating or drinking at bars or restaurants|Gastos incurridos en consumo de alimentos o bebidas en bares o restaurantes
5_2_02_25|5.2.02.25|Food: Reception & delivery|Alimentación y Entrega a Domicilio|expense|0|itbms_7_purchase||Food or drinks incurred outside of bars or restaurants, like receptions, canteen and food delivery, etc|Gastos de alimentos o bebidas fuera de bares o restaurantes, como recepciones, comedor o servicios de entrega
5_2_03_01|5.2.03.01|Selling Expenses|Gastos de Ventas|expense|0||||
5_2_03_02|5.2.03.02|Advertising Expense|Gastos de Publicidad|expense|0||||
5_2_03_03|5.2.03.03|Business gift|Regalos Corporativos|expense|0|itbms_7_purchase||Business gifts to clients|Regalos corporativos a clientes
5_2_04_01|5.2.04.01|Utilities Expense|Gastos de Servicios Públicos|expense|0||||
5_2_04_02|5.2.04.02|Tax Expense|Gastos de Impuestos|expense|0||||
5_2_04_03|5.2.04.03|Phone & internet|Telefonía e Internet|expense|0|itbms_7_purchase||Internet or phone bills incurred|Facturas de servicios de internet o telefonía
5_2_04_04|5.2.04.04|Import fees|Derechos de Importación|expense|0|||Customs fees incurred while importing goods|Gastos de aduana incurridos al importar bienes
5_2_04_05|5.2.04.05|Property tax|Impuesto de Inmueble|expense|0|||Local taxes that have to be paid due to the ownership of property|Impuestos locales que deben pagarse por la propiedad de bienes inmuebles
5_3_01_01|5.3.01.01|Depreciation Expense|Gastos de Depreciación|expense|0||||
5_3_01_02|5.3.01.02|Amortization Expense|Gastos de Amortización|expense|0||||
5_4_01_01|5.4.01.01|Bank Fees|Gastos Bancarios|expense|0||||
5_4_01_02|5.4.01.02|Foreign Exchange Loss|Pérdida por Diferencial Cambiario|expense|0||||
5_5_01_01|5.5.01.01|Casualty Losses|Pérdidas por Siniestros|expense|0||||
5_5_01_02|5.5.01.02|Donations Granted|Donaciones Otorgadas|expense|0||||
5_5_01_03|5.5.01.03|Loss on Sale of Fixed Assets|Pérdida en Venta de Activo Fijo|expense|0||||
`;

const ACCOUNT_COLUMNS = 10;

function parseAccountTable(table: string): readonly PaAccountRow[] {
  return table
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const fields = line.split('|');
      if (fields.length !== ACCOUNT_COLUMNS) {
        throw new Error(`account table row has ${fields.length} columns: ${line}`);
      }
      const [
        xmlid,
        code,
        name,
        nameEs,
        accountType,
        reconcile,
        taxXmlids,
        depreciationModelXmlid,
        description,
        descriptionEs,
      ] = fields;
      return {
        xmlid,
        code,
        name,
        nameEs,
        accountType,
        reconcile: reconcile === '1',
        taxXmlids: taxXmlids === '' ? [] : taxXmlids.split(','),
        depreciationModelXmlid: depreciationModelXmlid === '' ? null : depreciationModelXmlid,
        description,
        descriptionEs,
      };
    });
}

/** The 147 account definitions of the Panama chart, in CSV order. */
export const PA_ACCOUNTS: readonly PaAccountRow[] = parseAccountTable(ACCOUNT_TABLE);

/** Account lookup by chart-template xmlid (the CSV `id` column). */
export const PA_ACCOUNTS_BY_XMLID: ReadonlyMap<string, PaAccountRow> = new Map(
  PA_ACCOUNTS.map((row) => [row.xmlid, row]),
);
