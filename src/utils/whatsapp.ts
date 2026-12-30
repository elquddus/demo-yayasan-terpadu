import { formatClassGroupLabel, normalizeWhatsAppPhone } from './formatters';
import { resolveRecordUnit } from './unitConfig';
import { ClassGroup, SchoolUnit } from '../types/school';

export const BILL_REMINDER_APP_URL = 'https://demo.cendekianusantara.sch.id';

export interface WhatsAppTemplate {
  label: string;
  text: string;
}

export interface WhatsAppContactTarget {
  id: string;
  name: string;
  roleLabel: string;
  phone: string;
  studentName?: string;
  classGroup?: string;
  defaultMessage?: string;
  templates?: WhatsAppTemplate[];
}

/**
 * Mengubah nomor HP Indonesia (08..., +628..., 628..., 8...) menjadi format
 * internasional wa.me (628...) tanpa tanda +, spasi, atau strip.
 */
export function toWhatsAppInternational(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function formatWhatsAppDisplay(rawPhone: string): string {
  const norm = normalizeWhatsAppPhone(rawPhone);
  return norm || rawPhone;
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const intl = toWhatsAppInternational(rawPhone);
  if (intl.length < 10) return '';
  const encoded = encodeURIComponent(message.trim());
  return encoded ? `https://wa.me/${intl}?text=${encoded}` : `https://wa.me/${intl}`;
}

export function isBillUnpaidOrOverdue(status?: string | null): boolean {
  const normalized = String(status || '').trim().toLowerCase();
  return (
    normalized === 'belum lunas' ||
    normalized === 'menunggak' ||
    normalized === 'belum bayar' ||
    normalized === 'bayar tunai di kantor (menunggu pelunasan)' ||
    normalized.includes('belum lunas') ||
    normalized.includes('menunggak')
  );
}

export function buildBillReminderMessage(params: {
  studentName: string;
  unit?: SchoolUnit;
  classGroup?: ClassGroup | string;
  billMonth: string;
  amount: number;
}): string {
  const studentName = String(params.studentName || 'Siswa/Santri').trim();
  const resolvedUnit = resolveRecordUnit({
    unit: params.unit,
    classGroup: params.classGroup,
  });
  const classLabel = formatClassGroupLabel(params.classGroup) || '-';
  const unitClassLabel = `Unit ${resolvedUnit} - ${classLabel}`;
  const billMonth = String(params.billMonth || '-').trim();
  const formattedNominal = Math.max(0, Math.round(Number(params.amount) || 0)).toLocaleString('id-ID');

  return `Assalamu'alaikum Warahmatullahi Wabarakatuh. Ayah/Bunda dari ananda ${studentName} (${unitClassLabel}), kami menginformasikan rincian administrasi sekolah bulan ${billMonth} sebesar Rp ${formattedNominal} saat ini berstatus belum terbayar. Apabila sudah melakukan pembayaran/transfer, silakan mengunggah bukti bayar melalui aplikasi RA & TPA Cendekia Nusantara (${BILL_REMINDER_APP_URL}). Terima kasih. Wassalamu'alaikum Wr. Wb. — Administrasi Cendekia Nusantara`;
}

export function buildBillReminderWhatsAppUrl(params: {
  parentPhone?: string | null;
  studentName: string;
  unit?: SchoolUnit;
  classGroup?: ClassGroup | string;
  billMonth: string;
  amount: number;
}): { url: string; intlPhone: string; message: string } {
  const message = buildBillReminderMessage(params);
  const intlPhone = toWhatsAppInternational(String(params.parentPhone || ''));
  if (intlPhone.length < 10) {
    return { url: '', intlPhone, message };
  }
  const url = `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
  return { url, intlPhone, message };
}

export function buildWaliTemplates(params: {
  parentName: string;
  studentName: string;
  classGroup?: string;
  unit?: SchoolUnit;
  senderRoleLabel: string;
  senderName: string;
  unpaidSummary?: string;
}): WhatsAppTemplate[] {
  const {
    parentName,
    studentName,
    classGroup,
    unit,
    senderRoleLabel,
    senderName,
    unpaidSummary,
  } = params;
  const resolvedUnit = resolveRecordUnit({ unit, classGroup });
  const isTPA = resolvedUnit === 'TPA';
  const institutionName = isTPA ? 'TPA Cendekia Nusantara' : 'RA Cendekia Nusantara';
  const tuitionLabel = isTPA ? 'Syahriah TPA' : 'SPP';
  const portalLabel = isTPA ? 'Portal Wali Santri' : 'Portal Wali Murid';
  const waliSapa = parentName ? `Ayah/Bunda ${parentName}` : 'Ayah/Bunda';
  const kelasText = classGroup ? ` (${formatClassGroupLabel(classGroup)})` : '';

  const templates: WhatsAppTemplate[] = [
    {
      label: 'Sapaan & Info Ananda',
      text: `Assalamu'alaikum ${waliSapa}. Kami dari ${senderRoleLabel} ${institutionName} (${senderName}) ingin menyampaikan informasi terkait ananda ${studentName}${kelasText}. `,
    },
    {
      label: isTPA ? 'Info Kehadiran / Mengaji' : 'Info Kehadiran / KBM',
      text: `Assalamu'alaikum ${waliSapa}. Mengabarkan kegiatan ${isTPA ? 'mengaji' : 'belajar'} ananda ${studentName}${kelasText} hari ini di ${institutionName} berjalan dengan baik. Mohon konfirmasi apabila ada catatan khusus dari rumah. Terima kasih.`,
    },
  ];

  if (unpaidSummary) {
    templates.unshift({
      label: `Pengingat Tagihan / ${tuitionLabel}`,
      text: `Assalamu'alaikum ${waliSapa}. Kami dari ${senderRoleLabel} ${institutionName} mengingatkan dengan hormat mengenai tagihan administrasi ananda ${studentName}${kelasText}: ${unpaidSummary}. Pembayaran dapat melalui transfer Bank Mandiri (7700123456 a.n. Cendekia Nusantara) lalu unggah bukti di ${portalLabel}. Terima kasih.`,
    });
  } else {
    templates.push({
      label: `Info Administrasi / ${tuitionLabel}`,
      text: `Assalamu'alaikum ${waliSapa}. Menginformasikan terkait administrasi/${tuitionLabel} ananda ${studentName}${kelasText} di ${institutionName}. Silakan cek rincian terbaru di ${portalLabel}. Terima kasih.`,
    });
  }

  return templates;
}

export function buildSchoolStaffTemplates(params: {
  recipientName: string;
  recipientRoleLabel: string;
  parentName: string;
  studentName?: string;
  classGroup?: string;
  isFinance?: boolean;
  unit?: 'RA' | 'TPA';
}): WhatsAppTemplate[] {
  const {
    recipientName,
    recipientRoleLabel,
    parentName,
    studentName,
    classGroup,
    isFinance,
    unit = 'RA',
  } = params;
  const isTPA = unit === 'TPA';
  const institutionName = isTPA ? 'TPA Cendekia Nusantara' : 'RA Cendekia Nusantara';
  const tuitionName = isTPA ? 'Syahriah TPA' : 'SPP / saldo tabungan';
  const anandaText = studentName
    ? `ananda ${studentName}${classGroup ? ` (${formatClassGroupLabel(classGroup)})` : ''}`
    : 'ananda kami';
  const parentText = parentName || (isTPA ? 'Wali Santri' : 'Wali Murid');

  if (isFinance) {
    return [
      {
        label: 'Konfirmasi Transfer Mandiri',
        text: `Assalamu'alaikum ${recipientName} (${recipientRoleLabel}). Saya ${parentText}, wali dari ${anandaText}. Saya sudah melakukan transfer pembayaran ke Bank Mandiri ${institutionName} dan mengunggah buktinya di aplikasi. Mohon berkenan diverifikasi. Terima kasih.`,
      },
      {
        label: isTPA ? 'Tanya Rincian Syahriah TPA' : 'Tanya Rincian Tagihan / Tabungan',
        text: `Assalamu'alaikum ${recipientName}. Saya ${parentText}, wali dari ${anandaText}, ingin menanyakan rincian tagihan ${tuitionName} ananda. Terima kasih.`,
      },
      {
        label: 'Konfirmasi Bayar Tunai',
        text: `Assalamu'alaikum ${recipientName}. Saya ${parentText}, wali dari ${anandaText}, berencana melakukan pembayaran tunai langsung di kantor administrasi ${institutionName}. Terima kasih.`,
      },
    ];
  }

  return [
    {
      label: isTPA ? 'Tanya Perkembangan Mengaji' : 'Tanya Perkembangan Ananda',
      text: `Assalamu'alaikum ${recipientName} (${recipientRoleLabel}). Saya ${parentText}, wali dari ${anandaText}, ingin menanyakan kabar & perkembangan ${isTPA ? 'mengaji' : 'belajar'} ananda di ${institutionName} hari ini. Terima kasih.`,
    },
    {
      label: 'Kabar Izin / Sakit',
      text: `Assalamu'alaikum ${recipientName}. Saya ${parentText}, wali dari ${anandaText}, mengabarkan bahwa hari ini ananda berhalangan hadir dikarenakan izin/kurang sehat. Mohon doanya. Terima kasih.`,
    },
    {
      label: 'Info Penjemputan',
      text: `Assalamu'alaikum ${recipientName}. Saya ${parentText}, wali dari ${anandaText}, menginformasikan terkait penjemputan ananda hari ini sepulang ${isTPA ? 'mengaji' : 'sekolah'}. Terima kasih.`,
    },
  ];
}

export function buildTeacherAdminTemplates(params: {
  teacherName: string;
  teacherRole: string;
  classGroup?: string;
  senderName: string;
  senderRoleLabel: string;
}): WhatsAppTemplate[] {
  const { teacherName, teacherRole, classGroup, senderName, senderRoleLabel } = params;
  const kelasInfo =
    classGroup &&
    classGroup !== 'Kepala RA' &&
    classGroup !== 'Bendahara RA' &&
    classGroup !== 'Admin' &&
    classGroup !== 'Pembina'
      ? ` kelompok ${formatClassGroupLabel(classGroup)}`
      : '';
  return [
    {
      label: 'Koordinasi KBM & Absensi',
      text: `Assalamu'alaikum ${teacherName} (${teacherRole}). Saya ${senderName} (${senderRoleLabel}) RA Cendekia Nusantara ingin berkoordinasi terkait kegiatan belajar & absensi santri${kelasInfo}. Mohon konfirmasinya. Terima kasih.`,
    },
    {
      label: 'Info Agenda / Rapat Yayasan',
      text: `Assalamu'alaikum ${teacherName}. Menginformasikan terkait agenda/rapat internal guru RA Cendekia Nusantara bersama pimpinan yayasan. Mohon berkenan hadir tepat waktu. Terima kasih.`,
    },
    {
      label: 'Konfirmasi Tabungan / Wali Murid',
      text: `Assalamu'alaikum ${teacherName}. Mohon dibantu konfirmasi terkait catatan tabungan harian / pesan dari wali murid${kelasInfo}. Terima kasih.`,
    },
  ];
}
