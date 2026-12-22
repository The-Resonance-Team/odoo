// Coretax selection catalogs and the AddInfo/FacilityStamp pairing.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/account_move.py:37-48
// (TAX_TRANSACTION_CODE), :56-118 (add_info_07 / facility_info_07), :121-149
// (add_info_08 / facility_info_08) and
// odoo-old/addons/l10n_id_efaktur_coretax/models/res_partner.py:8-16
// (buyer document type).

export interface SelectionEntry {
  readonly value: string;
  readonly label: string;
}

/** `l10n_id_kode_transaksi` on account.move and res.partner (account_move.py:37-48). */
export const TAX_TRANSACTION_CODE = [
  { value: '01', label: '01 To the Parties that is not VAT Collector (Regular Customers)' },
  { value: '02', label: '02 To the Treasurer' },
  { value: '03', label: '03 To other VAT Collectors other than the Treasurer' },
  { value: '04', label: '04 Other Value of VAT Imposition Base' },
  { value: '05', label: '05 Specified Amount (Article 9A Paragraph (1) VAT Law)' },
  { value: '06', label: '06 to individuals holding foreign passports' },
  { value: '07', label: '07 Deliveries that the VAT is not Collected' },
  { value: '08', label: '08 Deliveries that the VAT is Exempted' },
  { value: '09', label: '09 Deliveries of Assets (Article 16D of VAT Law)' },
  { value: '10', label: '10 Other deliveries' },
] as const satisfies readonly SelectionEntry[];

/** `l10n_id_buyer_document_type` (res_partner.py:8-13); default 'TIN'. */
export const BUYER_DOCUMENT_TYPES = [
  { value: 'TIN', label: 'TIN' },
  { value: 'NIK', label: 'NIK' },
  { value: 'Passport', label: 'Passport' },
  { value: 'Other', label: 'Others' },
] as const satisfies readonly SelectionEntry[];

/** `l10n_id_coretax_add_info_07` (account_move.py:56-88). */
export const ADD_INFO_07 = [
  { value: 'TD.00501', label: '1 - untuk Kawasan Bebas' },
  { value: 'TD.00502', label: '2 - untuk Tempat Penimbunan Berikat' },
  { value: 'TD.00503', label: '3 - untuk Hibah dan Bantuan Luar Negeri' },
  { value: 'TD.00504', label: '4 - untuk Avtur' },
  { value: 'TD.00505', label: '5 - untuk Lainnya' },
  {
    value: 'TD.00506',
    label: '6 - untuk Kontraktor Perjanjian Karya Pengusahaan Pertambangan Batubara Generasi I',
  },
  {
    value: 'TD.00507',
    label: '7 - untuk Penyerahan bahan bakar minyak untuk Kapal Angkutan Laut Luar Negeri',
  },
  {
    value: 'TD.00508',
    label: '8 - untuk Penyerahan jasa kena pajak terkait alat angkutan tertentu',
  },
  { value: 'TD.00509', label: '9 - untuk Penyerahan BKP Tertentu di KEK' },
  {
    value: 'TD.00510',
    label: '10 - untuk BKP tertentu yang bersifat strategis berupa anode slime',
  },
  {
    value: 'TD.00511',
    label:
      '11 - untuk Penyerahan alat angkutan tertentu dan/atau Jasa Kena Pajak terkait alat angkutan tertentu',
  },
  {
    value: 'TD.00512',
    label:
      '12 - untuk Penyerahan kepada Kontraktor Kerja Sama Migas yang mengikuti ketentuan Peraturan Pemerintah Nomor 27 Tahun 2017',
  },
  {
    value: 'TD.00513',
    label:
      '13 - Penyerahan Rumah Tapak dan Satuan Rumah Susun Rumah Susun Ditanggung Pemerintah Tahun Anggaran 2025',
  },
  {
    value: 'TD.00514',
    label:
      '14 - Penyerahan Jasa Sewa Ruangan atau Bangunan Kepada Pedagang Eceran yang Ditanggung Pemerintah Tahun Anggaran 2021',
  },
  {
    value: 'TD.00515',
    label:
      '15 - Penyerahan Barang dan Jasa Dalam Rangka Penanganan Pandemi COVID-19 (PMK 239/PMK. 03/2020)',
  },
  {
    value: 'TD.00516',
    label:
      '16 - Insentif PMK-103/PMK.010/2021 berupa PPN atas Penyerahan Rumah Tapak dan Unit Hunian Rumah Susun yang Ditanggung Pemerintah Tahun Anggaran 2021',
  },
  { value: 'TD.00517', label: '17 - Kawasan Ekonomi Khusus PP nomor 40 Tahun 2021' },
  { value: 'TD.00518', label: '18 - Kawasan Bebas PP nomor 41 Tahun 2021' },
  {
    value: 'TD.00519',
    label:
      '19 - Penyerahan Rumah Tapak dan Unit Hunian Rumah Susun yang Ditanggung Pemerintah Tahun Anggaran 2022',
  },
  {
    value: 'TD.00520',
    label: '20 - PPN Ditanggung Pemerintah dalam rangka Penanganan Pandemi Corona Virus',
  },
  {
    value: 'TD.00521',
    label:
      '21 - Penyerahan kepada Kontraktor Kerja Sama Migas yang mengikuti ketentuan Peraturan Pemerintah Nomor 53 Tahun 2017',
  },
  {
    value: 'TD.00522',
    label: '22 - BKP strategis tertentu dalam bentuk anode slime dan emas butiran',
  },
  { value: 'TD.00523', label: '23 - untuk penyerahan kertas koran dan/atau majalah' },
  { value: 'TD.00524', label: '24 - PPN Ditanggung Pemerintah' },
  { value: 'TD.00525', label: '25 - BKP dan JKP tertentu' },
  { value: 'TD.00526', label: '26 - Penyerahan BKP dan JKP di Ibu Kota Negara baru' },
  { value: 'TD.00527', label: '27 - Penyerahan kendaraan listrik berbasis baterai' },
  {
    value: 'TD.00528',
    label:
      '28 - Insentif Tambahan Penyerahan Rumah Tapak dan Satuan Rumah Susun Rumah Susun Ditanggung Pemerintah Tahun Anggaran 2025',
  },
  {
    value: 'TD.00529',
    label:
      '29 - PPN atas Penyerahan Hewan Khusus Tertentu Berupa Kuda serta Perlengkapan Pendukungnya Pemerintah Tahun Anggaran 2025',
  },
  {
    value: 'TD.00530',
    label:
      '30 - PPN atas Penyerahan Bekal Khusus Operasi Tertentu Yang Ditanggung Pemerintah Tahun Anggaran 2025',
  },
  {
    value: 'TD.00531',
    label:
      '31 - Penyerahan Rumah Tapak dan Satuan Rumah Susun Rumah Susun Ditanggung Pemerintah Tahun Anggaran 2026',
  },
] as const satisfies readonly SelectionEntry[];

/** `l10n_id_coretax_facility_info_07` (account_move.py:89-118). */
export const FACILITY_INFO_07 = [
  {
    value: 'TD.01101',
    label: '1 - Pajak Pertambahan Nilai Tidak Dipungut berdasarkan PP Nomor 10 Tahun 2012',
  },
  {
    value: 'TD.01102',
    label:
      '2 - Pajak Pertambahan Nilai atau Pajak Pertambahan Nilai dan Pajak Penjualan atas Barang Mewah tidak dipungut',
  },
  {
    value: 'TD.01103',
    label: '3 - Pajak Pertambahan Nilai dan Pajak Penjualan atas Barang Mewah Tidak Dipungut',
  },
  {
    value: 'TD.01104',
    label: '4 - Pajak Pertambahan Nilai Tidak Dipungut Sesuai PP Nomor 71 Tahun 2012',
  },
  { value: 'TD.01105', label: '5 - (Tidak ada Cap)' },
  {
    value: 'TD.01106',
    label: '6 - PPN dan/atau PPnBM tidak dipungut berdasarkan PMK No. 194/PMK.03/2012',
  },
  { value: 'TD.01107', label: '7 - PPN Tidak Dipungut Berdasarkan PP Nomor 15 Tahun 2015' },
  { value: 'TD.01108', label: '8 - PPN Tidak Dipungut Berdasarkan PP Nomor 69 Tahun 2015' },
  { value: 'TD.01109', label: '9 - PPN Tidak Dipungut Berdasarkan PP Nomor 96 Tahun 2015' },
  { value: 'TD.01110', label: '10 - PPN Tidak Dipungut Berdasarkan PP Nomor 106 Tahun 2015' },
  { value: 'TD.01111', label: '11 - PPN Tidak Dipungut Sesuai PP Nomor 50 Tahun 2019' },
  {
    value: 'TD.01112',
    label: '12 - PPN atau PPN dan PPnBM Tidak Dipungut Sesuai Dengan PP Nomor 27 Tahun 2017',
  },
  { value: 'TD.01113', label: '13 - PPN DITANGGUNG PEMERINTAH EKSEKUSI PMK NOMOR 13 TAHUN 2025' },
  { value: 'TD.01114', label: '14 - PPN DITANGGUNG PEMERINTAH EKS PMK 102/PMK.010/2021' },
  { value: 'TD.01115', label: '15 - PPN DITANGGUNG PEMERINTAH EKS PMK 239/PMK.03/2020' },
  {
    value: 'TD.01116',
    label: '16 - Insentif PPN DITANGGUNG PEMERINTAH EKSEKUSI PMK NOMOR 103/PMK.010/2021',
  },
  {
    value: 'TD.01117',
    label: '17 - PAJAK PERTAMBAHAN NILAI TIDAK DIPUNGUT BERDASARKAN PP NOMOR 40 TAHUN 2021',
  },
  {
    value: 'TD.01118',
    label: '18 - PAJAK PERTAMBAHAN NILAI TIDAK DIPUNGUT BERDASARKAN PP NOMOR 41 TAHUN 2021',
  },
  { value: 'TD.01119', label: '19 - PPN DITANGGUNG PEMERINTAH EKS PMK 6/PMK.010/2022' },
  { value: 'TD.01120', label: '20 - PPN DITANGGUNG PEMERINTAH EKSEKUSI PMK NOMOR 226/PMK.03/2021' },
  {
    value: 'TD.01121',
    label: '21 - PPN ATAU PPN DAN PPnBM TIDAK DIPUNGUT SESUAI DENGAN PP NOMOR 53 TAHUN 2017',
  },
  { value: 'TD.01122', label: '22 - PPN tidak dipungut berdasarkan PP Nomor 70 Tahun 2021' },
  { value: 'TD.01123', label: '23 - PPN ditanggung Pemerintah Ex PMK-125/PMK.01/2020' },
  { value: 'TD.01124', label: '24 - (Tidak ada Cap)' },
  { value: 'TD.01125', label: '25 - PPN tidak dipungut berdasarkan PP Nomor 49 Tahun 2022' },
  { value: 'TD.01126', label: '26 - PPN tidak dipungut berdasarkan PP Nomor 12 Tahun 2023' },
  {
    value: 'TD.01127',
    label: '27 - PPN Ditanggung Pemerintah berdasarkan PMK Nomor 12 Tahun 2025',
  },
  { value: 'TD.01128', label: '28 - PPN DITANGGUNG PEMERINTAH EKSEKUSI PMK NOMOR 60 TAHUN 2025' },
  {
    value: 'TD.01129',
    label: '29 - PPN DITANGGUNG PEMERINTAH BERDASARKAN PMK NOMOR 61 TAHUN 2025',
  },
  {
    value: 'TD.01130',
    label: '30 - PPN DITANGGUNG PEMERINTAH BERDASARKAN PMK NOMOR 44 TAHUN 2025',
  },
  {
    value: 'TD.01131',
    label: '31 - PPN DITANGGUNG PEMERINTAH BERDASARKAN PMK NOMOR 90 TAHUN 2025',
  },
] as const satisfies readonly SelectionEntry[];

/** `l10n_id_coretax_add_info_08` (account_move.py:121-133). */
export const ADD_INFO_08 = [
  { value: 'TD.00501', label: '1 - untuk BKP dan JKP Tertentu' },
  { value: 'TD.00502', label: '2 - untuk BKP Tertentu yang Bersifat Strategis' },
  { value: 'TD.00503', label: '3 - untuk Jasa Kebandarudaraan' },
  { value: 'TD.00504', label: '4 - untuk Lainnya' },
  {
    value: 'TD.00505',
    label: '5 - untuk BKP Tertentu yang Bersifat Strategis sesuai PP Nomor 81 Tahun 2015',
  },
  {
    value: 'TD.00506',
    label:
      '6 - untuk Penyerahan Jasa Kepelabuhan Tertentu untuk kegiatan angkutan laut Luar Negeri',
  },
  { value: 'TD.00507', label: '7 - untuk Penyerahan Air Bersih' },
  {
    value: 'TD.00508',
    label: '8 - Penyerahan BKP tertentu yang bersifat strategis berdasarkan PP 48 Tahun 2020',
  },
  {
    value: 'TD.00509',
    label: '9 - Penyerahan kepada Perwakilan Negara Asing dan Badan Internasional serta Pejabatnya',
  },
  { value: 'TD.00510', label: '10 - BKP dan JKP tertentu' },
] as const satisfies readonly SelectionEntry[];

/** `l10n_id_coretax_facility_info_08` (account_move.py:134-147). */
export const FACILITY_INFO_08 = [
  {
    value: 'TD.01101',
    label:
      '1 - PPN Dibebaskan Sesuai PP Nomor 146 Tahun 2000 Sebagaimana Telah Diubah Dengan PP Nomor 38 Tahun 2003',
  },
  {
    value: 'TD.01102',
    label:
      '2 - PPN Dibebaskan Sesuai PP Nomor 12 Tahun 2001 Sebagaimana Telah Beberapa Kali Diubah Terakhir Dengan PP Nomor 31 Tahun 2007',
  },
  {
    value: 'TD.01103',
    label: '3 - PPN dibebaskan berdasarkan Peraturan Pemerintah Nomor 28 Tahun 2009',
  },
  { value: 'TD.01104', label: '4 - (Tidak ada cap)' },
  { value: 'TD.01105', label: '5 - PPN Dibebaskan Sesuai Dengan PP Nomor 81 Tahun 2015' },
  { value: 'TD.01106', label: '6 - PPN Dibebaskan Berdasarkan PP Nomor 74 Tahun 2015' },
  { value: 'TD.01107', label: '7 - (tanpa cap)' },
  {
    value: 'TD.01108',
    label:
      '8 - PPN DIBEBASKAN SESUAI PP NOMOR 81 TAHUN 2015 SEBAGAIMANA TELAH DIUBAH DENGAN PP 48 TAHUN 2020',
  },
  { value: 'TD.01109', label: '9 - PPN DIBEBASKAN BERDASARKAN PP NOMOR 47 TAHUN 2020' },
  { value: 'TD.01110', label: '10 - PPN Dibebaskan berdasarkan PP Nomor 49 Tahun 2022' },
] as const satisfies readonly SelectionEntry[];

/**
 * `_compute_l10n_id_coretax_facility_info` (account_move.py:192-203): for a 07/08
 * invoice the facility stamp is the AddInfo code with its prefix replaced by
 * TD.011, keeping the last two characters. Odoo leaves the field untouched when
 * the source is empty or the transaction code is not 07/08; null means "no change".
 */
export function facilityInfoFromAddInfo(
  kodeTransaksi: string | null,
  addInfo: string | null | undefined,
): string | null {
  if (kodeTransaksi === '07') return addInfo ? `TD.011${addInfo.slice(-2)}` : null;
  if (kodeTransaksi === '08') return addInfo ? `TD.011${addInfo.slice(-2)}` : null;
  return null;
}

/**
 * `_compute_l10n_id_coretax_add_info` (account_move.py:205-216): the inverse of
 * `facilityInfoFromAddInfo`, replacing the prefix with TD.005.
 */
export function addInfoFromFacilityInfo(
  kodeTransaksi: string | null,
  facilityInfo: string | null | undefined,
): string | null {
  if (kodeTransaksi === '07') return facilityInfo ? `TD.005${facilityInfo.slice(-2)}` : null;
  if (kodeTransaksi === '08') return facilityInfo ? `TD.005${facilityInfo.slice(-2)}` : null;
  return null;
}
