import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileDown,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  GraduationCap,
  HeartHandshake,
  Home,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Coins,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { recoverLegacyTpaMengajiLevels } from '../../services/unitMigration';
import {
  ACTIVE_SCHOOL_DAY_ISO,
  OFFICIAL_BANK_ACCOUNT,
  SCHOOL_INFO,
} from '../../data/initialData';
import {
  Announcement,
  AttendanceStatus,
  BillCategory,
  BillItem,
  BillStatus,
  CashbookCategory,
  CashbookEntry,
  ClassGroup,
  DigitalReceipt,
  MengajiLevel,
  SavingsType,
  SchoolUnit,
  Student,
  Teacher,
  UnitFilterMode,
  UserAccount,
  UserRole,
  YayasanRole,
} from '../../types/school';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatDateID,
  formatDateTimeDMY,
  formatLocalISO,
  formatRupiah,
  getDefaultSchoolDayISO,
  getLocalTodayISO,
  getSchoolWeekdaysForDate,
  getWeekdayNameID,
  isSchoolWeekday,
  normalizeWhatsAppPhone,
  parseLocalISO,
} from '../../utils/formatters';
import { downloadTransferProofAsJpg } from '../../utils/imageCompression';
import {
  buildUnifiedUnitReceipts,
  DELETED_RECEIPT_SENTINEL,
  isValidReceiptNo,
  resolveDigitalReceiptForBills,
} from '../../utils/receiptLookup';
import { downloadReceiptPdf, resolveReceiptUnit } from '../../utils/receiptPdf';
import { getUnitTheme, syncBrowserThemeColor } from '../../utils/unitTheme';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import { generateSecureRandomPin, isWeakPin } from '../../utils/waliPin';
import {
  ALL_CLASS_GROUPS,
  formatUnitLabel,
  getClassGroupsForUnit,
  getDefaultClassGroupForUnit,
  getTeacherClassGroups,
  isBendaharaRole,
  isTPAClassGroup,
  matchesUnitFilter,
  RA_CLASS_GROUPS,
  resolveRecordUnit,
  TPA_HALAQAH_GROUPS,
} from '../../utils/unitConfig';
import {
  buildTeacherAdminTemplates,
  buildWaliTemplates,
  WhatsAppContactTarget,
} from '../../utils/whatsapp';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { BirthPlaceDateFields } from '../common/BirthPlaceDateFields';
import { BatchCardPrintModal, DigitalCardModal } from '../common/DigitalCardModal';
import type { QrScannerInitialTab } from '../common/QrCardScannerModal';
import { SupabaseFullMigrationCard } from './SupabaseFullMigrationCard';
import {
  SocialMediaAdminSettingsCard,
  SocialMediaFollowBar,
} from '../common/SocialMediaFollowBar';
import { WhatsAppComposerModal } from '../common/WhatsAppComposerModal';
import { LiveDateBadge } from '../LiveDateBadge';
import { NotificationBell } from '../notifications/NotificationBell';
import { PushNotificationBanner } from '../notifications/PushNotificationBanner';
import { ProfileAvatar, ProfilePhotoField } from '../ProfileAvatar';
import { FOUNDATION_LOGO_SRC, PWAInstallTriggerButton, SchoolEmblem } from '../PWAModal';
import { ReceiptModal } from '../ReceiptModal';
import { RingkasanManajemenPanel } from './RingkasanManajemenPanel';
import {
  MobileAdminBankingHome,
  MobileAdminMoreSheet,
} from './MobileAdminBankingHome';
import {
  MobileBendaharaBankingHome,
  MobileBendaharaMoreSheet,
} from './MobileBendaharaBankingHome';
import type {
  AttendanceAttentionItem,
  AttendanceDateDetail,
  AttendanceGroupSummaryRow,
  ClassAttendanceAuditRow,
  MonitoringAttendanceAnalysisResult,
} from './AttendanceAnalysisDetails';
import type {
  TransferProofArchiveBatch,
  TransferProofPreviewPayload,
} from './TransferProofArchivePanel';
import { WhatsAppBillReminderButton } from './WhatsAppBillReminderButton';
import { PpdbBannerAdminCard } from '../ppdb/PpdbPosterBanner';
import { isOfficialLetterAuthorizedRole } from '../../types/surat';
import { isPpdbAuthorizedRole } from '../../types/ppdb';
import { isTeacherAttendanceLeadershipRole } from '../../types/teacherAttendance';
import { isBillUnpaidOrOverdue } from '../../utils/whatsapp';

const AcademicCalendarPanel = lazy(() =>
  import('../common/AcademicCalendarPanel').then((m) => ({
    default: m.AcademicCalendarPanel,
  }))
);
const QrCardScannerModal = lazy(() =>
  import('../common/QrCardScannerModal').then((m) => ({
    default: m.QrCardScannerModal,
  }))
);
const AccountManagementPanel = lazy(() =>
  import('./AccountManagementPanel').then((m) => ({
    default: m.AccountManagementPanel,
  }))
);
const BendaharaDesktopDashboard = lazy(() =>
  import('./BendaharaDesktopDashboard').then((m) => ({
    default: m.BendaharaDesktopDashboard,
  }))
);
const AttendanceAnalysisDetails = lazy(() =>
  import('./AttendanceAnalysisDetails').then((m) => ({
    default: m.AttendanceAnalysisDetails,
  }))
);
const BendaharaCategoryPanel = lazy(() =>
  import('./BendaharaCategoryPanel').then((m) => ({
    default: m.BendaharaCategoryPanel,
  }))
);
const BendaharaTabunganPanel = lazy(() =>
  import('./BendaharaTabunganPanel').then((m) => ({
    default: m.BendaharaTabunganPanel,
  }))
);
const DigitalReceiptArchivePanel = lazy(() =>
  import('./DigitalReceiptArchivePanel').then((m) => ({
    default: m.DigitalReceiptArchivePanel,
  }))
);
const ExcelReportCenter = lazy(() =>
  import('./ExcelReportCenter').then((m) => ({
    default: m.ExcelReportCenter,
  }))
);
const FinancialAnalyticsPanel = lazy(() =>
  import('./FinancialAnalyticsPanel').then((m) => ({
    default: m.FinancialAnalyticsPanel,
  }))
);
const StudentExportModal = lazy(() =>
  import('./StudentExportModal').then((m) => ({
    default: m.StudentExportModal,
  }))
);
const StudentPaymentStatusPanel = lazy(() =>
  import('./StudentPaymentStatusPanel').then((m) => ({
    default: m.StudentPaymentStatusPanel,
  }))
);
const TeacherExportModal = lazy(() =>
  import('./TeacherExportModal').then((m) => ({
    default: m.TeacherExportModal,
  }))
);
const TransferProofArchivePanel = lazy(() =>
  import('./TransferProofArchivePanel').then((m) => ({
    default: m.TransferProofArchivePanel,
  }))
);
const AgendaSuratResmiPanel = lazy(() =>
  import('./AgendaSuratResmiPanel').then((m) => ({
    default: m.AgendaSuratResmiPanel,
  }))
);
const PpdbAdminPanel = lazy(() =>
  import('./PpdbAdminPanel').then((m) => ({
    default: m.PpdbAdminPanel,
  }))
);
const TeacherAttendanceRecapPanel = lazy(() =>
  import('./TeacherAttendanceRecapPanel').then((m) => ({
    default: m.TeacherAttendanceRecapPanel,
  }))
);
const NotulenRapatPanel = lazy(() =>
  import('../common/NotulenRapatPanel').then((m) => ({
    default: m.NotulenRapatPanel,
  }))
);
const ZiswafBendaharaPanel = lazy(() =>
  import('../ziswaf/ZiswafBendaharaPanel').then((m) => ({
    default: m.ZiswafBendaharaPanel,
  }))
);

type YayasanTab =
  | 'overview'
  | 'kalender'
  | 'surat'
  | 'notulen'
  | 'ppdb'
  | 'presensi_guru'
  | 'excel'
  | 'pengaturan';
type AdminSection =
  | 'ringkasan'
  | 'monitoring'
  | 'murid'
  | 'guru'
  | 'kalender'
  | 'pengumuman'
  | 'akun'
  | 'pengaturan';
type BendaharaSection =
  | 'ringkasan'
  | 'spp'
  | 'syahriah_tpa'
  | 'kegiatan'
  | 'tabungan'
  | 'ekskul'
  | 'bukti_transfer'
  | 'kuitansi'
  | 'kas_tagihan'
  | 'ziswaf'
  | 'pengumuman';

const ROLE_META: {
  id: YayasanRole;
  title: string;
  person: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'pembina',
    title: 'Pembina Yayasan',
    person: 'Pengurus Yayasan',
    desc: 'Ringkasan Arus Kas, Kehadiran & Statistik Terpadu Unit RA & TPA',
    icon: Landmark,
  },
  {
    id: 'bendahara',
    title: 'Bendahara Yayasan',
    person: 'Bendahara Yayasan',
    desc: 'Buku Kas Umum, Tagihan SPP RA & Syahriah TPA, Validasi Setoran',
    icon: Wallet,
  },
  {
    id: 'bendahara_ra',
    title: 'Bendahara RA',
    person: 'Bendahara Unit RA',
    desc: 'Keuangan Khusus Unit RA: SPP RA, Kegiatan, Tabungan, Ekskul & Kas RA',
    icon: Wallet,
  },
  {
    id: 'bendahara_tpa',
    title: 'Bendahara TPA',
    person: 'Bendahara Unit TPA',
    desc: 'Keuangan Khusus Unit TPA: Syahriah TPA, Uang Kegiatan & Kas TPA',
    icon: Wallet,
  },
  {
    id: 'admin',
    title: 'Admin / Kepala RA',
    person: 'Admin & Kepala RA',
    desc: 'Data Siswa & Guru RA, Monitoring Kelas & Pengumuman Unit RA',
    icon: ShieldCheck,
  },
  {
    id: 'kepala_tpa',
    title: 'Kepala TPA',
    person: 'Kepala Unit TPA',
    desc: 'Data Santri & Ustadz TPA, Monitoring Halaqah & Pengumuman Unit TPA',
    icon: ShieldCheck,
  },
];

export const YayasanPortal: React.FC<{
  onOpenPWAModal: () => void;
  onOpenUserGuide: () => void;
  onOpenPromo?: () => void;
}> = ({ onOpenPWAModal, onOpenUserGuide, onOpenPromo }) => {
  const {
    students,
    teachers,
    accounts,
    managementPhotos,
    bills,
    receipts,
    savingsTx,
    attendance,
    cashbook,
    announcements,
    academicCalendar,
    yayasanRole,
    setYayasanRole,
    currentSession,
    canSwitchYayasanRole,
    logout,
    validatePendingSavings,
    rejectPendingSavings,
    recordTreasurerSavingsDeposit,
    adjustStudentSavings,
    deleteSavingsTransaction,
    verifyPendingBill,
    rejectPendingTransfer,
    payBills,
    createNewBill,
    updateBill,
    deleteBill,
    deleteReceipt,
    addCashbookEntry,
    updateCashbookEntry,
    deleteCashbookEntry,
    addStudent,
    updateStudent,
    deleteStudent,
    transferStudentsClass,
    setStudentsArchiveStatus,
    updateStudentsAcademicYear,
    updateStudentsMengajiLevel,
    applyStudentsMengajiRecovery,
    addTeacher,
    updateTeacher,
    updateTeacherPhoto,
    updateManagementPhoto,
    deleteTeacher,
    resetAccountPassword,
    resetTeacherLoginPin,
    addAnnouncement,
    updateAnnouncement,
    setAnnouncementArchiveStatus,
    deleteAnnouncement,
    attendanceSyncStatus,
    refreshAttendanceFromSupabase,
    pushToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<YayasanTab>('overview');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<UnitFilterMode>('ALL');

  const canAccessSuratResmi =
    isOfficialLetterAuthorizedRole(currentSession?.role) &&
    isOfficialLetterAuthorizedRole(yayasanRole);

  const canAccessPpdb =
    isPpdbAuthorizedRole(currentSession?.role) &&
    isPpdbAuthorizedRole(yayasanRole);

  const canAccessTeacherAttendanceRecap =
    isTeacherAttendanceLeadershipRole(currentSession?.role) &&
    isTeacherAttendanceLeadershipRole(yayasanRole);

  const canAccessPengaturan =
    (currentSession?.role === 'pembina' ||
      currentSession?.role === 'admin' ||
      currentSession?.role === 'kepala_tpa') &&
    (yayasanRole === 'pembina' ||
      yayasanRole === 'admin' ||
      yayasanRole === 'kepala_tpa');

  useEffect(() => {
    if (!canAccessSuratResmi && activeTab === 'surat') {
      setActiveTab('overview');
    }
    if (!canAccessPpdb && activeTab === 'ppdb') {
      setActiveTab('overview');
    }
    if (!canAccessTeacherAttendanceRecap && activeTab === 'presensi_guru') {
      setActiveTab('overview');
    }
    if (!canAccessPengaturan && activeTab === 'pengaturan') {
      setActiveTab('overview');
    }
  }, [
    canAccessSuratResmi,
    canAccessPpdb,
    canAccessTeacherAttendanceRecap,
    canAccessPengaturan,
    activeTab,
  ]);

  const isAttendanceLeadershipView =
    yayasanRole === 'pembina' ||
    yayasanRole === 'admin' ||
    yayasanRole === 'kepala_tpa';
  void isAttendanceLeadershipView;

  const attendanceSyncedTimeWib = useMemo(() => {
    if (!attendanceSyncStatus.lastSyncedAtMs) return '';
    try {
      return (
        new Intl.DateTimeFormat('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(attendanceSyncStatus.lastSyncedAtMs)) + ' WIB'
      );
    } catch {
      return '';
    }
  }, [attendanceSyncStatus.lastSyncedAtMs]);

  const isUnitLockedTreasurer =
    yayasanRole === 'bendahara_ra' || yayasanRole === 'bendahara_tpa';

  const canFilterUnits =
    !isUnitLockedTreasurer &&
    (yayasanRole === 'pembina' ||
      yayasanRole === 'bendahara' ||
      canSwitchYayasanRole);

  const activeUnitFilter: UnitFilterMode = useMemo(() => {
    if (yayasanRole === 'bendahara_ra') return 'RA';
    if (yayasanRole === 'bendahara_tpa') return 'TPA';
    if (yayasanRole === 'kepala_tpa' && !canSwitchYayasanRole) return 'TPA';
    if (yayasanRole === 'admin' && !canSwitchYayasanRole) return 'RA';
    return selectedUnitFilter;
  }, [yayasanRole, canSwitchYayasanRole, selectedUnitFilter]);

  const unitStudents = useMemo(
    () =>
      students.filter((s) =>
        matchesUnitFilter(resolveRecordUnit(s), activeUnitFilter)
      ),
    [students, activeUnitFilter]
  );

  const unitStudentIds = useMemo(
    () => new Set(unitStudents.map((s) => s.id)),
    [unitStudents]
  );

  const unitTeachers = useMemo(
    () =>
      teachers.filter((t) =>
        matchesUnitFilter(resolveRecordUnit(t), activeUnitFilter)
      ),
    [teachers, activeUnitFilter]
  );

  const unitBills = useMemo(
    () =>
      bills.filter((b) => {
        const stu = students.find((s) => s.id === b.studentId);
        const recUnit = resolveRecordUnit({
          unit: b.unit || stu?.unit,
          classGroup: stu?.classGroup,
          category: b.category,
        });
        return matchesUnitFilter(recUnit, activeUnitFilter);
      }),
    [bills, students, activeUnitFilter]
  );

  const unitAttendance = useMemo(
    () => attendance.filter((a) => unitStudentIds.has(a.studentId)),
    [attendance, unitStudentIds]
  );

  const unitCashbook = useMemo(
    () =>
      cashbook.filter((c) =>
        matchesUnitFilter(
          resolveRecordUnit({ unit: c.unit, category: c.category }),
          activeUnitFilter
        )
      ),
    [cashbook, activeUnitFilter]
  );

  const unitSavingsTx = useMemo(
    () => savingsTx.filter((tx) => unitStudentIds.has(tx.studentId)),
    [savingsTx, unitStudentIds]
  );

  const unitAnnouncements = useMemo(
    () =>
      announcements.filter((a) => matchesUnitFilter(a.unit, activeUnitFilter)),
    [announcements, activeUnitFilter]
  );

  const activeUnitAnnouncements = useMemo(
    () => unitAnnouncements.filter((a) => !a.archived),
    [unitAnnouncements]
  );

  const archivedUnitAnnouncements = useMemo(
    () => unitAnnouncements.filter((a) => Boolean(a.archived)),
    [unitAnnouncements]
  );

  const unitAcademicCalendar = useMemo(
    () =>
      academicCalendar.filter((ev) =>
        matchesUnitFilter(ev.unit, activeUnitFilter)
      ),
    [academicCalendar, activeUnitFilter]
  );

  const raActiveStudentCount = useMemo(
    () =>
      students.filter((s) => !s.archived && resolveRecordUnit(s) === 'RA')
        .length,
    [students]
  );

  const tpaActiveStudentCount = useMemo(
    () =>
      students.filter((s) => !s.archived && resolveRecordUnit(s) === 'TPA')
        .length,
    [students]
  );
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [isAttendanceMonitoringCollapsed, setIsAttendanceMonitoringCollapsed] =
    useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('yayasan_sidebar_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const headerMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('yayasan_sidebar_open', String(isSidebarOpen));
    } catch {
      // ignore storage errors
    }
  }, [isSidebarOpen]);

  useEffect(() => {
    if (!showHeaderMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(event.target as Node)
      ) {
        setShowHeaderMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowHeaderMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showHeaderMenu]);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waInitialContactId, setWaInitialContactId] = useState<string | undefined>(
    undefined
  );
  const [waTeacherModalOpen, setWaTeacherModalOpen] = useState(false);
  const [waInitialTeacherId, setWaInitialTeacherId] = useState<string | undefined>(
    undefined
  );

  // Bendahara states
  const [bendaharaSection, setBendaharaSection] =
    useState<BendaharaSection>('ringkasan');
  const [bendaharaAnnSearch, setBendaharaAnnSearch] = useState('');
  const bendaharaAnnStorageKey = `mj_bendahara_read_ann_${currentSession?.accountId || yayasanRole}`;
  const [bendaharaReadAnnIds, setBendaharaReadAnnIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(
        `mj_bendahara_read_ann_${currentSession?.accountId || yayasanRole}`
      );
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(bendaharaAnnStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setBendaharaReadAnnIds(parsed.filter((x) => typeof x === 'string'));
          return;
        }
      }
      setBendaharaReadAnnIds([]);
    } catch {
      setBendaharaReadAnnIds([]);
    }
  }, [bendaharaAnnStorageKey]);

  const toggleBendaharaAnnRead = (id: string) => {
    setBendaharaReadAnnIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(bendaharaAnnStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const markAllBendaharaAnnRead = () => {
    const next = Array.from(
      new Set([...bendaharaReadAnnIds, ...activeUnitAnnouncements.map((a) => a.id)])
    );
    setBendaharaReadAnnIds(next);
    try {
      window.localStorage.setItem(bendaharaAnnStorageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const bendaharaUnreadAnnCount = useMemo(
    () =>
      activeUnitAnnouncements.filter((a) => !bendaharaReadAnnIds.includes(a.id)).length,
    [activeUnitAnnouncements, bendaharaReadAnnIds]
  );

  const filteredBendaharaAnnouncements = useMemo(() => {
    const q = bendaharaAnnSearch.trim().toLowerCase();
    const sorted = [...activeUnitAnnouncements].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    if (!q) return sorted;
    return sorted.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q) ||
        a.target.toLowerCase().includes(q)
    );
  }, [activeUnitAnnouncements, bendaharaAnnSearch]);

  useEffect(() => {
    if (activeUnitFilter === 'RA' && bendaharaSection === 'syahriah_tpa') {
      setBendaharaSection('ringkasan');
    } else if (
      activeUnitFilter === 'TPA' &&
      (bendaharaSection === 'spp' ||
        bendaharaSection === 'ekskul' ||
        bendaharaSection === 'tabungan')
    ) {
      setBendaharaSection('ringkasan');
    }
  }, [activeUnitFilter, bendaharaSection]);

  const [cashFilter, setCashFilter] = useState<string>('Semua');
  const [showNewBillModal, setShowNewBillModal] = useState(false);
  const [showNewCashModal, setShowNewCashModal] = useState(false);

  const getCurrentBillPeriodDefaults = () => {
    const todayISO = getLocalTodayISO();
    const parsed = parseLocalISO(todayISO) ?? new Date();
    const monthNames = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    const monthLabel = `${monthNames[parsed.getMonth()]} ${parsed.getFullYear()}`;
    return { todayISO, monthLabel };
  };

  const initialBillPeriod = getCurrentBillPeriodDefaults();
  const [billTarget, setBillTarget] = useState<string>('Semua');
  const [billCategory, setBillCategory] = useState<BillCategory>('SPP');
  const [billTitle, setBillTitle] = useState<string>(
    `SPP / Syahriah Bulan ${initialBillPeriod.monthLabel}`
  );
  const [billDesc, setBillDesc] = useState<string>(
    `Biaya pendidikan bulanan periode ${initialBillPeriod.monthLabel}`
  );
  const [billMonth, setBillMonth] = useState<string>(initialBillPeriod.monthLabel);
  const [billAmount, setBillAmount] = useState<number>(380000);
  const [billDue, setBillDue] = useState<string>(initialBillPeriod.todayISO);

  const [cashType, setCashType] = useState<'Masuk' | 'Keluar'>('Keluar');
  const [cashUnit, setCashUnit] = useState<SchoolUnit>('RA');
  const [cashCategory, setCashCategory] = useState<CashbookCategory>('Operasional');
  const [cashDesc, setCashDesc] = useState<string>('');
  const [cashAmount, setCashAmount] = useState<number>(250000);

  // Bendahara edit/delete & savings adjustment states
  const [billSearch, setBillSearch] = useState<string>('');
  const [billStatusFilter, setBillStatusFilter] = useState<'Semua' | BillStatus>('Semua');
  const [editingBill, setEditingBill] = useState<BillItem | null>(null);
  const [editingCash, setEditingCash] = useState<CashbookEntry | null>(null);
  const [showAdjustSavingsModal, setShowAdjustSavingsModal] = useState(false);
  const [adjStudentId, setAdjStudentId] = useState<string>(students[0]?.id || '');
  const [adjSavingsType, setAdjSavingsType] = useState<SavingsType>('Tabungan Harian');
  const [adjNewBalance, setAdjNewBalance] = useState<number>(
    students[0]?.dailySavingsBalance || 0
  );
  const [adjReason, setAdjReason] = useState<string>('Penyesuaian pembukuan / rekonsiliasi kas');
  const [previewProofBatch, setPreviewProofBatch] =
    useState<TransferProofPreviewPayload | null>(null);
  const [activeBendaharaReceipt, setActiveBendaharaReceipt] =
    useState<DigitalReceipt | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    billIds: string[];
    studentName: string;
    totalAmount: number;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState<string>(
    'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
  );

  // Admin states
  const [adminSection, setAdminSection] = useState<AdminSection>('ringkasan');
  const [calendarAddTrigger, setCalendarAddTrigger] = useState<number>(0);
  const [calendarAddDate, setCalendarAddDate] = useState<string | undefined>(undefined);
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState<boolean>(false);

  useEffect(() => {
    if (
      (yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') &&
      activeTab === 'overview' &&
      (adminSection === 'monitoring' || adminSection === 'ringkasan')
    ) {
      void refreshAttendanceFromSupabase();
    }
  }, [yayasanRole, activeTab, adminSection, refreshAttendanceFromSupabase]);
  const [adminSearch, setAdminSearch] = useState<string>('');
  const [adminClassFilter, setAdminClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [adminSelectedClasses, setAdminSelectedClasses] = useState<ClassGroup[]>([]);
  const [adminMengajiFilter, setAdminMengajiFilter] = useState<
    'Semua' | MengajiLevel | 'Belum Diatur'
  >('Semua');
  const [showMultiClassPicker, setShowMultiClassPicker] = useState<boolean>(false);
  const multiClassPickerRef = useRef<HTMLDivElement>(null);
  const [adminGenderFilter, setAdminGenderFilter] = useState<'Semua' | 'L' | 'P'>('Semua');
  const [adminYearFilter, setAdminYearFilter] = useState<string>('Semua');
  const [adminArchiveFilter, setAdminArchiveFilter] = useState<'aktif' | 'arsip' | 'semua'>('aktif');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentExportModal, setStudentExportModal] = useState<{
    open: boolean;
    format: 'pdf' | 'excel';
  }>({ open: false, format: 'pdf' });
  const [teacherExportModal, setTeacherExportModal] = useState<{
    open: boolean;
    format: 'pdf' | 'excel';
  }>({ open: false, format: 'pdf' });
  const [cardModalStudent, setCardModalStudent] = useState<Student | null>(null);
  const [showBatchCardPrintModal, setShowBatchCardPrintModal] = useState(false);
  const [qrScannerState, setQrScannerState] = useState<{
    open: boolean;
    tab: QrScannerInitialTab;
  }>({ open: false, tab: 'keuangan' });
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [newStuUnit, setNewStuUnit] = useState<SchoolUnit>('RA');
  const [newStuName, setNewStuName] = useState('');
  const [newStuNick, setNewStuNick] = useState('');
  const [newStuGender, setNewStuGender] = useState<'L' | 'P'>('L');
  const [newStuClass, setNewStuClass] = useState<ClassGroup>('RA A1');
  const [newStuMengajiLevel, setNewStuMengajiLevel] = useState<MengajiLevel | ''>('Iqro');
  const [newStuMengajiDetail, setNewStuMengajiDetail] = useState('');
  const [newStuAcademicYear, setNewStuAcademicYear] = useState<string>(SCHOOL_INFO.academicYear);
  const [newStuBirth, setNewStuBirth] = useState('');
  const [newStuParent, setNewStuParent] = useState('');
  const [newStuPhone, setNewStuPhone] = useState('');
  const [newStuAddr, setNewStuAddr] = useState('');
  const [newStuPhoto, setNewStuPhoto] = useState<string | undefined>(undefined);

  // Transfer kelas, arsip, tahun ajaran & tingkat mengaji modal states
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showMengajiModal, setShowMengajiModal] = useState(false);
  const [mengajiModalTargetIds, setMengajiModalTargetIds] = useState<string[]>([]);
  const [mengajiModalClassFilter, setMengajiModalClassFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [mengajiModalOnlyUnset, setMengajiModalOnlyUnset] = useState<boolean>(true);
  const [mengajiModalSearch, setMengajiModalSearch] = useState<string>('');
  const [mengajiModalLevel, setMengajiModalLevel] = useState<MengajiLevel>('Iqro');
  const [mengajiModalDetail, setMengajiModalDetail] = useState<string>('');
  const [mengajiRecovering, setMengajiRecovering] = useState<boolean>(false);
  const [mengajiRecoveryNotice, setMengajiRecoveryNotice] = useState<{
    tone: 'emerald' | 'amber';
    text: string;
  } | null>(null);
  const [transferTargetIds, setTransferTargetIds] = useState<string[]>([]);
  const [transferSourceFilter, setTransferSourceFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [transferTargetClass, setTransferTargetClass] = useState<ClassGroup>('RA B1');
  const [transferUpdateYear, setTransferUpdateYear] = useState(false);
  const [transferTargetYear, setTransferTargetYear] = useState<string>('2027 / 2028');

  const [archiveModalTarget, setArchiveModalTarget] = useState<{
    ids: string[];
    archived: boolean;
    names: string[];
  } | null>(null);
  const [archiveReasonInput, setArchiveReasonInput] = useState<string>('Lulus ke SD/MI');

  const [showAcademicYearModal, setShowAcademicYearModal] = useState(false);
  const [yearModalTargetIds, setYearModalTargetIds] = useState<string[]>([]);
  const [yearModalSourceFilter, setYearModalSourceFilter] = useState<ClassGroup | 'Semua'>('Semua');
  const [yearModalValue, setYearModalValue] = useState<string>(SCHOOL_INFO.academicYear);

  // Admin edit/delete states
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [tUnit, setTUnit] = useState<SchoolUnit>('RA');
  const [tName, setTName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tRole, setTRole] = useState('Wali Kelas Kelompok RA A1');
  const [tClasses, setTClasses] = useState<Teacher['classGroup'][]>(['RA A1']);
  const tClass = tClasses[0] || 'RA A1';
  const [tPortalRole, setTPortalRole] = useState<Exclude<UserRole, 'wali'>>('guru');
  const [tPhone, setTPhone] = useState('');
  const [tPin, setTPin] = useState(() => generateSecureRandomPin());
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tEdu, setTEdu] = useState('S1 PAUD');
  const [tStatus, setTStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [tPhoto, setTPhoto] = useState<string | undefined>(undefined);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherGroupFilter, setTeacherGroupFilter] = useState<string>('Semua');
  const [resetTeacherAccTarget, setResetTeacherAccTarget] = useState<{
    account: UserAccount;
    teacherName: string;
  } | null>(null);
  const [teacherResetPwd, setTeacherResetPwd] = useState('');
  const [teacherResetErr, setTeacherResetErr] = useState('');
  const [resetPinTeacher, setResetPinTeacher] = useState<Teacher | null>(null);
  const [teacherNewPin, setTeacherNewPin] = useState(() => generateSecureRandomPin());
  const [teacherPinErr, setTeacherPinErr] = useState('');
  const [issuedTeacherOneTimePin, setIssuedTeacherOneTimePin] = useState<string | null>(null);
  const [copiedTeacherOneTimePin, setCopiedTeacherOneTimePin] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annUnit, setAnnUnit] = useState<UnitFilterMode>('ALL');
  const [annTarget, setAnnTarget] = useState<
    'Semua Wali & Guru' | 'Wali Murid' | 'Seluruh Guru' | 'Staf & Karyawan'
  >('Semua Wali & Guru');
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annArchiveFilter, setAnnArchiveFilter] = useState<'aktif' | 'arsip'>('aktif');

  const displayedUnitAnnouncements = useMemo(
    () =>
      annArchiveFilter === 'arsip'
        ? archivedUnitAnnouncements
        : activeUnitAnnouncements,
    [annArchiveFilter, archivedUnitAnnouncements, activeUnitAnnouncements]
  );

  // Generic delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    kind:
      | 'student'
      | 'teacher'
      | 'bill'
      | 'cashbook'
      | 'announcement'
      | 'receipt'
      | 'savingsTx';
    id: string;
    label: string;
    receipt?: DigitalReceipt;
  } | null>(null);

  // Live calendar date & attendance monitoring filters (synced with real day, date & month)
  const [liveTodayIso, setLiveTodayIso] = useState<string>(() => getLocalTodayISO());
  const [attendanceDayFilter, setAttendanceDayFilter] = useState<string>(() =>
    getDefaultSchoolDayISO(getLocalTodayISO())
  );
  const [attendancePeriodMode, setAttendancePeriodMode] = useState<
    'harian' | 'bulanan' | 'custom'
  >('harian');
  const [attendanceMonth, setAttendanceMonth] = useState<string>(() =>
    getLocalTodayISO().slice(0, 7)
  );
  const [attendanceCustomStart, setAttendanceCustomStart] = useState<string>(
    () => getSchoolWeekdaysForDate(getLocalTodayISO(), 0)[0].date
  );
  const [attendanceCustomEnd, setAttendanceCustomEnd] = useState<string>(() =>
    getDefaultSchoolDayISO(getLocalTodayISO())
  );

  const prevLiveDefaultsRef = useRef({
    day: getDefaultSchoolDayISO(liveTodayIso),
    month: liveTodayIso.slice(0, 7),
    weekStart: getSchoolWeekdaysForDate(liveTodayIso, 0)[0].date,
  });

  useEffect(() => {
    const syncToday = () => {
      const nextToday = getLocalTodayISO();
      if (nextToday !== liveTodayIso) {
        const nextSchoolDay = getDefaultSchoolDayISO(nextToday);
        const nextMonth = nextToday.slice(0, 7);
        const nextWeekStart = getSchoolWeekdaysForDate(nextToday, 0)[0].date;
        const prevDefaults = prevLiveDefaultsRef.current;

        setLiveTodayIso(nextToday);
        setAttendanceDayFilter((curr) =>
          curr === prevDefaults.day ? nextSchoolDay : curr
        );
        setAttendanceMonth((curr) => (curr === prevDefaults.month ? nextMonth : curr));
        setAttendanceCustomStart((curr) =>
          curr === prevDefaults.weekStart ? nextWeekStart : curr
        );
        setAttendanceCustomEnd((curr) =>
          curr === prevDefaults.day ? nextSchoolDay : curr
        );

        prevLiveDefaultsRef.current = {
          day: nextSchoolDay,
          month: nextMonth,
          weekStart: nextWeekStart,
        };
      }
    };
    const timer = window.setInterval(syncToday, 30000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, [liveTodayIso]);

  const currentMonthIso = useMemo(() => liveTodayIso.slice(0, 7), [liveTodayIso]);
  const currentWeekdays = useMemo(
    () => getSchoolWeekdaysForDate(liveTodayIso, 0),
    [liveTodayIso]
  );
  const lastSchoolDayIso = useMemo(
    () => getDefaultSchoolDayISO(liveTodayIso),
    [liveTodayIso]
  );
  const attendanceWeekdays = useMemo(
    () => getSchoolWeekdaysForDate(attendanceDayFilter || liveTodayIso, 0),
    [attendanceDayFilter, liveTodayIso]
  );

  const attendanceMonthOptions = useMemo(() => {
    const baseDate = parseLocalISO(liveTodayIso) ?? new Date();
    const monthYearFmt = new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    });
    const list: { value: string; label: string; rawLabel: string; schoolDays: number }[] = [];

    for (let offset = 0; offset < 5; offset += 1) {
      const monthStart = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
      const yyyy = monthStart.getFullYear();
      const mm = String(monthStart.getMonth() + 1).padStart(2, '0');
      const key = `${yyyy}-${mm}`;
      const rawLabel = monthYearFmt.format(monthStart);

      const monthLastDay =
        offset === 0
          ? baseDate.getDate()
          : new Date(yyyy, monthStart.getMonth() + 1, 0).getDate();
      let schoolDays = 0;
      for (let d = 1; d <= monthLastDay; d += 1) {
        const dow = new Date(yyyy, monthStart.getMonth(), d).getDay();
        if (dow >= 1 && dow <= 5) schoolDays += 1;
      }

      list.push({
        value: key,
        rawLabel,
        label: offset === 0 ? `${rawLabel} (Live)` : rawLabel,
        schoolDays: Math.max(schoolDays, 1),
      });
    }
    return list;
  }, [liveTodayIso]);

  const shiftAttendanceWeek = (deltaWeeks: number) => {
    const base = parseLocalISO(attendanceDayFilter || liveTodayIso) ?? new Date();
    const shifted = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + deltaWeeks * 7
    );
    const shiftedWeekdays = getSchoolWeekdaysForDate(formatLocalISO(shifted), 0);
    setAttendanceDayFilter(shiftedWeekdays[0].date);
  };

  const selectedAttendanceDayMeta = useMemo(() => {
    const found = attendanceWeekdays.find((d) => d.date === attendanceDayFilter);
    if (found) return found;
    const dayName = getWeekdayNameID(attendanceDayFilter) || 'Hari Sekolah';
    return {
      date: attendanceDayFilter,
      dayName,
      shortDay: dayName.slice(0, 3),
      label: formatDateID(attendanceDayFilter),
    };
  }, [attendanceDayFilter, attendanceWeekdays]);

  // Chart Data: Daily Attendance across active Unit RA / Unit TPA groups (Senin - Jumat)
  const attendanceGroups = useMemo<ClassGroup[]>(() => {
    if (activeUnitFilter === 'RA') return RA_CLASS_GROUPS;
    if (activeUnitFilter === 'TPA') return TPA_HALAQAH_GROUPS;
    return ALL_CLASS_GROUPS;
  }, [activeUnitFilter]);

  const attendanceByClassData = useMemo<AttendanceGroupSummaryRow[]>(() => {
    const groups = attendanceGroups;
    const isWeekday = isSchoolWeekday(attendanceDayFilter);
    return groups.map((grp) => {
      const grpStudents = unitStudents.filter((s) => !s.archived && s.classGroup === grp);
      if (!isWeekday) {
        return {
          kelas: grp,
          studentCount: grpStudents.length,
          Hadir: 0,
          Sakit: 0,
          Izin: 0,
          'Sakit/Izin': 0,
          Alpa: 0,
          Libur: grpStudents.length,
          'Belum Absen': 0,
          rate: 0,
        };
      }
      const ids = new Set(grpStudents.map((s) => s.id));
      const recs = unitAttendance.filter((a) => ids.has(a.studentId));
      const getStatus = (r: (typeof recs)[number]) =>
        r.weeklyLog?.[attendanceDayFilter]?.status ??
        (r.date === attendanceDayFilter || attendanceDayFilter === ACTIVE_SCHOOL_DAY_ISO
          ? r.status
          : 'Belum Absen');
      const hadir = recs.filter((r) => getStatus(r) === 'Hadir').length;
      const sakit = recs.filter((r) => getStatus(r) === 'Sakit').length;
      const izin = recs.filter((r) => getStatus(r) === 'Izin').length;
      const alpa = recs.filter((r) => getStatus(r) === 'Alpa').length;
      const libur = recs.filter((r) => getStatus(r) === 'Libur').length;
      const belum = Math.max(grpStudents.length - hadir - sakit - izin - alpa - libur, 0);
      const eff = hadir + sakit + izin + alpa + belum;
      const rate = eff > 0 ? Math.round((hadir / eff) * 1000) / 10 : 0;
      return {
        kelas: grp,
        studentCount: grpStudents.length,
        Hadir: hadir,
        Sakit: sakit,
        Izin: izin,
        'Sakit/Izin': sakit + izin,
        Alpa: alpa,
        Libur: libur,
        'Belum Absen': belum,
        rate,
      };
    });
  }, [unitStudents, unitAttendance, attendanceDayFilter, attendanceGroups]);

  // Real-time today's student attendance summary from already-loaded state (zero extra queries)
  const todayStudentAttendanceSummary = useMemo(() => {
    const activeStudents = unitStudents.filter((s) => !s.archived);
    const total = activeStudents.length;
    const isWeekday = isSchoolWeekday(liveTodayIso);
    if (!isWeekday) {
      return {
        hadir: 0,
        sakit: 0,
        izin: 0,
        alpa: 0,
        belum: 0,
        libur: total,
        total,
        rate: 0,
        isWeekend: true,
      };
    }
    const ids = new Set(activeStudents.map((s) => s.id));
    const recs = unitAttendance.filter((a) => ids.has(a.studentId));
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    let libur = 0;
    for (const r of recs) {
      const st =
        r.weeklyLog?.[liveTodayIso]?.status ??
        (r.date === liveTodayIso || liveTodayIso === ACTIVE_SCHOOL_DAY_ISO
          ? r.status
          : 'Belum Absen');
      if (st === 'Hadir') hadir += 1;
      else if (st === 'Sakit') sakit += 1;
      else if (st === 'Izin') izin += 1;
      else if (st === 'Alpa') alpa += 1;
      else if (st === 'Libur') libur += 1;
    }
    const belum = Math.max(total - hadir - sakit - izin - alpa - libur, 0);
    const eff = hadir + sakit + izin + alpa + belum;
    const rate = eff > 0 ? Math.round((hadir / eff) * 1000) / 10 : 0;
    return { hadir, sakit, izin, alpa, belum, libur, total, rate, isWeekend: false };
  }, [unitStudents, unitAttendance, liveTodayIso]);

  // Monitoring & Analisis Absensi adapted to Harian / Bulanan / Custom for Admin, Kepala TPA & Pembina
  const monitoringAttendanceResult = useMemo<MonitoringAttendanceAnalysisResult>(() => {
    const groups = attendanceGroups;

    const getTeachersForGroup = (grp: ClassGroup): string[] =>
      teachers
        .filter((t) => t.status === 'Aktif' && getTeacherClassGroups(t).includes(grp))
        .map((t) => t.name);

    const extractLogDates = (
      rec: (typeof unitAttendance)[number] | undefined,
      predicate?: (iso: string) => boolean
    ) => {
      const hadirDates: AttendanceDateDetail[] = [];
      const alpaDates: AttendanceDateDetail[] = [];
      const sakitDates: AttendanceDateDetail[] = [];
      const izinDates: AttendanceDateDetail[] = [];
      const seen = new Set<string>();

      const pushEntry = (iso: string, status: AttendanceStatus, note?: string) => {
        if (predicate && !predicate(iso)) return;
        if (seen.has(iso)) return;
        seen.add(iso);
        if (status === 'Hadir') hadirDates.push({ date: iso, note });
        else if (status === 'Alpa') alpaDates.push({ date: iso, note });
        else if (status === 'Sakit') sakitDates.push({ date: iso, note });
        else if (status === 'Izin') izinDates.push({ date: iso, note });
      };

      if (rec?.weeklyLog) {
        const sortedDates = Object.keys(rec.weeklyLog).sort((a, b) =>
          b.localeCompare(a)
        );
        for (const dt of sortedDates) {
          const entry = rec.weeklyLog[dt];
          if (entry) pushEntry(dt, entry.status, entry.note);
        }
      }
      if (rec?.date && rec.status && rec.status !== 'Belum Absen') {
        pushEntry(rec.date, rec.status, rec.note);
      }
      return { hadirDates, alpaDates, sakitDates, izinDates };
    };

    const buildCumulativeAudit = (monthPrefix?: string): AttendanceAttentionItem[] => {
      const list: AttendanceAttentionItem[] = [];
      for (const stu of unitStudents) {
        if (stu.archived) continue;
        const rec = unitAttendance.find((a) => a.studentId === stu.id);
        const extracted = extractLogDates(
          rec,
          monthPrefix ? (iso) => iso.startsWith(monthPrefix) : undefined
        );
        const sumH = Math.max(rec?.monthlySummary.hadir ?? 0, extracted.hadirDates.length);
        const sumS = Math.max(rec?.monthlySummary.sakit ?? 0, extracted.sakitDates.length);
        const sumI = Math.max(rec?.monthlySummary.izin ?? 0, extracted.izinDates.length);
        const sumA = Math.max(rec?.monthlySummary.alpa ?? 0, extracted.alpaDates.length);
        list.push({
          student: stu,
          hadir: sumH,
          sakit: sumS,
          izin: sumI,
          alpa: sumA,
          belum: 0,
          latestStatus: rec?.status ?? 'Belum Absen',
          note: rec?.note,
          hadirDates: extracted.hadirDates,
          alpaDates: extracted.alpaDates,
          sakitDates: extracted.sakitDates,
          izinDates: extracted.izinDates,
        });
      }
      return list;
    };

    const pickBestGroup = (rows: AttendanceGroupSummaryRow[]) => {
      const eligible = rows.filter((r) => r.Hadir > 0);
      if (eligible.length === 0) return null;
      const sorted = [...eligible].sort((a, b) => b.rate - a.rate);
      return { kelas: sorted[0].kelas, rate: sorted[0].rate };
    };

    if (attendancePeriodMode === 'harian') {
      const isWeekday = isSchoolWeekday(attendanceDayFilter);
      const totals = attendanceByClassData.reduce(
        (acc, row) => ({
          hadir: acc.hadir + row.Hadir,
          sakit: acc.sakit + row.Sakit,
          izin: acc.izin + row.Izin,
          sakitIzin: acc.sakitIzin + row['Sakit/Izin'],
          alpa: acc.alpa + row.Alpa,
          libur: acc.libur + row.Libur,
          belum: acc.belum + row['Belum Absen'],
        }),
        { hadir: 0, sakit: 0, izin: 0, sakitIzin: 0, alpa: 0, libur: 0, belum: 0 }
      );
      const effectiveTotal =
        totals.hadir + totals.sakitIzin + totals.alpa + totals.belum;
      const rate =
        effectiveTotal > 0 ? Math.round((totals.hadir / effectiveTotal) * 1000) / 10 : 0;

      const attentionStudents: AttendanceAttentionItem[] = [];
      const studentBreakdown: AttendanceAttentionItem[] = [];
      if (isWeekday) {
        for (const stu of unitStudents) {
          if (stu.archived) continue;
          const rec = unitAttendance.find((a) => a.studentId === stu.id);
          const dayEntry =
            rec?.weeklyLog?.[attendanceDayFilter] ??
            (rec?.date === attendanceDayFilter || attendanceDayFilter === ACTIVE_SCHOOL_DAY_ISO
              ? rec
              : undefined);
          const status = dayEntry?.status ?? 'Belum Absen';
          const detail: AttendanceDateDetail = {
            date: attendanceDayFilter,
            note: dayEntry?.note,
          };
          const item: AttendanceAttentionItem = {
            student: stu,
            hadir: status === 'Hadir' ? 1 : 0,
            sakit: status === 'Sakit' ? 1 : 0,
            izin: status === 'Izin' ? 1 : 0,
            alpa: status === 'Alpa' ? 1 : 0,
            belum: status === 'Belum Absen' ? 1 : 0,
            libur: status === 'Libur' ? 1 : 0,
            latestStatus: status,
            note: dayEntry?.note,
            arrivalTime: dayEntry?.arrivalTime,
            pickupTime: dayEntry?.pickupTime,
            hadirDates: status === 'Hadir' ? [detail] : [],
            alpaDates: status === 'Alpa' ? [detail] : [],
            sakitDates: status === 'Sakit' ? [detail] : [],
            izinDates: status === 'Izin' ? [detail] : [],
            belumDates: status === 'Belum Absen' ? [attendanceDayFilter] : [],
          };
          studentBreakdown.push(item);
          if (status !== 'Hadir' && status !== 'Libur') {
            attentionStudents.push(item);
          }
        }
        attentionStudents.sort(
          (a, b) =>
            b.alpa * 4 +
            (b.sakit + b.izin) * 2 +
            b.belum -
            (a.alpa * 4 + (a.sakit + a.izin) * 2 + a.belum)
        );
      }

      const classAudit: ClassAttendanceAuditRow[] = attendanceByClassData.map((row) => {
        const unrecorded = isWeekday ? row['Belum Absen'] : 0;
        const recorded = Math.max(0, row.studentCount - unrecorded);
        const status: ClassAttendanceAuditRow['status'] =
          row.studentCount === 0
            ? 'kosong'
            : unrecorded === row.studentCount
              ? 'belum'
              : unrecorded > 0
                ? 'sebagian'
                : 'lengkap';
        return {
          kelas: row.kelas,
          studentCount: row.studentCount,
          recordedCount: recorded,
          unrecordedCount: unrecorded,
          hadirCount: row.Hadir,
          absentCount: row.Alpa + row.Sakit + row.Izin,
          status,
          teachers: getTeachersForGroup(row.kelas),
          missingDates: isWeekday && unrecorded > 0 ? [attendanceDayFilter] : [],
        };
      });

      return {
        mode: 'harian',
        caption: `Harian · ${selectedAttendanceDayMeta.dayName}, ${formatDateID(attendanceDayFilter)}`,
        subtitle: isWeekday
          ? 'Tersinkronisasi langsung dengan absensi Wali Kelas (Senin – Jumat)'
          : 'Hari libur akhir pekan (Sabtu & Minggu) — KBM efektif Senin – Jumat',
        schoolDayCount: isWeekday ? 1 : 0,
        isWeekendOnly: !isWeekday,
        chartData: attendanceByClassData,
        totals,
        attendanceRate: rate,
        bestGroup: pickBestGroup(attendanceByClassData),
        attentionStudents,
        studentBreakdown,
        classAudit,
        cumulativeStudentAudit: buildCumulativeAudit(),
        auditDateLabel: `${selectedAttendanceDayMeta.shortDay}, ${formatDateID(attendanceDayFilter)}`,
        auditPeriodNote: `Audit kelas belum diabsen mengecek tanggal ${formatDateID(attendanceDayFilter)}; peringkat santri & rincian tanggal Alfa/Sakit/Izin merangkum seluruh catatan absensi terekam.`,
      };
    }

    if (attendancePeriodMode === 'bulanan') {
      const info =
        attendanceMonthOptions.find((m) => m.value === attendanceMonth) ??
        attendanceMonthOptions[0];
      const attentionStudents: AttendanceAttentionItem[] = [];
      const studentBreakdown: AttendanceAttentionItem[] = [];
      const isLiveMonth = attendanceMonth === currentMonthIso || attendanceMonth === '2026-11';

      // Build list of weekdays in selected month up to lastSchoolDayIso (for live month audit)
      const auditDaysInMonth: string[] = [];
      const [mYyyy, mMm] = attendanceMonth.split('-').map(Number);
      if (mYyyy && mMm) {
        const lastDay = new Date(mYyyy, mMm, 0).getDate();
        for (let d = 1; d <= lastDay; d += 1) {
          const iso = `${mYyyy}-${String(mMm).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          if (isLiveMonth && iso > lastSchoolDayIso) break;
          if (isSchoolWeekday(iso)) auditDaysInMonth.push(iso);
        }
      }
      const recentAuditDays = auditDaysInMonth.slice(-5);

      const classAudit: ClassAttendanceAuditRow[] = [];

      const chartData: AttendanceGroupSummaryRow[] = groups.map((grp, grpIdx) => {
        const grpStudents = unitStudents.filter((s) => !s.archived && s.classGroup === grp);
        const ids = new Set(grpStudents.map((s) => s.id));
        const recs = unitAttendance.filter((a) => ids.has(a.studentId));

        if (isLiveMonth) {
          let hadir = 0;
          let sakit = 0;
          let izin = 0;
          let alpa = 0;
          let libur = 0;
          for (const stu of grpStudents) {
            const rec = recs.find((r) => r.studentId === stu.id);
            const extracted = extractLogDates(rec, (iso) =>
              iso.startsWith(attendanceMonth)
            );
            const stuH = Math.max(rec?.monthlySummary.hadir ?? 0, extracted.hadirDates.length);
            const stuS = Math.max(rec?.monthlySummary.sakit ?? 0, extracted.sakitDates.length);
            const stuI = Math.max(rec?.monthlySummary.izin ?? 0, extracted.izinDates.length);
            const stuA = Math.max(rec?.monthlySummary.alpa ?? 0, extracted.alpaDates.length);
            hadir += stuH;
            sakit += stuS;
            izin += stuI;
            alpa += stuA;
            const liburDays = Object.entries(rec?.weeklyLog ?? {}).filter(
              ([dt, entry]) => dt.startsWith(attendanceMonth) && entry.status === 'Libur'
            ).length;
            libur += liburDays;
            const item: AttendanceAttentionItem = {
              student: stu,
              hadir: stuH,
              sakit: stuS,
              izin: stuI,
              alpa: stuA,
              belum: 0,
              libur: liburDays,
              latestStatus: rec?.status ?? 'Belum Absen',
              note: rec?.note,
              hadirDates: extracted.hadirDates,
              alpaDates: extracted.alpaDates,
              sakitDates: extracted.sakitDates,
              izinDates: extracted.izinDates,
            };
            studentBreakdown.push(item);
            if (stuS + stuI + stuA > 0) {
              attentionStudents.push(item);
            }
          }

          // Check latest active school day completeness & recent missing dates for this group
          const checkDay = lastSchoolDayIso;
          let unrecordedOnCheckDay = 0;
          for (const stu of grpStudents) {
            const rec = recs.find((r) => r.studentId === stu.id);
            const st =
              rec?.weeklyLog?.[checkDay]?.status ??
              (checkDay === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : 'Belum Absen') ??
              'Belum Absen';
            if (st === 'Belum Absen') unrecordedOnCheckDay += 1;
          }
          const missingDates = recentAuditDays.filter((dayIso) =>
            grpStudents.some((stu) => {
              const rec = recs.find((r) => r.studentId === stu.id);
              const st =
                rec?.weeklyLog?.[dayIso]?.status ??
                (dayIso === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : 'Belum Absen') ??
                'Belum Absen';
              return st === 'Belum Absen';
            })
          );
          const recordedOnCheckDay = Math.max(0, grpStudents.length - unrecordedOnCheckDay);
          classAudit.push({
            kelas: grp,
            studentCount: grpStudents.length,
            recordedCount: recordedOnCheckDay,
            unrecordedCount: unrecordedOnCheckDay,
            hadirCount: hadir,
            absentCount: alpa + sakit + izin,
            status:
              grpStudents.length === 0
                ? 'kosong'
                : unrecordedOnCheckDay === grpStudents.length
                  ? 'belum'
                  : unrecordedOnCheckDay > 0
                    ? 'sebagian'
                    : 'lengkap',
            teachers: getTeachersForGroup(grp),
            missingDates: missingDates.reverse(),
          });

          const eff = hadir + sakit + izin + alpa;
          const rate = eff > 0 ? Math.round((hadir / eff) * 1000) / 10 : 0;
          return {
            kelas: grp,
            studentCount: grpStudents.length,
            Hadir: hadir,
            Sakit: sakit,
            Izin: izin,
            'Sakit/Izin': sakit + izin,
            Alpa: alpa,
            Libur: libur,
            'Belum Absen': 0,
            rate,
          };
        }

        // Historical monthly summary for prior months
        const totalSlots = grpStudents.length * info.schoolDays;
        const sakitIzin = Math.max(1, Math.round(totalSlots * (0.04 + grpIdx * 0.006)));
        const sakit = Math.ceil(sakitIzin / 2);
        const izin = Math.max(0, sakitIzin - sakit);
        const libur = info.schoolDays >= 21 ? grpStudents.length : 0;
        const hadir = Math.max(0, totalSlots - sakitIzin - libur);
        const eff = hadir + sakitIzin;
        const rate = eff > 0 ? Math.round((hadir / eff) * 1000) / 10 : 0;
        classAudit.push({
          kelas: grp,
          studentCount: grpStudents.length,
          recordedCount: grpStudents.length,
          unrecordedCount: 0,
          hadirCount: hadir,
          absentCount: sakitIzin,
          status: grpStudents.length === 0 ? 'kosong' : 'lengkap',
          teachers: getTeachersForGroup(grp),
          missingDates: [],
        });
        return {
          kelas: grp,
          studentCount: grpStudents.length,
          Hadir: hadir,
          Sakit: sakit,
          Izin: izin,
          'Sakit/Izin': sakitIzin,
          Alpa: 0,
          Libur: libur,
          'Belum Absen': 0,
          rate,
        };
      });

      attentionStudents.sort(
        (a, b) =>
          b.alpa * 3 + b.sakit + b.izin - (a.alpa * 3 + a.sakit + a.izin)
      );

      const totals = chartData.reduce(
        (acc, row) => ({
          hadir: acc.hadir + row.Hadir,
          sakit: acc.sakit + row.Sakit,
          izin: acc.izin + row.Izin,
          sakitIzin: acc.sakitIzin + row['Sakit/Izin'],
          alpa: acc.alpa + row.Alpa,
          libur: acc.libur + row.Libur,
          belum: acc.belum + row['Belum Absen'],
        }),
        { hadir: 0, sakit: 0, izin: 0, sakitIzin: 0, alpa: 0, libur: 0, belum: 0 }
      );
      const effectiveTotal = totals.hadir + totals.sakitIzin + totals.alpa;
      const rate =
        effectiveTotal > 0 ? Math.round((totals.hadir / effectiveTotal) * 1000) / 10 : 0;

      return {
        mode: 'bulanan',
        caption: `Bulanan · ${info.label}`,
        subtitle: `Akumulasi kehadiran santri seluruh hari efektif Senin – Jumat pada bulan ${info.rawLabel}`,
        schoolDayCount: info.schoolDays,
        isWeekendOnly: false,
        chartData,
        totals,
        attendanceRate: rate,
        bestGroup: pickBestGroup(chartData),
        attentionStudents,
        studentBreakdown,
        classAudit,
        cumulativeStudentAudit: studentBreakdown.length > 0 ? studentBreakdown : buildCumulativeAudit(),
        auditDateLabel: `${info.rawLabel} (cek terakhir ${formatDateID(lastSchoolDayIso)})`,
        auditPeriodNote: `Menampilkan audit kelengkapan absensi terakhir (${formatDateID(lastSchoolDayIso)}) serta rekap peringkat & tanggal Alfa, Sakit, Izin bulan ${info.rawLabel}.`,
      };
    }

    // Custom date range mode: enumerate Monday-Friday school days between start and end
    const startIso =
      attendanceCustomStart <= attendanceCustomEnd
        ? attendanceCustomStart
        : attendanceCustomEnd;
    const endIso =
      attendanceCustomStart <= attendanceCustomEnd
        ? attendanceCustomEnd
        : attendanceCustomStart;

    const weekdaysInRange: string[] = [];
    const startParts = startIso.split('-').map(Number);
    const endParts = endIso.split('-').map(Number);
    if (
      startParts.length === 3 &&
      endParts.length === 3 &&
      !startParts.some(Number.isNaN) &&
      !endParts.some(Number.isNaN)
    ) {
      const cursor = new Date(startParts[0], startParts[1] - 1, startParts[2]);
      const endDate = new Date(endParts[0], endParts[1] - 1, endParts[2]);
      let guard = 0;
      while (cursor <= endDate && guard < 120) {
        const dow = cursor.getDay();
        if (dow >= 1 && dow <= 5) {
          const yyyy = cursor.getFullYear();
          const mm = String(cursor.getMonth() + 1).padStart(2, '0');
          const dd = String(cursor.getDate()).padStart(2, '0');
          weekdaysInRange.push(`${yyyy}-${mm}-${dd}`);
        }
        cursor.setDate(cursor.getDate() + 1);
        guard += 1;
      }
    }

    const attentionStudents: AttendanceAttentionItem[] = [];
    const studentBreakdown: AttendanceAttentionItem[] = [];
    const classAudit: ClassAttendanceAuditRow[] = [];
    const chartData: AttendanceGroupSummaryRow[] = groups.map((grp) => {
      const grpStudents = unitStudents.filter((s) => !s.archived && s.classGroup === grp);
      const ids = new Set(grpStudents.map((s) => s.id));
      const recs = unitAttendance.filter((a) => ids.has(a.studentId));
      let hadir = 0;
      let sakit = 0;
      let izin = 0;
      let alpa = 0;
      let libur = 0;
      let belum = 0;
      const missingDateSet = new Set<string>();
      let studentsWithAnyMissing = 0;

      for (const stu of grpStudents) {
        const rec = recs.find((r) => r.studentId === stu.id);
        let stuH = 0;
        let stuS = 0;
        let stuI = 0;
        let stuA = 0;
        let stuL = 0;
        let stuB = 0;
        let lastNote: string | undefined;
        let latestStatus: AttendanceStatus = 'Belum Absen';
        const hadirDates: AttendanceDateDetail[] = [];
        const alpaDates: AttendanceDateDetail[] = [];
        const sakitDates: AttendanceDateDetail[] = [];
        const izinDates: AttendanceDateDetail[] = [];
        const belumDates: string[] = [];

        for (const dayIso of weekdaysInRange) {
          const logged = rec?.weeklyLog?.[dayIso];
          if (logged) {
            latestStatus = logged.status;
            if (logged.note) lastNote = logged.note;
            if (logged.status === 'Hadir') {
              stuH += 1;
              hadirDates.push({ date: dayIso, note: logged.note });
            } else if (logged.status === 'Sakit') {
              stuS += 1;
              sakitDates.push({ date: dayIso, note: logged.note });
            } else if (logged.status === 'Izin') {
              stuI += 1;
              izinDates.push({ date: dayIso, note: logged.note });
            } else if (logged.status === 'Alpa') {
              stuA += 1;
              alpaDates.push({ date: dayIso, note: logged.note });
            } else if (logged.status === 'Libur') {
              stuL += 1;
              libur += 1;
            } else {
              stuB += 1;
              belumDates.push(dayIso);
              missingDateSet.add(dayIso);
            }
          } else if (dayIso <= ACTIVE_SCHOOL_DAY_ISO) {
            const sCount = (rec?.monthlySummary.sakit ?? 0) + (rec?.monthlySummary.izin ?? 0);
            const dayNum = Number(dayIso.slice(8, 10)) || 1;
            const stuSeed = stu.nis.charCodeAt(stu.nis.length - 1) || 0;
            if (sCount > 0 && (dayNum + stuSeed) % 10 === 0) {
              stuI += 1;
              izinDates.push({ date: dayIso });
            } else {
              stuH += 1;
              hadirDates.push({ date: dayIso });
            }
          } else {
            stuB += 1;
            belumDates.push(dayIso);
            missingDateSet.add(dayIso);
          }
        }

        if (stuB > 0) studentsWithAnyMissing += 1;

        hadir += stuH;
        sakit += stuS;
        izin += stuI;
        alpa += stuA;
        belum += stuB;

        const item: AttendanceAttentionItem = {
          student: stu,
          hadir: stuH,
          sakit: stuS,
          izin: stuI,
          alpa: stuA,
          belum: stuB,
          libur: stuL,
          latestStatus,
          note: lastNote,
          hadirDates: hadirDates.reverse(),
          alpaDates: alpaDates.reverse(),
          sakitDates: sakitDates.reverse(),
          izinDates: izinDates.reverse(),
          belumDates: belumDates.reverse(),
        };
        studentBreakdown.push(item);

        if (stuS + stuI + stuA + stuB > 0) {
          attentionStudents.push(item);
        }
      }

      const recordedStudents = Math.max(0, grpStudents.length - studentsWithAnyMissing);
      classAudit.push({
        kelas: grp,
        studentCount: grpStudents.length,
        recordedCount: recordedStudents,
        unrecordedCount: studentsWithAnyMissing,
        hadirCount: hadir,
        absentCount: alpa + sakit + izin,
        status:
          grpStudents.length === 0
            ? 'kosong'
            : studentsWithAnyMissing === grpStudents.length && hadir + sakit + izin + alpa === 0
              ? 'belum'
              : studentsWithAnyMissing > 0
                ? 'sebagian'
                : 'lengkap',
        teachers: getTeachersForGroup(grp),
        missingDates: Array.from(missingDateSet).sort((a, b) => b.localeCompare(a)),
      });

      const eff = hadir + sakit + izin + alpa + belum;
      const rate = eff > 0 ? Math.round((hadir / eff) * 1000) / 10 : 0;

      return {
        kelas: grp,
        studentCount: grpStudents.length,
        Hadir: hadir,
        Sakit: sakit,
        Izin: izin,
        'Sakit/Izin': sakit + izin,
        Alpa: alpa,
        Libur: libur,
        'Belum Absen': belum,
        rate,
      };
    });

    attentionStudents.sort(
      (a, b) =>
        b.alpa * 4 +
        (b.sakit + b.izin) * 2 +
        b.belum -
        (a.alpa * 4 + (a.sakit + a.izin) * 2 + a.belum)
    );

    const totals = chartData.reduce(
      (acc, row) => ({
        hadir: acc.hadir + row.Hadir,
        sakit: acc.sakit + row.Sakit,
        izin: acc.izin + row.Izin,
        sakitIzin: acc.sakitIzin + row['Sakit/Izin'],
        alpa: acc.alpa + row.Alpa,
        libur: acc.libur + row.Libur,
        belum: acc.belum + row['Belum Absen'],
      }),
      { hadir: 0, sakit: 0, izin: 0, sakitIzin: 0, alpa: 0, libur: 0, belum: 0 }
    );
    const effectiveTotal =
      totals.hadir + totals.sakitIzin + totals.alpa + totals.belum;
    const rate =
      effectiveTotal > 0 ? Math.round((totals.hadir / effectiveTotal) * 1000) / 10 : 0;

    return {
      mode: 'custom',
      caption: `Custom · ${formatDateID(startIso)} – ${formatDateID(endIso)}`,
      subtitle:
        weekdaysInRange.length === 0
          ? 'Rentang tanggal hanya mencakup akhir pekan (Sabtu & Minggu libur).'
          : `Rekap ${weekdaysInRange.length} hari sekolah efektif (Senin – Jumat) pada rentang terpilih.`,
      schoolDayCount: weekdaysInRange.length,
      isWeekendOnly: weekdaysInRange.length === 0,
      chartData,
      totals,
      attendanceRate: rate,
      bestGroup: pickBestGroup(chartData),
      attentionStudents,
      studentBreakdown,
      classAudit,
      cumulativeStudentAudit: studentBreakdown,
      auditDateLabel: `${formatDateID(startIso)} – ${formatDateID(endIso)}`,
      auditPeriodNote: `Audit rentang ${formatDateID(startIso)} s/d ${formatDateID(endIso)} (${weekdaysInRange.length} hari efektif).`,
    };
  }, [
    attendancePeriodMode,
    attendanceDayFilter,
    attendanceMonth,
    attendanceMonthOptions,
    currentMonthIso,
    lastSchoolDayIso,
    attendanceCustomStart,
    attendanceCustomEnd,
    attendanceByClassData,
    selectedAttendanceDayMeta,
    unitStudents,
    unitAttendance,
    attendanceGroups,
    teachers,
  ]);

  // Bendahara pending queues (Transfer Bank Mandiri & Bayar Cash / Tunai di Kantor)
  const pendingTransferBatches = useMemo(() => {
    const transferBills = unitBills.filter((b) => b.status === 'Menunggu Verifikasi Bendahara');
    const grouped = new Map<
      string,
      {
        batchKey: string;
        studentId: string;
        billIds: string[];
        items: BillItem[];
        totalAmount: number;
        senderName: string;
        submittedAt: string;
        proofImage?: string;
      }
    >();
    for (const b of transferBills) {
      const key = b.paymentBatchId || b.id;
      if (!grouped.has(key)) {
        grouped.set(key, {
          batchKey: key,
          studentId: b.studentId,
          billIds: [],
          items: [],
          totalAmount: 0,
          senderName: b.transferSenderName || '-',
          submittedAt: b.submittedAt || '-',
          proofImage: b.transferProofImage,
        });
      }
      const g = grouped.get(key)!;
      g.billIds.push(b.id);
      g.items.push(b);
      g.totalAmount += b.amount;
      if (!g.proofImage && b.transferProofImage) g.proofImage = b.transferProofImage;
    }
    return Array.from(grouped.values());
  }, [unitBills]);

  const pendingCashBatches = useMemo(() => {
    const cashBills = unitBills.filter(
      (b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
    );
    const grouped = new Map<
      string,
      {
        batchKey: string;
        studentId: string;
        billIds: string[];
        items: BillItem[];
        totalAmount: number;
        submittedAt: string;
      }
    >();
    for (const b of cashBills) {
      const key = b.paymentBatchId || b.id;
      if (!grouped.has(key)) {
        grouped.set(key, {
          batchKey: key,
          studentId: b.studentId,
          billIds: [],
          items: [],
          totalAmount: 0,
          submittedAt: b.submittedAt || '-',
        });
      }
      const g = grouped.get(key)!;
      g.billIds.push(b.id);
      g.items.push(b);
      g.totalAmount += b.amount;
    }
    return Array.from(grouped.values());
  }, [unitBills]);

  const unpaidBillsOverview = useMemo(() => {
    const items = unitBills
      .filter((b) => b.status !== 'Lunas')
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
    return {
      items,
      total: items.reduce((sum, b) => sum + b.amount, 0),
    };
  }, [unitBills]);
  const pendingSavings = useMemo(
    () => unitSavingsTx.filter((t) => t.validationStatus === 'Menunggu Validasi'),
    [unitSavingsTx]
  );

  const transferProofCount = useMemo(() => {
    const keys = new Set<string>();
    for (const b of bills) {
      if (b.transferProofImage) {
        keys.add(b.paymentBatchId || b.receiptNo || b.id);
      }
    }
    return keys.size;
  }, [bills]);

  const handleDownloadProofJpg = async (
    imageSrc: string,
    studentName: string,
    periodLabel?: string
  ) => {
    try {
      const base = `Bukti_Transfer_${studentName}${periodLabel ? `_${periodLabel}` : ''}`;
      const filename = await downloadTransferProofAsJpg(imageSrc, base);
      pushToast(
        'Bukti Transfer Diunduh (JPG)',
        `File ${filename} berhasil disimpan.`,
        'teal'
      );
    } catch (err) {
      pushToast(
        'Gagal Mengunduh JPG',
        err instanceof Error ? err.message : 'Format bukti transfer tidak valid.',
        'amber'
      );
    }
  };

  const handleDownloadArchiveBatchJpg = (batch: TransferProofArchiveBatch) => {
    void handleDownloadProofJpg(
      batch.proofImage,
      batch.student?.name ?? 'Santri',
      batch.periodMonth
    );
  };

  const unitReceipts = useMemo(
    () => buildUnifiedUnitReceipts(receipts, bills, students, activeUnitFilter),
    [receipts, bills, students, activeUnitFilter]
  );

  const handleDownloadDigitalReceiptPdf = async (receipt: DigitalReceipt) => {
    try {
      const unit = resolveReceiptUnit(receipt, students);
      const filename = await downloadReceiptPdf(receipt, unit);
      pushToast(
        'Kuitansi PDF Diunduh',
        `${filename} (${receipt.studentName}) berhasil disimpan.`,
        'teal'
      );
    } catch (err) {
      pushToast(
        'Gagal Mengunduh Kuitansi PDF',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat PDF kuitansi.',
        'amber'
      );
    }
  };

  const handleViewBillsReceipt = (paidBills: BillItem[]) => {
    const receipt = resolveDigitalReceiptForBills(paidBills, receipts, students);
    if (!receipt) {
      pushToast(
        'Kuitansi Belum Tersedia',
        'Tagihan ini belum berstatus Lunas.',
        'amber'
      );
      return;
    }
    setActiveBendaharaReceipt(receipt);
  };

  const handleDownloadBillsReceiptPdf = (paidBills: BillItem[]) => {
    const receipt = resolveDigitalReceiptForBills(paidBills, receipts, students);
    if (!receipt) {
      pushToast(
        'Kuitansi Belum Tersedia',
        'Tagihan ini belum berstatus Lunas.',
        'amber'
      );
      return;
    }
    void handleDownloadDigitalReceiptPdf(receipt);
  };

  const handleViewBatchReceipt = (batch: TransferProofArchiveBatch) => {
    handleViewBillsReceipt(batch.items);
  };

  const handleDownloadBatchReceiptPdf = (batch: TransferProofArchiveBatch) => {
    handleDownloadBillsReceiptPdf(batch.items);
  };

  const getBillCategoryPreset = (
    category: BillCategory,
    month: string
  ): { title: string; desc: string; amount: number; target: string } => {
    const defaults: Record<
      BillCategory,
      { title: string; desc: string; amount: number; target: string }
    > = {
      SPP: {
        title: `SPP Unit RA Bulan ${month}`,
        desc: `Biaya pendidikan bulanan Unit RA periode ${month}`,
        amount: 380000,
        target: 'Semua RA',
      },
      'Syahriah TPA': {
        title: `Syahriah TPA Bulan ${month}`,
        desc: `Syahriah bulanan santri Unit TPA periode ${month}`,
        amount: 100000,
        target: 'Semua TPA',
      },
      'Uang Kegiatan': {
        title: 'Outing Class / Kegiatan Edukatif',
        desc: 'Transportasi, tiket masuk & perlengkapan kegiatan',
        amount: 150000,
        target: activeUnitFilter === 'TPA' ? 'Semua TPA' : 'Semua RA',
      },
      'Tabungan Wajib': {
        title: `Setoran Tabungan Wajib ${month}`,
        desc: 'Tabungan wajib akhir tahun / pelepasan siswa',
        amount: 20000,
        target: activeUnitFilter === 'TPA' ? 'Semua TPA' : 'Semua RA',
      },
      'Uang Ekskul': {
        title: `Iuran Ekstrakurikuler ${month}`,
        desc: `Iuran pelatihan & peralatan ekskul periode ${month}`,
        amount: 50000,
        target: 'Semua RA',
      },
    };
    return defaults[category];
  };

  const openCreateBillForCategory = (category: BillCategory) => {
    const { todayISO, monthLabel } = getCurrentBillPeriodDefaults();
    const safeCategory: BillCategory =
      yayasanRole === 'bendahara_ra' && category === 'Syahriah TPA'
        ? 'SPP'
        : (yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA') &&
            (category === 'SPP' ||
              category === 'Uang Ekskul' ||
              category === 'Tabungan Wajib')
          ? 'Syahriah TPA'
          : category;
    const preset = getBillCategoryPreset(safeCategory, monthLabel);
    const safeTarget =
      yayasanRole === 'bendahara_ra' || activeUnitFilter === 'RA'
        ? 'Semua RA'
        : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
          ? 'Semua TPA'
          : preset.target;
    setBillTarget(safeTarget);
    setBillCategory(safeCategory);
    setBillMonth(monthLabel);
    setBillDue(todayISO);
    setBillTitle(preset.title);
    setBillDesc(preset.desc);
    setBillAmount(preset.amount);
    setShowNewBillModal(true);
  };

  const handleQuickCreateBillFromPanel = (
    studentId: string,
    category: BillCategory,
    month: string
  ) => {
    const { todayISO, monthLabel } = getCurrentBillPeriodDefaults();
    const resolvedMonth = month?.trim() || monthLabel;
    const preset = getBillCategoryPreset(category, resolvedMonth);
    setBillTarget(studentId);
    setBillCategory(category);
    setBillMonth(resolvedMonth);
    setBillDue(todayISO);
    setBillTitle(`${category} Bulan ${resolvedMonth}`);
    setBillDesc(`Tagihan ${category} periode ${resolvedMonth}`);
    setBillAmount(preset.amount);
    setShowNewBillModal(true);
  };

  const filteredCashbook = useMemo(
    () =>
      cashFilter === 'Semua'
        ? unitCashbook
        : unitCashbook.filter((c) => c.category === cashFilter),
    [unitCashbook, cashFilter]
  );

  const [cashbookVisibleCount, setCashbookVisibleCount] = useState(50);
  useEffect(() => {
    setCashbookVisibleCount(50);
  }, [cashFilter, activeUnitFilter]);
  const visibleCashbook = useMemo(
    () => filteredCashbook.slice(0, cashbookVisibleCount),
    [filteredCashbook, cashbookVisibleCount]
  );

  const normalizeAcademicYearLabel = (raw: string | undefined): string =>
    (raw || SCHOOL_INFO.academicYear).trim().replace(/\s*\/\s*/g, ' / ');

  const academicYearOptions = useMemo(() => {
    const base = [
      '2024 / 2025',
      '2025 / 2026',
      '2026 / 2027',
      '2027 / 2028',
      '2028 / 2029',
      normalizeAcademicYearLabel(SCHOOL_INFO.academicYear),
    ];
    const fromStudents = unitStudents
      .map((s) => (s.academicYear?.trim() ? normalizeAcademicYearLabel(s.academicYear) : ''))
      .filter((v): v is string => Boolean(v));
    return Array.from(new Set([...base, ...fromStudents])).sort();
  }, [unitStudents]);

  const archivedStudentsCount = useMemo(
    () => unitStudents.filter((s) => Boolean(s.archived)).length,
    [unitStudents]
  );

  useEffect(() => {
    if (!showMultiClassPicker) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        multiClassPickerRef.current &&
        !multiClassPickerRef.current.contains(event.target as Node)
      ) {
        setShowMultiClassPicker(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMultiClassPicker(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showMultiClassPicker]);

  const effectiveAdminSelectedClasses = useMemo<ClassGroup[]>(() => {
    if (adminSelectedClasses.length > 0) return adminSelectedClasses;
    if (adminClassFilter !== 'Semua') return [adminClassFilter];
    return [];
  }, [adminSelectedClasses, adminClassFilter]);

  const applyAdminClassSelections = (nextClasses: ClassGroup[]) => {
    const unique = Array.from(new Set(nextClasses));
    setAdminSelectedClasses(unique);
    setAdminClassFilter(unique.length === 1 ? unique[0] : 'Semua');
  };

  const toggleAdminClassSelection = (cg: ClassGroup) => {
    const current = effectiveAdminSelectedClasses;
    const exists = current.includes(cg);
    const next = exists ? current.filter((c) => c !== cg) : [...current, cg];
    applyAdminClassSelections(next);
  };

  // Base students matching archive, gender, mengaji level, academic year & search (before class filter)
  const adminStudentsBeforeClassFilter = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return unitStudents.filter((s) => {
      const isArchived = Boolean(s.archived);
      const matchArchive =
        adminArchiveFilter === 'semua'
          ? true
          : adminArchiveFilter === 'arsip'
            ? isArchived
            : !isArchived;
      const matchGender =
        adminGenderFilter === 'Semua' || s.gender === adminGenderFilter;
      const matchMengaji =
        adminMengajiFilter === 'Semua'
          ? true
          : adminMengajiFilter === 'Belum Diatur'
            ? !s.mengajiLevel
            : s.mengajiLevel === adminMengajiFilter;
      const effectiveYear = normalizeAcademicYearLabel(s.academicYear);
      const matchYear =
        adminYearFilter === 'Semua' ||
        effectiveYear === normalizeAcademicYearLabel(adminYearFilter);
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.includes(q) ||
        s.parentName.toLowerCase().includes(q);
      return matchArchive && matchGender && matchMengaji && matchYear && matchQuery;
    });
  }, [
    unitStudents,
    adminArchiveFilter,
    adminGenderFilter,
    adminMengajiFilter,
    adminYearFilter,
    adminSearch,
  ]);

  const adminClassCountMap = useMemo(() => {
    const map = new Map<ClassGroup, number>();
    for (const s of adminStudentsBeforeClassFilter) {
      map.set(s.classGroup, (map.get(s.classGroup) ?? 0) + 1);
    }
    return map;
  }, [adminStudentsBeforeClassFilter]);

  // Admin / Kepala TPA filtered students
  const adminStudents = useMemo(() => {
    if (effectiveAdminSelectedClasses.length === 0) {
      return adminStudentsBeforeClassFilter;
    }
    const selectedSet = new Set<ClassGroup>(effectiveAdminSelectedClasses);
    return adminStudentsBeforeClassFilter.filter((s) => selectedSet.has(s.classGroup));
  }, [adminStudentsBeforeClassFilter, effectiveAdminSelectedClasses]);

  const [adminStudentsVisibleCount, setAdminStudentsVisibleCount] = useState(60);
  useEffect(() => {
    setAdminStudentsVisibleCount(60);
  }, [
    adminSearch,
    adminArchiveFilter,
    adminGenderFilter,
    adminMengajiFilter,
    adminYearFilter,
    adminClassFilter,
    adminSelectedClasses,
    activeUnitFilter,
  ]);
  const visibleAdminStudents = useMemo(
    () => adminStudents.slice(0, adminStudentsVisibleCount),
    [adminStudents, adminStudentsVisibleCount]
  );

  const adminMaleCount = useMemo(
    () => adminStudents.filter((s) => s.gender === 'L').length,
    [adminStudents]
  );
  const adminFemaleCount = useMemo(
    () => adminStudents.filter((s) => s.gender === 'P').length,
    [adminStudents]
  );
  const adminIqroCount = useMemo(
    () => adminStudents.filter((s) => s.mengajiLevel === 'Iqro').length,
    [adminStudents]
  );
  const adminAlQuranCount = useMemo(
    () => adminStudents.filter((s) => s.mengajiLevel === "Al Qur'an").length,
    [adminStudents]
  );
  const adminUnsetMengajiCount = useMemo(
    () =>
      adminStudents.filter(
        (s) => resolveRecordUnit(s) === 'TPA' && !s.mengajiLevel
      ).length,
    [adminStudents]
  );

  const openMengajiModal = (presetIds?: string[]) => {
    const tpaPool = students.filter(
      (s) => resolveRecordUnit(s) === 'TPA' && !s.archived
    );
    const initialIds =
      presetIds && presetIds.length > 0
        ? presetIds.filter((id) => tpaPool.some((s) => s.id === id))
        : selectedStudentIds.filter((id) => tpaPool.some((s) => s.id === id));
    setMengajiModalTargetIds(initialIds);
    setMengajiModalClassFilter(
      adminClassFilter !== 'Semua' && isTPAClassGroup(adminClassFilter)
        ? adminClassFilter
        : 'Semua'
    );
    setMengajiModalOnlyUnset(initialIds.length === 0);
    setMengajiModalSearch('');
    setMengajiModalLevel('Iqro');
    setMengajiModalDetail('');
    setMengajiRecoveryNotice(null);
    setShowMengajiModal(true);
  };

  const handleRecoverLegacyMengaji = async () => {
    setMengajiRecovering(true);
    setMengajiRecoveryNotice(null);
    try {
      const res = await recoverLegacyTpaMengajiLevels(students);
      if (res.ok && res.updates.length > 0) {
        applyStudentsMengajiRecovery(res.updates);
        setMengajiRecoveryNotice({ tone: 'emerald', text: res.message });
      } else {
        setMengajiRecoveryNotice({
          tone: res.ok ? 'amber' : 'amber',
          text: res.message,
        });
      }
    } finally {
      setMengajiRecovering(false);
    }
  };

  const openTransferModal = (presetIds?: string[]) => {
    const activePool = unitStudents.filter((s) => !s.archived);
    const initialIds =
      presetIds && presetIds.length > 0
        ? presetIds
        : selectedStudentIds.length > 0
          ? selectedStudentIds
          : [];
    const firstStu = activePool.find((s) => initialIds.includes(s.id));
    const suggestedNext: Partial<Record<ClassGroup, ClassGroup>> = {
      PG: 'RA A1',
      'RA A1': 'RA B1',
      'RA A2': 'RA B2',
      'RA B1': 'RA B2',
      'RA B2': 'RA B1',
    };
    setTransferTargetIds(initialIds);
    setTransferSourceFilter(
      adminClassFilter !== 'Semua' ? adminClassFilter : 'Semua'
    );
    setTransferTargetClass(
      firstStu
        ? (suggestedNext[firstStu.classGroup] ??
          (isTPAClassGroup(firstStu.classGroup)
            ? getDefaultClassGroupForUnit('TPA')
            : 'RA B1'))
        : activeUnitFilter === 'TPA'
          ? getDefaultClassGroupForUnit('TPA')
          : 'RA B1'
    );
    setTransferUpdateYear(false);
    setTransferTargetYear('2027 / 2028');
    setShowTransferModal(true);
  };

  const openAcademicYearModal = (presetIds?: string[]) => {
    const initialIds =
      presetIds && presetIds.length > 0
        ? presetIds
        : selectedStudentIds.length > 0
          ? selectedStudentIds
          : unitStudents.filter((s) => !s.archived).map((s) => s.id);
    setYearModalTargetIds(initialIds);
    setYearModalSourceFilter(
      adminClassFilter !== 'Semua' ? adminClassFilter : 'Semua'
    );
    setYearModalValue(
      adminYearFilter !== 'Semua' ? adminYearFilter : SCHOOL_INFO.academicYear
    );
    setShowAcademicYearModal(true);
  };

  const openArchiveModal = (targetStudents: Student[], archiveAction: boolean) => {
    if (targetStudents.length === 0) return;
    setArchiveModalTarget({
      ids: targetStudents.map((s) => s.id),
      archived: archiveAction,
      names: targetStudents.map((s) => s.name),
    });
    setArchiveReasonInput(
      archiveAction ? 'Lulus ke SD/MI' : 'Dipulihkan kembali menjadi peserta didik aktif'
    );
  };

  const filteredBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return unitBills.filter((b) => {
      const stu = students.find((s) => s.id === b.studentId);
      const matchStatus = billStatusFilter === 'Semua' || b.status === billStatusFilter;
      const matchQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        (stu?.name.toLowerCase().includes(q) ?? false);
      return matchStatus && matchQuery;
    });
  }, [unitBills, students, billSearch, billStatusFilter]);

  const activeRoleMeta = ROLE_META.find((r) => r.id === yayasanRole) || ROLE_META[0];

  const normalizePersonName = (value?: string) =>
    (value || '').trim().toLowerCase().replace(/\s+/g, ' ');

  const resolveRoleIdentity = (
    roleId: YayasanRole
  ): { displayName: string; username: string } => {
    const defaultDemoPerson = ROLE_META.find((r) => r.id === roleId)?.person || '';

    // 1. If the currently signed-in user holds this exact role, use their live account / linked Teacher record
    if (currentSession && currentSession.role === roleId) {
      const sessionAcc =
        accounts.find((a) => a.id === currentSession.accountId) ||
        (currentSession.email
          ? accounts.find(
              (a) =>
                a.email.trim().toLowerCase() ===
                currentSession.email.trim().toLowerCase()
            )
          : undefined);
      const resolvedUsername =
        sessionAcc?.username?.trim() || currentSession.username?.trim() || '';
      const linkedTeacherId = currentSession.teacherId || sessionAcc?.teacherId;
      if (linkedTeacherId) {
        const linkedTeacher = teachers.find((t) => t.id === linkedTeacherId);
        if (linkedTeacher?.name?.trim()) {
          return { displayName: linkedTeacher.name.trim(), username: resolvedUsername };
        }
      }
      const resolvedName =
        sessionAcc?.fullName?.trim() ||
        currentSession.fullName?.trim() ||
        defaultDemoPerson;
      return { displayName: resolvedName, username: resolvedUsername };
    }

    // 2. Check active registered account(s) for this role and their linked Teacher record
    const activeRoleAccounts = accounts.filter((a) => a.role === roleId && a.active);
    const prioritizedAccounts = [
      ...activeRoleAccounts.filter(
        (a) => a.fullName.trim().length > 0 && a.fullName.trim() !== defaultDemoPerson
      ),
      ...activeRoleAccounts.filter(
        (a) => a.fullName.trim().length === 0 || a.fullName.trim() === defaultDemoPerson
      ),
    ];
    for (const acc of prioritizedAccounts) {
      if (acc.teacherId) {
        const linkedTeacher = teachers.find((t) => t.id === acc.teacherId);
        if (linkedTeacher?.name?.trim()) {
          return {
            displayName: linkedTeacher.name.trim(),
            username: acc.username.trim(),
          };
        }
      }
    }
    const realNamedAccount = activeRoleAccounts.find(
      (a) => a.fullName.trim().length > 0 && a.fullName.trim() !== defaultDemoPerson
    );
    if (realNamedAccount) {
      return {
        displayName: realNamedAccount.fullName.trim(),
        username: realNamedAccount.username.trim(),
      };
    }

    // 3. Match active staff/teacher record by exact classGroup or role title (consistent with findTeacherForRole)
    const matchedTeacher =
      teachers.find((t) => {
        if (t.status !== 'Aktif') return false;
        if (roleId === 'bendahara_ra') return t.classGroup === 'Bendahara RA';
        if (roleId === 'bendahara_tpa') return t.classGroup === 'Bendahara TPA';
        if (roleId === 'bendahara') return t.classGroup === 'Bendahara Yayasan';
        if (roleId === 'kepala_tpa') return t.classGroup === 'Kepala TPA';
        if (roleId === 'admin') return t.classGroup === 'Kepala RA' || t.classGroup === 'Admin';
        if (roleId === 'pembina') return t.classGroup === 'Pembina';
        return false;
      }) ||
      teachers.find((t) => {
        if (t.status !== 'Aktif') return false;
        if (roleId === 'bendahara_ra') return /bendahara\s*ra/i.test(t.role);
        if (roleId === 'bendahara_tpa') return /bendahara\s*tpa/i.test(t.role);
        if (roleId === 'bendahara') return /bendahara/i.test(t.role);
        if (roleId === 'kepala_tpa') return /kepala\s*tpa/i.test(t.role);
        if (roleId === 'admin') return /kepala\s*ra|kepala\s*sekolah|admin/i.test(t.role);
        if (roleId === 'pembina') return /pembina|yayasan/i.test(t.role);
        return false;
      });

    if (matchedTeacher?.name?.trim()) {
      const teacherNameNorm = normalizePersonName(matchedTeacher.name);
      const linkedAccount =
        activeRoleAccounts.find(
          (a) =>
            a.teacherId === matchedTeacher.id ||
            normalizePersonName(a.fullName) === teacherNameNorm
        ) ||
        accounts.find(
          (a) =>
            a.active &&
            (a.teacherId === matchedTeacher.id ||
              normalizePersonName(a.fullName) === teacherNameNorm)
        );
      return {
        displayName: matchedTeacher.name.trim(),
        username: linkedAccount?.username?.trim() || '',
      };
    }

    if (activeRoleAccounts[0]) {
      return {
        displayName: activeRoleAccounts[0].fullName.trim() || defaultDemoPerson,
        username: activeRoleAccounts[0].username.trim(),
      };
    }

    return { displayName: defaultDemoPerson, username: '' };
  };

  const getRoleDisplayName = (roleId: YayasanRole): string =>
    resolveRoleIdentity(roleId).displayName;

  const getRoleUsername = (roleId: YayasanRole): string =>
    resolveRoleIdentity(roleId).username;

  const findTeacherForRole = (roleId: YayasanRole): Teacher | undefined => {
    if (currentSession && currentSession.role === roleId) {
      if (currentSession.teacherId) {
        const bySessionTeacherId = teachers.find(
          (t) => t.id === currentSession.teacherId
        );
        if (bySessionTeacherId) return bySessionTeacherId;
      }

      const sessionAccount =
        accounts.find((a) => a.id === currentSession.accountId) ||
        (currentSession.email
          ? accounts.find(
              (a) =>
                a.email.trim().toLowerCase() ===
                currentSession.email.trim().toLowerCase()
            )
          : undefined);
      if (sessionAccount?.teacherId) {
        const byAccountTeacherId = teachers.find(
          (t) => t.id === sessionAccount.teacherId
        );
        if (byAccountTeacherId) return byAccountTeacherId;
      }

      const sessionNameNorm = normalizePersonName(currentSession.fullName);
      if (sessionNameNorm) {
        const bySessionName = teachers.find(
          (t) => normalizePersonName(t.name) === sessionNameNorm
        );
        if (bySessionName) return bySessionName;
      }
    }

    const defaultDemoPerson = ROLE_META.find((r) => r.id === roleId)?.person || '';
    const activeRoleAccounts = accounts.filter(
      (a) => a.role === roleId && a.active
    );
    const prioritizedRoleAccounts = [
      ...activeRoleAccounts.filter((a) => a.fullName.trim() !== defaultDemoPerson),
      ...activeRoleAccounts.filter((a) => a.fullName.trim() === defaultDemoPerson),
    ];
    for (const acc of prioritizedRoleAccounts) {
      if (acc.teacherId) {
        const linked = teachers.find((t) => t.id === acc.teacherId);
        if (linked) return linked;
      }
    }

    const displayNameNorm = normalizePersonName(getRoleDisplayName(roleId));
    if (displayNameNorm) {
      const byDisplayName = teachers.find(
        (t) => normalizePersonName(t.name) === displayNameNorm
      );
      if (byDisplayName) return byDisplayName;
    }

    if (roleId === 'admin') {
      return (
        teachers.find(
          (t) =>
            t.status === 'Aktif' &&
            (t.classGroup === 'Kepala RA' || t.classGroup === 'Admin')
        ) ||
        teachers.find(
          (t) => t.classGroup === 'Kepala RA' || t.classGroup === 'Admin'
        ) ||
        teachers.find(
          (t) =>
            t.status === 'Aktif' &&
            /kepala\s*ra|kepala\s*sekolah|admin/i.test(t.role)
        ) ||
        teachers.find((t) => /kepala\s*ra|kepala\s*sekolah|admin/i.test(t.role))
      );
    }

    if (roleId === 'kepala_tpa') {
      return (
        teachers.find(
          (t) => t.status === 'Aktif' && t.classGroup === 'Kepala TPA'
        ) ||
        teachers.find((t) => t.classGroup === 'Kepala TPA') ||
        teachers.find(
          (t) => t.status === 'Aktif' && /kepala\s*tpa/i.test(t.role)
        ) ||
        teachers.find((t) => /kepala\s*tpa/i.test(t.role))
      );
    }

    if (roleId === 'bendahara_ra') {
      return (
        teachers.find(
          (t) => t.status === 'Aktif' && t.classGroup === 'Bendahara RA'
        ) ||
        teachers.find((t) => t.classGroup === 'Bendahara RA') ||
        teachers.find(
          (t) => t.status === 'Aktif' && /bendahara\s*ra/i.test(t.role)
        ) ||
        teachers.find((t) => /bendahara\s*ra/i.test(t.role))
      );
    }

    if (roleId === 'bendahara_tpa') {
      return (
        teachers.find(
          (t) => t.status === 'Aktif' && t.classGroup === 'Bendahara TPA'
        ) ||
        teachers.find((t) => t.classGroup === 'Bendahara TPA') ||
        teachers.find(
          (t) => t.status === 'Aktif' && /bendahara\s*tpa/i.test(t.role)
        ) ||
        teachers.find((t) => /bendahara\s*tpa/i.test(t.role))
      );
    }

    if (roleId === 'bendahara') {
      return (
        teachers.find(
          (t) => t.status === 'Aktif' && t.classGroup === 'Bendahara Yayasan'
        ) ||
        teachers.find((t) => t.classGroup === 'Bendahara Yayasan') ||
        teachers.find(
          (t) =>
            t.status === 'Aktif' &&
            (t.classGroup === 'Bendahara RA' || t.classGroup === 'Bendahara TPA')
        ) ||
        teachers.find(
          (t) => t.status === 'Aktif' && /bendahara/i.test(t.role)
        ) ||
        teachers.find((t) => /bendahara/i.test(t.role))
      );
    }

    return (
      teachers.find((t) => t.status === 'Aktif' && t.classGroup === 'Pembina') ||
      teachers.find((t) => t.classGroup === 'Pembina') ||
      teachers.find(
        (t) => t.status === 'Aktif' && /pembina|yayasan/i.test(t.role)
      ) ||
      teachers.find((t) => /pembina|yayasan/i.test(t.role))
    );
  };

  const getRolePhotoUrl = (roleId: YayasanRole): string | undefined => {
    const matchedTeacher = findTeacherForRole(roleId);
    if (matchedTeacher?.photoUrl) {
      return matchedTeacher.photoUrl;
    }
    return managementPhotos?.[roleId];
  };

  const activeRoleTeacher = findTeacherForRole(yayasanRole);

  const openAdjustSavingsModal = (studentId?: string, type: SavingsType = 'Tabungan Harian') => {
    const raStudents = students.filter((s) => resolveRecordUnit(s) === 'RA');
    const targetStu =
      raStudents.find((s) => s.id === studentId) ||
      unitStudents.find((s) => resolveRecordUnit(s) === 'RA') ||
      raStudents[0];
    if (!targetStu) return;
    setAdjStudentId(targetStu.id);
    setAdjSavingsType(type);
    setAdjNewBalance(
      type === 'Tabungan Wajib'
        ? targetStu.mandatorySavingsBalance
        : targetStu.dailySavingsBalance
    );
    setAdjReason('Penyesuaian pembukuan / rekonsiliasi kas');
    setShowAdjustSavingsModal(true);
  };

  const derivePortalRoleFromClassGroup = (
    cls: Teacher['classGroup']
  ): Exclude<UserRole, 'wali'> => {
    if (cls === 'Pembina') return 'pembina';
    if (cls === 'Kepala TPA') return 'kepala_tpa';
    if (cls === 'Admin' || cls === 'Kepala RA') return 'admin';
    if (cls === 'Bendahara RA') return 'bendahara_ra';
    if (cls === 'Bendahara TPA') return 'bendahara_tpa';
    if (cls === 'Bendahara Yayasan') return 'bendahara';
    if (cls === 'Staf & Karyawan') return 'staf';
    return 'guru';
  };

  const PORTAL_ROLE_META: Record<
    Exclude<UserRole, 'wali'>,
    { label: string; cls: string }
  > = {
    pembina: {
      label: 'Pembina Yayasan',
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    admin: {
      label: 'Admin / Kepala RA',
      cls: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    kepala_tpa: {
      label: 'Kepala TPA',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    bendahara: {
      label: 'Bendahara Yayasan',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    bendahara_ra: {
      label: 'Bendahara RA',
      cls: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    bendahara_tpa: {
      label: 'Bendahara TPA',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    guru: {
      label: 'Guru RA / Ustadz TPA',
      cls: 'bg-teal-50 text-teal-700 border-teal-200',
    },
    staf: {
      label: 'Staf & Karyawan',
      cls: 'bg-slate-100 text-slate-800 border-slate-300',
    },
  };

  const findTeacherAccount = (teacher: Teacher) => {
    const byId = accounts.find(
      (a) => a.role !== 'wali' && a.teacherId === teacher.id
    );
    if (byId) return byId;
    const normTeacherEmail = typeof teacher.email === 'string' ? teacher.email.trim().toLowerCase() : '';
    if (normTeacherEmail && normTeacherEmail.includes('@')) {
      const byEmail = accounts.find(
        (a) =>
          a.role !== 'wali' &&
          (!a.teacherId || a.teacherId === teacher.id) &&
          a.email.trim().toLowerCase() === normTeacherEmail
      );
      if (byEmail) return byEmail;
    }
    const normName = teacher.name.trim().toLowerCase();
    const byName = accounts.find(
      (a) =>
        a.role !== 'wali' &&
        (!a.teacherId || a.teacherId === teacher.id) &&
        a.fullName.trim().toLowerCase() === normName
    );
    if (byName) return byName;
    if (teacher.classGroup === 'Kepala TPA') {
      return accounts.find((a) => a.role === 'kepala_tpa' && !a.teacherId);
    }
    if (teacher.classGroup === 'Kepala RA' || teacher.classGroup === 'Admin') {
      return accounts.find((a) => a.role === 'admin' && !a.teacherId);
    }
    if (teacher.classGroup === 'Pembina') {
      return accounts.find((a) => a.role === 'pembina' && !a.teacherId);
    }
    if (teacher.classGroup === 'Bendahara RA') {
      return accounts.find((a) => a.role === 'bendahara_ra' && !a.teacherId);
    }
    if (teacher.classGroup === 'Bendahara TPA') {
      return accounts.find((a) => a.role === 'bendahara_tpa' && !a.teacherId);
    }
    if (teacher.classGroup === 'Bendahara Yayasan') {
      return accounts.find((a) => a.role === 'bendahara' && !a.teacherId);
    }
    if (teacher.classGroup === 'Staf & Karyawan') {
      return accounts.find((a) => a.role === 'staf' && !a.teacherId);
    }
    return accounts.find(
      (a) =>
        a.role === 'guru' &&
        !a.teacherId &&
        a.classGroup === teacher.classGroup
    );
  };

  const resolveTeacherEmail = (
    teacher: Teacher,
    linkedAcc?: { email?: string }
  ): string => {
    const direct =
      typeof teacher.email === 'string' ? teacher.email.trim().toLowerCase() : '';
    if (direct && direct.includes('@') && !direct.endsWith('.local')) {
      return direct;
    }
    const accEmail =
      typeof linkedAcc?.email === 'string'
        ? linkedAcc.email.trim().toLowerCase()
        : '';
    if (accEmail && accEmail.includes('@') && !accEmail.endsWith('.local')) {
      return accEmail;
    }
    return direct || accEmail || '';
  };

  const waliAccountCount = useMemo(() => {
    const activeStudents = unitStudents.filter(
      (s) => !s.archived && s.status === 'Aktif'
    );
    const savedWali = accounts.filter((a) => a.role === 'wali');
    const seenPhones = new Set<string>();
    const seenStudentIds = new Set<string>();
    for (const acc of savedWali) {
      const p = normalizeWhatsAppPhone(acc.username);
      if (p.length >= 8) seenPhones.add(p);
      for (const sid of acc.studentIds || []) seenStudentIds.add(sid);
    }
    const extraFamilies = new Set<string>();
    for (const s of activeStudents) {
      const norm = normalizeWhatsAppPhone(s.parentPhone);
      if (norm.length < 8 && !s.parentName.trim()) continue;
      if (norm.length >= 8 && seenPhones.has(norm)) continue;
      if (seenStudentIds.has(s.id)) continue;
      extraFamilies.add(norm.length >= 8 ? norm : `std-${s.id}`);
    }
    return savedWali.length + extraFamilies.size;
  }, [accounts, unitStudents]);

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    return unitTeachers.filter((t) => {
      const assignedGroups = getTeacherClassGroups(t);
      if (
        teacherGroupFilter !== 'Semua' &&
        !assignedGroups.includes(teacherGroupFilter as Teacher['classGroup'])
      ) {
        return false;
      }
      if (!q) return true;
      const linked = findTeacherAccount(t);
      const resolvedEmail = resolveTeacherEmail(t, linked);
      return (
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        assignedGroups.some((g) => formatClassGroupLabel(g).toLowerCase().includes(q)) ||
        resolvedEmail.includes(q) ||
        (linked?.username || '').toLowerCase().includes(q)
      );
    });
  }, [unitTeachers, teacherSearch, teacherGroupFilter, accounts]);

  const openTeacherModal = (teacher?: Teacher) => {
    if (teacher) {
      const linked = findTeacherAccount(teacher);
      const resolvedUnit = resolveRecordUnit(teacher);
      setEditingTeacher(teacher);
      setTUnit(resolvedUnit);
      setTName(teacher.name);
      setTNip(teacher.nip);
      setTRole(teacher.role);
      const initialGroups = getTeacherClassGroups(teacher);
      setTClasses(initialGroups.length > 0 ? initialGroups : [teacher.classGroup]);
      setTPortalRole(
        linked && linked.role !== 'wali'
          ? linked.role
          : derivePortalRoleFromClassGroup(teacher.classGroup)
      );
      setTPhone(teacher.phone);
      setTPin('');
      setTEmail(resolveTeacherEmail(teacher, linked));
      setTPassword('');
      setTEdu(teacher.education);
      setTStatus(teacher.status);
      setTPhoto(teacher.photoUrl);
    } else {
      const defaultUnit: SchoolUnit =
        yayasanRole === 'kepala_tpa' || activeUnitFilter === 'TPA' ? 'TPA' : 'RA';
      setEditingTeacher(null);
      setTUnit(defaultUnit);
      setTName('');
      setTNip(`1990${Math.floor(100000 + Math.random() * 899999)}`);
      setTRole(
        defaultUnit === 'TPA'
          ? 'Ustadz / Ustadzah Pengajar Halaqoh TPA'
          : 'Wali Kelas Kelompok RA A1'
      );
      setTClasses([getDefaultClassGroupForUnit(defaultUnit)]);
      setTPortalRole('guru');
      setTPhone('0812-');
      setTPin(generateSecureRandomPin());
      setTEmail('');
      setTPassword('');
      setTEdu(defaultUnit === 'TPA' ? 'S1 PAI / Tahfidz' : 'S1 PAUD');
      setTStatus('Aktif');
      setTPhoto(undefined);
    }
    setShowTeacherModal(true);
  };

  const toggleTeacherClassSelection = (selectedClass: Teacher['classGroup']) => {
    setTClasses((prev) => {
      const exists = prev.includes(selectedClass);
      if (exists) {
        if (prev.length <= 1) return prev;
        const next = prev.filter((c) => c !== selectedClass);
        setTPortalRole(derivePortalRoleFromClassGroup(next[0]));
        return next;
      }
      const next = [...prev, selectedClass].slice(0, 24);
      setTPortalRole(derivePortalRoleFromClassGroup(selectedClass));
      if (
        isTPAClassGroup(selectedClass) ||
        selectedClass === 'Kepala TPA' ||
        selectedClass === 'Bendahara TPA'
      ) {
        setTUnit('TPA');
      } else if (
        selectedClass === 'Kepala RA' ||
        selectedClass === 'Bendahara RA' ||
        (RA_CLASS_GROUPS as readonly string[]).includes(selectedClass)
      ) {
        setTUnit('RA');
      }
      return next;
    });
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    const trimmedPwd = tPassword.trim();
    if (trimmedPwd.length > 0 && trimmedPwd.length < 6) {
      pushToast(
        'Password Terlalu Pendek',
        'Password cadangan minimal 6 karakter (atau kosongkan jika tidak ingin mengubah).',
        'amber'
      );
      return;
    }
    const cleanPin = tPin.replace(/\D/g, '');
    if (cleanPin.length > 0 && cleanPin.length !== 6) {
      pushToast(
        'PIN Login WA Tidak Valid',
        'PIN Login WhatsApp Guru/Ustadz harus tepat 6 digit angka.',
        'amber'
      );
      return;
    }
    if (cleanPin.length === 6 && isWeakPin(cleanPin)) {
      pushToast(
        'PIN Terlalu Mudah Ditebak',
        'Hindari PIN standar/berulang/berurutan. Klik tombol Acak untuk PIN 6 digit yang aman.',
        'amber'
      );
      return;
    }
    const normalizedClasses = Array.from(new Set(tClasses)).slice(0, 24);
    const primaryClass = normalizedClasses[0] || getDefaultClassGroupForUnit(tUnit);
    const initialNewPin = cleanPin.length === 6 ? cleanPin : generateSecureRandomPin();
    const payload = {
      name: tName.trim(),
      nip: tNip.trim(),
      role: tRole.trim(),
      unit: tUnit,
      classGroup: primaryClass,
      classGroups: normalizedClasses.length > 1 ? normalizedClasses : undefined,
      phone: tPhone.trim(),
      ...(editingTeacher
        ? cleanPin.length === 6
          ? { pin: cleanPin }
          : {}
        : { pin: initialNewPin }),
      education: tEdu.trim(),
      status: tStatus,
      photoUrl: tPhoto,
      email: tEmail.trim().toLowerCase(),
      portalRole: tPortalRole,
      password: trimmedPwd || undefined,
    };
    if (editingTeacher) {
      updateTeacher(editingTeacher.id, payload);
    } else {
      addTeacher({ ...payload, email: payload.email || undefined });
    }
    setShowTeacherModal(false);
    setEditingTeacher(null);
  };

  const handleResetTeacherPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTeacherAccTarget) return;
    if (teacherResetPwd.trim().length < 6) {
      setTeacherResetErr('Password baru minimal 6 karakter.');
      return;
    }
    const res = await resetAccountPassword(
      resetTeacherAccTarget.account.id,
      teacherResetPwd.trim()
    );
    if (!res.ok) {
      setTeacherResetErr(res.error || 'Gagal mereset password.');
      return;
    }
    setResetTeacherAccTarget(null);
    setTeacherResetPwd('');
    setTeacherResetErr('');
  };

  const handleResetTeacherPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPinTeacher) return;
    const digits = teacherNewPin.replace(/\D/g, '');
    if (digits.length > 0 && digits.length !== 6) {
      setTeacherPinErr('PIN baru wajib tepat 6 digit angka (atau klik Acak PIN).');
      return;
    }
    if (digits.length === 6 && isWeakPin(digits)) {
      setTeacherPinErr(
        'PIN terlalu mudah ditebak (hindari angka berulang/berurutan). Klik "Acak PIN" untuk PIN aman.'
      );
      return;
    }
    const res = await resetTeacherLoginPin(resetPinTeacher.id, digits || undefined);
    if (!res.ok) {
      setTeacherPinErr(res.error || 'Gagal memperbarui PIN.');
      return;
    }
    setIssuedTeacherOneTimePin(res.newPin || digits);
    setCopiedTeacherOneTimePin(false);
    setTeacherPinErr('');
  };

  const handleCreateBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billTitle.trim()) return;
    if (billAmount < 1000) {
      pushToast(
        'Nominal Tagihan Terlalu Kecil',
        'Masukkan nominal tagihan minimal Rp 1.000.',
        'amber'
      );
      return;
    }
    const count = createNewBill({
      targetGroup: billTarget,
      category: billCategory,
      title: billTitle.trim(),
      description: billDesc.trim(),
      month: billMonth,
      amount: billAmount,
      dueDate: billDue,
    });
    if (count > 0) {
      setShowNewBillModal(false);
    }
  };

  const handleAddCashEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashDesc.trim() || cashAmount < 1000) return;
    const enforcedUnit: SchoolUnit =
      yayasanRole === 'bendahara_ra'
        ? 'RA'
        : yayasanRole === 'bendahara_tpa'
          ? 'TPA'
          : cashCategory === 'Syahriah TPA'
            ? 'TPA'
            : cashUnit;
    addCashbookEntry({
      unit: enforcedUnit,
      category: cashCategory,
      type: cashType,
      description: cashDesc.trim(),
      amount: cashAmount,
      recordedBy: activeRoleMeta.person,
    });
    setCashDesc('');
    setShowNewCashModal(false);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStuName.trim() || !newStuParent.trim()) return;
    addStudent({
      unit: newStuUnit,
      name: newStuName.trim(),
      nickname: newStuNick.trim() || newStuName.trim().split(' ')[0],
      gender: newStuGender,
      classGroup: newStuClass,
      mengajiLevel:
        newStuUnit === 'TPA' && newStuMengajiLevel
          ? newStuMengajiLevel
          : undefined,
      mengajiDetail:
        newStuUnit === 'TPA' && newStuMengajiDetail.trim()
          ? newStuMengajiDetail.trim()
          : undefined,
      birthPlaceDate: newStuBirth,
      parentName: newStuParent.trim(),
      parentPhone: newStuPhone.trim() || '0812-0000-0000',
      address: newStuAddr.trim() || 'Depok, Jawa Barat',
      academicYear: newStuAcademicYear,
      photoUrl: newStuPhoto,
    });
    setNewStuName('');
    setNewStuNick('');
    setNewStuBirth('');
    setNewStuParent('');
    setNewStuPhone('');
    setNewStuAddr('');
    setNewStuMengajiLevel('Iqro');
    setNewStuMengajiDetail('');
    setNewStuAcademicYear(SCHOOL_INFO.academicYear);
    setNewStuPhoto(undefined);
    setShowAddStudentModal(false);
  };

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    const effectiveAnnUnit: UnitFilterMode =
      yayasanRole === 'kepala_tpa' && !canSwitchYayasanRole
        ? 'TPA'
        : yayasanRole === 'admin' && !canSwitchYayasanRole
          ? 'RA'
          : annUnit;
    if (editingAnnId) {
      updateAnnouncement(editingAnnId, {
        unit: effectiveAnnUnit,
        title: annTitle.trim(),
        content: annContent.trim(),
        target: annTarget,
      });
      setEditingAnnId(null);
    } else {
      addAnnouncement({
        unit: effectiveAnnUnit,
        title: annTitle.trim(),
        content: annContent.trim(),
        target: annTarget,
        author: activeRoleMeta.person,
      });
    }
    setAnnTitle('');
    setAnnContent('');
  };

  const handleStartEditAnnouncement = (ann: Announcement) => {
    setEditingAnnId(ann.id);
    setAnnTitle(ann.title);
    setAnnContent(ann.content);
    setAnnUnit(ann.unit || 'ALL');
    setAnnTarget(ann.target === 'Guru Kelas' ? 'Seluruh Guru' : ann.target);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'student') deleteStudent(deleteTarget.id);
    if (deleteTarget.kind === 'teacher') deleteTeacher(deleteTarget.id);
    if (deleteTarget.kind === 'bill') deleteBill(deleteTarget.id);
    if (deleteTarget.kind === 'receipt' && deleteTarget.receipt) {
      deleteReceipt(deleteTarget.receipt);
    }
    if (deleteTarget.kind === 'cashbook') deleteCashbookEntry(deleteTarget.id);
    if (deleteTarget.kind === 'savingsTx') deleteSavingsTransaction(deleteTarget.id);
    if (deleteTarget.kind === 'announcement') deleteAnnouncement(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleRequestDeleteBill = (bill: BillItem, studentName?: string) => {
    const stuName =
      studentName ||
      students.find((s) => s.id === bill.studentId)?.name ||
      'Santri';
    setDeleteTarget({
      kind: 'bill',
      id: bill.id,
      label: `${bill.title} (${formatRupiah(bill.amount)}) - ${stuName}`,
    });
  };

  const handleRequestDeleteReceipt = (receipt: DigitalReceipt) => {
    if (activeBendaharaReceipt?.receiptNo === receipt.receiptNo) {
      setActiveBendaharaReceipt(null);
    }
    setDeleteTarget({
      kind: 'receipt',
      id: receipt.receiptNo,
      label: `Kuitansi ${receipt.receiptNo} (${formatRupiah(receipt.totalAmount)}) - ${receipt.studentName}`,
      receipt,
    });
  };

  const unitTheme = getUnitTheme(activeUnitFilter);
  const isAdminOrKepalaRole = yayasanRole === 'admin' || yayasanRole === 'kepala_tpa';
  const isBendahara = isBendaharaRole(yayasanRole);
  const isModernDesktopShell = isAdminOrKepalaRole || isBendahara;
  const isMobileAdminRingkasan =
    activeTab === 'overview' && isAdminOrKepalaRole && adminSection === 'ringkasan';
  const isMobileBendaharaRingkasan =
    activeTab === 'overview' && isBendahara && bendaharaSection === 'ringkasan';
  const isMobileBankingHome = isMobileAdminRingkasan || isMobileBendaharaRingkasan;

  useEffect(() => {
    syncBrowserThemeColor(unitTheme.primaryHex);
  }, [unitTheme.primaryHex]);

  return (
    <div
      className={`min-h-screen text-[#1A2E23] mj-theme-scope flex flex-col md:flex-row ${
        isModernDesktopShell ? 'bg-[#F4F7FA]' : 'bg-[#F9F7F2]'
      }`}
    >
      {/* Desktop / Tablet Adaptive Foundation & Unit Sidebar */}
      <aside
        aria-hidden={!isSidebarOpen}
        className={`hidden md:flex md:w-60 lg:w-64 xl:w-[272px] md:flex-col md:fixed md:inset-y-0 z-30 overflow-hidden transition-all duration-200 ease-in-out ${
          isModernDesktopShell && activeUnitFilter !== 'TPA'
            ? 'bg-[#132E51]'
            : unitTheme.sidebarBg
        } ${
          isSidebarOpen
            ? 'md:translate-x-0'
            : 'md:-translate-x-full md:pointer-events-none'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`px-4 py-4 flex items-center gap-3 shrink-0 transition-colors duration-200 ${
            isModernDesktopShell && activeUnitFilter !== 'TPA'
              ? 'bg-[#132E51] bg-islamic-pattern-dark border-b border-white/10'
              : unitTheme.sidebarHeaderBg
          }`}
        >
          <SchoolEmblem
            className="w-10 h-10 shrink-0 ring-2 ring-[#D4AF37]/40 rounded-full bg-white"
            unit={activeUnitFilter}
            srcOverride={FOUNDATION_LOGO_SRC}
          />
          <div className="min-w-0 flex-1">
            {isModernDesktopShell ? (
              <>
                <div className="text-[10px] font-medium text-white/75 leading-tight truncate">
                  Yayasan
                </div>
                <div className="font-serif-brand text-[14px] font-bold tracking-wide text-white leading-tight truncate mt-0.5">
                  CENDEKIA NUSANTARA
                </div>
                <div className="text-[10px] text-white/65 leading-tight truncate mt-0.5">
                  {isBendahara
                    ? activeUnitFilter === 'RA'
                      ? 'Keuangan & Kas Unit RA'
                      : activeUnitFilter === 'TPA'
                        ? 'Keuangan & Kas Unit TPA'
                        : 'Sistem Keuangan & Kas Yayasan'
                    : activeUnitFilter === 'RA'
                      ? 'Unit RA · Manajemen Terpadu'
                      : activeUnitFilter === 'TPA'
                        ? 'Unit TPA · Manajemen Terpadu'
                        : 'Unit RA & TPA'}
                </div>
              </>
            ) : (
              <>
                <div className="font-serif-brand text-[14px] xl:text-[15px] font-bold tracking-tight text-white leading-tight whitespace-normal break-words">
                  Manajemen Yayasan
                </div>
                <div className="text-[11px] font-medium text-[#E8D59C] leading-snug whitespace-normal break-words text-balance mt-0.5">
                  {activeUnitFilter === 'RA'
                    ? 'Unit RA Cendekia Nusantara'
                    : activeUnitFilter === 'TPA'
                      ? 'Unit TPA Cendekia Nusantara'
                      : SCHOOL_INFO.foundation}
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            title="Tutup sidebar"
            aria-label="Tutup sidebar"
            className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white/75 hover:text-white flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Workspace Navigation + Role Switcher */}
        <nav
          aria-label="Menu Utama Yayasan"
          className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-3 bg-islamic-pattern-sidebar"
        >
          {/* Primary Menu */}
          <div className="space-y-1">
            {!isModernDesktopShell && (
              <div className="px-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E8D59C]/90">
                Menu Utama
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') {
                  setAdminSection('ringkasan');
                }
                if (isBendaharaRole(yayasanRole)) {
                  setBendaharaSection('ringkasan');
                }
                setActiveTab('overview');
              }}
              aria-current={
                activeTab === 'overview' &&
                (!(yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') ||
                  adminSection === 'ringkasan') &&
                (!isBendaharaRole(yayasanRole) || bendaharaSection === 'ringkasan')
                  ? 'page'
                  : undefined
              }
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                activeTab === 'overview' &&
                (!(yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') ||
                  adminSection === 'ringkasan') &&
                (!isBendaharaRole(yayasanRole) || bendaharaSection === 'ringkasan')
                  ? isModernDesktopShell
                    ? 'bg-white text-[#132E51] shadow-sm'
                    : unitTheme.sidebarNavActive
                  : unitTheme.sidebarNavIdle
              }`}
            >
              <LayoutDashboard
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'overview' &&
                  (!(yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') ||
                    adminSection === 'ringkasan') &&
                  (!isBendaharaRole(yayasanRole) || bendaharaSection === 'ringkasan')
                    ? isModernDesktopShell
                      ? 'text-[#132E51]'
                      : 'text-[#D96B27]'
                    : isModernDesktopShell
                      ? 'text-white/75'
                      : 'text-[#E8D59C]/80'
                }`}
              />
              <span className="truncate">
                {isAdminOrKepalaRole
                  ? 'Ringkasan Manajemen'
                  : isBendahara
                    ? 'Ringkasan Keuangan'
                    : 'Dashboard'}
              </span>
            </button>

            {false && (yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') && (
              <div className="ml-3 pl-2.5 border-l border-white/15 space-y-0.5 py-0.5">
                {(
                  [
                    {
                      id: 'monitoring',
                      label: 'Monitoring Kehadiran',
                      icon: CalendarDays,
                      count: `${monitoringAttendanceResult.attendanceRate}%`,
                    },
                    {
                      id: 'murid',
                      label: yayasanRole === 'kepala_tpa' ? 'Data Santri' : 'Data Siswa / Santri',
                      icon: GraduationCap,
                      count: String(unitStudents.filter((s) => !s.archived).length),
                    },
                    {
                      id: 'guru',
                      label: yayasanRole === 'kepala_tpa' ? 'Data Ustadz' : 'Data Guru & Ustadz',
                      icon: Users,
                      count: String(unitTeachers.length),
                    },
                    {
                      id: 'pengumuman',
                      label: 'Pengumuman',
                      icon: Megaphone,
                      count: String(activeUnitAnnouncements.length),
                    },
                    {
                      id: 'akun',
                      label: 'Akun Wali Murid',
                      icon: ShieldCheck,
                      count: String(waliAccountCount),
                    },
                  ] as const
                ).map((sub) => {
                  const SubIcon = sub.icon;
                  const isSubActive = activeTab === 'overview' && adminSection === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setAdminSection(sub.id);
                        setActiveTab('overview');
                      }}
                      aria-current={isSubActive ? 'page' : undefined}
                      className={`w-full min-h-[34px] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                        isSubActive
                          ? unitTheme.sidebarNavActive
                          : unitTheme.sidebarNavIdle
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <SubIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSubActive ? 'text-[#D96B27]' : 'text-[#E8D59C]/75'
                          }`}
                        />
                        <span className="truncate">{sub.label}</span>
                      </span>
                      <span
                        className={`text-[10px] font-bold font-mono-num tabular-nums shrink-0 ${
                          isSubActive ? 'text-[#112D57]/80' : 'text-[#E8D59C]/75'
                        }`}
                      >
                        {sub.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {isBendaharaRole(yayasanRole) && (
              <div className="space-y-0.5 pt-0.5">
                {(
                  [
                    {
                      id: 'spp',
                      label: 'Pemasukan & SPP',
                      icon: Receipt,
                      count: '',
                    },
                    {
                      id: 'syahriah_tpa',
                      label: 'Syahriah TPA',
                      icon: BookOpen,
                      count: '',
                    },
                    {
                      id: 'kegiatan',
                      label: 'Kegiatan',
                      icon: Calendar,
                      count: '',
                    },
                    {
                      id: 'ekskul',
                      label: 'Ekskul',
                      icon: Sparkles,
                      count: '',
                    },
                    {
                      id: 'tabungan',
                      label: 'Tabungan Santri',
                      icon: Coins,
                      count: pendingSavings.length > 0 ? String(pendingSavings.length) : '',
                    },
                    {
                      id: 'kas_tagihan',
                      label: 'Buku Kas & Bank',
                      icon: BookOpen,
                      count: '',
                    },
                    {
                      id: 'bukti_transfer',
                      label: 'Konfirmasi Pembayaran',
                      icon: FileImage,
                      count:
                        pendingTransferBatches.length +
                          pendingCashBatches.length +
                          (activeUnitFilter === 'TPA' ? 0 : pendingSavings.length) >
                        0
                          ? String(
                              pendingTransferBatches.length +
                                pendingCashBatches.length +
                                (activeUnitFilter === 'TPA' ? 0 : pendingSavings.length)
                            )
                          : '',
                    },
                    {
                      id: 'kuitansi',
                      label: 'Kuitansi',
                      icon: Receipt,
                      count: '',
                    },
                    {
                      id: 'ziswaf',
                      label: 'Infaq & ZISWAF',
                      icon: HeartHandshake,
                      count: '',
                    },
                    {
                      id: 'pengumuman',
                      label: 'Pengumuman',
                      icon: Megaphone,
                      count:
                        bendaharaUnreadAnnCount > 0
                          ? String(bendaharaUnreadAnnCount)
                          : '',
                    },
                  ] as const
                )
                  .filter((sub) => {
                    if (activeUnitFilter === 'RA' && sub.id === 'syahriah_tpa') return false;
                    if (
                      activeUnitFilter === 'TPA' &&
                      (sub.id === 'spp' || sub.id === 'ekskul' || sub.id === 'tabungan')
                    ) {
                      return false;
                    }
                    return true;
                  })
                  .map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeTab === 'overview' && bendaharaSection === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setBendaharaSection(sub.id);
                          setActiveTab('overview');
                        }}
                        aria-current={isSubActive ? 'page' : undefined}
                        className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                          isSubActive
                            ? 'bg-white text-[#132E51] font-semibold shadow-sm'
                            : 'text-white/85 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <SubIcon
                            className={`w-4 h-4 shrink-0 ${
                              isSubActive ? 'text-[#132E51]' : 'text-white/70'
                            }`}
                          />
                          <span className="truncate">{sub.label}</span>
                        </span>
                        {sub.count && (
                          <span
                            className={`min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center text-[10px] font-bold tabular-nums shrink-0 ${
                              isSubActive
                                ? 'bg-[#132E51] text-white'
                                : 'bg-white/15 text-white'
                            }`}
                          >
                            {sub.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('kalender')}
              aria-current={activeTab === 'kalender' ? 'page' : undefined}
              className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                activeTab === 'kalender'
                  ? unitTheme.sidebarNavActive
                  : unitTheme.sidebarNavIdle
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CalendarDays
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'kalender' ? 'text-[#D96B27]' : 'text-[#E8D59C]/80'
                  }`}
                />
                <span className="truncate">Kalender Akademik</span>
              </span>
              <span
                className={`text-[11px] font-bold font-mono-num tabular-nums shrink-0 ${
                  activeTab === 'kalender' ? 'text-[#C59B27]' : 'text-[#E8D59C]/80'
                }`}
              >
                {unitAcademicCalendar.length}
              </span>
            </button>

            {canAccessSuratResmi && (
              <button
                type="button"
                onClick={() => setActiveTab('surat')}
                aria-current={activeTab === 'surat' ? 'page' : undefined}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  activeTab === 'surat'
                    ? unitTheme.sidebarNavActive
                    : unitTheme.sidebarNavIdle
                }`}
              >
                <FolderArchive
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'surat' ? 'text-[#D96B27]' : 'text-[#E8D59C]/80'
                  }`}
                />
                <span className="truncate">Agenda Surat Resmi</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('notulen')}
              aria-current={activeTab === 'notulen' ? 'page' : undefined}
              className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                activeTab === 'notulen'
                  ? unitTheme.sidebarNavActive
                  : unitTheme.sidebarNavIdle
              }`}
            >
              <FileText
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'notulen' ? 'text-[#D96B27]' : 'text-[#E8D59C]/80'
                }`}
              />
              <span className="truncate">Notulen Rapat</span>
            </button>

            {canAccessPpdb && (
              <button
                type="button"
                onClick={() => setActiveTab('ppdb')}
                aria-current={activeTab === 'ppdb' ? 'page' : undefined}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  activeTab === 'ppdb'
                    ? unitTheme.sidebarNavActive
                    : unitTheme.sidebarNavIdle
                }`}
              >
                <UserPlus
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'ppdb' ? 'text-[#D96B27]' : 'text-[#E8D59C]/80'
                  }`}
                />
                <span className="truncate">Data PPDB</span>
              </button>
            )}

            {canAccessTeacherAttendanceRecap && (
              <button
                type="button"
                onClick={() => setActiveTab('presensi_guru')}
                aria-current={activeTab === 'presensi_guru' ? 'page' : undefined}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  activeTab === 'presensi_guru'
                    ? unitTheme.sidebarNavActive
                    : unitTheme.sidebarNavIdle
                }`}
              >
                <UserCheck
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'presensi_guru' ? 'text-[#D96B27]' : 'text-[#E8D59C]/80'
                  }`}
                />
                <span className="truncate">Rekap Presensi Pegawai</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('excel')}
              aria-current={activeTab === 'excel' ? 'page' : undefined}
              className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                activeTab === 'excel'
                  ? isModernDesktopShell
                    ? 'bg-white text-[#132E51] shadow-sm'
                    : unitTheme.sidebarNavActive
                  : unitTheme.sidebarNavIdle
              }`}
            >
              <FileSpreadsheet
                className={`w-4 h-4 shrink-0 ${
                  activeTab === 'excel'
                    ? isModernDesktopShell
                      ? 'text-[#132E51]'
                      : 'text-[#D96B27]'
                    : isModernDesktopShell
                      ? 'text-white/75'
                      : 'text-[#E8D59C]/80'
                }`}
              />
              <span className="truncate">
                {isBendahara ? 'Laporan Keuangan & Excel' : 'Laporan & Ekspor Excel'}
              </span>
            </button>

            {canAccessPengaturan && (
              <button
                type="button"
                onClick={() => setActiveTab('pengaturan')}
                aria-current={activeTab === 'pengaturan' ? 'page' : undefined}
                className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  activeTab === 'pengaturan'
                    ? isModernDesktopShell
                      ? 'bg-white text-[#132E51] shadow-sm'
                      : unitTheme.sidebarNavActive
                    : unitTheme.sidebarNavIdle
                }`}
              >
                <Settings
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'pengaturan'
                      ? isModernDesktopShell
                        ? 'text-[#132E51]'
                        : 'text-[#D96B27]'
                      : isModernDesktopShell
                        ? 'text-white/75'
                        : 'text-[#E8D59C]/80'
                  }`}
                />
                <span className="truncate">Pengaturan / Profil Yayasan</span>
              </button>
            )}
          </div>

          {/* Data & Layanan shortcut group for Admin (keeps all existing sections 1-click accessible) */}
          {isAdminOrKepalaRole && (
            <div className="pt-2.5 border-t border-white/10 space-y-0.5">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                Data &amp; Layanan
              </div>
              {(
                [
                  {
                    id: 'monitoring',
                    label: 'Kehadiran',
                    icon: CalendarDays,
                    count: `${monitoringAttendanceResult.attendanceRate}%`,
                  },
                  {
                    id: 'murid',
                    label: yayasanRole === 'kepala_tpa' ? 'Data Santri' : 'Data Siswa',
                    icon: GraduationCap,
                    count: String(unitStudents.filter((s) => !s.archived).length),
                  },
                  {
                    id: 'guru',
                    label: yayasanRole === 'kepala_tpa' ? 'Data Ustadz' : 'Data Guru',
                    icon: Users,
                    count: String(unitTeachers.length),
                  },
                  {
                    id: 'pengumuman',
                    label: 'Pengumuman',
                    icon: Megaphone,
                    count: String(activeUnitAnnouncements.length),
                  },
                  {
                    id: 'akun',
                    label: 'Akun Wali',
                    icon: ShieldCheck,
                    count: String(waliAccountCount),
                  },
                ] as const
              ).map((sub) => {
                const SubIcon = sub.icon;
                const isSubActive = activeTab === 'overview' && adminSection === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setAdminSection(sub.id);
                      setActiveTab('overview');
                    }}
                    aria-current={isSubActive ? 'page' : undefined}
                    className={`w-full min-h-[34px] px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                      isSubActive
                        ? 'bg-white text-[#132E51] font-semibold shadow-sm'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <SubIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSubActive ? 'text-[#132E51]' : 'text-white/65'
                        }`}
                      />
                      <span className="truncate">{sub.label}</span>
                    </span>
                    <span
                      className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                        isSubActive ? 'text-[#132E51]/70' : 'text-white/55'
                      }`}
                    >
                      {sub.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Account / Sub-role Switcher */}
          <div className="pt-3 border-t border-white/15 space-y-1.5">
            <div className="px-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#E8D59C]/90">
                {canSwitchYayasanRole ? 'Peran Manajemen' : 'Akun Aktif'}
              </span>
              {(() => {
                const activeRoleUsername = getRoleUsername(yayasanRole);
                if (activeRoleUsername) {
                  return (
                    <span
                      title={`@${activeRoleUsername}`}
                      className="text-[10px] font-mono-num text-white/70 truncate max-w-[115px]"
                    >
                      @{activeRoleUsername}
                    </span>
                  );
                }
                return (
                  <span
                    title="Peran ini belum memiliki akun login khusus di Manajemen Akun"
                    className="text-[10px] text-white/55 truncate max-w-[115px]"
                  >
                    Belum ada akun
                  </span>
                );
              })()}
            </div>
            <div className="space-y-1">
              {(canSwitchYayasanRole
                ? ROLE_META.filter((r) => r.id !== 'bendahara_tpa' && r.id !== 'bendahara_ra')
                : ROLE_META.filter((r) => r.id === yayasanRole)
              ).map((r) => {
                const Icon = r.icon;
                const active = yayasanRole === r.id;
                const isTpaRole = r.id === 'kepala_tpa' || r.id === 'bendahara_tpa';
                const countPendingForUnit = (uFilter: UnitFilterMode) => {
                  const scopedBills = bills.filter((b) => {
                    const stu = students.find((s) => s.id === b.studentId);
                    const recUnit = resolveRecordUnit({
                      unit: b.unit || stu?.unit,
                      classGroup: stu?.classGroup,
                      category: b.category,
                    });
                    return matchesUnitFilter(recUnit, uFilter);
                  });
                  const scopedTransferKeys = new Set(
                    scopedBills
                      .filter((b) => b.status === 'Menunggu Verifikasi Bendahara')
                      .map((b) => b.paymentBatchId || b.id)
                  );
                  const scopedCashKeys = new Set(
                    scopedBills
                      .filter((b) => b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)')
                      .map((b) => b.paymentBatchId || b.id)
                  );
                  const scopedPendingSav = savingsTx.filter((tx) => {
                    if (tx.validationStatus !== 'Menunggu Validasi') return false;
                    const stu = students.find((s) => s.id === tx.studentId);
                    const recUnit = stu ? resolveRecordUnit(stu) : resolveRecordUnit(tx);
                    return matchesUnitFilter(recUnit, uFilter);
                  });
                  return scopedTransferKeys.size + scopedCashKeys.size + scopedPendingSav.length;
                };
                const badge =
                  r.id === 'bendahara'
                    ? countPendingForUnit('ALL')
                    : r.id === 'bendahara_ra'
                      ? countPendingForUnit('RA')
                      : r.id === 'bendahara_tpa'
                        ? countPendingForUnit('TPA')
                        : 0;
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={!canSwitchYayasanRole}
                    onClick={() => {
                      if (!canSwitchYayasanRole) return;
                      setYayasanRole(r.id);
                      if (r.id === 'kepala_tpa' || r.id === 'bendahara_tpa') {
                        setSelectedUnitFilter('TPA');
                      } else if (r.id === 'admin' || r.id === 'bendahara_ra') {
                        setSelectedUnitFilter('RA');
                      } else {
                        setSelectedUnitFilter('ALL');
                      }
                      setActiveTab('overview');
                    }}
                    className={`w-full min-h-[42px] px-2.5 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                      active
                        ? 'bg-white/15 border border-[#D4AF37]/60 text-white shadow-xs'
                        : 'border border-transparent text-white/80 hover:bg-white/10 hover:text-white'
                    } ${!canSwitchYayasanRole ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <ProfileAvatar
                        src={getRolePhotoUrl(r.id)}
                        name={getRoleDisplayName(r.id)}
                        size="sm"
                        shape="rounded"
                        tone={active ? (isTpaRole ? 'emerald' : 'sky') : 'slate'}
                        fallbackIcon={<Icon className="w-3.5 h-3.5" />}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold leading-tight truncate text-white">
                          {r.title}
                        </div>
                        <div className="text-[11px] text-[#E8D59C]/90 leading-tight truncate mt-0.5">
                          {getRoleDisplayName(r.id)}
                        </div>
                      </div>
                    </div>
                    {badge > 0 && (
                      <span
                        title={`${badge} menunggu verifikasi`}
                        className="px-1.5 py-0.5 rounded-md bg-[#D96B27] text-white text-[10px] font-bold font-mono-num tabular-nums shrink-0"
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="px-3 py-3 border-t border-white/15 bg-black/15 bg-islamic-pattern-sidebar space-y-1.5 shrink-0">
          <PWAInstallTriggerButton onOpenModal={onOpenPWAModal} />
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/90 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-in-out ${
          isSidebarOpen ? 'md:pl-60 lg:pl-64 xl:pl-[272px]' : 'md:pl-0'
        }`}
      >
        {/* Top Bar with Adaptive Unit Accent Strip (Clean white top bar on desktop for Admin & Bendahara) */}
        <header
          className={`sticky top-0 z-20 pt-safe transition-colors duration-300 ${
            isMobileBankingHome ? 'hidden md:block ' : ''
          }${
            isModernDesktopShell
              ? `${
                  activeUnitFilter === 'TPA'
                    ? 'bg-[#0F766E]'
                    : activeUnitFilter === 'RA'
                      ? 'bg-[#1B3B6F]'
                      : 'bg-[#0B5E58]'
                } md:bg-white text-white md:text-[#0F2744] border-b border-[#C59B27]/45 md:border-slate-200/80 shadow-sm md:shadow-none`
              : unitTheme.headerBarBg
          }`}
        >
          {isModernDesktopShell && (
            <div
              aria-hidden="true"
              className={`md:hidden pointer-events-none absolute inset-0 ${unitTheme.headerBarBg}`}
            />
          )}
          <div
            className={`relative z-10 w-full h-0.5 transition-all duration-300 ${unitTheme.headerAccentStrip} ${
              isModernDesktopShell ? 'md:hidden' : ''
            }`}
          />
          <div
            className={`relative z-20 ${
              isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
            } mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  title="Buka sidebar"
                  aria-label="Buka sidebar"
                  className={`hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl border shrink-0 transition-colors ${
                    isModernDesktopShell
                      ? 'border-slate-200 bg-white hover:bg-slate-50 text-[#132E51]'
                      : 'border-white/25 bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <PanelLeftOpen className="w-[18px] h-[18px]" />
                </button>
              )}
              <div className="md:hidden shrink-0">
                <SchoolEmblem className="w-8 h-8" editable unit={activeUnitFilter} />
              </div>

              {/* Desktop Admin & Bendahara Global Search Bar */}
              {isModernDesktopShell ? (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (isBendahara) {
                        setBendaharaSection('kas_tagihan');
                        setActiveTab('overview');
                        return;
                      }
                      const q = adminSearch.trim().toLowerCase();
                      if (!q) {
                        setAdminSection('murid');
                        setActiveTab('overview');
                        return;
                      }
                      const matchTeacher = unitTeachers.some(
                        (t) =>
                          t.name.toLowerCase().includes(q) ||
                          (t.nip || '').toLowerCase().includes(q)
                      );
                      const matchStudent = unitStudents.some(
                        (s) =>
                          s.name.toLowerCase().includes(q) ||
                          (s.nis || '').toLowerCase().includes(q) ||
                          (s.parentName || '').toLowerCase().includes(q)
                      );
                      setAdminSection(matchTeacher && !matchStudent ? 'guru' : 'murid');
                      setActiveTab('overview');
                    }}
                    className="hidden md:flex items-center relative w-full max-w-sm lg:max-w-md"
                  >
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={isBendahara ? billSearch : adminSearch}
                      onChange={(e) =>
                        isBendahara
                          ? setBillSearch(e.target.value)
                          : setAdminSearch(e.target.value)
                      }
                      placeholder={
                        isBendahara
                          ? 'Cari transaksi, kuitansi, nama santri...'
                          : 'Cari siswa, guru, NIP, atau wali murid...'
                      }
                      aria-label={
                        isBendahara
                          ? 'Cari transaksi, kuitansi, nama santri'
                          : 'Cari siswa, guru, NIP, atau wali murid'
                      }
                      className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200/90 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0E93B8] focus:ring-2 focus:ring-[#0E93B8]/15 transition-all"
                    />
                  </form>
                  <div className="md:hidden min-w-0 flex-1">
                    <h1 className="font-serif-brand text-sm font-bold text-white leading-tight">
                      <span className="block text-[11px] font-semibold truncate text-[#F5E7B8]">
                        {activeRoleMeta.title}
                      </span>
                      <span className="block truncate text-white">
                        {getRoleDisplayName(yayasanRole)}
                      </span>
                    </h1>
                  </div>
                </>
              ) : (
                <div className="min-w-0 flex-1">
                  <h1 className="font-serif-brand text-sm sm:text-base font-bold text-white leading-tight">
                    <span className="block sm:inline text-[11px] sm:text-base font-semibold sm:font-bold truncate text-[#F5E7B8]">
                      {activeRoleMeta.title}
                    </span>
                    <span className="hidden sm:inline text-[#D4AF37]/80"> — </span>
                    <span className="block sm:inline truncate text-white">
                      {getRoleDisplayName(yayasanRole)}
                    </span>
                  </h1>
                  <p className="hidden sm:block text-xs text-white/80 whitespace-normal break-words leading-snug mt-0.5">
                    {activeRoleMeta.desc}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 sm:gap-2.5 shrink-0">
              {isModernDesktopShell ? (
                <>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
                    MODE DEMO
                  </span>
                  <div className="hidden md:block">
                    <LiveDateBadge variant="default" />
                  </div>
                  <div className="hidden md:block">
                    <NotificationBell variant="default" />
                  </div>
                  <div className="md:hidden">
                    <NotificationBell variant="onDark" />
                  </div>
                  <div className="hidden md:block h-6 w-px bg-slate-200" aria-hidden="true" />
                  <div className="flex items-center gap-2.5 shrink-0">
                    <ProfileAvatar
                      src={getRolePhotoUrl(yayasanRole)}
                      name={getRoleDisplayName(yayasanRole)}
                      size="md"
                      tone={activeUnitFilter === 'TPA' ? 'emerald' : 'sky'}
                      editable
                      ariaLabel={`Ubah foto profil ${activeRoleMeta.title}`}
                      onUpload={(photoUrl, sizeBytes) => {
                        if (activeRoleTeacher) {
                          updateTeacherPhoto(activeRoleTeacher.id, photoUrl, sizeBytes);
                        } else {
                          updateManagementPhoto(yayasanRole, photoUrl, sizeBytes);
                        }
                      }}
                      onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                    />
                    <div className="hidden lg:block leading-tight min-w-0 max-w-[210px]">
                      <div className="text-xs font-bold text-[#0F2744] truncate">
                        {getRoleDisplayName(yayasanRole)}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                        {activeRoleMeta.title}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="hidden md:block">
                    <LiveDateBadge variant="onDark" />
                  </div>
                  <div
                    className="hidden md:block h-5 w-px bg-white/20"
                    aria-hidden="true"
                  />
                  <NotificationBell variant="onDark" />
                  <div className="shrink-0">
                    <ProfileAvatar
                      src={getRolePhotoUrl(yayasanRole)}
                      name={getRoleDisplayName(yayasanRole)}
                      size="md"
                      tone={activeUnitFilter === 'TPA' ? 'emerald' : 'sky'}
                      editable
                      ariaLabel={`Ubah foto profil ${activeRoleMeta.title}`}
                      onUpload={(photoUrl, sizeBytes) => {
                        if (activeRoleTeacher) {
                          updateTeacherPhoto(activeRoleTeacher.id, photoUrl, sizeBytes);
                        } else {
                          updateManagementPhoto(yayasanRole, photoUrl, sizeBytes);
                        }
                      }}
                      onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                    />
                  </div>
                </>
              )}
              <div className="relative" ref={headerMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowHeaderMenu((prev) => !prev)}
                  aria-label="Buka menu tindakan"
                  aria-expanded={showHeaderMenu}
                  aria-haspopup="menu"
                  title="Menu lainnya"
                  className={`min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                    isModernDesktopShell
                      ? showHeaderMenu
                        ? 'bg-white/25 border-[#F5E7B8] text-white md:bg-slate-100 md:border-slate-300 md:text-[#0F2744]'
                        : 'bg-white/10 border-white/25 text-white md:bg-white md:border-slate-200 md:text-slate-600 md:hover:bg-slate-50 md:hover:text-[#0F2744]'
                      : showHeaderMenu
                        ? 'bg-white/25 border-[#F5E7B8] text-white'
                        : 'bg-white/10 border-white/25 hover:bg-white/20 hover:border-[#F5E7B8]/70 text-white'
                  }`}
                >
                    {showHeaderMenu ? (
                      <X className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                    ) : (
                      <Menu className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                    )}
                  </button>

                  {showHeaderMenu && (
                    <div
                      role="menu"
                      aria-label="Menu tindakan cepat"
                      className="absolute right-0 mt-2 w-[310px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white border border-slate-200/90 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.16),0_4px_12px_-2px_rgba(15,23,42,0.06)] overflow-hidden z-40"
                    >
                      <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100">
                        <p className="text-[13px] font-semibold text-slate-900 leading-snug truncate">
                          {currentSession?.fullName || activeRoleMeta.person}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 leading-snug truncate mt-0.5">
                          {activeRoleMeta.title}
                        </p>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setActiveTab(activeTab === 'excel' ? 'overview' : 'excel');
                          }}
                          className="w-full min-h-[44px] px-2.5 py-2 rounded-xl hover:bg-slate-50 active:bg-slate-100/80 flex items-center gap-3 text-left transition-colors group cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 group-hover:bg-teal-100/80 flex items-center justify-center shrink-0 transition-colors">
                            {activeTab === 'excel' ? (
                              <LayoutDashboard className="w-4 h-4" />
                            ) : (
                              <FileSpreadsheet className="w-4 h-4" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-slate-800 group-hover:text-slate-950 leading-tight truncate">
                              {activeTab === 'excel'
                                ? 'Kembali ke Dashboard'
                                : 'Laporan & Ekspor Excel'}
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                              {activeTab === 'excel'
                                ? 'Kembali ke ringkasan utama'
                                : 'Unduh rekap data (.xlsx)'}
                            </span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setWaInitialContactId(undefined);
                            setWaModalOpen(true);
                          }}
                          className="w-full min-h-[44px] px-2.5 py-2 rounded-xl hover:bg-slate-50 active:bg-slate-100/80 flex items-center gap-3 text-left transition-colors group cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100/80 flex items-center justify-center shrink-0 transition-colors">
                            <MessageCircle className="w-4 h-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-slate-800 group-hover:text-slate-950 leading-tight truncate">
                              {yayasanRole === 'bendahara_ra'
                                ? 'Kirim WhatsApp Wali RA'
                                : yayasanRole === 'bendahara_tpa'
                                  ? 'Kirim WhatsApp Wali TPA'
                                  : 'Kirim WhatsApp Wali'}
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                              {yayasanRole === 'bendahara_ra'
                                ? 'Khusus wali murid Unit RA'
                                : yayasanRole === 'bendahara_tpa'
                                  ? 'Khusus wali santri Unit TPA'
                                  : 'Kirim pesan cepat ke orang tua'}
                            </span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            onOpenUserGuide();
                          }}
                          className="w-full min-h-[44px] px-2.5 py-2 rounded-xl hover:bg-slate-50 active:bg-slate-100/80 flex items-center gap-3 text-left transition-colors group cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 group-hover:bg-sky-100/80 flex items-center justify-center shrink-0 transition-colors">
                            <BookOpen className="w-4 h-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-slate-800 group-hover:text-slate-950 leading-tight truncate">
                              Panduan Guru &amp; Wali
                            </span>
                            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                              Panduan lengkap &amp; unduh PDF
                            </span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </button>
                      </div>

                      <div className="p-1.5 border-t border-slate-100 space-y-1">
                        <div
                          onClick={() => setShowHeaderMenu(false)}
                          className="w-full"
                        >
                          <PWAInstallTriggerButton
                            menuItem
                            onOpenModal={onOpenPWAModal}
                          />
                        </div>
                        <PushNotificationBanner menuItem />
                      </div>

                      <div className="p-1.5 border-t border-slate-100">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setShowLogoutConfirm(true);
                          }}
                          className="w-full min-h-[42px] px-2.5 py-2 rounded-xl hover:bg-rose-50 active:bg-rose-100/70 text-rose-700 flex items-center gap-3 text-left transition-colors group cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 group-hover:bg-rose-100 flex items-center justify-center shrink-0 transition-colors">
                            <LogOut className="w-4 h-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium leading-tight truncate">
                              Keluar Akun
                            </span>
                            <span className="block text-[11px] text-rose-500/80 leading-tight mt-0.5 truncate">
                              Tutup sesi di perangkat ini
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
            </div>
          </div>

          {/* Mobile & Tablet Date Strip (Masehi + Hijriyah) */}
          <div className="xl:hidden md:hidden border-t border-white/15 bg-black/15">
            <div
              className={`${
                isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
              } mx-auto px-4 sm:px-6 py-1.5`}
            >
              <LiveDateBadge compact variant="onDark" />
            </div>
          </div>
        </header>

        <main
          className={`flex-1 ${
            isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
          } w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-28 md:pb-10`}
        >
          {activeTab === 'surat' ||
          activeTab === 'notulen' ||
          activeTab === 'ppdb' ||
          activeTab === 'presensi_guru' ||
          activeTab === 'pengaturan' ||
          (activeTab === 'overview' &&
            (yayasanRole === 'admin' || yayasanRole === 'kepala_tpa')) ||
          (activeTab === 'overview' && isBendahara && bendaharaSection === 'ringkasan') ? null : canFilterUnits ? (
            <div className="mb-4 flex items-center justify-end">
              <div
                role="tablist"
                aria-label="Filter Unit Pendidikan"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E6E1D6] shadow-xs"
              >
                {(
                  [
                    {
                      id: 'ALL' as UnitFilterMode,
                      label: 'Semua',
                      count: raActiveStudentCount + tpaActiveStudentCount,
                      activeCls: 'bg-[#112D57] text-white shadow-xs',
                    },
                    {
                      id: 'RA' as UnitFilterMode,
                      label: 'RA',
                      count: raActiveStudentCount,
                      activeCls: 'bg-[#1B3B6F] text-white shadow-xs',
                    },
                    {
                      id: 'TPA' as UnitFilterMode,
                      label: 'TPA',
                      count: tpaActiveStudentCount,
                      activeCls: 'bg-sky-700 text-white shadow-xs',
                    },
                  ] as const
                ).map((opt) => {
                  const active = activeUnitFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedUnitFilter(opt.id);
                        setAdminClassFilter('Semua');
                        setAdminSelectedClasses([]);
                        setAdminMengajiFilter('Semua');
                        setShowMultiClassPicker(false);
                      }}
                      className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                        active
                          ? opt.activeCls
                          : 'text-[#5A655E] hover:text-[#112D57] hover:bg-[#F9F7F2]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10px] font-bold leading-none tabular-nums ${
                          active
                            ? 'bg-white/20 text-[#F5E7B8]'
                            : 'bg-[#F9F7F2] text-slate-600 border border-[#E6E1D6]'
                        }`}
                      >
                        {opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              className={`${
                isMobileBendaharaRingkasan ? 'hidden md:flex ' : 'flex '
              }mb-5 rounded-2xl border px-4 py-3 items-center justify-between gap-2 text-xs font-semibold shadow-xs transition-colors ${unitTheme.heroBannerBg} border-[#C59B27]/35`}
            >
              <span className="text-white">
                Lingkup Aktif: {formatUnitLabel(activeUnitFilter)} — Data terpisah otomatis per unit
              </span>
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/15 border border-[#D4AF37]/50 text-[#F5E7B8] shrink-0">
                {activeUnitFilter === 'TPA' ? 'Unit TPA' : 'Unit RA'}
              </span>
            </div>
          )}

          <Suspense
            fallback={
              <div className="rounded-2xl bg-white border border-[#E6E1D6] p-8 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="w-6 h-6 text-[#0B5E58] animate-spin" />
                <div className="text-sm font-semibold text-[#0B5E58]">
                  Memuat modul...
                </div>
              </div>
            }
          >
          {activeTab === 'excel' ? (
            <ExcelReportCenter unitFilter={activeUnitFilter} />
          ) : activeTab === 'surat' && canAccessSuratResmi ? (
            <AgendaSuratResmiPanel activeRole={yayasanRole} unitScope={activeUnitFilter} />
          ) : activeTab === 'notulen' ? (
            <NotulenRapatPanel
              viewerRole={yayasanRole}
              viewerUnit={activeUnitFilter}
            />
          ) : activeTab === 'ppdb' && canAccessPpdb ? (
            <PpdbAdminPanel activeRole={yayasanRole} unitFilter={activeUnitFilter} />
          ) : activeTab === 'presensi_guru' && canAccessTeacherAttendanceRecap ? (
            <TeacherAttendanceRecapPanel
              activeRole={yayasanRole}
              initialUnitFilter={activeUnitFilter}
            />
          ) : activeTab === 'pengaturan' && canAccessPengaturan ? (
            <div className="space-y-6">
              <section className="rounded-2xl bg-gradient-to-br from-[#0B5E58] via-[#0F766E] to-[#084743] bg-islamic-pattern-dark border border-[#C59B27]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white shadow-sm">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white/15 border border-[#D4AF37]/40 text-[#F5E7B8] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-serif-brand text-lg sm:text-xl font-bold text-white">
                      Pengaturan &amp; Profil {SCHOOL_INFO.name}
                    </h2>
                    <p className="text-xs text-[#E0F2F0] mt-0.5 leading-relaxed">
                      {SCHOOL_INFO.address} · Unit Layanan RA &amp; TPA Cendekia Nusantara
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-white/15 border border-[#D4AF37]/50 text-[#F5E7B8] text-xs font-semibold shrink-0">
                  Terhubung Supabase
                </span>
              </section>
              <SupabaseFullMigrationCard />
              <SocialMediaAdminSettingsCard />
              <PpdbBannerAdminCard />
              {onOpenPromo && (
                <section className="rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#F4EFE0] border border-[#DFD2AE] text-[#0B5E58] flex items-center justify-center shrink-0">
                      <Video className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#1A2E23]">
                        Animasi Video Promo Aplikasi (/promo)
                      </h3>
                      <p className="text-xs text-[#5A655E] mt-0.5 leading-relaxed">
                        Putar dan unduh otomatis video promo vertikal 9:16 (1080×1920, durasi 60 detik) untuk Versi Wali Murid dan Versi Guru langsung di browser tanpa memakai kuota penyimpanan cloud.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPromo}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-xs transition-colors"
                  >
                    <Video className="w-4 h-4 shrink-0" />
                    <span>Buka Halaman /promo</span>
                  </button>
                </section>
              )}
            </div>
          ) : activeTab === 'kalender' ? (
            <AcademicCalendarPanel
              canManage={
                yayasanRole === 'admin' ||
                yayasanRole === 'kepala_tpa' ||
                yayasanRole === 'pembina'
              }
              viewerRole={yayasanRole}
              unitFilter={activeUnitFilter}
            />
          ) : (
            <>
              {/* VIEW 1: PEMBINA YAYASAN */}
              {yayasanRole === 'pembina' && (
                <div className="space-y-6">
                  {/* Hak Akses Manajemen & Perubahan Data Pembina Yayasan */}
                  <div className="rounded-2xl bg-white border border-[#E6E1D6] p-4 sm:p-5 space-y-3.5 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${unitTheme.softIconBg}`}
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm sm:text-base font-bold text-[#1A2E23]">
                          Otoritas Penuh Manajemen Yayasan
                        </h2>
                        <p className="text-xs text-[#5A655E] mt-0.5 leading-relaxed">
                          Pembina Yayasan, Bendahara, &amp; Admin berwenang penuh mengedit, memperbarui, dan mengelola data santri, tagihan, saldo tabungan, serta Buku Kas Umum.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EFECE3]">
                      <button
                        type="button"
                        onClick={() => {
                          setWaInitialContactId(undefined);
                          setWaModalOpen(true);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Kirim WA Wali</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAdjustSavingsModal()}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] hover:bg-[#F2EDE2] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Coins className={`w-3.5 h-3.5 shrink-0 ${unitTheme.accentText}`} />
                        <span>Koreksi Tabungan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setYayasanRole('bendahara');
                          setBendaharaSection('kas_tagihan');
                          setActiveTab('overview');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] hover:bg-[#F2EDE2] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" />
                        <span>Edit Keuangan &amp; Tagihan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setYayasanRole('admin');
                          setAdminSection('akun');
                          setActiveTab('overview');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] hover:bg-[#F2EDE2] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#0B5E58]" />
                        <span>Akun &amp; Migrasi Unit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setYayasanRole(activeUnitFilter === 'TPA' ? 'kepala_tpa' : 'admin');
                          setAdminSection('murid');
                          setActiveTab('overview');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-[#D96B27]/20 transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit Data Santri &amp; Guru</span>
                      </button>
                    </div>
                  </div>

                  {/* Dashboard Monitoring & Analisis Keuangan (Harian / Bulanan / Custom) */}
                  <FinancialAnalyticsPanel
                    cashbook={unitCashbook}
                    students={unitStudents}
                    bills={unitBills}
                    savingsTx={unitSavingsTx}
                    roleLabel={`Pembina Yayasan · ${formatUnitLabel(activeUnitFilter)}`}
                    unitFilter={activeUnitFilter}
                    onMarkPaidCash={(billIds) =>
                      payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                    }
                    onVerifyBill={(billId) => verifyPendingBill(billId)}
                  />

                  {/* Attendance Statistics across RA & TPA Groups (Harian / Bulanan / Custom) */}
                  <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            Statistik Kehadiran ({formatUnitLabel(activeUnitFilter)})
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-semibold">
                            {monitoringAttendanceResult.caption}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {monitoringAttendanceResult.subtitle}
                        </p>
                      </div>

                      {/* Period Mode Selector: Harian / Bulanan / Custom */}
                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start lg:self-auto shrink-0">
                        {(
                          [
                            { id: 'harian', label: 'Harian', icon: Calendar },
                            { id: 'bulanan', label: 'Bulanan', icon: CalendarDays },
                            { id: 'custom', label: 'Custom', icon: CalendarRange },
                          ] as const
                        ).map((tab) => {
                          const Icon = tab.icon;
                          const active = attendancePeriodMode === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setAttendancePeriodMode(tab.id)}
                              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                                active
                                  ? 'bg-white text-sky-700 shadow-sm'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Compact Cloud Sync Badge (Sky/Navy Blue) */}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void refreshAttendanceFromSupabase()}
                        disabled={attendanceSyncStatus.isRefreshing}
                        title={
                          attendanceSyncStatus.supabaseSynced
                            ? `Tabel: ${attendanceSyncStatus.activeTable} — Klik untuk muat ulang`
                            : attendanceSyncStatus.message
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors disabled:opacity-60 ${
                          attendanceSyncStatus.isRefreshing
                            ? 'bg-slate-50 border-slate-200 text-slate-600'
                            : attendanceSyncStatus.supabaseSynced
                              ? 'bg-sky-50 border-sky-200 text-[#112D57] hover:bg-sky-100'
                              : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {attendanceSyncStatus.isRefreshing ? (
                          <Loader2 className="w-3 h-3 animate-spin text-sky-700 shrink-0" />
                        ) : attendanceSyncStatus.supabaseSynced ? (
                          <Cloud className="w-3 h-3 text-sky-600 shrink-0" />
                        ) : (
                          <CloudOff className="w-3 h-3 text-amber-600 shrink-0" />
                        )}
                        <span className="tabular-nums">
                          {attendanceSyncStatus.isRefreshing
                            ? 'Memperbarui...'
                            : attendanceSyncStatus.supabaseSynced
                              ? attendanceSyncedTimeWib
                                ? `Diperbarui ${attendanceSyncedTimeWib}`
                                : 'Tersinkron'
                              : attendanceSyncStatus.hasPendingLocal
                                ? 'Menunggu Sinkron'
                                : 'Mode Lokal'}
                        </span>
                        <RefreshCw
                          className={`w-3 h-3 text-sky-700 ${attendanceSyncStatus.isRefreshing ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>

                    {/* Dynamic Sub-Controls per Mode */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {attendancePeriodMode === 'harian' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-medium text-slate-600">
                            Pilih Tanggal:
                          </label>
                          <input
                            type="date"
                            value={attendanceDayFilter}
                            onChange={(e) => setAttendanceDayFilter(e.target.value)}
                            className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          {attendanceDayFilter !== liveTodayIso && (
                            <button
                              type="button"
                              onClick={() => setAttendanceDayFilter(liveTodayIso)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold transition-colors"
                            >
                              Hari Ini
                            </button>
                          )}
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => shiftAttendanceWeek(-1)}
                              aria-label="Pekan sebelumnya"
                              className="min-h-[32px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            {attendanceWeekdays.map((day) => {
                              const active = day.date === attendanceDayFilter;
                              const isToday = day.date === liveTodayIso;
                              return (
                                <button
                                  key={day.date}
                                  type="button"
                                  onClick={() => setAttendanceDayFilter(day.date)}
                                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors tabular-nums ${
                                    active
                                      ? 'bg-sky-500 border-sky-500 text-white shadow-sm'
                                      : isToday
                                        ? 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
                                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {day.label}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => shiftAttendanceWeek(1)}
                              aria-label="Pekan berikutnya"
                              className="min-h-[32px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {attendancePeriodMode === 'bulanan' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-medium text-slate-600">
                            Periode Bulan:
                          </label>
                          <select
                            value={attendanceMonth}
                            onChange={(e) => setAttendanceMonth(e.target.value)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                          >
                            {attendanceMonthOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {attendancePeriodMode === 'custom' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-xs font-medium text-slate-600">Dari:</label>
                          <input
                            type="date"
                            value={attendanceCustomStart}
                            onChange={(e) => setAttendanceCustomStart(e.target.value)}
                            className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          <label className="text-xs font-medium text-slate-600">Sampai:</label>
                          <input
                            type="date"
                            value={attendanceCustomEnd}
                            onChange={(e) => setAttendanceCustomEnd(e.target.value)}
                            className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setAttendanceCustomStart(currentWeekdays[0].date);
                                setAttendanceCustomEnd(currentWeekdays[4].date);
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-[11px] font-medium"
                            >
                              Pekan Ini (Sen–Jum)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAttendanceCustomStart(`${currentMonthIso}-01`);
                                setAttendanceCustomEnd(liveTodayIso);
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-[11px] font-medium"
                            >
                              Awal Bulan – Hari Ini
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {monitoringAttendanceResult.schoolDayCount} hari sekolah efektif ·{' '}
                        <span className="text-teal-700 font-semibold">
                          Kehadiran {monitoringAttendanceResult.attendanceRate}%
                        </span>
                      </div>
                    </div>

                    <AttendanceAnalysisDetails
                      result={monitoringAttendanceResult}
                      attendanceDayFilter={attendanceDayFilter}
                      selectedDayName={selectedAttendanceDayMeta.dayName}
                      lastSchoolDayIso={lastSchoolDayIso}
                      currentMonthRawLabel={attendanceMonthOptions[0]?.rawLabel || 'Bulan Ini'}
                      onJumpToDay={(iso) => {
                        setAttendanceDayFilter(iso);
                        setAttendancePeriodMode('harian');
                      }}
                      onSwitchToCurrentMonth={() => {
                        setAttendanceMonth(currentMonthIso);
                        setAttendancePeriodMode('bulanan');
                      }}
                      compactHeader
                      unitFilter={activeUnitFilter}
                    />
                  </div>
                </div>
              )}

              {/* VIEW 2: BENDAHARA (YAYASAN / RA / TPA) */}
              {isBendaharaRole(yayasanRole) && (
                <div className="space-y-5">
                  {/* Action Header */}
                  {bendaharaSection === 'ringkasan' ? (
                    <div className="hidden md:flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-xl lg:text-2xl font-bold text-[#0F2744] tracking-tight truncate">
                          {yayasanRole === 'bendahara_ra'
                            ? 'Keuangan Unit RA'
                            : yayasanRole === 'bendahara_tpa'
                              ? 'Keuangan Unit TPA'
                              : 'Ringkasan Keuangan Yayasan'}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          Monitoring Kas, SPP, Tabungan &amp; Biaya Operasional · {SCHOOL_INFO.academicYear}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canFilterUnits && (
                          <div
                            role="tablist"
                            aria-label="Filter Unit Pendidikan"
                            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-white border border-slate-200/90 shadow-xs"
                          >
                            {(
                              [
                                {
                                  id: 'ALL' as UnitFilterMode,
                                  label: 'Semua Unit',
                                  count: raActiveStudentCount + tpaActiveStudentCount,
                                },
                                {
                                  id: 'RA' as UnitFilterMode,
                                  label: 'Unit RA',
                                  count: raActiveStudentCount,
                                },
                                {
                                  id: 'TPA' as UnitFilterMode,
                                  label: 'Unit TPA',
                                  count: tpaActiveStudentCount,
                                },
                              ] as const
                            ).map((opt) => {
                              const active = activeUnitFilter === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => {
                                    setSelectedUnitFilter(opt.id);
                                    setAdminClassFilter('Semua');
                                    setAdminSelectedClasses([]);
                                    setAdminMengajiFilter('Semua');
                                    setShowMultiClassPicker(false);
                                  }}
                                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                                    active
                                      ? 'bg-[#132E51] text-white shadow-xs'
                                      : 'text-slate-600 hover:text-[#132E51] hover:bg-slate-50'
                                  }`}
                                >
                                  <span>{opt.label}</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none tabular-nums ${
                                      active
                                        ? 'bg-white/20 text-white'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {opt.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            const targetCashUnit: SchoolUnit =
                              yayasanRole === 'bendahara_ra'
                                ? 'RA'
                                : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
                                  ? 'TPA'
                                  : 'RA';
                            setCashUnit(targetCashUnit);
                            setCashType('Masuk');
                            if (targetCashUnit === 'RA' && cashCategory === 'Syahriah TPA') {
                              setCashCategory('Operasional');
                            } else if (
                              targetCashUnit === 'TPA' &&
                              (cashCategory === 'SPP' ||
                                cashCategory === 'Uang Ekskul' ||
                                cashCategory === 'Tabungan Wajib' ||
                                cashCategory === 'Tabungan Harian')
                            ) {
                              setCashCategory('Syahriah TPA');
                            }
                            setShowNewCashModal(true);
                          }}
                          className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#0F2744] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5 text-slate-600" />
                          <span>Catat Pemasukan</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const targetCashUnit: SchoolUnit =
                              yayasanRole === 'bendahara_ra'
                                ? 'RA'
                                : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
                                  ? 'TPA'
                                  : 'RA';
                            setCashUnit(targetCashUnit);
                            setCashType('Keluar');
                            setCashCategory('Operasional');
                            setShowNewCashModal(true);
                          }}
                          className="h-9 px-3.5 rounded-xl bg-[#E06D1F] hover:bg-[#C65B15] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Catat Pengeluaran</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab('excel')}
                          className="h-9 px-3.5 rounded-xl bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>Laporan Excel/PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setQrScannerState({
                              open: true,
                              tab: 'keuangan',
                            })
                          }
                          title="Scan QR Kartu"
                          aria-label="Scan QR Kartu"
                          className="h-9 w-9 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#132E51] inline-flex items-center justify-center transition-colors shadow-xs"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-serif-brand text-xl sm:text-2xl font-bold text-[#1A2E23] tracking-tight">
                          {bendaharaSection === 'pengumuman'
                            ? 'Pengumuman'
                            : yayasanRole === 'bendahara_ra'
                              ? 'Keuangan RA'
                              : yayasanRole === 'bendahara_tpa'
                                ? 'Keuangan TPA'
                                : 'Keuangan'}
                        </h2>
                        <p className="text-xs text-[#5A655E] mt-0.5">
                          {formatUnitLabel(activeUnitFilter)} · {SCHOOL_INFO.academicYear}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setWaInitialContactId(undefined);
                            setWaModalOpen(true);
                          }}
                          title="Kirim pesan WhatsApp ke wali"
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#0F766E] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const targetCashUnit: SchoolUnit =
                              yayasanRole === 'bendahara_ra'
                                ? 'RA'
                                : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
                                  ? 'TPA'
                                  : 'RA';
                            setCashUnit(targetCashUnit);
                            if (targetCashUnit === 'RA' && cashCategory === 'Syahriah TPA') {
                              setCashCategory('Operasional');
                            } else if (
                              targetCashUnit === 'TPA' &&
                              (cashCategory === 'SPP' ||
                                cashCategory === 'Uang Ekskul' ||
                                cashCategory === 'Tabungan Wajib' ||
                                cashCategory === 'Tabungan Harian')
                            ) {
                              setCashCategory('Syahriah TPA');
                            }
                            setShowNewCashModal(true);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Plus className={`w-3.5 h-3.5 ${unitTheme.accentText}`} />
                          <span>Kas</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQrScannerState({
                              open: true,
                              tab:
                                bendaharaSection === 'tabungan' && activeUnitFilter !== 'TPA'
                                  ? 'tabungan'
                                  : 'keuangan',
                            })
                          }
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            activeUnitFilter === 'RA'
                              ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                              : activeUnitFilter === 'TPA'
                                ? 'bg-[#0F766E] hover:bg-[#0D655F]'
                                : 'bg-[#0F766E] hover:bg-[#0D655F]'
                          }`}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Scan QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const defaultCat: BillCategory =
                              yayasanRole === 'bendahara_ra'
                                ? bendaharaSection === 'ekskul'
                                  ? 'Uang Ekskul'
                                  : bendaharaSection === 'kegiatan'
                                    ? 'Uang Kegiatan'
                                    : bendaharaSection === 'tabungan'
                                      ? 'Tabungan Wajib'
                                      : 'SPP'
                                : yayasanRole === 'bendahara_tpa'
                                  ? bendaharaSection === 'kegiatan'
                                    ? 'Uang Kegiatan'
                                    : 'Syahriah TPA'
                                  : bendaharaSection === 'syahriah_tpa'
                                    ? 'Syahriah TPA'
                                    : bendaharaSection === 'ekskul'
                                      ? 'Uang Ekskul'
                                      : bendaharaSection === 'kegiatan'
                                        ? 'Uang Kegiatan'
                                        : bendaharaSection === 'tabungan'
                                          ? 'Tabungan Wajib'
                                          : activeUnitFilter === 'TPA'
                                            ? 'Syahriah TPA'
                                            : 'SPP';
                            openCreateBillForCategory(defaultCat);
                          }}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Tagihan</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SECTION 1: RINGKASAN & ANTREAN VERIFIKASI */}
                  {bendaharaSection === 'ringkasan' && (
                    <>
                      {/* Mobile m-banking layout for Bendahara */}
                      <MobileBendaharaBankingHome
                        role={yayasanRole}
                        displayName={getRoleDisplayName(yayasanRole)}
                        roleTitle={activeRoleMeta.title}
                        profilePhotoUrl={getRolePhotoUrl(yayasanRole)}
                        onUploadPhoto={(photoUrl, sizeBytes) => {
                          if (activeRoleTeacher) {
                            updateTeacherPhoto(activeRoleTeacher.id, photoUrl, sizeBytes);
                          } else {
                            updateManagementPhoto(yayasanRole, photoUrl, sizeBytes);
                          }
                        }}
                        onUploadPhotoError={(msg) =>
                          pushToast('Gagal Mengunggah Foto', msg, 'amber')
                        }
                        schoolName={SCHOOL_INFO.name}
                        academicYear={SCHOOL_INFO.academicYear}
                        unitFilter={activeUnitFilter}
                        canFilterUnits={canFilterUnits}
                        raCount={raActiveStudentCount}
                        tpaCount={tpaActiveStudentCount}
                        onChangeUnitFilter={(opt) => {
                          setSelectedUnitFilter(opt);
                          setAdminClassFilter('Semua');
                          setAdminSelectedClasses([]);
                          setAdminMengajiFilter('Semua');
                          setShowMultiClassPicker(false);
                        }}
                        students={unitStudents}
                        cashbook={unitCashbook}
                        bills={unitBills}
                        receipts={unitReceipts}
                        pendingTransferBatches={pendingTransferBatches}
                        pendingCashBatches={pendingCashBatches}
                        pendingSavings={pendingSavings}
                        unpaidBillsCount={unpaidBillsOverview.items.length}
                        unpaidBillsTotal={unpaidBillsOverview.total}
                        transferProofCount={transferProofCount}
                        onNavigateSection={(section) => setBendaharaSection(section)}
                        onSearchSubmit={() => setBendaharaSection('kas_tagihan')}
                        onOpenNewBill={() => {
                          const defaultCat: BillCategory =
                            yayasanRole === 'bendahara_ra'
                              ? 'SPP'
                              : yayasanRole === 'bendahara_tpa'
                                ? 'Syahriah TPA'
                                : activeUnitFilter === 'TPA'
                                  ? 'Syahriah TPA'
                                  : 'SPP';
                          openCreateBillForCategory(defaultCat);
                        }}
                        onOpenNewCash={() => {
                          const targetCashUnit: SchoolUnit =
                            yayasanRole === 'bendahara_ra'
                              ? 'RA'
                              : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
                                ? 'TPA'
                                : 'RA';
                          setCashUnit(targetCashUnit);
                          if (targetCashUnit === 'RA' && cashCategory === 'Syahriah TPA') {
                            setCashCategory('Operasional');
                          } else if (
                            targetCashUnit === 'TPA' &&
                            (cashCategory === 'SPP' ||
                              cashCategory === 'Uang Ekskul' ||
                              cashCategory === 'Tabungan Wajib' ||
                              cashCategory === 'Tabungan Harian')
                          ) {
                            setCashCategory('Syahriah TPA');
                          }
                          setShowNewCashModal(true);
                        }}
                        onOpenQrScanner={(tab) => setQrScannerState({ open: true, tab })}
                        onOpenWhatsApp={() => {
                          setWaInitialContactId(undefined);
                          setWaModalOpen(true);
                        }}
                        onOpenMoreMenu={() => setShowMobileMoreSheet(true)}
                        onVerifyTransferBatch={(billIds) => verifyPendingBill(billIds)}
                        onAcceptCashBatch={(billIds) =>
                          payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                        }
                        onValidateSavings={(txId) => validatePendingSavings(txId)}
                        onPreviewTransferProof={(batch) => {
                          const stu = students.find((s) => s.id === batch.studentId);
                          if (!batch.proofImage) return;
                          setPreviewProofBatch({
                            studentName: stu?.name ?? 'Santri',
                            senderName: batch.senderName || '-',
                            submittedAt: batch.submittedAt,
                            totalAmount: batch.totalAmount,
                            image: batch.proofImage,
                            items: batch.items,
                            status: 'Menunggu Verifikasi Bendahara',
                            periodMonth: batch.items[0]?.month || '',
                          });
                        }}
                        announcements={activeUnitAnnouncements}
                        readAnnouncementIds={bendaharaReadAnnIds}
                        unreadAnnouncementCount={bendaharaUnreadAnnCount}
                      />

                      <div className="hidden md:block">
                        <BendaharaDesktopDashboard
                          cashbook={unitCashbook}
                          students={unitStudents}
                          bills={unitBills}
                          savingsTx={unitSavingsTx}
                          roleLabel={`${activeRoleMeta.title} · ${formatUnitLabel(activeUnitFilter)}`}
                          unitFilter={activeUnitFilter}
                          pendingTransferBatches={pendingTransferBatches}
                          pendingCashBatches={pendingCashBatches}
                          pendingSavings={pendingSavings}
                          onVerifyTransferBatch={(billIds) => verifyPendingBill(billIds)}
                          onRejectTransferBatch={(target) => {
                            setRejectReason(
                              'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                            );
                            setRejectTarget(target);
                          }}
                          onPreviewTransferProof={(batch) => {
                            const stu = students.find((s) => s.id === batch.studentId);
                            if (!batch.proofImage) return;
                            setPreviewProofBatch({
                              studentName: stu?.name ?? 'Santri',
                              senderName: batch.senderName || '-',
                              submittedAt: batch.submittedAt,
                              totalAmount: batch.totalAmount,
                              image: batch.proofImage,
                              items: batch.items,
                              status: 'Menunggu Verifikasi Bendahara',
                              periodMonth: batch.items[0]?.month || '',
                            });
                          }}
                          onAcceptCashBatch={(billIds) =>
                            payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                          }
                          onValidateSavings={(txId) => validatePendingSavings(txId)}
                          onRejectSavings={(txId) => rejectPendingSavings(txId)}
                          onPreviewSavingsProof={(tx) => {
                            const stu = students.find((s) => s.id === tx.studentId);
                            if (!tx.transferProofImage) return;
                            setPreviewProofBatch({
                              studentName: stu?.name || 'Santri',
                              senderName:
                                tx.transferSenderName ||
                                stu?.parentName ||
                                'Wali Murid',
                              submittedAt: `${formatDateDMY(tx.date)} ${tx.time}`,
                              totalAmount: tx.amount,
                              image: tx.transferProofImage,
                              items: [
                                {
                                  id: tx.id,
                                  studentId: tx.studentId,
                                  category: 'Tabungan Wajib',
                                  title: tx.note || `Setoran ${tx.savingsType}`,
                                  description: tx.recordedBy,
                                  month: formatDateID(tx.date),
                                  amount: tx.amount,
                                  dueDate: tx.date,
                                  status: 'Menunggu Verifikasi Bendahara',
                                },
                              ],
                              status: 'Menunggu Verifikasi Bendahara',
                            });
                          }}
                          onMarkPaidCash={(billIds) =>
                            payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                          }
                          onVerifyBill={(billId) => verifyPendingBill(billId)}
                          onDeleteBill={handleRequestDeleteBill}
                          onOpenSection={(section) => setBendaharaSection(section)}
                          onPushToast={(title, desc, tone) => pushToast(title, desc, tone)}
                        />
                      </div>
                    </>
                  )}

                  {/* SECTION 2: POS SPP */}
                  {bendaharaSection === 'spp' && (
                    <BendaharaCategoryPanel
                      category="SPP"
                      unitFilter={activeUnitFilter}
                      subtitle="SPP bulanan Unit RA"
                      students={unitStudents}
                      bills={unitBills}
                      cashbook={unitCashbook}
                      onQuickCreateBill={handleQuickCreateBillFromPanel}
                      onCreateCategoryBill={openCreateBillForCategory}
                      onMarkPaidCash={(billIds) =>
                        payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                      }
                      onVerifyBill={(billId) => verifyPendingBill(billId)}
                      onDeleteBill={handleRequestDeleteBill}
                      onPreviewProof={setPreviewProofBatch}
                      onDownloadProofJpg={handleDownloadArchiveBatchJpg}
                      onViewBillsReceipt={handleViewBillsReceipt}
                      onDownloadBillsReceiptPdf={handleDownloadBillsReceiptPdf}
                      onViewBatchReceipt={handleViewBatchReceipt}
                      onDownloadBatchReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                      onEditCash={(entry) => setEditingCash(entry)}
                      onDeleteCash={(entry) =>
                        setDeleteTarget({
                          kind: 'cashbook',
                          id: entry.id,
                          label: `${entry.description} (${formatRupiah(entry.amount)})`,
                        })
                      }
                      onNotifyToast={pushToast}
                    />
                  )}

                  {/* SECTION 2B: POS SYAHRIAH TPA */}
                  {bendaharaSection === 'syahriah_tpa' && (
                    <BendaharaCategoryPanel
                      category="Syahriah TPA"
                      unitFilter="TPA"
                      subtitle="Syahriah bulanan Unit TPA"
                      students={students.filter((s) => resolveRecordUnit(s) === 'TPA')}
                      bills={bills}
                      cashbook={cashbook}
                      onQuickCreateBill={handleQuickCreateBillFromPanel}
                      onCreateCategoryBill={openCreateBillForCategory}
                      onMarkPaidCash={(billIds) =>
                        payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                      }
                      onVerifyBill={(billId) => verifyPendingBill(billId)}
                      onDeleteBill={handleRequestDeleteBill}
                      onPreviewProof={setPreviewProofBatch}
                      onDownloadProofJpg={handleDownloadArchiveBatchJpg}
                      onViewBillsReceipt={handleViewBillsReceipt}
                      onDownloadBillsReceiptPdf={handleDownloadBillsReceiptPdf}
                      onViewBatchReceipt={handleViewBatchReceipt}
                      onDownloadBatchReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                      onEditCash={(entry) => setEditingCash(entry)}
                      onDeleteCash={(entry) =>
                        setDeleteTarget({
                          kind: 'cashbook',
                          id: entry.id,
                          label: `${entry.description} (${formatRupiah(entry.amount)})`,
                        })
                      }
                      onNotifyToast={pushToast}
                    />
                  )}

                  {/* SECTION 3: POS UANG KEGIATAN */}
                  {bendaharaSection === 'kegiatan' && (
                    <BendaharaCategoryPanel
                      category="Uang Kegiatan"
                      unitFilter={activeUnitFilter}
                      subtitle="Manasik, outing & puncak tema"
                      students={unitStudents}
                      bills={unitBills}
                      cashbook={unitCashbook}
                      onQuickCreateBill={handleQuickCreateBillFromPanel}
                      onCreateCategoryBill={openCreateBillForCategory}
                      onMarkPaidCash={(billIds) =>
                        payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                      }
                      onVerifyBill={(billId) => verifyPendingBill(billId)}
                      onDeleteBill={handleRequestDeleteBill}
                      onPreviewProof={setPreviewProofBatch}
                      onDownloadProofJpg={handleDownloadArchiveBatchJpg}
                      onViewBillsReceipt={handleViewBillsReceipt}
                      onDownloadBillsReceiptPdf={handleDownloadBillsReceiptPdf}
                      onViewBatchReceipt={handleViewBatchReceipt}
                      onDownloadBatchReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                      onEditCash={(entry) => setEditingCash(entry)}
                      onDeleteCash={(entry) =>
                        setDeleteTarget({
                          kind: 'cashbook',
                          id: entry.id,
                          label: `${entry.description} (${formatRupiah(entry.amount)})`,
                        })
                      }
                      onNotifyToast={pushToast}
                    />
                  )}

                  {/* SECTION 4: POS TABUNGAN (WAJIB & HARIAN - KHUSUS UNIT RA) */}
                  {bendaharaSection === 'tabungan' && activeUnitFilter !== 'TPA' && (
                    <BendaharaTabunganPanel
                      students={unitStudents}
                      bills={unitBills}
                      savingsTx={unitSavingsTx}
                      cashbook={unitCashbook}
                      pendingSavings={pendingSavings}
                      onValidatePendingSavings={validatePendingSavings}
                      onRejectPendingSavings={(txId) => rejectPendingSavings(txId)}
                      onRecordTreasurerSavings={(studentId, amount, method, note) =>
                        recordTreasurerSavingsDeposit(studentId, amount, method, note)
                      }
                      onOpenAdjustSavings={openAdjustSavingsModal}
                      onQuickCreateBill={handleQuickCreateBillFromPanel}
                      onCreateTabunganWajibBill={() =>
                        openCreateBillForCategory('Tabungan Wajib')
                      }
                      onMarkPaidCash={(billIds) =>
                        payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                      }
                      onVerifyBill={(billId) => verifyPendingBill(billId)}
                      onDeleteBill={handleRequestDeleteBill}
                      onPreviewProof={setPreviewProofBatch}
                      onDownloadProofJpg={handleDownloadArchiveBatchJpg}
                      onViewBillsReceipt={handleViewBillsReceipt}
                      onDownloadBillsReceiptPdf={handleDownloadBillsReceiptPdf}
                      onViewBatchReceipt={handleViewBatchReceipt}
                      onDownloadBatchReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                      onEditCash={(entry) => setEditingCash(entry)}
                      onDeleteCash={(entry) =>
                        setDeleteTarget({
                          kind: 'cashbook',
                          id: entry.id,
                          label: `${entry.description} (${formatRupiah(entry.amount)})`,
                        })
                      }
                      onDeleteSavingsTx={(tx, studentName) =>
                        setDeleteTarget({
                          kind: 'savingsTx',
                          id: tx.id,
                          label: `${tx.savingsType} ${formatRupiah(tx.amount)} - ${studentName}`,
                        })
                      }
                    />
                  )}

                  {/* SECTION 5: POS UANG EKSKUL */}
                  {bendaharaSection === 'ekskul' && (
                    <BendaharaCategoryPanel
                      category="Uang Ekskul"
                      unitFilter={activeUnitFilter}
                      subtitle="Iuran ekstrakurikuler"
                      students={unitStudents}
                      bills={unitBills}
                      cashbook={unitCashbook}
                      onQuickCreateBill={handleQuickCreateBillFromPanel}
                      onCreateCategoryBill={openCreateBillForCategory}
                      onMarkPaidCash={(billIds) =>
                        payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                      }
                      onVerifyBill={(billId) => verifyPendingBill(billId)}
                      onDeleteBill={handleRequestDeleteBill}
                      onPreviewProof={setPreviewProofBatch}
                      onDownloadProofJpg={handleDownloadArchiveBatchJpg}
                      onViewBillsReceipt={handleViewBillsReceipt}
                      onDownloadBillsReceiptPdf={handleDownloadBillsReceiptPdf}
                      onViewBatchReceipt={handleViewBatchReceipt}
                      onDownloadBatchReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                      onEditCash={(entry) => setEditingCash(entry)}
                      onDeleteCash={(entry) =>
                        setDeleteTarget({
                          kind: 'cashbook',
                          id: entry.id,
                          label: `${entry.description} (${formatRupiah(entry.amount)})`,
                        })
                      }
                      onNotifyToast={pushToast}
                    />
                  )}

                  {/* SECTION 6: ARSIP BUKTI TRANSFER (BULAN LALU / TAHUN LALU / SAAT INI + UNDUH JPG) */}
                  {bendaharaSection === 'bukti_transfer' && (
                    <TransferProofArchivePanel
                      bills={unitBills}
                      students={unitStudents}
                      onPreviewBatch={setPreviewProofBatch}
                      onDownloadJpg={handleDownloadArchiveBatchJpg}
                      onViewReceipt={handleViewBatchReceipt}
                      onDownloadReceiptPdf={handleDownloadBatchReceiptPdf}
                      onVerifyBatch={(billIds) => verifyPendingBill(billIds)}
                      onRejectBatch={(target) => {
                        setRejectReason(
                          'Foto bukti transfer kurang jelas atau nominal transfer belum sesuai tagihan.'
                        );
                        setRejectTarget(target);
                      }}
                    />
                  )}

                  {/* SECTION 6B: ARSIP KUITANSI DIGITAL RESMI */}
                  {bendaharaSection === 'kuitansi' && (
                    <DigitalReceiptArchivePanel
                      receipts={unitReceipts}
                      students={students}
                      activeUnitFilter={activeUnitFilter}
                      onViewReceipt={(receipt) => setActiveBendaharaReceipt(receipt)}
                      onDownloadReceiptPdf={handleDownloadDigitalReceiptPdf}
                      onDeleteReceipt={handleRequestDeleteReceipt}
                    />
                  )}

                  {/* SECTION 7: BUKU KAS UMUM & KELOLA SEMUA TAGIHAN */}
                  {bendaharaSection === 'kas_tagihan' && (
                    <div className="space-y-5">
                      <StudentPaymentStatusPanel
                        students={unitStudents}
                        bills={unitBills}
                        unitFilter={activeUnitFilter}
                        onMarkPaidCash={(billIds) =>
                          payBills(billIds, 'Bayar Cash / Tunai di Kantor')
                        }
                        onVerifyBill={(billId) => verifyPendingBill(billId)}
                        onQuickCreateBill={handleQuickCreateBillFromPanel}
                        onDeleteBill={handleRequestDeleteBill}
                        onViewReceipt={handleViewBillsReceipt}
                        onDownloadReceiptPdf={handleDownloadBillsReceiptPdf}
                      />

                      {/* Buku Kas Umum Table with Category Filters */}
                      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h3 className="font-serif-brand text-base font-bold text-[#1A2E23]">
                                Buku Kas
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {filteredCashbook.length} transaksi · {cashFilter}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={filteredCashbook.length === 0}
                                onClick={async () => {
                                  const { exportCashbookExcel } = await import(
                                    '../../utils/excelExport'
                                  );
                                  exportCashbookExcel(cashbook, cashFilter);
                                  pushToast(
                                    'Excel Buku Kas Umum Diunduh',
                                    `Kategori: ${cashFilter} (${filteredCashbook.length} transaksi)`,
                                    'teal'
                                  );
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>Unduh Excel</span>
                              </button>
                              <button
                                type="button"
                                disabled={filteredCashbook.length === 0}
                                onClick={() => {
                                  const sorted = [...filteredCashbook].sort((a, b) =>
                                    a.date.localeCompare(b.date)
                                  );
                                  let running = 0;
                                  const rowsWithSaldo = sorted.map((c, idx) => {
                                    const masuk = c.type === 'Masuk' ? c.amount : 0;
                                    const keluar = c.type === 'Keluar' ? c.amount : 0;
                                    running += masuk - keluar;
                                    return [
                                      idx + 1,
                                      formatDateDMY(c.date),
                                      c.category,
                                      c.description,
                                      masuk > 0 ? formatRupiah(masuk) : '-',
                                      keluar > 0 ? formatRupiah(keluar) : '-',
                                      formatRupiah(running),
                                    ];
                                  });
                                  const filename = downloadTableReportPdf({
                                    title: 'Buku Kas Umum Yayasan Cendekia Nusantara',
                                    subtitle: `Kategori Pos: ${cashFilter} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
                                    columns: [
                                      { header: 'No', width: 22 },
                                      { header: 'Tanggal', width: 62 },
                                      { header: 'Kategori', width: 76 },
                                      { header: 'Uraian Transaksi', width: 162 },
                                      { header: 'Masuk', width: 66, align: 'right' },
                                      { header: 'Keluar', width: 66, align: 'right' },
                                      { header: 'Saldo', width: 69, align: 'right' },
                                    ],
                                    rows: rowsWithSaldo,
                                    summaryLabel: `SALDO AKHIR BUKU KAS (${cashFilter})`,
                                    summaryValue: formatRupiah(running),
                                    filename: `Buku_Kas_Umum_Yayasan_Cendekia_Nusantara_${cashFilter.replace(/\s+/g, '_')}.pdf`,
                                  });
                                  pushToast(
                                    'PDF Buku Kas Umum Diunduh',
                                    `${filename} (${filteredCashbook.length} transaksi)`,
                                    'sky'
                                  );
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                                <span>Unduh PDF</span>
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'Semua',
                              'SPP',
                              'Tabungan Wajib',
                              'Tabungan Harian',
                              'Uang Kegiatan',
                              'Uang Ekskul',
                              'Operasional',
                              'ATK',
                              'Konsumsi',
                            ].map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setCashFilter(cat)}
                                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                                  cashFilter === cat
                                    ? 'bg-sky-500 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                }`}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                <th className="py-3 px-4 font-semibold">Tanggal</th>
                                <th className="py-3 px-4 font-semibold">Kategori Pos</th>
                                <th className="py-3 px-4 font-semibold">Uraian</th>
                                <th className="py-3 px-4 font-semibold">Ref / Pencatat</th>
                                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                                <th className="py-3 px-4 font-semibold">Status</th>
                                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {visibleCashbook.map((entry) => (
                                <tr key={entry.id} className="hover:bg-slate-50/70">
                                  <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                                    {formatDateDMY(entry.date)} · {entry.time}
                                  </td>
                                  <td className="py-3 px-4 font-semibold text-sky-700 whitespace-nowrap">
                                    {entry.category}
                                  </td>
                                  <td className="py-3 px-4 text-slate-800">{entry.description}</td>
                                  <td className="py-3 px-4 text-xs text-slate-500">
                                    <div className="font-mono-num">{entry.referenceNo}</div>
                                    <div>{entry.recordedBy}</div>
                                  </td>
                                  <td
                                    className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                                      entry.type === 'Masuk'
                                        ? 'text-teal-600'
                                        : 'text-rose-600'
                                    }`}
                                  >
                                    {entry.type === 'Masuk' ? '+' : '-'}
                                    {formatRupiah(entry.amount)}
                                  </td>
                                  <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                                    <span
                                      className={
                                        entry.verified ? 'text-teal-600' : 'text-amber-600'
                                      }
                                    >
                                      {entry.verified ? 'Terverifikasi' : 'Menunggu Validasi'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setEditingCash({ ...entry })}
                                        aria-label="Edit transaksi kas"
                                        className="p-2 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            kind: 'cashbook',
                                            id: entry.id,
                                            label: `${entry.description} (${formatRupiah(entry.amount)})`,
                                          })
                                        }
                                        aria-label="Hapus transaksi kas"
                                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {filteredCashbook.length > cashbookVisibleCount && (
                          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-slate-600">
                              Menampilkan <strong className="font-mono-num">{visibleCashbook.length}</strong> dari{' '}
                              <strong className="font-mono-num">{filteredCashbook.length}</strong> transaksi
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setCashbookVisibleCount((prev) => prev + 50)}
                                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
                              >
                                Tampilkan 50 Lagi
                              </button>
                              <button
                                type="button"
                                onClick={() => setCashbookVisibleCount(filteredCashbook.length)}
                                className="min-h-[34px] px-3 py-1.5 rounded-lg text-sky-700 hover:bg-sky-50 font-semibold transition-colors"
                              >
                                Tampilkan Semua
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Kelola & Edit Tagihan Santri */}
                      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">
                              Kelola &amp; Edit Tagihan Santri ({filteredBills.length})
                            </h3>
                            <p className="text-xs text-slate-500">
                              Ubah nominal, kategori pos, jatuh tempo, status lunas, atau hapus item tagihan santri.
                            </p>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <div className="relative">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={billSearch}
                                onChange={(e) => setBillSearch(e.target.value)}
                                placeholder="Cari nama santri / tagihan..."
                                className="w-full sm:w-56 min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                              />
                            </div>
                            <select
                              value={billStatusFilter}
                              onChange={(e) =>
                                setBillStatusFilter(e.target.value as 'Semua' | BillStatus)
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                            >
                              <option value="Semua">Semua Status</option>
                              <option value="Belum Lunas">Belum Lunas</option>
                              <option value="Menunggu Verifikasi Bendahara">
                                Menunggu Verifikasi Bendahara
                              </option>
                              <option value="Bayar Tunai di Kantor (Menunggu Pelunasan)">
                                Bayar Tunai di Kantor (Menunggu Pelunasan)
                              </option>
                              <option value="Lunas">Lunas</option>
                            </select>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                <th className="py-3 px-4 font-semibold">Santri</th>
                                <th className="py-3 px-4 font-semibold">Pos &amp; Judul Tagihan</th>
                                <th className="py-3 px-4 font-semibold">Periode</th>
                                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                                <th className="py-3 px-4 font-semibold">Status</th>
                                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredBills.slice(0, 40).map((b) => {
                                const stu = students.find((s) => s.id === b.studentId);
                                return (
                                  <tr key={b.id} className="hover:bg-slate-50/70">
                                    <td className="py-3 px-4 whitespace-nowrap">
                                      <div className="font-semibold text-slate-900">
                                        {stu?.name ?? '—'}
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        {formatClassGroupLabel(stu?.classGroup)}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="text-[11px] font-semibold text-sky-700">
                                        {b.category}
                                      </div>
                                      <div className="text-slate-800 font-medium">{b.title}</div>
                                    </td>
                                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                                      <div>{b.month}</div>
                                      <div className="font-mono-num">JT: {formatDateDMY(b.dueDate)}</div>
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                                      {formatRupiah(b.amount)}
                                    </td>
                                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                                      <span
                                        className={
                                          b.status === 'Lunas'
                                            ? 'text-teal-600'
                                            : b.status === 'Menunggu Verifikasi Bendahara'
                                              ? 'text-amber-700'
                                              : b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)'
                                                ? 'text-sky-700'
                                                : 'text-amber-600'
                                        }
                                      >
                                        {b.status}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1">
                                        {b.transferProofImage && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewProofBatch({
                                                studentName: stu?.name ?? 'Santri',
                                                senderName:
                                                  b.transferSenderName ||
                                                  stu?.parentName ||
                                                  '-',
                                                submittedAt:
                                                  b.submittedAt || b.paidAt || '-',
                                                totalAmount: b.amount,
                                                image: b.transferProofImage!,
                                                items: [b],
                                                receiptNo: isValidReceiptNo(b.receiptNo)
                                                  ? b.receiptNo
                                                  : undefined,
                                                paidAt: b.paidAt,
                                                status: b.status,
                                                periodMonth: b.month,
                                              })
                                            }
                                            title="Lihat bukti transfer"
                                            className="min-h-[30px] px-2 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1 mr-1"
                                          >
                                            <FileImage className="w-3 h-3" />
                                            <span>Bukti</span>
                                          </button>
                                        )}
                                        {b.status === 'Lunas' &&
                                          b.receiptNo?.trim() !== DELETED_RECEIPT_SENTINEL && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => handleViewBillsReceipt([b])}
                                              title="Lihat kuitansi digital resmi"
                                              className="min-h-[30px] px-2 py-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-semibold inline-flex items-center gap-1"
                                            >
                                              <Receipt className="w-3 h-3" />
                                              <span>Kuitansi</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleDownloadBillsReceiptPdf([b])}
                                              title="Unduh kuitansi PDF"
                                              className="min-h-[30px] px-2 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 mr-1"
                                            >
                                              <FileDown className="w-3 h-3" />
                                              <span>PDF</span>
                                            </button>
                                          </>
                                        )}
                                        {isBillUnpaidOrOverdue(b.status) && (
                                          <WhatsAppBillReminderButton
                                            parentPhone={stu?.parentPhone}
                                            studentName={stu?.name ?? 'Santri'}
                                            unit={stu?.unit ?? b.unit}
                                            classGroup={stu?.classGroup}
                                            billMonth={b.month}
                                            amount={b.amount}
                                            onMissingPhone={(msg) =>
                                              pushToast('Nomor WA Belum Terdaftar', msg, 'amber')
                                            }
                                            compact
                                          />
                                        )}
                                        {(b.status === 'Belum Lunas' ||
                                          b.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)') && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              payBills([b.id], 'Bayar Cash / Tunai di Kantor')
                                            }
                                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-[11px] font-semibold transition-colors mr-1"
                                          >
                                            Terima Uang Tunai / Lunas
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => setEditingBill({ ...b })}
                                          aria-label="Edit tagihan"
                                          className="p-2 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRequestDeleteBill(b, stu?.name)}
                                          aria-label="Hapus tagihan"
                                          title="Hapus tagihan"
                                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Hapus</span>
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SECTION 8: ZISWAF (WALI MURID) */}
                  {bendaharaSection === 'ziswaf' && (
                    <ZiswafBendaharaPanel onPushToast={pushToast} />
                  )}

                  {/* SECTION 9: PENGUMUMAN (BACA SAJA UNTUK BENDAHARA) */}
                  {bendaharaSection === 'pengumuman' && (
                    <section className="rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#EFECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#112D57]">
                            Pengumuman Sekolah &amp; Yayasan
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {activeUnitAnnouncements.length} pengumuman aktif ·{' '}
                            {bendaharaUnreadAnnCount > 0
                              ? `${bendaharaUnreadAnnCount} belum dibaca`
                              : 'Semua sudah dibaca'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="relative flex-1 sm:w-56">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="search"
                              value={bendaharaAnnSearch}
                              onChange={(e) => setBendaharaAnnSearch(e.target.value)}
                              placeholder="Cari pengumuman..."
                              aria-label="Cari pengumuman"
                              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                            />
                          </div>
                          {bendaharaUnreadAnnCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllBendaharaAnnRead}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Tandai Semua Dibaca</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {filteredBendaharaAnnouncements.length === 0 ? (
                        <div className="p-8 text-center space-y-2">
                          <div className="w-11 h-11 rounded-2xl bg-[#FDF4E7] text-[#D96B27] flex items-center justify-center mx-auto">
                            <Megaphone className="w-5 h-5" />
                          </div>
                          <p className="text-sm font-semibold text-slate-800">
                            {bendaharaAnnSearch.trim()
                              ? 'Pengumuman tidak ditemukan'
                              : 'Belum ada pengumuman aktif'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {bendaharaAnnSearch.trim()
                              ? 'Coba kata kunci pencarian lain.'
                              : 'Pengumuman resmi dari Admin atau Kepala Sekolah akan tampil di sini.'}
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-[#EFECE3]">
                          {filteredBendaharaAnnouncements.map((ann) => {
                            const isRead = bendaharaReadAnnIds.includes(ann.id);
                            return (
                              <article
                                key={ann.id}
                                className={`p-4 sm:p-5 transition-colors ${
                                  isRead ? 'bg-white' : 'bg-[#FDFBF6]'
                                }`}
                              >
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                  <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <div
                                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                        isRead
                                          ? 'bg-slate-100 text-slate-500'
                                          : 'bg-[#FDF4E7] text-[#D96B27]'
                                      }`}
                                    >
                                      <Megaphone className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <h4 className="text-sm sm:text-[15px] font-bold text-[#112D57] leading-snug">
                                        {ann.title}
                                      </h4>
                                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                                        <span>{ann.author}</span>
                                        <span aria-hidden="true">·</span>
                                        <span className="tabular-nums">
                                          {formatDateID(ann.date)}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>{ann.target}</span>
                                        {ann.unit && ann.unit !== 'ALL' && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span>Unit {ann.unit}</span>
                                          </>
                                        )}
                                        {!isRead && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-semibold text-[#D96B27]">
                                              Belum dibaca
                                            </span>
                                          </>
                                        )}
                                      </div>
                                      <p className="mt-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                                        {ann.content}
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => toggleBendaharaAnnRead(ann.id)}
                                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                                      isRead
                                        ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                                        : 'bg-[#EEF3FA] hover:bg-[#DCE6F4] text-[#112D57]'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isRead ? 'Sudah dibaca' : 'Tandai dibaca'}</span>
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}

              {/* VIEW 3: ADMIN / KEPALA RA & KEPALA TPA */}
              {(yayasanRole === 'admin' || yayasanRole === 'kepala_tpa') && (
                <div className="space-y-5">
                  {/* Compact Action Header: Title + Inline Unit Filter + Actions */}
                  <div
                    className={`${
                      adminSection === 'ringkasan' ? 'hidden md:flex ' : 'flex '
                    }flex-col xl:flex-row xl:items-center justify-between gap-3`}
                  >
                    <div className="min-w-0">
                      <h2 className="text-xl sm:text-[26px] font-extrabold tracking-tight text-[#0F2744] leading-tight">
                        {activeUnitFilter === 'TPA'
                          ? 'Ringkasan Unit TPA'
                          : activeUnitFilter === 'RA'
                            ? 'Ringkasan Manajemen'
                            : 'Ringkasan Manajemen'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeUnitFilter === 'TPA'
                          ? 'Dashboard Unit TPA Cendekia Nusantara'
                          : activeUnitFilter === 'RA'
                            ? 'Dashboard Unit RA & TPA Cendekia Nusantara'
                            : 'Dashboard Yayasan Cendekia Nusantara'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canFilterUnits && (
                        <div
                          role="tablist"
                          aria-label="Filter Unit Pendidikan"
                          className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                        >
                          {(
                            [
                              {
                                id: 'ALL' as UnitFilterMode,
                                label: 'Semua Unit',
                                count: raActiveStudentCount + tpaActiveStudentCount,
                              },
                              {
                                id: 'RA' as UnitFilterMode,
                                label: 'Unit RA',
                                count: raActiveStudentCount,
                              },
                              {
                                id: 'TPA' as UnitFilterMode,
                                label: 'Unit TPA',
                                count: tpaActiveStudentCount,
                              },
                            ] as const
                          ).map((opt) => {
                            const active = activeUnitFilter === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => {
                                  setSelectedUnitFilter(opt.id);
                                  setAdminClassFilter('Semua');
                                  setAdminSelectedClasses([]);
                                  setAdminMengajiFilter('Semua');
                                  setShowMultiClassPicker(false);
                                }}
                                className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                                  active
                                    ? 'bg-[#132E51] text-white shadow-xs'
                                    : 'text-slate-600 hover:text-[#132E51] hover:bg-slate-50'
                                }`}
                              >
                                <span>{opt.label}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none tabular-nums ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {opt.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setAdminSection('guru');
                          openTeacherModal();
                        }}
                        className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F2744] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-600" />
                        <span>
                          {yayasanRole === 'kepala_tpa' ? 'Tambah Ustadz' : 'Tambah Guru'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const defaultUnit: SchoolUnit =
                            yayasanRole === 'kepala_tpa' || activeUnitFilter === 'TPA'
                              ? 'TPA'
                              : 'RA';
                          setNewStuUnit(defaultUnit);
                          setNewStuClass(getDefaultClassGroupForUnit(defaultUnit));
                          setAdminSection('murid');
                          setShowAddStudentModal(true);
                        }}
                        className="h-9 px-3.5 rounded-xl bg-[#E06D1F] hover:bg-[#C85D15] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {yayasanRole === 'kepala_tpa' ? 'Tambah Santri' : 'Tambah Siswa'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQrScannerState({ open: true, tab: 'absensi' })
                        }
                        className="h-9 px-3.5 rounded-xl bg-[#0E93B8] hover:bg-[#0B7C9C] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Scan QR Kartu</span>
                      </button>
                    </div>
                  </div>

                  {/* SECTION 0 (DEFAULT): RINGKASAN MANAJEMEN */}
                  {adminSection === 'ringkasan' && (
                    <>
                      {/* Mobile m-banking layout */}
                      <MobileAdminBankingHome
                        role={yayasanRole}
                        displayName={getRoleDisplayName(yayasanRole)}
                        roleTitle={activeRoleMeta.title}
                        profilePhotoUrl={getRolePhotoUrl(yayasanRole)}
                        onUploadPhoto={(photoUrl, sizeBytes) => {
                          if (activeRoleTeacher) {
                            updateTeacherPhoto(activeRoleTeacher.id, photoUrl, sizeBytes);
                          } else {
                            updateManagementPhoto(yayasanRole, photoUrl, sizeBytes);
                          }
                        }}
                        onUploadPhotoError={(msg) =>
                          pushToast('Gagal Mengunggah Foto', msg, 'amber')
                        }
                        schoolName={SCHOOL_INFO.name}
                        academicYear={SCHOOL_INFO.academicYear}
                        unitFilter={activeUnitFilter}
                        canFilterUnits={canFilterUnits}
                        raCount={raActiveStudentCount}
                        tpaCount={tpaActiveStudentCount}
                        onChangeUnitFilter={(opt) => {
                          setSelectedUnitFilter(opt);
                          setAdminClassFilter('Semua');
                          setAdminSelectedClasses([]);
                          setAdminMengajiFilter('Semua');
                          setShowMultiClassPicker(false);
                        }}
                        activeStudentCount={unitStudents.filter((s) => !s.archived).length}
                        activeTeacherCount={unitTeachers.filter((t) => t.status === 'Aktif').length}
                        announcementsCount={activeUnitAnnouncements.length}
                        announcements={activeUnitAnnouncements}
                        waliAccountCount={waliAccountCount}
                        studentAttendance={todayStudentAttendanceSummary}
                        academicCalendar={unitAcademicCalendar}
                        cashbook={unitCashbook}
                        bills={unitBills}
                        unpaidBillsCount={unpaidBillsOverview.items.length}
                        pendingConfirmCount={
                          pendingTransferBatches.length +
                          pendingCashBatches.length +
                          pendingSavings.length
                        }
                        syncStatus={{
                          isRefreshing: attendanceSyncStatus.isRefreshing,
                          supabaseSynced: attendanceSyncStatus.supabaseSynced,
                          hasPendingLocal: attendanceSyncStatus.hasPendingLocal,
                          timeWib: attendanceSyncedTimeWib,
                        }}
                        onRefreshSync={() => void refreshAttendanceFromSupabase()}
                        onNavigateSection={(section) => setAdminSection(section)}
                        onNavigateTab={(tab) => setActiveTab(tab)}
                        onSearchSubmit={(query) => {
                          setAdminSearch(query);
                          setAdminSection('murid');
                        }}
                        onOpenAddStudent={() => {
                          const defaultUnit: SchoolUnit =
                            yayasanRole === 'kepala_tpa' || activeUnitFilter === 'TPA'
                              ? 'TPA'
                              : 'RA';
                          setNewStuUnit(defaultUnit);
                          setNewStuClass(getDefaultClassGroupForUnit(defaultUnit));
                          setAdminSection('murid');
                          setShowAddStudentModal(true);
                        }}
                        onOpenAddTeacher={() => {
                          setAdminSection('guru');
                          openTeacherModal();
                        }}
                        onOpenAddAgenda={(prefillDate) => {
                          setCalendarAddDate(prefillDate);
                          setCalendarAddTrigger((n) => n + 1);
                          setAdminSection('kalender');
                        }}
                        onOpenQrScanner={() =>
                          setQrScannerState({ open: true, tab: 'absensi' })
                        }
                        onOpenMoreMenu={() => setShowMobileMoreSheet(true)}
                        onOpenFinancePending={
                          canSwitchYayasanRole
                            ? () => {
                                setYayasanRole('bendahara');
                                setBendaharaSection('kas_tagihan');
                                setActiveTab('overview');
                              }
                            : undefined
                        }
                        canAccessTeacherRecap={canAccessTeacherAttendanceRecap}
                      />

                      {/* Desktop / Tablet 70/30 SaaS overview layout */}
                      <div className="hidden md:block">
                        <RingkasanManajemenPanel
                          role={yayasanRole}
                          unitFilter={activeUnitFilter}
                          activeStudentCount={unitStudents.filter((s) => !s.archived).length}
                          activeTeacherCount={unitTeachers.filter((t) => t.status === 'Aktif').length}
                          totalFoundationStudentCount={raActiveStudentCount + tpaActiveStudentCount}
                          academicCalendar={unitAcademicCalendar}
                          cashbook={unitCashbook}
                          bills={unitBills}
                          students={unitStudents}
                          teachers={unitTeachers}
                          attendanceRecords={unitAttendance}
                          todayIsoOverride={liveTodayIso}
                          studentAttendance={todayStudentAttendanceSummary}
                          pendingTransferCount={pendingTransferBatches.length}
                          pendingCashCount={pendingCashBatches.length}
                          pendingSavingsCount={pendingSavings.length}
                          pendingTransferBatches={pendingTransferBatches}
                          pendingCashBatches={pendingCashBatches}
                          pendingSavingsItems={pendingSavings}
                          unpaidBillsCount={unpaidBillsOverview.items.length}
                          unpaidBillsTotal={unpaidBillsOverview.total}
                          onNavigateTab={(section) => setAdminSection(section)}
                          onOpenAddAgenda={(prefillDate) => {
                            setCalendarAddDate(prefillDate);
                            setCalendarAddTrigger((n) => n + 1);
                            setAdminSection('kalender');
                          }}
                          onOpenTeacherAttendanceRecap={
                            canAccessTeacherAttendanceRecap
                              ? () => setActiveTab('presensi_guru')
                              : undefined
                          }
                          onOpenFinancePending={
                            canSwitchYayasanRole
                              ? (target) => {
                                  setYayasanRole('bendahara');
                                  setBendaharaSection(target);
                                  setActiveTab('overview');
                                }
                              : undefined
                          }
                          onOpenClassMonitoring={(cls) => {
                            setAdminClassFilter(cls);
                            setAdminSection('monitoring');
                          }}
                          onOpenStudentSearch={(query) => {
                            setAdminSearch(query);
                            setAdminSection('murid');
                          }}
                        />
                      </div>
                    </>
                  )}

                  {/* SECTION 1: MONITORING & ANALISIS KEHADIRAN */}
                  {adminSection === 'monitoring' && (
                    <div className="space-y-5">
                      {/* Monitoring & Analisis Absensi Senin - Jumat Seluruh Kelas (Sesuai Hari/Pekan Berjalan + Harian / Bulanan / Custom) */}
                      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
                          Absensi
                        </h3>
                        <p className="text-xs text-[#5A655E] mt-0.5 tabular-nums">
                          {monitoringAttendanceResult.caption} · Pekan Berjalan
                          {isAttendanceMonitoringCollapsed
                            ? ` · Hadir ${monitoringAttendanceResult.attendanceRate}%`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setQrScannerState({ open: true, tab: 'absensi' })
                          }
                          className={`min-h-[34px] px-3 py-1.5 rounded-xl text-white border border-[#C59B27]/35 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            activeUnitFilter === 'RA'
                              ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                              : activeUnitFilter === 'TPA'
                                ? 'bg-[#0F766E] hover:bg-[#115E59]'
                                : 'bg-[#0B5E58] hover:bg-[#084743]'
                          }`}
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#F5E7B8]" />
                          <span>Scan QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const rows = monitoringAttendanceResult.chartData.map(
                              (row, idx) => [
                                idx + 1,
                                `Kelompok ${row.kelas}`,
                                row.studentCount,
                                row.Hadir,
                                row.Sakit,
                                row.Izin,
                                row.Alpa,
                                row.Libur > 0
                                  ? `${row.Libur} Libur`
                                  : row['Belum Absen'],
                                `${row.rate}%`,
                              ]
                            );
                            const periodSlug =
                              attendancePeriodMode === 'harian'
                                ? attendanceDayFilter
                                : attendancePeriodMode === 'bulanan'
                                  ? attendanceMonth
                                  : `${attendanceCustomStart}_${attendanceCustomEnd}`;
                            const filename = downloadTableReportPdf({
                              title: 'Laporan Monitoring & Analisis Absensi',
                              subtitle: `${monitoringAttendanceResult.caption} | ${monitoringAttendanceResult.schoolDayCount} hari sekolah efektif | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
                              columns: [
                                { header: 'No', width: 26 },
                                { header: 'Kelompok', width: 74 },
                                { header: 'Santri', width: 50, align: 'right' },
                                { header: 'Hadir', width: 56, align: 'right' },
                                { header: 'Sakit', width: 52, align: 'right' },
                                { header: 'Izin', width: 52, align: 'right' },
                                { header: 'Alpa', width: 52, align: 'right' },
                                { header: 'Belum/Libur', width: 76, align: 'right' },
                                { header: 'Kehadiran', width: 85, align: 'right' },
                              ],
                              rows,
                              summaryLabel: 'TINGKAT KEHADIRAN KESELURUHAN',
                              summaryValue: `${monitoringAttendanceResult.attendanceRate}% (${monitoringAttendanceResult.totals.hadir} Hadir)`,
                              filename: `Monitoring_Absensi_RA_Cendekia_Nusantara_${attendancePeriodMode}_${periodSlug}.pdf`,
                            });
                            pushToast(
                              'PDF Monitoring Absensi Diunduh',
                              `${filename} (${monitoringAttendanceResult.caption})`,
                              'sky'
                            );
                          }}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setIsAttendanceMonitoringCollapsed((prev) => !prev)
                          }
                          aria-expanded={!isAttendanceMonitoringCollapsed}
                          aria-label={
                            isAttendanceMonitoringCollapsed
                              ? 'Buka bagian Monitoring & Analisis Absensi'
                              : 'Lipat bagian Monitoring & Analisis Absensi'
                          }
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          {isAttendanceMonitoringCollapsed ? (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              <span>Buka</span>
                            </>
                          ) : (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              <span>Lipat</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Compact Sync Trigger */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EFECE3]">
                      <span className="text-[11px] text-[#5A655E] tabular-nums">
                        {attendanceSyncStatus.isRefreshing
                          ? 'Memperbarui data...'
                          : attendanceSyncStatus.supabaseSynced
                            ? attendanceSyncedTimeWib
                              ? `Tersinkron · ${attendanceSyncedTimeWib}`
                              : 'Tersinkron'
                            : attendanceSyncStatus.hasPendingLocal
                              ? 'Menunggu sinkron'
                              : 'Mode lokal'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void refreshAttendanceFromSupabase()}
                        disabled={attendanceSyncStatus.isRefreshing}
                        title={
                          attendanceSyncStatus.supabaseSynced
                            ? `Tabel: ${attendanceSyncStatus.activeTable} — Klik untuk muat ulang`
                            : attendanceSyncStatus.message
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#112D57] hover:opacity-80 disabled:opacity-50 whitespace-nowrap transition-opacity"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${attendanceSyncStatus.isRefreshing ? 'animate-spin' : ''}`}
                        />
                        <span>Segarkan</span>
                      </button>
                    </div>

                    {!isAttendanceMonitoringCollapsed && (
                      <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {attendanceWeekdays.map((day) => {
                          const active =
                            attendancePeriodMode === 'harian' &&
                            day.date === attendanceDayFilter;
                          const isToday = day.date === liveTodayIso;
                          return (
                            <button
                              key={day.date}
                              type="button"
                              onClick={() => {
                                setAttendanceDayFilter(day.date);
                                setAttendancePeriodMode('harian');
                              }}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors tabular-nums inline-flex items-center gap-1.5 ${
                                active
                                  ? activeUnitFilter === 'RA'
                                    ? 'bg-[#1B3B6F] border-[#1B3B6F] text-white shadow-sm'
                                    : activeUnitFilter === 'TPA'
                                      ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
                                      : 'bg-[#0B5E58] border-[#0B5E58] text-white shadow-sm ring-1 ring-[#C59B27]/40'
                                  : isToday
                                    ? `${unitTheme.softBadge} hover:opacity-90`
                                    : 'bg-white border-[#E6E1D6] text-[#1A2E23] hover:bg-[#F9F7F2]'
                              }`}
                            >
                              <span>{day.label}</span>
                              {isToday && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    active ? 'bg-[#F5E7B8]' : 'bg-[#D96B27]'
                                  }`}
                                  title="Hari Ini"
                                />
                              )}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setAttendancePeriodMode('harian');
                            shiftAttendanceWeek(-1);
                          }}
                          aria-label="Pekan sebelumnya"
                          title="Pekan sebelumnya"
                          className="min-h-[34px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAttendancePeriodMode('harian');
                            shiftAttendanceWeek(1);
                          }}
                          aria-label="Pekan berikutnya"
                          title="Pekan berikutnya"
                          className="min-h-[34px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        {(attendanceDayFilter !== lastSchoolDayIso ||
                          attendancePeriodMode !== 'harian') && (
                          <button
                            type="button"
                            onClick={() => {
                              setAttendanceDayFilter(lastSchoolDayIso);
                              setAttendancePeriodMode('harian');
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition-colors"
                          >
                            Hari Ini
                          </button>
                        )}
                      </div>

                    {/* Baris Mode Analisis: Harian / Bulanan / Custom & Kontrol Periode */}
                    <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
                          {(
                            [
                              { id: 'harian', label: 'Harian', icon: Calendar },
                              { id: 'bulanan', label: 'Bulanan', icon: CalendarDays },
                              { id: 'custom', label: 'Custom', icon: CalendarRange },
                            ] as const
                          ).map((tab) => {
                            const Icon = tab.icon;
                            const active = attendancePeriodMode === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setAttendancePeriodMode(tab.id)}
                                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                                  active
                                    ? 'bg-white text-sky-700 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {attendancePeriodMode === 'harian' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-xs font-medium text-slate-600">
                              Tanggal:
                            </label>
                            <input
                              type="date"
                              value={attendanceDayFilter}
                              onChange={(e) => setAttendanceDayFilter(e.target.value)}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                          </div>
                        )}

                        {attendancePeriodMode === 'bulanan' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-xs font-medium text-slate-600">
                              Bulan:
                            </label>
                            <select
                              value={attendanceMonth}
                              onChange={(e) => setAttendanceMonth(e.target.value)}
                              className="min-h-[36px] px-3 py-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                            >
                              {attendanceMonthOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {attendancePeriodMode === 'custom' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-xs font-medium text-slate-600">
                              Dari:
                            </label>
                            <input
                              type="date"
                              value={attendanceCustomStart}
                              onChange={(e) => setAttendanceCustomStart(e.target.value)}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <label className="text-xs font-medium text-slate-600">
                              Sampai:
                            </label>
                            <input
                              type="date"
                              value={attendanceCustomEnd}
                              onChange={(e) => setAttendanceCustomEnd(e.target.value)}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setAttendanceCustomStart(currentWeekdays[0].date);
                                setAttendanceCustomEnd(currentWeekdays[4].date);
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-[11px] font-medium"
                            >
                              Pekan Ini (Sen–Jum)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAttendanceCustomStart(`${currentMonthIso}-01`);
                                setAttendanceCustomEnd(liveTodayIso);
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-[11px] font-medium"
                            >
                              Awal Bulan – Hari Ini
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {monitoringAttendanceResult.schoolDayCount} hari sekolah efektif ·{' '}
                        <span className="text-teal-700 font-semibold">
                          Kehadiran {monitoringAttendanceResult.attendanceRate}%
                        </span>
                      </div>
                    </div>

                    {/* Kartu Kelompok RA Interaktif sesuai Periode Aktif */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                      {monitoringAttendanceResult.chartData.map((row) => {
                        const isSelected = adminClassFilter === row.kelas;
                        return (
                          <div
                            key={row.kelas}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() =>
                              setAdminClassFilter((prev) =>
                                prev === row.kelas ? 'Semua' : row.kelas
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setAdminClassFilter((prev) =>
                                  prev === row.kelas ? 'Semua' : row.kelas
                                );
                              }
                            }}
                            className={`rounded-2xl border p-4 space-y-2 min-w-0 overflow-hidden cursor-pointer select-none transition-all hover:shadow-md hover:border-sky-300 hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                              isSelected
                                ? 'bg-sky-50/70 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900 leading-snug break-words whitespace-normal min-w-0">
                                {isTPAClassGroup(row.kelas)
                                  ? formatClassGroupLabel(row.kelas)
                                  : `Kelompok ${formatClassGroupLabel(row.kelas)}`}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-teal-700 shrink-0 pt-0.5">
                                <GraduationCap
                                  className={`w-4 h-4 ${
                                    isSelected ? 'text-sky-600' : 'text-sky-500'
                                  }`}
                                />
                                <span>{row.rate}%</span>
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-teal-500 rounded-full transition-all"
                                style={{
                                  width: `${Math.min(100, Math.max(0, row.rate))}%`,
                                }}
                              />
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              Hadir <strong className="text-teal-600">{row.Hadir}</strong> · Sakit/Izin{' '}
                              <strong className="text-amber-600">{row['Sakit/Izin']}</strong>
                              {row.Libur > 0 ? (
                                <>
                                  {' '}
                                  · Libur <strong className="text-slate-700">{row.Libur}</strong>
                                </>
                              ) : (
                                <>
                                  {' '}
                                  · Belum/A{' '}
                                  <strong>{row.Alpa + row['Belum Absen']}</strong>
                                </>
                              )}
                            </div>
                            <div className="text-[11px] font-medium text-sky-700">
                              {isSelected
                                ? 'Sedang dipilih · Klik untuk tampilkan semua'
                                : 'Klik untuk lihat santri & absensi'}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Panel Analisis Absensi Lengkap (Harian / Bulanan / Custom) */}
                    <div className="pt-2 border-t border-slate-100">
                      <AttendanceAnalysisDetails
                        result={monitoringAttendanceResult}
                        attendanceDayFilter={attendanceDayFilter}
                        selectedDayName={selectedAttendanceDayMeta.dayName}
                        lastSchoolDayIso={lastSchoolDayIso}
                        currentMonthRawLabel={attendanceMonthOptions[0]?.rawLabel || 'Bulan Ini'}
                        onJumpToDay={(iso) => {
                          setAttendanceDayFilter(iso);
                          setAttendancePeriodMode('harian');
                        }}
                        onSwitchToCurrentMonth={() => {
                          setAttendanceMonth(currentMonthIso);
                          setAttendancePeriodMode('bulanan');
                        }}
                        selectedClassFilter={adminClassFilter}
                        onSelectClass={(kelas) =>
                          setAdminClassFilter((prev) => (prev === kelas ? 'Semua' : kelas))
                        }
                        unitFilter={activeUnitFilter}
                      />
                    </div>
                      </>
                    )}
                  </section>

                  {/* Detail Kehadiran & Santri per Kelompok saat kartu diklik */}
                  {adminClassFilter !== 'Semua' && (
                    <div
                      className={`rounded-2xl bg-white border shadow-sm overflow-hidden ${
                        activeUnitFilter === 'TPA' ? 'border-emerald-200' : 'border-sky-200'
                      }`}
                    >
                      <div
                        className={`px-5 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          activeUnitFilter === 'TPA'
                            ? 'bg-emerald-50/70 border-emerald-100'
                            : 'bg-sky-50/70 border-sky-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900">
                            Detail Kehadiran ({selectedAttendanceDayMeta.label}) —{' '}
                            {formatClassGroupLabel(adminClassFilter)}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Menampilkan status kehadiran &amp; jam datang/pulang{' '}
                            {activeUnitFilter === 'TPA' ? 'santri' : 'siswa'} pada{' '}
                            {formatClassGroupLabel(adminClassFilter)}.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAdminSection('murid')}
                            className={`min-h-[34px] px-3 py-1 rounded-xl text-white text-xs font-semibold whitespace-nowrap transition-colors ${
                              activeUnitFilter === 'TPA'
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-sky-600 hover:bg-sky-700'
                            }`}
                          >
                            {activeUnitFilter === 'TPA'
                              ? 'Buka Data Santri →'
                              : 'Buka Data Murid →'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdminClassFilter('Semua')}
                            className="min-h-[34px] px-3 py-1 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tampilkan Semua</span>
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-2.5 px-4 font-semibold">NIS</th>
                              <th className="py-2.5 px-4 font-semibold">
                                {activeUnitFilter === 'TPA' ? 'Nama Santri' : 'Nama Siswa'}
                              </th>
                              <th className="py-2.5 px-4 font-semibold">
                                Status ({selectedAttendanceDayMeta.dayName})
                              </th>
                              <th className="py-2.5 px-4 font-semibold">Jam Datang / Pulang</th>
                              <th className="py-2.5 px-4 font-semibold">Penjemput</th>
                              <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {unitStudents
                              .filter((s) => !s.archived && s.classGroup === adminClassFilter)
                              .map((stu) => {
                                const rec = unitAttendance.find((a) => a.studentId === stu.id);
                                const dayEntry =
                                  rec?.weeklyLog?.[attendanceDayFilter] ??
                                  (rec?.date === attendanceDayFilter ||
                                  attendanceDayFilter === ACTIVE_SCHOOL_DAY_ISO
                                    ? rec
                                    : undefined);
                                const status = dayEntry?.status ?? 'Belum Absen';
                                return (
                                  <tr key={stu.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-4 font-mono-num text-slate-500">
                                      {stu.nis}
                                    </td>
                                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                                      <div className="flex items-center gap-2">
                                        <ProfileAvatar
                                          src={stu.photoUrl}
                                          name={stu.name}
                                          size="sm"
                                          tone="sky"
                                        />
                                        <span>{stu.name}</span>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4">
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                          status === 'Hadir'
                                            ? 'bg-teal-50 text-teal-700'
                                            : status === 'Sakit' || status === 'Izin'
                                              ? 'bg-amber-50 text-amber-700'
                                              : status === 'Alpa'
                                                ? 'bg-rose-50 text-rose-700'
                                                : status === 'Libur'
                                                  ? 'bg-slate-200 text-slate-700'
                                                  : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {status}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-4 font-mono-num text-slate-600">
                                      {dayEntry?.arrivalTime ?? '-'} / {dayEntry?.pickupTime ?? '-'}
                                    </td>
                                    <td className="py-2.5 px-4 text-slate-600">
                                      {dayEntry?.pickupBy ?? '-'}
                                    </td>
                                    <td className="py-2.5 px-4 text-right">
                                      <button
                                        type="button"
                                        onClick={() => setEditingStudent({ ...stu })}
                                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold"
                                      >
                                        Edit Santri
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                    </div>
                  )}

                  {/* SECTION 2: DATA MASTER MURID / SANTRI */}
                  {adminSection === 'murid' && (
                    <div className="rounded-2xl bg-white border border-slate-200 overflow-visible">
                      <div className="px-5 py-4 border-b border-slate-100 rounded-t-2xl flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
                              {activeUnitFilter === 'TPA'
                                ? 'Santri TPA'
                                : activeUnitFilter === 'RA'
                                  ? 'Siswa RA'
                                  : 'Siswa & Santri'}
                            </h3>
                            <p className="text-xs text-[#5A655E] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span>{adminStudents.length} aktif</span>
                              <span>·</span>
                              <span className="text-sky-700 font-medium">L {adminMaleCount}</span>
                              <span>·</span>
                              <span className="text-rose-600 font-medium">P {adminFemaleCount}</span>
                              {(activeUnitFilter !== 'RA' ||
                                adminIqroCount > 0 ||
                                adminAlQuranCount > 0) && (
                                <>
                                  <span>·</span>
                                  <button
                                    type="button"
                                    onClick={() => openMengajiModal()}
                                    title="Atur tingkat mengaji santri TPA"
                                    className="font-semibold text-[#0F766E] hover:underline cursor-pointer"
                                  >
                                    Iqro {adminIqroCount} · Qur&apos;an {adminAlQuranCount}
                                    {adminUnsetMengajiCount > 0 ? ` · ${adminUnsetMengajiCount} belum` : ''}
                                  </button>
                                </>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const defaultUnit: SchoolUnit =
                                yayasanRole === 'kepala_tpa' || activeUnitFilter === 'TPA'
                                  ? 'TPA'
                                  : 'RA';
                              setNewStuUnit(defaultUnit);
                              setNewStuClass(getDefaultClassGroupForUnit(defaultUnit));
                              setShowAddStudentModal(true);
                            }}
                            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>Tambah</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {activeUnitFilter !== 'RA' && (
                            <button
                              type="button"
                              onClick={() => openMengajiModal()}
                              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#B5E0DC] text-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>
                                Mengaji
                                {adminUnsetMengajiCount > 0
                                  ? ` (${adminUnsetMengajiCount})`
                                  : ''}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openTransferModal()}
                            className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              activeUnitFilter === 'RA'
                                ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
                                : activeUnitFilter === 'TPA'
                                  ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
                                  : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] border-[#DFD2AE] text-[#0B5E58]'
                            }`}
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Pindah Kelas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAcademicYearModal()}
                            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#F9F7F2] hover:bg-[#EFEAE0] border border-[#E6E1D6] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <CalendarRange className={`w-3.5 h-3.5 ${unitTheme.accentText}`} />
                            <span>Tahun Ajaran</span>
                          </button>
                          {(yayasanRole === 'admin' ||
                            yayasanRole === 'kepala_tpa' ||
                            yayasanRole === 'pembina') && (
                            <button
                              type="button"
                              onClick={() => setShowBatchCardPrintModal(true)}
                              className={`min-h-[34px] px-3 py-1.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                activeUnitFilter === 'RA'
                                  ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                                  : activeUnitFilter === 'TPA'
                                    ? 'bg-[#0F766E] hover:bg-[#115E59]'
                                    : 'bg-[#0B5E58] hover:bg-[#084743] border border-[#C59B27]/40'
                              }`}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Cetak Kartu</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setAdminArchiveFilter((prev) =>
                                prev === 'arsip' ? 'aktif' : 'arsip'
                              );
                              setSelectedStudentIds([]);
                            }}
                            className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              adminArchiveFilter === 'arsip'
                                ? 'bg-[#C59B27] hover:bg-[#AE8720] border-[#C59B27] text-white'
                                : 'bg-[#FBF6E9] hover:bg-[#F3E9CC] border-[#E5D3A3] text-[#7D5E10]'
                            }`}
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>
                              {adminArchiveFilter === 'arsip'
                                ? 'Aktif'
                                : `Arsip (${archivedStudentsCount})`}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStudentExportModal({ open: true, format: 'pdf' })
                            }
                            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#FDF3EC] hover:bg-[#FAE4D4] border border-[#ECC1A1] text-[#B85316] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStudentExportModal({ open: true, format: 'excel' })
                            }
                            className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              activeUnitFilter === 'RA'
                                ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
                                : 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
                            }`}
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Excel</span>
                          </button>
                        </div>
                      </div>

                      <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={adminSearch}
                              onChange={(e) => setAdminSearch(e.target.value)}
                              placeholder="Cari nama santri, NIS, atau nama wali..."
                              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                            />
                          </div>
                          <select
                            aria-label="Filter Jenis Kelamin Santri"
                            value={adminGenderFilter}
                            onChange={(e) =>
                              setAdminGenderFilter(e.target.value as 'Semua' | 'L' | 'P')
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                          >
                            <option value="Semua">Semua Jenis Kelamin</option>
                            <option value="L">Laki-laki (L)</option>
                            <option value="P">Perempuan (P)</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {/* Custom Multi-Class Selector */}
                          <div ref={multiClassPickerRef} className="relative">
                            <button
                              type="button"
                              aria-label="Filter Kelompok Kelas (bisa pilih lebih dari satu)"
                              aria-expanded={showMultiClassPicker}
                              onClick={() => setShowMultiClassPicker((prev) => !prev)}
                              className={`w-full min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                                effectiveAdminSelectedClasses.length > 0
                                  ? 'border-sky-300 bg-sky-50/80 text-sky-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span className="truncate">
                                {effectiveAdminSelectedClasses.length === 0
                                  ? 'Semua Kelas / Halaqah'
                                  : effectiveAdminSelectedClasses.length === 1
                                    ? formatClassGroupLabel(effectiveAdminSelectedClasses[0])
                                    : `${effectiveAdminSelectedClasses.length} Kelas Gabungan (${adminStudents.length})`}
                              </span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${
                                  showMultiClassPicker ? 'rotate-180 text-sky-600' : ''
                                }`}
                              />
                            </button>

                            {showMultiClassPicker && (
                              <div className="absolute z-30 left-0 right-0 sm:right-auto sm:min-w-[320px] mt-1.5 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                  <div>
                                    <div className="text-xs font-bold text-slate-900">
                                      Pilih Kelas / Halaqah
                                    </div>
                                    <div className="text-[10.5px] text-slate-500">
                                      Centang 1 atau lebih kelas untuk melihat jumlah gabungan
                                    </div>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-bold font-mono-num shrink-0">
                                    {adminStudents.length} murid
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => applyAdminClassSelections([])}
                                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                                      effectiveAdminSelectedClasses.length === 0
                                        ? 'bg-slate-800 border-slate-800 text-white'
                                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    Semua Kelas
                                  </button>
                                  {activeUnitFilter !== 'TPA' && (
                                    <button
                                      type="button"
                                      onClick={() => applyAdminClassSelections([...RA_CLASS_GROUPS])}
                                      className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold transition-colors"
                                    >
                                      Pilih Semua RA
                                    </button>
                                  )}
                                  {activeUnitFilter !== 'RA' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        applyAdminClassSelections([...TPA_HALAQAH_GROUPS])
                                      }
                                      className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold transition-colors"
                                    >
                                      Pilih Semua TPA
                                    </button>
                                  )}
                                </div>

                                <div className="max-h-56 overflow-y-auto space-y-2.5 pr-0.5">
                                  {activeUnitFilter !== 'TPA' && (
                                    <div className="space-y-1">
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 px-1">
                                        Unit RA (Kelompok Kelas)
                                      </div>
                                      <div className="space-y-1">
                                        {RA_CLASS_GROUPS.map((cg) => {
                                          const checked = effectiveAdminSelectedClasses.includes(cg);
                                          const count = adminClassCountMap.get(cg) ?? 0;
                                          return (
                                            <label
                                              key={cg}
                                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                                                checked
                                                  ? 'bg-sky-50 border-sky-200 text-sky-900 font-semibold'
                                                  : 'bg-white hover:bg-slate-50 border-slate-100 text-slate-700'
                                              }`}
                                            >
                                              <span className="flex items-center gap-2 min-w-0">
                                                <input
                                                  type="checkbox"
                                                  checked={checked}
                                                  onChange={() => toggleAdminClassSelection(cg)}
                                                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                                                />
                                                <span className="truncate">
                                                  {formatClassGroupLabel(cg)}
                                                </span>
                                              </span>
                                              <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                                                {count}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  {activeUnitFilter !== 'RA' && (
                                    <div className="space-y-1">
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 px-1">
                                        Unit TPA (Halaqah Mengaji)
                                      </div>
                                      <div className="space-y-1">
                                        {TPA_HALAQAH_GROUPS.map((cg) => {
                                          const checked = effectiveAdminSelectedClasses.includes(cg);
                                          const count = adminClassCountMap.get(cg) ?? 0;
                                          return (
                                            <label
                                              key={cg}
                                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                                                checked
                                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                                                  : 'bg-white hover:bg-slate-50 border-slate-100 text-slate-700'
                                              }`}
                                            >
                                              <span className="flex items-center gap-2 min-w-0">
                                                <input
                                                  type="checkbox"
                                                  checked={checked}
                                                  onChange={() => toggleAdminClassSelection(cg)}
                                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                                />
                                                <span className="truncate">{cg}</span>
                                              </span>
                                              <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                                                {count}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <span className="text-[11px] text-slate-500">
                                    {effectiveAdminSelectedClasses.length > 0
                                      ? `${effectiveAdminSelectedClasses.length} kelas dipilih`
                                      : 'Menampilkan semua kelas'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setShowMultiClassPicker(false)}
                                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold transition-colors"
                                  >
                                    Selesai
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Filter Tingkat Mengaji (Iqro / Al Qur'an) */}
                          <select
                            aria-label="Filter Tingkat Mengaji"
                            value={adminMengajiFilter}
                            onChange={(e) =>
                              setAdminMengajiFilter(
                                e.target.value as 'Semua' | MengajiLevel | 'Belum Diatur'
                              )
                            }
                            className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                              adminMengajiFilter !== 'Semua'
                                ? 'border-emerald-300 bg-emerald-50/80 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <option value="Semua">Semua Tingkat Mengaji</option>
                            <option value="Iqro">Tingkat Mengaji: Iqro</option>
                            <option value="Al Qur'an">Tingkat Mengaji: Al Qur&apos;an</option>
                            <option value="Belum Diatur">Tingkat Mengaji: Belum Diatur</option>
                          </select>

                          <select
                            aria-label="Filter Tahun Ajaran"
                            value={adminYearFilter}
                            onChange={(e) => setAdminYearFilter(e.target.value)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                          >
                            <option value="Semua">Semua Tahun Ajaran</option>
                            {academicYearOptions.map((yr) => (
                              <option key={yr} value={yr}>
                                T.A {yr}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Filter Status Arsip"
                            value={adminArchiveFilter}
                            onChange={(e) => {
                              setAdminArchiveFilter(
                                e.target.value as 'aktif' | 'arsip' | 'semua'
                              );
                              setSelectedStudentIds([]);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                          >
                            <option value="aktif">Tampilan: Santri Aktif</option>
                            <option value="arsip">Tampilan: Arsip ({archivedStudentsCount})</option>
                            <option value="semua">Tampilan: Semua Santri</option>
                          </select>
                        </div>

                        {(effectiveAdminSelectedClasses.length > 0 ||
                          adminMengajiFilter !== 'Semua') && (
                          <div className="rounded-xl bg-white border border-sky-200/80 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-[11px] font-bold text-slate-800 mr-1">
                                {effectiveAdminSelectedClasses.length > 1
                                  ? `Gabungan ${effectiveAdminSelectedClasses.length} Kelas:`
                                  : 'Filter Aktif:'}{' '}
                                <span className="text-sky-700 font-mono-num">
                                  {adminStudents.length} murid
                                </span>{' '}
                                <span className="text-slate-500 font-normal">
                                  (L: {adminMaleCount} · P: {adminFemaleCount}
                                  {adminIqroCount > 0 || adminAlQuranCount > 0
                                    ? ` · Iqro: ${adminIqroCount} · Al Qur'an: ${adminAlQuranCount}`
                                    : ''}
                                  )
                                </span>
                              </span>
                              {effectiveAdminSelectedClasses.map((cg) => (
                                <span
                                  key={cg}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-semibold"
                                >
                                  <span>{formatClassGroupLabel(cg)}</span>
                                  <span className="text-sky-600/80 font-mono-num">
                                    ({adminClassCountMap.get(cg) ?? 0})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleAdminClassSelection(cg)}
                                    aria-label={`Hapus filter kelas ${formatClassGroupLabel(cg)}`}
                                    className="text-sky-500 hover:text-sky-800"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                              {adminMengajiFilter !== 'Semua' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                  <BookOpen className="w-3 h-3" />
                                  <span>{adminMengajiFilter}</span>
                                  <button
                                    type="button"
                                    onClick={() => setAdminMengajiFilter('Semua')}
                                    aria-label="Hapus filter tingkat mengaji"
                                    className="text-emerald-600 hover:text-emerald-900"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                applyAdminClassSelections([]);
                                setAdminMengajiFilter('Semua');
                              }}
                              className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset</span>
                            </button>
                          </div>
                        )}

                        {selectedStudentIds.length > 0 && (
                          <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-sky-900">
                              {selectedStudentIds.length} santri dipilih
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openTransferModal(selectedStudentIds)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>Transfer Kelas</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openAcademicYearModal(selectedStudentIds)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <CalendarRange className="w-3 h-3" />
                                <span>Ubah T.A.</span>
                              </button>
                              {(yayasanRole === 'admin' ||
                                yayasanRole === 'kepala_tpa' ||
                                yayasanRole === 'pembina') && (
                                <button
                                  type="button"
                                  onClick={() => setShowBatchCardPrintModal(true)}
                                  className="min-h-[30px] px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>Cetak Kartu ({selectedStudentIds.length})</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const targets = students.filter((s) =>
                                    selectedStudentIds.includes(s.id)
                                  );
                                  const allArchived = targets.every((s) => Boolean(s.archived));
                                  openArchiveModal(targets, !allArchived);
                                }}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <Archive className="w-3 h-3" />
                                <span>
                                  {students
                                    .filter((s) => selectedStudentIds.includes(s.id))
                                    .every((s) => Boolean(s.archived))
                                    ? 'Pulihkan Arsip'
                                    : 'Arsipkan'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedStudentIds([])}
                                className="min-h-[30px] px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-medium"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="overflow-x-auto rounded-b-2xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-2.5 pl-4 pr-2 font-semibold w-8">
                                <input
                                  type="checkbox"
                                  aria-label="Pilih semua santri tampil"
                                  checked={
                                    adminStudents.length > 0 &&
                                    adminStudents.every((s) =>
                                      selectedStudentIds.includes(s.id)
                                    )
                                  }
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedStudentIds(adminStudents.map((s) => s.id));
                                    } else {
                                      setSelectedStudentIds([]);
                                    }
                                  }}
                                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                                />
                              </th>
                              <th className="py-2.5 px-3 font-semibold">NIS</th>
                              <th className="py-2.5 px-3 font-semibold">Nama Santri</th>
                              <th className="py-2.5 px-3 font-semibold">Kelompok &amp; T.A</th>
                              <th className="py-2.5 px-3 font-semibold">Orang Tua / HP</th>
                              <th className="py-2.5 px-3 font-semibold">Status</th>
                              <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {adminStudents.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={7}
                                  className="py-10 px-4 text-center text-slate-400 text-xs"
                                >
                                  Tidak ada data santri yang sesuai dengan filter yang dipilih.
                                </td>
                              </tr>
                            ) : (
                              visibleAdminStudents.map((s) => {
                                const isChecked = selectedStudentIds.includes(s.id);
                                const effectiveYear =
                                  s.academicYear || SCHOOL_INFO.academicYear;
                                return (
                                  <tr
                                    key={s.id}
                                    className={`hover:bg-slate-50/70 ${
                                      s.archived ? 'bg-amber-50/30' : ''
                                    }`}
                                  >
                                    <td className="py-2.5 pl-4 pr-2">
                                      <input
                                        type="checkbox"
                                        aria-label={`Pilih ${s.name}`}
                                        checked={isChecked}
                                        onChange={(e) => {
                                          setSelectedStudentIds((prev) =>
                                            e.target.checked
                                              ? [...prev, s.id]
                                              : prev.filter((id) => id !== s.id)
                                          );
                                        }}
                                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                                      />
                                    </td>
                                    <td className="py-2.5 px-3 font-mono-num text-slate-500">
                                      {s.nis}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="flex items-center gap-2.5">
                                        <ProfileAvatar
                                          src={s.photoUrl}
                                          name={s.name}
                                          size="sm"
                                          tone="sky"
                                        />
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-semibold text-slate-900">
                                              {s.name}
                                            </span>
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                s.gender === 'L'
                                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                                              }`}
                                              title={
                                                s.gender === 'L' ? 'Laki-laki' : 'Perempuan'
                                              }
                                            >
                                              {s.gender}
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-slate-400">
                                            {s.birthPlaceDate}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <div className="text-sky-700 font-semibold">
                                        {formatClassGroupLabel(s.classGroup)}
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-mono-num">
                                        T.A {effectiveYear}
                                      </div>
                                      {resolveRecordUnit(s) === 'TPA' &&
                                        (s.mengajiLevel || s.mengajiDetail) && (
                                          <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                                            <span>{s.mengajiLevel || 'Mengaji'}</span>
                                            {s.mengajiDetail && (
                                              <span className="font-normal text-emerald-700">
                                                · {s.mengajiDetail}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-600">
                                      <div>{s.parentName}</div>
                                      <div className="font-mono-num text-[11px] text-slate-400">
                                        {s.parentPhone}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 font-medium">
                                      {s.archived ? (
                                        <div>
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                            <Archive className="w-3 h-3" />
                                            Arsip
                                          </span>
                                          {s.archiveReason && (
                                            <div className="text-[10px] text-slate-500 mt-0.5 max-w-[130px] truncate">
                                              {s.archiveReason}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span
                                          className={
                                            s.status === 'Aktif'
                                              ? 'text-teal-600'
                                              : 'text-slate-400'
                                          }
                                        >
                                          {s.status}
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          onClick={() => setCardModalStudent(s)}
                                          aria-label={`Lihat ${resolveRecordUnit(s) === 'TPA' ? 'Kartu Santri' : 'Kartu Murid'} ${s.name}`}
                                          title={
                                            resolveRecordUnit(s) === 'TPA'
                                              ? 'Lihat & Unduh Kartu Santri (TPA)'
                                              : 'Lihat & Unduh Kartu Murid (RA)'
                                          }
                                          className="p-1.5 rounded-lg text-sky-600 hover:text-sky-700 hover:bg-sky-50 transition-colors"
                                        >
                                          <CreditCard className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setWaInitialContactId(s.id);
                                            setWaModalOpen(true);
                                          }}
                                          aria-label={`Kirim WA ke wali ${s.name}`}
                                          title={`Kirim WA ke ${s.parentName}`}
                                          className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openTransferModal([s.id])}
                                          aria-label={`Transfer / Pindah kelas ${s.name}`}
                                          title="Transfer / Pindah Kelas"
                                          className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                                        >
                                          <ArrowRightLeft className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openArchiveModal([s], !s.archived)}
                                          aria-label={
                                            s.archived
                                              ? `Pulihkan ${s.name} dari arsip`
                                              : `Arsipkan ${s.name}`
                                          }
                                          title={
                                            s.archived
                                              ? 'Pulihkan dari Arsip'
                                              : 'Arsipkan Santri'
                                          }
                                          className="p-1.5 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                                        >
                                          {s.archived ? (
                                            <ArchiveRestore className="w-3.5 h-3.5" />
                                          ) : (
                                            <Archive className="w-3.5 h-3.5" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingStudent({ ...s })}
                                          aria-label={`Edit ${s.name}`}
                                          title="Edit Data Santri"
                                          className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeleteTarget({
                                              kind: 'student',
                                              id: s.id,
                                              label: `${s.name} (${formatClassGroupLabel(s.classGroup)})`,
                                            })
                                          }
                                          aria-label={`Hapus ${s.name}`}
                                          title="Hapus Santri"
                                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                      {adminStudents.length > adminStudentsVisibleCount && (
                        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600">
                            Menampilkan <strong className="font-mono-num">{visibleAdminStudents.length}</strong> dari{' '}
                            <strong className="font-mono-num">{adminStudents.length}</strong> santri
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAdminStudentsVisibleCount((prev) => prev + 60)}
                              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
                            >
                              Tampilkan 60 Lagi
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdminStudentsVisibleCount(adminStudents.length)}
                              className="min-h-[34px] px-3 py-1.5 rounded-lg text-sky-700 hover:bg-sky-50 font-semibold transition-colors"
                            >
                              Tampilkan Semua
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SECTION 3: DATA GURU & AKUN AKSES */}
                  {adminSection === 'guru' && (
                    <div className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-4 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
                              {activeUnitFilter === 'TPA'
                                ? 'Ustadz TPA'
                                : activeUnitFilter === 'RA'
                                  ? 'Guru RA'
                                  : 'Guru & Staf'}
                            </h3>
                            <p className="text-xs text-[#5A655E] mt-0.5 tabular-nums">
                              {unitTeachers.length} aktif · Profil, akun &amp; WA
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTeacherExportModal({ open: true, format: 'pdf' })
                              }
                              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#FDF3EC] hover:bg-[#FAE4D4] border border-[#ECC1A1] text-[#B85316] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTeacherExportModal({ open: true, format: 'excel' })
                              }
                              className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                activeUnitFilter === 'RA'
                                  ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
                                  : activeUnitFilter === 'TPA'
                                    ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
                                    : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] border-[#DFD2AE] text-[#0B5E58]'
                              }`}
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>Excel</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setWaInitialTeacherId(undefined);
                                setWaTeacherModalOpen(true);
                              }}
                              className={`min-h-[34px] px-3 py-1.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                activeUnitFilter === 'RA'
                                  ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                                  : activeUnitFilter === 'TPA'
                                    ? 'bg-[#0F766E] hover:bg-[#115E59]'
                                    : 'bg-[#0B5E58] hover:bg-[#084743] border border-[#C59B27]/40'
                              }`}
                              title="Kirim pesan WhatsApp ke Guru / Wali Kelas"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WA</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openTeacherModal()}
                              className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Tambah</span>
                            </button>
                          </div>
                        </div>

                        {/* Filter & Search Bar */}
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-[#5A655E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={teacherSearch}
                              onChange={(e) => setTeacherSearch(e.target.value)}
                              placeholder="Cari nama, jabatan, Gmail..."
                              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                            />
                          </div>
                          <select
                            value={teacherGroupFilter}
                            onChange={(e) => setTeacherGroupFilter(e.target.value)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs bg-white text-[#1A2E23]"
                          >
                            <option value="Semua">Semua ({unitTeachers.length})</option>
                            <optgroup label="Manajemen Yayasan & Unit">
                              <option value="Pembina">Pembina Yayasan</option>
                              <option value="Bendahara Yayasan">Bendahara Yayasan</option>
                              <option value="Bendahara RA">Bendahara RA</option>
                              <option value="Bendahara TPA">Bendahara TPA</option>
                              <option value="Kepala RA">Kepala RA</option>
                              <option value="Kepala TPA">Kepala TPA</option>
                              <option value="Admin">Admin</option>
                              <option value="Staf & Karyawan">Staf &amp; Karyawan</option>
                            </optgroup>
                            <optgroup label="Guru Unit RA">
                              <option value="PG">PG (Play Group)</option>
                              <option value="RA A1">RA A1</option>
                              <option value="RA A2">RA A2</option>
                              <option value="RA B1">RA B1-Mekkah</option>
                              <option value="RA B2">RA B2-Madinah</option>
                            </optgroup>
                            <optgroup label="Ustadz Unit TPA (Halaqah)">
                              {TPA_HALAQAH_GROUPS.map((cg) => (
                                <option key={cg} value={cg}>
                                  {cg}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </div>

                        {filteredTeachers.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[#E6E1D6] py-8 text-center text-xs text-[#5A655E]">
                            Data tidak ditemukan.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                            {filteredTeachers.map((t) => {
                              const linkedAcc = findTeacherAccount(t);
                              const effectivePortalRole: Exclude<UserRole, 'wali'> =
                                linkedAcc && linkedAcc.role !== 'wali'
                                  ? linkedAcc.role
                                  : derivePortalRoleFromClassGroup(t.classGroup);
                              const portalBadge = PORTAL_ROLE_META[effectivePortalRole];
                              const teacherUnit = resolveRecordUnit(t);
                              return (
                                <div
                                  key={t.id}
                                  className="rounded-2xl border border-[#E6E1D6] bg-white hover:border-[#C59B27]/50 hover:shadow-xs p-4 flex flex-col justify-between gap-3 transition-all"
                                >
                                  <div className="space-y-3 min-w-0">
                                    {/* Identitas Guru / Pengajar */}
                                    <div className="flex items-start gap-3 min-w-0">
                                      <div className="shrink-0">
                                        <ProfileAvatar
                                          src={t.photoUrl}
                                          name={t.name}
                                          size="md"
                                          tone={teacherUnit === 'TPA' ? 'emerald' : 'teal'}
                                          editable
                                          ariaLabel={`Ubah foto profil ${t.name}`}
                                          onUpload={(photoUrl, sizeBytes) =>
                                            updateTeacherPhoto(t.id, photoUrl, sizeBytes)
                                          }
                                          onUploadError={(msg) =>
                                            pushToast('Gagal Mengunggah Foto', msg, 'amber')
                                          }
                                        />
                                      </div>
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <h4 className="text-sm font-bold text-[#1A2E23] leading-snug break-words">
                                            {t.name}
                                          </h4>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <span
                                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                                teacherUnit === 'TPA'
                                                  ? 'bg-[#EAF7F6] text-[#0F766E] border-[#B5E0DC]'
                                                  : 'bg-[#EEF3FA] text-[#1B3B6F] border-[#C9D8EE]'
                                              }`}
                                            >
                                              {teacherUnit}
                                            </span>
                                            {t.status === 'Nonaktif' && (
                                              <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold">
                                                Nonaktif
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <p
                                          className={`text-xs font-semibold leading-snug break-words ${
                                            teacherUnit === 'TPA'
                                              ? 'text-[#0F766E]'
                                              : 'text-[#1B3B6F]'
                                          }`}
                                        >
                                          {t.role}
                                        </p>
                                      </div>
                                    </div>

                                    {/* Label Kelas / Halaqah & Hak Akses */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {getTeacherClassGroups(t).map((grp) => (
                                        <span
                                          key={grp}
                                          className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/90 text-slate-700 text-[10.5px] font-semibold leading-tight"
                                        >
                                          {formatClassGroupLabel(grp)}
                                        </span>
                                      ))}
                                      <span
                                        className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold leading-tight ${portalBadge.cls}`}
                                      >
                                        Akses: {portalBadge.label}
                                      </span>
                                    </div>

                                    {/* Ringkasan NIP, No. WA, PIN & Email */}
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 space-y-1.5 text-[11px]">
                                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600 font-mono-num min-w-0">
                                          <span className="font-medium text-slate-700">
                                            {t.nip || '-'}
                                          </span>
                                          <span className="text-slate-300">·</span>
                                          <span className="break-all">
                                            {t.phone || 'Belum ada No. WA'}
                                          </span>
                                        </div>
                                        <span
                                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold inline-flex items-center gap-1 shrink-0 border ${
                                            t.pinMustChange
                                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          }`}
                                          title={
                                            t.pinMustChange
                                              ? 'Masih menggunakan PIN awal/sementara — disarankan segera diganti saat login.'
                                              : 'PIN login WA terenkripsi aman di server.'
                                          }
                                        >
                                          <Lock className="w-3 h-3 shrink-0" />
                                          {t.pinMustChange ? 'PIN Sementara' : 'PIN Terenkripsi'}
                                        </span>
                                      </div>
                                      <div className="flex items-start gap-1.5 min-w-0">
                                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                        {resolveTeacherEmail(t, linkedAcc) ? (
                                          <span
                                            className="text-teal-700 font-medium break-all leading-snug"
                                            title={
                                              linkedAcc?.username
                                                ? `Login Google aktif · Username @${linkedAcc.username}`
                                                : 'Email guru tersimpan'
                                            }
                                          >
                                            {resolveTeacherEmail(t, linkedAcc)}
                                          </span>
                                        ) : (
                                          <span className="text-slate-500 leading-snug">
                                            Login via No. WA + PIN 6 Digit (Gmail opsional)
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Bar Aksi Bawah Kartu */}
                                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setWaInitialTeacherId(t.id);
                                          setWaTeacherModalOpen(true);
                                        }}
                                        aria-label={`Kirim WA ke ${t.name}`}
                                        title={`Kirim WA ke ${t.name}`}
                                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                        <span>WA</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setResetPinTeacher(t);
                                          setTeacherNewPin(generateSecureRandomPin());
                                          setIssuedTeacherOneTimePin(null);
                                          setCopiedTeacherOneTimePin(false);
                                          setTeacherPinErr('');
                                        }}
                                        aria-label={`Reset PIN WA ${t.name}`}
                                        title="Buat / Reset PIN Sementara 6 Digit Login WA"
                                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                                      >
                                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                                        <span>PIN</span>
                                      </button>
                                      {effectivePortalRole !== 'guru' && linkedAcc && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setResetTeacherAccTarget({
                                              account: linkedAcc,
                                              teacherName: t.name,
                                            });
                                            setTeacherResetPwd('');
                                            setTeacherResetErr('');
                                          }}
                                          aria-label={`Reset Password ${t.name}`}
                                          title="Atur / Reset Password Cadangan"
                                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 border border-slate-200 text-slate-700 hover:text-amber-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                                        >
                                          <Lock className="w-3.5 h-3.5 shrink-0" />
                                          <span>Sandi</span>
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openTeacherModal(t)}
                                        aria-label={`Edit ${t.name}`}
                                        title="Edit Profil & Akun Akses"
                                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200/80 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            kind: 'teacher',
                                            id: t.id,
                                            label: t.name,
                                          })
                                        }
                                        aria-label={`Hapus ${t.name}`}
                                        title="Hapus Guru & Akun Tertaut"
                                        className="min-h-[32px] px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 hover:text-rose-700 inline-flex items-center justify-center transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                  )}

                  {/* SECTION 4: PENGUMUMAN SEKOLAH */}
                  {adminSection === 'pengumuman' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                      <form
                        onSubmit={handlePostAnnouncement}
                        className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-serif-brand text-base font-bold text-[#1A2E23]">
                            {editingAnnId ? 'Edit Info' : 'Buat Pengumuman'}
                          </h3>
                          {editingAnnId && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAnnId(null);
                                setAnnTitle('');
                                setAnnContent('');
                              }}
                              className="text-xs font-semibold text-[#5A655E] hover:text-[#1A2E23]"
                            >
                              Batal
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={annTitle}
                          onChange={(e) => setAnnTitle(e.target.value)}
                          placeholder="Judul pengumuman"
                          required
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                          <select
                            value={annTarget}
                            onChange={(e) =>
                              setAnnTarget(e.target.value as typeof annTarget)
                            }
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs bg-white text-[#1A2E23]"
                          >
                            <option value="Semua Wali & Guru">Semua</option>
                            <option value="Wali Murid">Wali Murid</option>
                            <option value="Seluruh Guru">Guru / Ustadz</option>
                            <option value="Staf & Karyawan">Staf</option>
                          </select>
                          <select
                            value={annUnit}
                            onChange={(e) =>
                              setAnnUnit(e.target.value as UnitFilterMode)
                            }
                            aria-label="Cakupan Unit Pengumuman"
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs bg-white text-[#1A2E23] font-semibold"
                          >
                            <option value="ALL">RA &amp; TPA</option>
                            <option value="RA">Unit RA</option>
                            <option value="TPA">Unit TPA</option>
                          </select>
                        </div>
                        <textarea
                          rows={3}
                          value={annContent}
                          onChange={(e) => setAnnContent(e.target.value)}
                          placeholder="Tulis isi pengumuman..."
                          required
                          className="w-full p-3 rounded-xl border border-[#E6E1D6] text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                        />
                        <button
                          type="submit"
                          className="w-full min-h-[40px] py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold transition-colors"
                        >
                          {editingAnnId ? 'Simpan Perubahan' : 'Publikasikan'}
                        </button>
                      </form>

                      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h3 className="font-serif-brand text-base font-bold text-[#1A2E23]">
                              {annArchiveFilter === 'arsip' ? 'Arsip' : 'Pengumuman'}
                            </h3>
                            <div className="inline-flex items-center rounded-xl bg-[#F4F0E6] p-0.5 border border-[#E6E1D6]">
                              <button
                                type="button"
                                onClick={() => setAnnArchiveFilter('aktif')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors ${
                                  annArchiveFilter === 'aktif'
                                    ? unitTheme.activeTabBtn
                                    : 'text-[#5A655E] hover:text-[#1A2E23]'
                                }`}
                              >
                                Aktif ({activeUnitAnnouncements.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => setAnnArchiveFilter('arsip')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums inline-flex items-center gap-1 transition-colors ${
                                  annArchiveFilter === 'arsip'
                                    ? 'bg-[#C59B27] text-white shadow-xs'
                                    : 'text-[#5A655E] hover:text-[#1A2E23]'
                                }`}
                              >
                                <Archive className="w-3 h-3" />
                                <span>Arsip ({archivedUnitAnnouncements.length})</span>
                              </button>
                            </div>
                          </div>
                          {displayedUnitAnnouncements.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const statusLabel =
                                  annArchiveFilter === 'arsip' ? 'Arsip Pengumuman' : 'Pengumuman Resmi';
                                const filename = downloadTableReportPdf({
                                  title: `Rekap ${statusLabel} (${formatUnitLabel(activeUnitFilter)})`,
                                  subtitle: `Tahun Ajaran ${SCHOOL_INFO.academicYear} | Total: ${displayedUnitAnnouncements.length} Pengumuman`,
                                  columns: [
                                    { header: 'No', width: 24 },
                                    { header: 'Tanggal', width: 74 },
                                    { header: 'Judul Pengumuman', width: 135 },
                                    { header: 'Sasaran', width: 85 },
                                    { header: 'Isi Ringkas', width: 205 },
                                  ],
                                  rows: displayedUnitAnnouncements.map((a, idx) => [
                                    idx + 1,
                                    formatDateID(a.date),
                                    a.title,
                                    a.target === 'Guru Kelas' ? 'Seluruh Guru' : a.target,
                                    a.content,
                                  ]),
                                  summaryLabel:
                                    annArchiveFilter === 'arsip'
                                      ? 'TOTAL PENGUMUMAN DIARSIPKAN'
                                      : 'TOTAL PENGUMUMAN TERBIT',
                                  summaryValue: `${displayedUnitAnnouncements.length} Pengumuman`,
                                  filename: `${annArchiveFilter === 'arsip' ? 'Arsip_' : ''}Pengumuman_Yayasan_Cendekia_Nusantara_${SCHOOL_INFO.academicYear.replace(/[^0-9]+/g, '_')}.pdf`,
                                });
                                pushToast(
                                  'PDF Pengumuman Diunduh',
                                  `${filename} (${displayedUnitAnnouncements.length} pengumuman)`,
                                  'sky'
                                );
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#FDF3EC] hover:bg-[#FAE4D4] border border-[#ECC1A1] text-[#B85316] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          )}
                        </div>
                        {displayedUnitAnnouncements.length === 0 ? (
                          <div className="rounded-xl bg-[#F9F7F2] border border-dashed border-[#E6E1D6] p-6 text-center text-xs text-[#5A655E]">
                            {annArchiveFilter === 'arsip'
                              ? 'Belum ada arsip.'
                              : 'Belum ada pengumuman.'}
                          </div>
                        ) : (
                          <div className="divide-y divide-[#EFECE3]">
                            {displayedUnitAnnouncements.map((a) => (
                              <div
                                key={a.id}
                                className="py-3 first:pt-1 last:pb-0 flex items-start justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="font-semibold text-[#1A2E23] leading-snug">
                                    {a.title}
                                  </div>
                                  <div className={`text-[11px] font-medium ${unitTheme.accentText}`}>
                                    {a.unit === 'TPA'
                                      ? 'TPA'
                                      : a.unit === 'RA'
                                        ? 'RA'
                                        : 'RA & TPA'}{' '}
                                    · {a.target === 'Guru Kelas' ? 'Guru' : a.target} ·{' '}
                                    {formatDateID(a.date)}
                                    {a.archived ? ' · Arsip' : ''}
                                  </div>
                                  <p className="text-xs text-[#5A655E] line-clamp-2">
                                    {a.content}
                                  </p>
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setAnnouncementArchiveStatus(a.id, !a.archived)}
                                    title={
                                      a.archived
                                        ? 'Pulihkan pengumuman dari arsip (tampilkan kembali di akun Guru & Wali)'
                                        : 'Arsipkan pengumuman (otomatis diarsipkan di akun Guru & Wali)'
                                    }
                                    aria-label={
                                      a.archived
                                        ? 'Pulihkan pengumuman dari arsip'
                                        : 'Arsipkan pengumuman'
                                    }
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      a.archived
                                        ? 'text-[#0F766E] hover:bg-[#EAF7F6]'
                                        : 'text-[#5A655E] hover:bg-[#FBF6E9] hover:text-[#7D5E10]'
                                    }`}
                                  >
                                    {a.archived ? (
                                      <ArchiveRestore className="w-3.5 h-3.5" />
                                    ) : (
                                      <Archive className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditAnnouncement(a)}
                                    title="Edit pengumuman"
                                    aria-label="Edit pengumuman"
                                    className="p-1.5 rounded-lg text-[#5A655E] hover:bg-[#F4EFE0] hover:text-[#0B5E58] transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: 'announcement',
                                        id: a.id,
                                        label: a.title,
                                      })
                                    }
                                    title="Hapus pengumuman"
                                    aria-label="Hapus pengumuman"
                                    className="p-1.5 rounded-lg text-[#5A655E] hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SECTION 5: KALENDER AKADEMIK */}
                  {adminSection === 'kalender' && (
                    <AcademicCalendarPanel
                      canManage
                      viewerRole={yayasanRole}
                      unitFilter={activeUnitFilter}
                      openAddTrigger={calendarAddTrigger}
                      initialAddDate={calendarAddDate}
                    />
                  )}

                  {/* SECTION 6: AKUN WALI MURID */}
                  {adminSection === 'akun' && (
                    <AccountManagementPanel
                      onOpenTeachers={() => setAdminSection('guru')}
                      unitFilter={activeUnitFilter}
                    />
                  )}

                  {/* SECTION 7: PENGATURAN / PROFIL YAYASAN & TAUTAN MEDIA SOSIAL */}
                  {adminSection === 'pengaturan' && (
                    <div className="space-y-6">
                      <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900">
                              Profil {SCHOOL_INFO.name}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                              {SCHOOL_INFO.address} · Layanan Terpadu Unit RA &amp; TPA
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-xs font-semibold shrink-0">
                          Pengaturan Yayasan
                        </span>
                      </section>
                      <SupabaseFullMigrationCard />
                      <SocialMediaAdminSettingsCard />
                    </div>
                  )}
                </div>
              )}

              {/* Media Sosial Resmi Yayasan (disembunyikan di beranda m-banking mobile Admin & Bendahara agar tetap lega) */}
              <div className={isMobileBankingHome ? 'hidden md:block' : ''}>
                <SocialMediaFollowBar
                  variant="card"
                  label="Follow Us On Social Media"
                  description="Lihat dan bagikan dokumentasi kegiatan resmi RA & TPA Cendekia Nusantara melalui Instagram, TikTok, dan YouTube."
                  className="mt-6"
                />
              </div>
            </>
          )}
          </Suspense>
        </main>
      </div>

      {/* Mobile Slide-Up Menu Sheet for Admin / Kepala */}
      {isAdminOrKepalaRole && (
        <MobileAdminMoreSheet
          open={showMobileMoreSheet}
          onClose={() => setShowMobileMoreSheet(false)}
          roleTitle={activeRoleMeta.title}
          displayName={getRoleDisplayName(yayasanRole)}
          isTpa={activeUnitFilter === 'TPA' || yayasanRole === 'kepala_tpa'}
          canSwitchRole={canSwitchYayasanRole}
          roles={ROLE_META.filter(
            (r) => r.id !== 'bendahara_tpa' && r.id !== 'bendahara_ra'
          ).map((r) => ({ id: r.id, title: r.title }))}
          activeRole={yayasanRole}
          onSwitchRole={(nextRole) => {
            setYayasanRole(nextRole);
            if (nextRole === 'kepala_tpa' || nextRole === 'bendahara_tpa') {
              setSelectedUnitFilter('TPA');
            } else if (nextRole === 'admin' || nextRole === 'bendahara_ra') {
              setSelectedUnitFilter('RA');
            } else {
              setSelectedUnitFilter('ALL');
            }
            setActiveTab('overview');
          }}
          canAccessSurat={canAccessSuratResmi}
          canAccessPpdb={canAccessPpdb}
          canAccessTeacherRecap={canAccessTeacherAttendanceRecap}
          canAccessSettings={canAccessPengaturan}
          onOpenSection={(section) => {
            setAdminSection(section);
            setActiveTab('overview');
          }}
          onOpenTab={(tab) => setActiveTab(tab)}
          onOpenAddStudent={() => {
            const defaultUnit: SchoolUnit =
              yayasanRole === 'kepala_tpa' || activeUnitFilter === 'TPA' ? 'TPA' : 'RA';
            setNewStuUnit(defaultUnit);
            setNewStuClass(getDefaultClassGroupForUnit(defaultUnit));
            setAdminSection('murid');
            setActiveTab('overview');
            setShowAddStudentModal(true);
          }}
          onOpenAddTeacher={() => {
            setAdminSection('guru');
            setActiveTab('overview');
            openTeacherModal();
          }}
          onOpenQrScanner={() => setQrScannerState({ open: true, tab: 'absensi' })}
          onOpenWhatsApp={() => {
            setWaInitialContactId(undefined);
            setWaModalOpen(true);
          }}
          onOpenLogout={() => setShowLogoutConfirm(true)}
        />
      )}

      {/* Mobile Slide-Up Menu Sheet for Bendahara */}
      {isBendahara && (
        <MobileBendaharaMoreSheet
          open={showMobileMoreSheet}
          onClose={() => setShowMobileMoreSheet(false)}
          roleTitle={activeRoleMeta.title}
          displayName={getRoleDisplayName(yayasanRole)}
          unitFilter={activeUnitFilter}
          canSwitchRole={canSwitchYayasanRole}
          roles={ROLE_META.filter(
            (r) => r.id !== 'bendahara_tpa' && r.id !== 'bendahara_ra'
          ).map((r) => ({ id: r.id, title: r.title }))}
          activeRole={yayasanRole}
          onSwitchRole={(nextRole) => {
            setYayasanRole(nextRole);
            if (nextRole === 'kepala_tpa' || nextRole === 'bendahara_tpa') {
              setSelectedUnitFilter('TPA');
            } else if (nextRole === 'admin' || nextRole === 'bendahara_ra') {
              setSelectedUnitFilter('RA');
            } else {
              setSelectedUnitFilter('ALL');
            }
            setActiveTab('overview');
          }}
          pendingTransferCount={pendingTransferBatches.length}
          pendingSavingsCount={activeUnitFilter === 'TPA' ? 0 : pendingSavings.length}
          unreadAnnouncementCount={bendaharaUnreadAnnCount}
          onOpenSection={(section) => {
            setBendaharaSection(section);
            setActiveTab('overview');
          }}
          onOpenTab={(tab) => setActiveTab(tab)}
          onOpenNewBill={() => {
            const defaultCat: BillCategory =
              yayasanRole === 'bendahara_ra'
                ? 'SPP'
                : yayasanRole === 'bendahara_tpa'
                  ? 'Syahriah TPA'
                  : activeUnitFilter === 'TPA'
                    ? 'Syahriah TPA'
                    : 'SPP';
            openCreateBillForCategory(defaultCat);
          }}
          onOpenNewCash={() => {
            const targetCashUnit: SchoolUnit =
              yayasanRole === 'bendahara_ra'
                ? 'RA'
                : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
                  ? 'TPA'
                  : 'RA';
            setCashUnit(targetCashUnit);
            if (targetCashUnit === 'RA' && cashCategory === 'Syahriah TPA') {
              setCashCategory('Operasional');
            } else if (
              targetCashUnit === 'TPA' &&
              (cashCategory === 'SPP' ||
                cashCategory === 'Uang Ekskul' ||
                cashCategory === 'Tabungan Wajib' ||
                cashCategory === 'Tabungan Harian')
            ) {
              setCashCategory('Syahriah TPA');
            }
            setShowNewCashModal(true);
          }}
          onOpenQrScanner={() =>
            setQrScannerState({
              open: true,
              tab:
                bendaharaSection === 'tabungan' && activeUnitFilter !== 'TPA'
                  ? 'tabungan'
                  : 'keuangan',
            })
          }
          onOpenWhatsApp={() => {
            setWaInitialContactId(undefined);
            setWaModalOpen(true);
          }}
          onOpenLogout={() => setShowLogoutConfirm(true)}
        />
      )}

      {/* Mobile Bottom Navigation */}
      {isAdminOrKepalaRole ? (
        <nav
          aria-label="Navigasi Bawah Mobile Admin"
          className="md:hidden fixed bottom-3 left-3 right-3 z-30 pb-safe no-print pointer-events-none"
        >
          <div className="pointer-events-auto relative mx-auto max-w-md h-[64px] rounded-[28px] bg-white/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_14px_34px_-10px_rgba(17,45,87,0.28)] grid grid-cols-5 items-center px-2">
            {/* 1. Home */}
            <button
              type="button"
              onClick={() => {
                setAdminSection('ringkasan');
                setActiveTab('overview');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && adminSection === 'ringkasan'
                  ? 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Home className="w-5 h-5" />
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && adminSection === 'ringkasan'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Home
              </span>
            </button>

            {/* 2. Absensi */}
            <button
              type="button"
              onClick={() => {
                setAdminSection('monitoring');
                setActiveTab('overview');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && adminSection === 'monitoring'
                  ? 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <CalendarDays className="w-5 h-5" />
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && adminSection === 'monitoring'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Absensi
              </span>
            </button>

            {/* 3. Center Floating QR Scan Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => setQrScannerState({ open: true, tab: 'absensi' })}
                aria-label="Scan QR Kartu"
                className={`-mt-7 w-14 h-14 rounded-full text-white flex items-center justify-center border-4 border-[#F9F7F2] shadow-[0_10px_24px_-6px_rgba(17,45,87,0.5)] active:scale-95 transition-transform ${
                  activeUnitFilter === 'TPA'
                    ? 'bg-gradient-to-br from-[#0F766E] to-[#115E59]'
                    : 'bg-gradient-to-br from-[#1B3B6F] to-[#112D57]'
                }`}
              >
                <QrCode className="w-6 h-6 text-[#F5E7B8]" />
              </button>
            </div>

            {/* 4. Pengumuman */}
            <button
              type="button"
              onClick={() => {
                setAdminSection('pengumuman');
                setActiveTab('overview');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && adminSection === 'pengumuman'
                  ? 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Megaphone className="w-5 h-5" />
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && adminSection === 'pengumuman'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Info
              </span>
            </button>

            {/* 5. Menu / Lainnya */}
            <button
              type="button"
              onClick={() => setShowMobileMoreSheet(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 text-slate-400 hover:text-[#112D57] transition-colors"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-tight">Menu</span>
            </button>
          </div>
        </nav>
      ) : isBendahara ? (
        <nav
          aria-label="Navigasi Bawah Mobile Bendahara"
          className="md:hidden fixed bottom-3 left-3 right-3 z-30 pb-safe no-print pointer-events-none"
        >
          <div className="pointer-events-auto relative mx-auto max-w-md h-[64px] rounded-[28px] bg-white/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_14px_34px_-10px_rgba(17,45,87,0.28)] grid grid-cols-5 items-center px-2">
            {/* 1. Home */}
            <button
              type="button"
              onClick={() => {
                setBendaharaSection('ringkasan');
                setActiveTab('overview');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && bendaharaSection === 'ringkasan'
                  ? activeUnitFilter === 'TPA'
                    ? 'text-[#0F766E]'
                    : 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Home className="w-5 h-5" />
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && bendaharaSection === 'ringkasan'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Home
              </span>
            </button>

            {/* 2. Buku Kas */}
            <button
              type="button"
              onClick={() => {
                setBendaharaSection('kas_tagihan');
                setActiveTab('overview');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && bendaharaSection === 'kas_tagihan'
                  ? activeUnitFilter === 'TPA'
                    ? 'text-[#0F766E]'
                    : 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && bendaharaSection === 'kas_tagihan'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Kas
              </span>
            </button>

            {/* 3. Center Floating QR Scan Keuangan Button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() =>
                  setQrScannerState({
                    open: true,
                    tab:
                      bendaharaSection === 'tabungan' && activeUnitFilter !== 'TPA'
                        ? 'tabungan'
                        : 'keuangan',
                  })
                }
                aria-label="Scan QR Kartu Keuangan"
                className={`-mt-7 w-14 h-14 rounded-full text-white flex items-center justify-center border-4 border-[#F9F7F2] shadow-[0_10px_24px_-6px_rgba(17,45,87,0.5)] active:scale-95 transition-transform ${
                  activeUnitFilter === 'TPA'
                    ? 'bg-gradient-to-br from-[#0F766E] to-[#115E59]'
                    : 'bg-gradient-to-br from-[#1B3B6F] to-[#112D57]'
                }`}
              >
                <QrCode className="w-6 h-6 text-[#F5E7B8]" />
              </button>
            </div>

            {/* 4. Bukti Transfer */}
            <button
              type="button"
              onClick={() => {
                setBendaharaSection('bukti_transfer');
                setActiveTab('overview');
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
                activeTab === 'overview' && bendaharaSection === 'bukti_transfer'
                  ? activeUnitFilter === 'TPA'
                    ? 'text-[#0F766E]'
                    : 'text-[#112D57]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <div className="relative">
                <FileImage className="w-5 h-5" />
                {pendingTransferBatches.length + pendingCashBatches.length > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#D96B27] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {pendingTransferBatches.length + pendingCashBatches.length}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] leading-tight ${
                  activeTab === 'overview' && bendaharaSection === 'bukti_transfer'
                    ? 'font-bold'
                    : 'font-medium'
                }`}
              >
                Bukti
              </span>
            </button>

            {/* 5. Menu / Lainnya */}
            <button
              type="button"
              onClick={() => setShowMobileMoreSheet(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1 text-slate-400 hover:text-[#112D57] transition-colors"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-tight">Menu</span>
            </button>
          </div>
        </nav>
      ) : (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E1D6] pb-safe no-print">
        <div
          className={
            canSwitchYayasanRole
              ? 'flex h-16 items-stretch overflow-x-auto px-1.5 gap-0.5'
              : 'grid h-16 items-stretch grid-cols-4 px-1'
          }
        >
          {(canSwitchYayasanRole
            ? ROLE_META.filter((r) => r.id !== 'bendahara_tpa' && r.id !== 'bendahara_ra')
            : ROLE_META.filter((r) => r.id === yayasanRole)
          ).map((r) => {
            const Icon = r.icon;
            const active = yayasanRole === r.id && activeTab === 'overview';
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  if (canSwitchYayasanRole) {
                    setYayasanRole(r.id);
                    if (r.id === 'kepala_tpa' || r.id === 'bendahara_tpa') {
                      setSelectedUnitFilter('TPA');
                    } else if (r.id === 'admin' || r.id === 'bendahara_ra') {
                      setSelectedUnitFilter('RA');
                    } else {
                      setSelectedUnitFilter('ALL');
                    }
                  }
                  setActiveTab('overview');
                }}
                className={`relative h-full flex flex-col items-center justify-center gap-1 py-1.5 transition-colors ${
                  canSwitchYayasanRole ? 'min-w-[68px] px-2 shrink-0' : 'min-w-0 px-1'
                } ${active ? unitTheme.accentText : 'text-[#5A655E] hover:text-[#1A2E23]'}`}
              >
                {active && (
                  <span
                    className={`absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full ${unitTheme.indicatorBg}`}
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-5 h-5 shrink-0" />
                <span
                  className={`text-[10px] leading-tight whitespace-nowrap truncate max-w-full ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {r.id === 'bendahara_ra'
                    ? 'Bend. RA'
                    : r.id === 'bendahara_tpa'
                      ? 'Bend. TPA'
                      : r.title.split(' ')[0]}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveTab('kalender')}
            className={`relative h-full flex flex-col items-center justify-center gap-1 py-1.5 transition-colors ${
              canSwitchYayasanRole ? 'min-w-[68px] px-2 shrink-0' : 'min-w-0 px-1'
            } ${activeTab === 'kalender' ? unitTheme.accentText : 'text-[#5A655E] hover:text-[#1A2E23]'}`}
          >
            {activeTab === 'kalender' && (
              <span
                className={`absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full ${unitTheme.indicatorBg}`}
                aria-hidden="true"
              />
            )}
            <CalendarDays className="w-5 h-5 shrink-0" />
            <span
              className={`text-[10px] leading-tight whitespace-nowrap ${
                activeTab === 'kalender' ? 'font-bold' : 'font-medium'
              }`}
            >
              Kalender
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('excel')}
            className={`relative h-full flex flex-col items-center justify-center gap-1 py-1.5 transition-colors ${
              canSwitchYayasanRole ? 'min-w-[68px] px-2 shrink-0' : 'min-w-0 px-1'
            } ${activeTab === 'excel' ? unitTheme.accentText : 'text-[#5A655E] hover:text-[#1A2E23]'}`}
          >
            {activeTab === 'excel' && (
              <span
                className={`absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full ${unitTheme.indicatorBg}`}
                aria-hidden="true"
              />
            )}
            <FileSpreadsheet className="w-5 h-5 shrink-0" />
            <span
              className={`text-[10px] leading-tight whitespace-nowrap ${
                activeTab === 'excel' ? 'font-bold' : 'font-medium'
              }`}
            >
              Excel
            </span>
          </button>
          {!canSwitchYayasanRole && (
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="relative h-full min-w-0 px-1 py-1.5 flex flex-col items-center justify-center gap-1 text-rose-600"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
                Keluar
              </span>
            </button>
          )}
        </div>
      </nav>
      )}

      {/* Modal Buat Tagihan Baru (Bendahara) */}
      {showNewBillModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateBill}
            className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Terbitkan Tagihan Baru
                </h3>
                <p className="text-xs text-slate-500">
                  Langsung muncul di menu Tagihan Portal Wali Murid
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewBillModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const showRAOptions =
                yayasanRole !== 'bendahara_tpa' && activeUnitFilter !== 'TPA';
              const showTPAOptions =
                yayasanRole !== 'bendahara_ra' && activeUnitFilter !== 'RA';
              const showAllCombined = showRAOptions && showTPAOptions;
              const sortedActiveStudents = [...unitStudents]
                .filter((s) => !s.archived && s.status !== 'Nonaktif')
                .sort((a, b) => a.name.localeCompare(b.name, 'id'));
              const selectedIndividualStudent = sortedActiveStudents.find(
                (s) => s.id === billTarget
              );

              return (
                <div className="grid grid-cols-1 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Target Kelompok / Santri
                    </label>
                    <select
                      value={billTarget}
                      onChange={(e) => setBillTarget(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
                    >
                      {showAllCombined && (
                        <option value="Semua">Semua Siswa &amp; Santri (RA + TPA)</option>
                      )}
                      {showRAOptions && (
                        <option value="Semua RA">Semua Siswa Unit RA (PG - B2)</option>
                      )}
                      {showTPAOptions && (
                        <option value="Semua TPA">Semua Santri Unit TPA (Semua Halaqah)</option>
                      )}
                      {showRAOptions && (
                        <optgroup label="Kelompok Kelas — Unit RA">
                          <option value="PG">Kelompok PG (Play Group)</option>
                          <option value="RA A1">Kelompok RA A1</option>
                          <option value="RA A2">Kelompok RA A2</option>
                          <option value="RA B1">Kelompok RA B1-Mekkah</option>
                          <option value="RA B2">Kelompok RA B2-Madinah</option>
                        </optgroup>
                      )}
                      {showTPAOptions && (
                        <optgroup label="Halaqah Mengaji — Unit TPA">
                          {TPA_HALAQAH_GROUPS.map((cg) => (
                            <option key={cg} value={cg}>
                              {cg}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {sortedActiveStudents.length > 0 && (
                        <optgroup label="Per Individu Siswa / Santri">
                          {sortedActiveStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} — {formatClassGroupLabel(s.classGroup)} ({resolveRecordUnit(s)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    {selectedIndividualStudent && (
                      <p className="mt-1.5 text-xs text-slate-600 leading-snug break-words">
                        Target terpilih:{' '}
                        <span className="font-semibold text-slate-900">
                          {selectedIndividualStudent.name}
                        </span>{' '}
                        · {formatClassGroupLabel(selectedIndividualStudent.classGroup)} (Unit{' '}
                        {resolveRecordUnit(selectedIndividualStudent)})
                      </p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kategori Pos
                    </label>
                    <select
                      value={billCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value as BillCategory;
                        const preset = getBillCategoryPreset(nextCat, billMonth);
                        setBillCategory(nextCat);
                        setBillTitle(preset.title);
                        setBillDesc(preset.desc);
                        setBillAmount(preset.amount);
                        if (yayasanRole === 'bendahara_ra' || activeUnitFilter === 'RA') {
                          if (billTarget === 'Semua' || billTarget === 'Semua TPA') {
                            setBillTarget('Semua RA');
                          }
                        } else if (
                          yayasanRole === 'bendahara_tpa' ||
                          activeUnitFilter === 'TPA'
                        ) {
                          if (billTarget === 'Semua' || billTarget === 'Semua RA') {
                            setBillTarget('Semua TPA');
                          }
                        } else if (
                          nextCat === 'Syahriah TPA' &&
                          (billTarget === 'Semua' || billTarget === 'Semua RA')
                        ) {
                          setBillTarget('Semua TPA');
                        } else if (nextCat !== 'Syahriah TPA' && billTarget === 'Semua TPA') {
                          setBillTarget('Semua RA');
                        }
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
                    >
                      {showRAOptions && (
                        <option value="SPP">SPP Unit RA (Rp 380.000)</option>
                      )}
                      {showTPAOptions && (
                        <option value="Syahriah TPA">Syahriah TPA (Rp 100.000)</option>
                      )}
                      {showRAOptions && (
                        <option value="Uang Ekskul">Uang Ekskul (Rp 50.000)</option>
                      )}
                      <option value="Uang Kegiatan">Uang Kegiatan</option>
                      {showRAOptions && (
                        <option value="Tabungan Wajib">Tabungan Wajib (Rp 20.000)</option>
                      )}
                    </select>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Tagihan
              </label>
              <input
                type="text"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Keterangan Singkat
              </label>
              <input
                type="text"
                value={billDesc}
                onChange={(e) => setBillDesc(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Contoh: 380.000"
                  value={billAmount > 0 ? billAmount.toLocaleString('id-ID') : ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setBillAmount(digits === '' ? 0 : Number(digits));
                  }}
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jatuh Tempo
                </label>
                <input
                  type="date"
                  value={billDue}
                  onChange={(e) => setBillDue(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Periode Bulan
              </label>
              <input
                type="text"
                value={billMonth}
                onChange={(e) => setBillMonth(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
            >
              Terbitkan Tagihan Sekarang
            </button>
          </form>
        </div>
      )}

      {/* Modal Catat Transaksi Kas (Bendahara) */}
      {showNewCashModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddCashEntry}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Catat Transaksi Buku Kas Umum
              </h3>
              <button
                type="button"
                onClick={() => setShowNewCashModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className={`grid gap-2 ${
                yayasanRole === 'bendahara_ra' || yayasanRole === 'bendahara_tpa'
                  ? 'grid-cols-1'
                  : 'grid-cols-2'
              }`}
            >
              {(yayasanRole === 'bendahara_ra'
                ? (['RA'] as const)
                : yayasanRole === 'bendahara_tpa'
                  ? (['TPA'] as const)
                  : (['RA', 'TPA'] as const)
              ).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setCashUnit(u)}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold border transition-colors ${
                    cashUnit === u
                      ? u === 'TPA'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {u === 'RA' ? 'Unit RA (Raudhatul Athfal)' : 'Unit TPA (Al-Qur\u2019an)'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['Masuk', 'Keluar'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCashType(t)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                    cashType === t
                      ? 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Uang {t}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kategori Pos
              </label>
              <select
                value={cashCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as CashbookCategory;
                  setCashCategory(nextCat);
                  if (nextCat === 'Syahriah TPA') setCashUnit('TPA');
                }}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Operasional">Operasional</option>
                <option value="ATK">ATK</option>
                <option value="Konsumsi">Konsumsi</option>
                <option value="Uang Kegiatan">Uang Kegiatan</option>
                {yayasanRole !== 'bendahara_tpa' && cashUnit !== 'TPA' && (
                  <option value="Uang Ekskul">Uang Ekskul</option>
                )}
                {yayasanRole !== 'bendahara_tpa' && cashUnit !== 'TPA' && (
                  <option value="SPP">SPP (Unit RA)</option>
                )}
                {yayasanRole !== 'bendahara_ra' && (
                  <option value="Syahriah TPA">Syahriah TPA (Unit TPA)</option>
                )}
                {yayasanRole !== 'bendahara_tpa' && cashUnit !== 'TPA' && (
                  <option value="Tabungan Wajib">Tabungan Wajib</option>
                )}
                {yayasanRole !== 'bendahara_tpa' && cashUnit !== 'TPA' && (
                  <option value="Tabungan Harian">Tabungan Harian</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Uraian Transaksi
              </label>
              <input
                type="text"
                value={cashDesc}
                onChange={(e) => setCashDesc(e.target.value)}
                placeholder="Contoh: Pembelian konsumsi rapat komite wali murid"
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min={1000}
                step={5000}
                value={cashAmount}
                onChange={(e) => setCashAmount(Number(e.target.value))}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-semibold transition-colors"
            >
              Simpan ke Buku Kas Umum
            </button>
          </form>
        </div>
      )}

      {/* Modal Tambah Santri Baru (Admin) */}
      {showAddStudentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddStudent}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-3.5 pb-safe max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Tambah Data Santri Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStudentModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const availableUnits: readonly ('RA' | 'TPA')[] =
                activeUnitFilter === 'RA'
                  ? (['RA'] as const)
                  : activeUnitFilter === 'TPA'
                    ? (['TPA'] as const)
                    : (['RA', 'TPA'] as const);
              return (
                <div
                  className={`grid gap-2 ${
                    availableUnits.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {availableUnits.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        setNewStuUnit(u);
                        setNewStuClass(getDefaultClassGroupForUnit(u));
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold border transition-colors ${
                        newStuUnit === u
                          ? u === 'TPA'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-sky-50 border-sky-500 text-sky-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {u === 'RA' ? 'Unit RA (Siswa)' : 'Unit TPA (Santri)'}
                    </button>
                  ))}
                </div>
              );
            })()}

            <ProfilePhotoField
              label={newStuUnit === 'TPA' ? 'Foto Profil Santri TPA' : 'Foto Profil Siswa RA'}
              name={newStuName || (newStuUnit === 'TPA' ? 'Santri Baru' : 'Siswa Baru')}
              photoUrl={newStuPhoto}
              onChange={(url) => setNewStuPhoto(url)}
              onError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
            />

            <input
              type="text"
              value={newStuName}
              onChange={(e) => setNewStuName(e.target.value)}
              placeholder={newStuUnit === 'TPA' ? 'Nama lengkap santri TPA...' : 'Nama lengkap siswa RA...'}
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newStuNick}
                onChange={(e) => setNewStuNick(e.target.value)}
                placeholder="Nama panggilan..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={newStuGender}
                onChange={(e) => setNewStuGender(e.target.value as 'L' | 'P')}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {newStuUnit === 'TPA' ? 'Halaqah / Kelompok' : 'Kelas'}
              </label>
              <select
                value={newStuClass}
                onChange={(e) => setNewStuClass(e.target.value as ClassGroup)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {getClassGroupsForUnit(newStuUnit).map((cg) => (
                  <option key={cg} value={cg}>
                    {formatClassGroupLabel(cg)}
                  </option>
                ))}
              </select>
            </div>
            <BirthPlaceDateFields
              value={newStuBirth}
              onChange={setNewStuBirth}
              resetKey={showAddStudentModal ? 'add-student-open' : 'add-student-closed'}
              idPrefix="add-student-birth"
            />
            {newStuUnit === 'TPA' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <div>
                  <label className="block text-xs font-medium text-emerald-900 mb-1">
                    Tingkat Mengaji
                  </label>
                  <select
                    value={newStuMengajiLevel}
                    onChange={(e) =>
                      setNewStuMengajiLevel(e.target.value as MengajiLevel | '')
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white text-slate-800"
                  >
                    <option value="">Pilih Tingkat Mengaji...</option>
                    <option value="Al Qur'an">Al Qur'an</option>
                    <option value="Iqro">Iqro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-900 mb-1">
                    Rincian Level
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    list="tpa-mengaji-detail-options-add"
                    value={newStuMengajiDetail}
                    onChange={(e) => setNewStuMengajiDetail(e.target.value)}
                    placeholder={
                      newStuMengajiLevel === "Al Qur'an"
                        ? 'Contoh: Juz 1 / QS. Al-Baqarah hal. 12'
                        : 'Contoh: Iqro 3 hal. 15'
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white"
                  />
                  <datalist id="tpa-mengaji-detail-options-add">
                    {newStuMengajiLevel === "Al Qur'an"
                      ? Array.from({ length: 30 }, (_, idx) => (
                          <option key={`add-juz-${idx + 1}`} value={`Juz ${idx + 1}`} />
                        ))
                      : [1, 2, 3, 4, 5, 6].map((jilid) => (
                          <option key={`add-iqro-${jilid}`} value={`Iqro ${jilid}`} />
                        ))}
                  </datalist>
                </div>
              </div>
            )}
            <input
              type="text"
              value={newStuParent}
              onChange={(e) => setNewStuParent(e.target.value)}
              placeholder="Nama Orang Tua / Wali..."
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={newStuPhone}
              onChange={(e) => setNewStuPhone(e.target.value)}
              placeholder="Nomor HP Orang Tua..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newStuAddr}
                onChange={(e) => setNewStuAddr(e.target.value)}
                placeholder="Alamat domisili..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                aria-label="Tahun Ajaran Santri Baru"
                value={newStuAcademicYear}
                onChange={(e) => setNewStuAcademicYear(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white"
              >
                {academicYearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    T.A {yr}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
            >
              Simpan Santri Baru
            </button>
          </form>
        </div>
      )}

      {/* Modal Edit Data Santri (Admin / Pembina) */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const resolvedEditUnit = resolveRecordUnit(editingStudent);
              updateStudent(editingStudent.id, {
                unit: resolvedEditUnit,
                nis: editingStudent.nis,
                name: editingStudent.name,
                nickname: editingStudent.nickname,
                gender: editingStudent.gender,
                classGroup: editingStudent.classGroup,
                mengajiLevel:
                  resolvedEditUnit === 'TPA'
                    ? editingStudent.mengajiLevel || undefined
                    : undefined,
                mengajiDetail:
                  resolvedEditUnit === 'TPA'
                    ? editingStudent.mengajiDetail?.trim() || undefined
                    : undefined,
                birthPlaceDate: editingStudent.birthPlaceDate,
                parentName: editingStudent.parentName,
                parentPhone: editingStudent.parentPhone,
                address: editingStudent.address,
                status: editingStudent.status,
                photoUrl: editingStudent.photoUrl,
                academicYear: editingStudent.academicYear || SCHOOL_INFO.academicYear,
              });
              setEditingStudent(null);
            }}
            className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-3.5 pb-safe max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit Data Master Santri
                </h3>
                <p className="text-xs text-slate-500">
                  Perubahan langsung tersinkronisasi ke Portal Wali &amp; Guru Kelas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ProfilePhotoField
              label="Foto Profil Santri"
              name={editingStudent.name}
              photoUrl={editingStudent.photoUrl}
              onChange={(url) =>
                setEditingStudent({ ...editingStudent, photoUrl: url })
              }
              onError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
                <input
                  type="text"
                  value={editingStudent.nis}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, nis: e.target.value })
                  }
                  required
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editingStudent.status}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      status: e.target.value as 'Aktif' | 'Nonaktif',
                    })
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Santri
              </label>
              <input
                type="text"
                value={editingStudent.name}
                onChange={(e) =>
                  setEditingStudent({ ...editingStudent, name: e.target.value })
                }
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            {(() => {
              const isRaStudentContext =
                activeUnitFilter === 'RA' ||
                resolveRecordUnit(editingStudent) === 'RA';
              const isTpaStudentContext =
                activeUnitFilter === 'TPA' ||
                resolveRecordUnit(editingStudent) === 'TPA';
              const availableUnits: readonly ('RA' | 'TPA')[] = isRaStudentContext
                ? (['RA'] as const)
                : isTpaStudentContext
                  ? (['TPA'] as const)
                  : (['RA', 'TPA'] as const);
              return (
                <div
                  className={`grid gap-2 ${
                    availableUnits.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {availableUnits.map((u) => {
                    const active = resolveRecordUnit(editingStudent) === u;
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          const allowed = getClassGroupsForUnit(u);
                          const nextClass = allowed.includes(editingStudent.classGroup)
                            ? editingStudent.classGroup
                            : getDefaultClassGroupForUnit(u);
                          setEditingStudent({
                            ...editingStudent,
                            unit: u,
                            classGroup: nextClass,
                          });
                        }}
                        className={`min-h-[36px] rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? u === 'TPA'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : 'bg-sky-50 border-sky-500 text-sky-800'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {u === 'RA' ? 'Unit RA (Siswa)' : 'Unit TPA (Santri)'}
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Panggilan</label>
                <input
                  type="text"
                  value={editingStudent.nickname}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, nickname: e.target.value })
                  }
                  required
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={editingStudent.gender}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      gender: e.target.value as 'L' | 'P',
                    })
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {resolveRecordUnit(editingStudent) === 'TPA' ? 'Halaqah' : 'Kelompok'}
                </label>
                <select
                  value={editingStudent.classGroup}
                  title={formatClassGroupLabel(editingStudent.classGroup)}
                  onChange={(e) => {
                    const nextClass = e.target.value as ClassGroup;
                    setEditingStudent({
                      ...editingStudent,
                      classGroup: nextClass,
                      unit: isTPAClassGroup(nextClass) ? 'TPA' : 'RA',
                    });
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {getClassGroupsForUnit(resolveRecordUnit(editingStudent)).map((cg) => (
                    <option key={cg} value={cg}>
                      {formatClassGroupLabel(cg)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {resolveRecordUnit(editingStudent) === 'TPA' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <div>
                  <label className="block text-xs font-medium text-emerald-900 mb-1">
                    Tingkat Mengaji
                  </label>
                  <select
                    value={editingStudent.mengajiLevel || ''}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        mengajiLevel: (e.target.value || undefined) as
                          | MengajiLevel
                          | undefined,
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white text-slate-800"
                  >
                    <option value="">Pilih Tingkat Mengaji...</option>
                    <option value="Al Qur'an">Al Qur'an</option>
                    <option value="Iqro">Iqro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-emerald-900 mb-1">
                    Rincian Level
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    list="tpa-mengaji-detail-options-edit"
                    value={editingStudent.mengajiDetail || ''}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        mengajiDetail: e.target.value,
                      })
                    }
                    placeholder={
                      editingStudent.mengajiLevel === "Al Qur'an"
                        ? 'Contoh: Juz 1 / QS. Al-Baqarah hal. 12'
                        : 'Contoh: Iqro 3 hal. 15'
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white"
                  />
                  <datalist id="tpa-mengaji-detail-options-edit">
                    {editingStudent.mengajiLevel === "Al Qur'an"
                      ? Array.from({ length: 30 }, (_, idx) => (
                          <option key={`edit-juz-${idx + 1}`} value={`Juz ${idx + 1}`} />
                        ))
                      : [1, 2, 3, 4, 5, 6].map((jilid) => (
                          <option key={`edit-iqro-${jilid}`} value={`Iqro ${jilid}`} />
                        ))}
                  </datalist>
                </div>
              </div>
            )}

            <BirthPlaceDateFields
              value={editingStudent.birthPlaceDate}
              onChange={(nextVal) =>
                setEditingStudent({ ...editingStudent, birthPlaceDate: nextVal })
              }
              resetKey={editingStudent.id}
              idPrefix="edit-student-birth"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Orang Tua / Wali
                </label>
                <input
                  type="text"
                  maxLength={140}
                  placeholder="Nama lengkap orang tua / wali"
                  value={editingStudent.parentName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parentName: e.target.value })
                  }
                  required
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor HP Wali
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={40}
                  placeholder="Contoh: 081234567890"
                  value={editingStudent.parentPhone}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parentPhone: e.target.value })
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
              <input
                type="text"
                value={editingStudent.address}
                onChange={(e) =>
                  setEditingStudent({ ...editingStudent, address: e.target.value })
                }
                className="w-full min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <select
                value={editingStudent.academicYear || SCHOOL_INFO.academicYear}
                onChange={(e) =>
                  setEditingStudent({
                    ...editingStudent,
                    academicYear: e.target.value,
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {academicYearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    T.A {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
            >
              Simpan Perubahan Data Santri
            </button>
          </form>
        </div>
      )}

      {/* Modal Transfer / Pindah Kelas Santri */}
      {showTransferModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowTransferModal(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (transferTargetIds.length === 0) return;
              transferStudentsClass(
                transferTargetIds,
                transferTargetClass,
                transferUpdateYear ? transferTargetYear : undefined
              );
              setSelectedStudentIds([]);
              setShowTransferModal(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Transfer / Pindah Kelas Santri
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pindahkan satu atau beberapa santri sekaligus (kenaikan/pindah kelompok).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Saring Daftar Santri (Kelas Asal)
                </label>
                <select
                  value={transferSourceFilter}
                  onChange={(e) =>
                    setTransferSourceFilter(e.target.value as ClassGroup | 'Semua')
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Semua">Semua Kelas &amp; Halaqah</option>
                  <optgroup label="Unit RA">
                    <option value="PG">PG (Play Group)</option>
                    <option value="RA A1">RA A1</option>
                    <option value="RA A2">RA A2</option>
                    <option value="RA B1">RA B1-Mekkah</option>
                    <option value="RA B2">RA B2-Madinah</option>
                  </optgroup>
                  <optgroup label="Unit TPA">
                    {TPA_HALAQAH_GROUPS.map((cg) => (
                      <option key={cg} value={cg}>
                        {cg}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelas / Halaqah Tujuan
                </label>
                <select
                  value={transferTargetClass}
                  onChange={(e) => setTransferTargetClass(e.target.value as ClassGroup)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-xs font-semibold text-indigo-900"
                >
                  <optgroup label="Unit RA">
                    <option value="PG">PG (Play Group)</option>
                    <option value="RA A1">RA A1</option>
                    <option value="RA A2">RA A2</option>
                    <option value="RA B1">RA B1-Mekkah</option>
                    <option value="RA B2">RA B2-Madinah</option>
                  </optgroup>
                  <optgroup label="Unit TPA">
                    {TPA_HALAQAH_GROUPS.map((cg) => (
                      <option key={cg} value={cg}>
                        {cg}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">
                  Pilih Santri ({transferTargetIds.length} dipilih)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const visibleIds = students
                        .filter(
                          (s) =>
                            !s.archived &&
                            (transferSourceFilter === 'Semua' ||
                              s.classGroup === transferSourceFilter)
                        )
                        .map((s) => s.id);
                      setTransferTargetIds(Array.from(new Set([...transferTargetIds, ...visibleIds])));
                    }}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferTargetIds([])}
                    className="text-[11px] font-medium text-slate-500 hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200">
                {students
                  .filter(
                    (s) =>
                      !s.archived &&
                      (transferSourceFilter === 'Semua' ||
                        s.classGroup === transferSourceFilter)
                  )
                  .map((stu) => {
                    const checked = transferTargetIds.includes(stu.id);
                    return (
                      <label
                        key={stu.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setTransferTargetIds((prev) =>
                                e.target.checked
                                  ? [...prev, stu.id]
                                  : prev.filter((id) => id !== stu.id)
                              );
                            }}
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {stu.name}
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-sky-700 shrink-0">
                          {formatClassGroupLabel(stu.classGroup)}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transferUpdateYear}
                  onChange={(e) => setTransferUpdateYear(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Sekaligus perbarui Tahun Ajaran santri terpilih</span>
              </label>
              {transferUpdateYear && (
                <select
                  value={transferTargetYear}
                  onChange={(e) => setTransferTargetYear(e.target.value)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {academicYearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      T.A {yr}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={transferTargetIds.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Pindahkan ({transferTargetIds.length} Santri)</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Arsip / Pulihkan Santri */}
      {archiveModalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setArchiveModalTarget(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStudentsArchiveStatus(
                archiveModalTarget.ids,
                archiveModalTarget.archived,
                archiveReasonInput
              );
              setSelectedStudentIds([]);
              setArchiveModalTarget(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  {archiveModalTarget.archived ? (
                    <Archive className="w-4 h-4" />
                  ) : (
                    <ArchiveRestore className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {archiveModalTarget.archived
                      ? 'Arsipkan Data Santri'
                      : 'Pulihkan Santri dari Arsip'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {archiveModalTarget.ids.length} santri terpilih
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setArchiveModalTarget(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 max-h-28 overflow-y-auto">
              {archiveModalTarget.names.join(', ')}
            </div>

            {archiveModalTarget.archived ? (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Alasan Pengarsipan
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Lulus ke SD/MI',
                    'Pindah Sekolah',
                    'Mengundurkan Diri',
                    'Arsip Tahun Ajaran Lama',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setArchiveReasonInput(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                        archiveReasonInput === preset
                          ? 'bg-amber-50 border-amber-400 text-amber-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={archiveReasonInput}
                  onChange={(e) => setArchiveReasonInput(e.target.value)}
                  placeholder="Catatan alasan arsip..."
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
                <p className="text-[11px] text-slate-500">
                  Santri yang diarsipkan tidak tampil pada absensi KBM harian, tetapi data riwayat tabungan &amp; tagihannya tetap aman dan dapat dipulihkan kapan saja.
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                Santri akan diaktifkan kembali ke daftar santri aktif dan muncul pada absensi harian kelas masing-masing.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setArchiveModalTarget(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 ${
                  archiveModalTarget.archived
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                {archiveModalTarget.archived ? (
                  <>
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arsipkan Sekarang</span>
                  </>
                ) : (
                  <>
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    <span>Pulihkan ke Aktif</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Kelola Tahun Ajaran Santri */}
      {showAcademicYearModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAcademicYearModal(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (yearModalTargetIds.length === 0 || !yearModalValue.trim()) return;
              updateStudentsAcademicYear(yearModalTargetIds, yearModalValue.trim());
              setSelectedStudentIds([]);
              setShowAcademicYearModal(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                  <CalendarRange className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Kelola Tahun Ajaran Santri
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tetapkan Tahun Ajaran untuk santri terpilih atau per kelompok kelas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAcademicYearModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Filter Kelompok Kelas
                </label>
                <select
                  value={yearModalSourceFilter}
                  onChange={(e) =>
                    setYearModalSourceFilter(e.target.value as ClassGroup | 'Semua')
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Semua">Semua Kelas &amp; Halaqah</option>
                  <optgroup label="Unit RA">
                    <option value="PG">PG (Play Group)</option>
                    <option value="RA A1">RA A1</option>
                    <option value="RA A2">RA A2</option>
                    <option value="RA B1">RA B1-Mekkah</option>
                    <option value="RA B2">RA B2-Madinah</option>
                  </optgroup>
                  <optgroup label="Unit TPA">
                    {TPA_HALAQAH_GROUPS.map((cg) => (
                      <option key={cg} value={cg}>
                        {cg}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tahun Ajaran Baru
                </label>
                <select
                  value={yearModalValue}
                  onChange={(e) => setYearModalValue(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50/40 text-xs font-semibold text-sky-900"
                >
                  {academicYearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      T.A {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">
                  Target Santri ({yearModalTargetIds.length} dipilih)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const visibleIds = students
                        .filter(
                          (s) =>
                            yearModalSourceFilter === 'Semua' ||
                            s.classGroup === yearModalSourceFilter
                        )
                        .map((s) => s.id);
                      setYearModalTargetIds(
                        Array.from(new Set([...yearModalTargetIds, ...visibleIds]))
                      );
                    }}
                    className="text-[11px] font-semibold text-sky-600 hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setYearModalTargetIds([])}
                    className="text-[11px] font-medium text-slate-500 hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200">
                {students
                  .filter(
                    (s) =>
                      yearModalSourceFilter === 'Semua' ||
                      s.classGroup === yearModalSourceFilter
                  )
                  .map((stu) => {
                    const checked = yearModalTargetIds.includes(stu.id);
                    return (
                      <label
                        key={stu.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setYearModalTargetIds((prev) =>
                                e.target.checked
                                  ? [...prev, stu.id]
                                  : prev.filter((id) => id !== stu.id)
                              );
                            }}
                            className="rounded border-slate-300 text-sky-600"
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {stu.name}
                          </span>
                        </span>
                        <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
                          {formatClassGroupLabel(stu.classGroup)} · T.A {stu.academicYear || SCHOOL_INFO.academicYear}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAcademicYearModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={yearModalTargetIds.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Simpan Tahun Ajaran ({yearModalTargetIds.length})</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Perbaiki & Atur Tingkat Mengaji Santri TPA */}
      {showMengajiModal && (() => {
        const q = mengajiModalSearch.trim().toLowerCase();
        const visibleTpaStudents = students.filter((s) => {
          if (resolveRecordUnit(s) !== 'TPA' || s.archived) return false;
          if (
            mengajiModalClassFilter !== 'Semua' &&
            s.classGroup !== mengajiModalClassFilter
          ) {
            return false;
          }
          if (mengajiModalOnlyUnset && s.mengajiLevel) return false;
          if (
            q &&
            !s.name.toLowerCase().includes(q) &&
            !s.nis.toLowerCase().includes(q) &&
            !s.classGroup.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowMengajiModal(false)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (mengajiModalTargetIds.length === 0) return;
                updateStudentsMengajiLevel(
                  mengajiModalTargetIds,
                  mengajiModalLevel,
                  mengajiModalDetail.trim() || undefined
                );
                setMengajiModalTargetIds([]);
                setSelectedStudentIds([]);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Perbaiki &amp; Atur Tingkat Mengaji TPA
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pulihkan dari database TPA lama atau tetapkan Iqro / Al Qur&apos;an secara massal.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMengajiModal(false)}
                  className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Opsi 1: Pulihkan Otomatis dari Database TPA Lama */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-emerald-900">
                      Pulihkan dari Database TPA Lama
                    </p>
                    <p className="text-[11px] text-emerald-800/80">
                      Memindai data santri &amp; catatan setoran pada database TPA lama tanpa menimpa data yang sudah diisi.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={mengajiRecovering}
                    onClick={() => void handleRecoverLegacyMengaji()}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {mengajiRecovering ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {mengajiRecovering ? 'Memindai...' : 'Pulihkan Otomatis'}
                    </span>
                  </button>
                </div>
                {mengajiRecoveryNotice && (
                  <p
                    className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border ${
                      mengajiRecoveryNotice.tone === 'emerald'
                        ? 'bg-white border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {mengajiRecoveryNotice.text}
                  </p>
                )}
              </div>

              {/* Opsi 2: Atur Tingkat Mengaji Massal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tingkat Mengaji Tujuan
                  </label>
                  <select
                    value={mengajiModalLevel}
                    onChange={(e) => {
                      setMengajiModalLevel(e.target.value as MengajiLevel);
                      setMengajiModalDetail('');
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs font-semibold text-emerald-900"
                  >
                    <option value="Iqro">Iqro</option>
                    <option value="Al Qur'an">Al Qur&apos;an</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rincian Level (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    list="tpa-mengaji-detail-options-bulk"
                    value={mengajiModalDetail}
                    onChange={(e) => setMengajiModalDetail(e.target.value)}
                    placeholder={
                      mengajiModalLevel === "Al Qur'an"
                        ? 'Contoh: Juz 1 / Juz 3'
                        : 'Contoh: Iqro 1 / Iqro 4'
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                  <datalist id="tpa-mengaji-detail-options-bulk">
                    {mengajiModalLevel === "Al Qur'an"
                      ? Array.from({ length: 30 }, (_, idx) => (
                          <option key={`bulk-juz-${idx + 1}`} value={`Juz ${idx + 1}`} />
                        ))
                      : [1, 2, 3, 4, 5, 6].map((jilid) => (
                          <option key={`bulk-iqro-${jilid}`} value={`Iqro ${jilid}`} />
                        ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={mengajiModalClassFilter}
                  onChange={(e) =>
                    setMengajiModalClassFilter(e.target.value as ClassGroup | 'Semua')
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Semua">Semua Halaqah TPA</option>
                  {TPA_HALAQAH_GROUPS.map((cg) => (
                    <option key={cg} value={cg}>
                      {cg}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={mengajiModalSearch}
                  onChange={(e) => setMengajiModalSearch(e.target.value)}
                  placeholder="Cari nama santri..."
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mengajiModalOnlyUnset}
                      onChange={(e) => setMengajiModalOnlyUnset(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Hanya yang belum diatur ({visibleTpaStudents.length})</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setMengajiModalTargetIds(
                          Array.from(
                            new Set([
                              ...mengajiModalTargetIds,
                              ...visibleTpaStudents.map((s) => s.id),
                            ])
                          )
                        )
                      }
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Pilih Semua ({visibleTpaStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMengajiModalTargetIds([])}
                      className="text-[11px] font-medium text-slate-500 hover:underline"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200">
                  {visibleTpaStudents.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-slate-500">
                      Tidak ada santri TPA yang sesuai filter.
                    </p>
                  ) : (
                    visibleTpaStudents.map((stu) => {
                      const checked = mengajiModalTargetIds.includes(stu.id);
                      return (
                        <label
                          key={stu.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setMengajiModalTargetIds((prev) =>
                                  e.target.checked
                                    ? [...prev, stu.id]
                                    : prev.filter((id) => id !== stu.id)
                                );
                              }}
                              className="rounded border-slate-300 text-emerald-600"
                            />
                            <span className="min-w-0">
                              <span className="font-medium text-slate-800 block truncate">
                                {stu.name}
                              </span>
                              <span className="text-[10px] text-slate-500 block truncate">
                                {formatClassGroupLabel(stu.classGroup)}
                              </span>
                            </span>
                          </span>
                          <span
                            className={`text-[11px] font-semibold shrink-0 px-2 py-0.5 rounded-md ${
                              stu.mengajiLevel === "Al Qur'an"
                                ? 'bg-teal-50 text-teal-700'
                                : stu.mengajiLevel === 'Iqro'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {stu.mengajiLevel
                              ? stu.mengajiDetail
                                ? `${stu.mengajiLevel} · ${stu.mengajiDetail}`
                                : stu.mengajiLevel
                              : 'Belum Diatur'}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowMengajiModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={mengajiModalTargetIds.length === 0}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>
                    Simpan ke {mengajiModalLevel} ({mengajiModalTargetIds.length})
                  </span>
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Modal Tambah / Edit Data Guru & Akun Akses (Admin / Pembina) */}
      {showTeacherModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveTeacher}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-3.5 pb-safe max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingTeacher
                  ? 'Edit Data Guru & Akun Akses'
                  : 'Tambah Guru / Pengurus Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowTeacherModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const isRaTeacherContext =
                activeUnitFilter === 'RA' ||
                (editingTeacher !== null && resolveRecordUnit(editingTeacher) === 'RA');
              const isTpaTeacherContext =
                activeUnitFilter === 'TPA' ||
                (editingTeacher !== null && resolveRecordUnit(editingTeacher) === 'TPA');
              const availableUnits: readonly ('RA' | 'TPA')[] = isRaTeacherContext
                ? (['RA'] as const)
                : isTpaTeacherContext
                  ? (['TPA'] as const)
                  : (['RA', 'TPA'] as const);
              return (
                <div
                  className={`grid gap-2 ${
                    availableUnits.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {availableUnits.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        setTUnit(u);
                        if (
                          u === 'TPA' &&
                          !isTPAClassGroup(tClass) &&
                          tClass !== 'Kepala TPA' &&
                          tClass !== 'Bendahara TPA' &&
                          tClass !== 'Pembina' &&
                          tClass !== 'Admin' &&
                          tClass !== 'Bendahara Yayasan'
                        ) {
                          setTClasses([getDefaultClassGroupForUnit('TPA')]);
                          setTPortalRole('guru');
                        } else if (
                          u === 'RA' &&
                          (isTPAClassGroup(tClass) ||
                            tClass === 'Kepala TPA' ||
                            tClass === 'Bendahara TPA')
                        ) {
                          setTClasses(['RA A1']);
                          setTPortalRole('guru');
                        }
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold border transition-colors ${
                        tUnit === u
                          ? u === 'TPA'
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                            : 'bg-sky-50 border-sky-500 text-sky-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {u === 'RA' ? 'Unit RA (Guru / Pengurus)' : 'Unit TPA (Ustadz / Pengurus)'}
                    </button>
                  ))}
                </div>
              );
            })()}

            <ProfilePhotoField
              label={tUnit === 'TPA' ? 'Foto Profil Ustadz / Pengurus TPA' : 'Foto Profil Guru / Pengurus'}
              name={tName || (tUnit === 'TPA' ? 'Ustadz TPA' : 'Guru RA')}
              photoUrl={tPhoto}
              onChange={(url) => setTPhoto(url)}
              onError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
            />

            <input
              type="text"
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="Nama lengkap beserta gelar..."
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={tNip}
                onChange={(e) => setTNip(e.target.value)}
                placeholder={
                  tPortalRole === 'staf'
                    ? 'Kode Pegawai (YMJ-KRY-001 / YMJ-STF-001)'
                    : 'NIP / NUPTK / Kode Pegawai...'
                }
                required
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs"
              />
              <select
                value=""
                aria-label="Pilih satu atau lebih kelas / halaqoh / bagian"
                onChange={(e) => {
                  const picked = e.target.value as Teacher['classGroup'];
                  if (!picked) return;
                  if (picked === 'Staf & Karyawan') {
                    setTClasses(['Staf & Karyawan']);
                    setTPortalRole('staf');
                    if (
                      !tNip.trim().toUpperCase().startsWith('YMJ-KRY') &&
                      !tNip.trim().toUpperCase().startsWith('YMJ-STF')
                    ) {
                      const nextSeq = String(
                        teachers.filter((t) => t.classGroup === 'Staf & Karyawan').length + 1
                      ).padStart(3, '0');
                      setTNip(`YMJ-KRY-${nextSeq}`);
                    }
                    if (!tRole.trim() || tRole.includes('Wali Kelas') || tRole.includes('Ustadz')) {
                      setTRole('Petugas Kebersihan');
                    }
                    return;
                  }
                  toggleTeacherClassSelection(picked);
                }}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="">
                  {tClasses.length > 0
                    ? `+ Tambah / Pilih Bagian (${tClasses.length} dipilih)`
                    : 'Pilih Kelas / Bagian...'}
                </option>
                <optgroup label="Staf &amp; Karyawan Yayasan">
                  <option value="Staf & Karyawan">
                    {tClasses.includes('Staf & Karyawan') ? '✓ ' : ''}Staf &amp; Karyawan (Operasional / Kebersihan)
                  </option>
                </optgroup>
                <optgroup label="Pimpinan &amp; Yayasan">
                  <option value="Pembina">
                    {tClasses.includes('Pembina') ? '✓ ' : ''}Pembina Yayasan
                  </option>
                  <option value="Admin">
                    {tClasses.includes('Admin') ? '✓ ' : ''}Admin
                  </option>
                  <option value="Kepala RA">
                    {tClasses.includes('Kepala RA') ? '✓ ' : ''}Kepala RA
                  </option>
                  <option value="Kepala TPA">
                    {tClasses.includes('Kepala TPA') ? '✓ ' : ''}Kepala TPA
                  </option>
                  <option value="Bendahara Yayasan">
                    {tClasses.includes('Bendahara Yayasan') ? '✓ ' : ''}Bendahara Yayasan
                  </option>
                  <option value="Bendahara RA">
                    {tClasses.includes('Bendahara RA') ? '✓ ' : ''}Bendahara RA
                  </option>
                  <option value="Bendahara TPA">
                    {tClasses.includes('Bendahara TPA') ? '✓ ' : ''}Bendahara TPA
                  </option>
                </optgroup>
                <optgroup label="Wali Kelas — Unit RA">
                  <option value="PG">
                    {tClasses.includes('PG') ? '✓ ' : ''}PG (Play Group)
                  </option>
                  <option value="RA A1">
                    {tClasses.includes('RA A1') ? '✓ ' : ''}RA A1
                  </option>
                  <option value="RA A2">
                    {tClasses.includes('RA A2') ? '✓ ' : ''}RA A2
                  </option>
                  <option value="RA B1">
                    {tClasses.includes('RA B1') ? '✓ ' : ''}RA B1-Mekkah
                  </option>
                  <option value="RA B2">
                    {tClasses.includes('RA B2') ? '✓ ' : ''}RA B2-Madinah
                  </option>
                </optgroup>
                <optgroup label="Pengajar Halaqah — Unit TPA">
                  {TPA_HALAQAH_GROUPS.map((cg) => (
                    <option key={cg} value={cg}>
                      {tClasses.includes(cg) ? '✓ ' : ''}
                      {cg} (TPA)
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            {tPortalRole === 'staf' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-700">
                    Kode Identitas &amp; Jenis Tugas Staf / Karyawan
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const seq = String(
                          teachers.filter((t) =>
                            String(t.nip || '').toUpperCase().startsWith('YMJ-KRY')
                          ).length + 1
                        ).padStart(3, '0');
                        setTNip(`YMJ-KRY-${seq}`);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-sky-400 text-[10px] font-mono-num font-semibold text-slate-700"
                    >
                      + YMJ-KRY
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const seq = String(
                          teachers.filter((t) =>
                            String(t.nip || '').toUpperCase().startsWith('YMJ-STF')
                          ).length + 1
                        ).padStart(3, '0');
                        setTNip(`YMJ-STF-${seq}`);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-sky-400 text-[10px] font-mono-num font-semibold text-slate-700"
                    >
                      + YMJ-STF
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['Kebersihan', 'Keamanan', 'Operasional', 'Tata Usaha / Umum'] as const).map(
                    (taskOpt) => (
                      <button
                        key={taskOpt}
                        type="button"
                        onClick={() => setTRole(taskOpt)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                          tRole === taskOpt
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        {taskOpt}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-700">
                  Kelas / Halaqoh / Bagian ({tClasses.length})
                </span>
                <span className="text-[10px] text-slate-500">
                  Pilih dari dropdown untuk tambah lebih dari 1
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tClasses.map((grp) => {
                  const isTpaGrp =
                    isTPAClassGroup(grp) ||
                    grp === 'Kepala TPA' ||
                    grp === 'Bendahara TPA';
                  return (
                    <span
                      key={grp}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                        grp === 'Staf & Karyawan'
                          ? 'bg-slate-100 border-slate-300 text-slate-800'
                          : isTpaGrp
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-sky-50 border-sky-200 text-sky-800'
                      }`}
                    >
                      <span>{formatClassGroupLabel(grp)}</span>
                      {tClasses.length > 1 && (
                        <button
                          type="button"
                          onClick={() => toggleTeacherClassSelection(grp)}
                          aria-label={`Hapus ${formatClassGroupLabel(grp)}`}
                          className="ml-0.5 rounded hover:bg-black/10 p-0.5 leading-none"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              value={tRole}
              onChange={(e) => setTRole(e.target.value)}
              placeholder={
                tPortalRole === 'staf'
                  ? 'Jenis Tugas (Kebersihan, Keamanan, Operasional...)'
                  : 'Jabatan / Tugas Mengajar...'
              }
              required
              className="w-full min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={tPhone}
                onChange={(e) => setTPhone(e.target.value)}
                placeholder="No. WhatsApp (Login WA + PIN)..."
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs"
              />
              <input
                type="text"
                value={tEdu}
                onChange={(e) => setTEdu(e.target.value)}
                placeholder="Pendidikan terakhir..."
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                <span>Pengaturan Akun &amp; Hak Akses Portal</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      {editingTeacher
                        ? 'Ganti PIN 6 Digit (Opsional)'
                        : 'PIN Awal 6 Digit Login WA'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setTPin(generateSecureRandomPin())}
                      className="text-[10.5px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Acak
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={tPin}
                    onChange={(e) => setTPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={
                      editingTeacher
                        ? 'Kosongkan agar PIN lama tetap aman'
                        : '6 digit acak aman'
                    }
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-white font-mono-num text-xs tracking-widest"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Alamat Gmail (Opsional · Login Google)
                  </label>
                  <input
                    type="email"
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    placeholder="contoh: kepala.tpa@gmail.com"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Peran Akses Portal
                  </label>
                  <select
                    value={tPortalRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as Exclude<UserRole, 'wali'>;
                      setTPortalRole(nextRole);
                      if (nextRole === 'staf') {
                        setTClasses(['Staf & Karyawan']);
                        if (
                          !tNip.trim().toUpperCase().startsWith('YMJ-KRY') &&
                          !tNip.trim().toUpperCase().startsWith('YMJ-STF')
                        ) {
                          const seq = String(
                            teachers.filter((t) => t.classGroup === 'Staf & Karyawan').length + 1
                          ).padStart(3, '0');
                          setTNip(`YMJ-KRY-${seq}`);
                        }
                        if (!tRole.trim() || tRole.includes('Wali Kelas') || tRole.includes('Ustadz')) {
                          setTRole('Kebersihan');
                        }
                      }
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="guru">Guru RA / Ustadz TPA</option>
                    <option value="staf">Staf &amp; Karyawan (Kebersihan / Keamanan / Operasional)</option>
                    <option value="bendahara">Bendahara Yayasan (RA + TPA)</option>
                    <option value="bendahara_ra">Bendahara RA (Khusus Keuangan RA)</option>
                    <option value="bendahara_tpa">Bendahara TPA (Khusus Keuangan TPA)</option>
                    <option value="admin">Admin / Kepala RA</option>
                    <option value="kepala_tpa">Kepala TPA</option>
                    <option value="pembina">Pembina Yayasan</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Status Akun
                  </label>
                  <select
                    value={tStatus}
                    onChange={(e) =>
                      setTStatus(e.target.value as 'Aktif' | 'Nonaktif')
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  {editingTeacher
                    ? 'Ubah Password Cadangan (Opsional)'
                    : 'Password Cadangan (Opsional)'}
                </label>
                <input
                  type="password"
                  value={tPassword}
                  onChange={(e) => setTPassword(e.target.value)}
                  placeholder={
                    editingTeacher
                      ? 'Kosongkan jika tidak ingin mengubah password'
                      : 'Min. 6 karakter (kosong = default Guru2026!)'
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>

              <p className="text-[10px] text-slate-600 leading-relaxed">
                Seluruh peran (<strong>Guru RA</strong>, <strong>Ustadz TPA</strong>, <strong>Kepala RA</strong>, <strong>Kepala TPA</strong>, <strong>Bendahara</strong>, <strong>Admin</strong> &amp; <strong>Pembina</strong>) dapat masuk menggunakan <strong>No. WA + PIN 6 Digit</strong>. Alamat Gmail dapat ditautkan untuk login via <strong>Akun Google</strong>.
              </p>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
            >
              {editingTeacher ? 'Simpan Perubahan Guru & Akun' : 'Simpan Data Guru & Akun'}
            </button>
          </form>
        </div>
      )}

      {/* Modal Reset Password Cadangan Guru / Staf */}
      {resetTeacherAccTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetTeacherPassword}
            className="w-full sm:max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Reset Password Cadangan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResetTeacherAccTarget(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                {resetTeacherAccTarget.teacherName}
              </div>
              <div className="text-slate-600 font-mono-num">
                @{resetTeacherAccTarget.account.username}
                {resetTeacherAccTarget.account.email
                  ? ` · ${resetTeacherAccTarget.account.email}`
                  : ''}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Password Cadangan Baru (min. 6 karakter)
              </label>
              <input
                type="password"
                value={teacherResetPwd}
                onChange={(e) => {
                  setTeacherResetPwd(e.target.value);
                  setTeacherResetErr('');
                }}
                placeholder="Masukkan password baru..."
                required
                minLength={6}
                autoFocus
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {teacherResetErr && (
                <p className="text-xs text-rose-600 font-medium">
                  {teacherResetErr}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetTeacherAccTarget(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                Simpan Password Baru
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Reset PIN 6 Digit Login WA Guru / Ustadz */}
      {resetPinTeacher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetTeacherPin}
            className="w-full sm:max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Reset PIN Login WA
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetPinTeacher(null);
                  setIssuedTeacherOneTimePin(null);
                  setCopiedTeacherOneTimePin(false);
                }}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="font-bold text-slate-900">{resetPinTeacher.name}</div>
              <div className="text-slate-600 font-mono-num">
                Unit {resolveRecordUnit(resetPinTeacher)} · {formatClassGroupLabel(resetPinTeacher.classGroup)} · WA: {resetPinTeacher.phone || '-'}
              </div>
            </div>

            {issuedTeacherOneTimePin ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    PIN Sementara Berhasil Disimpan
                  </div>
                  <div className="text-2xl font-bold font-mono-num tracking-[0.28em] text-emerald-950 select-all">
                    {issuedTeacherOneTimePin}
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    PIN ini hanya ditampilkan <strong>satu kali</strong>. Sampaikan secara pribadi ke guru/staf terkait; sistem akan meminta penggantian PIN pribadi saat login.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `Assalamu'alaikum ${resetPinTeacher.name}, PIN sementara Portal Sekolah Anda: ${issuedTeacherOneTimePin}. Mohon segera ganti dengan PIN pribadi Anda setelah login.`;
                      navigator.clipboard?.writeText(msg).catch(() => {});
                      setCopiedTeacherOneTimePin(true);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedTeacherOneTimePin ? 'Pesan Tersalin' : 'Salin Pesan PIN'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetPinTeacher(null);
                      setIssuedTeacherOneTimePin(null);
                      setCopiedTeacherOneTimePin(false);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      PIN Sementara Baru (6 Digit Angka)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherNewPin(generateSecureRandomPin());
                        setTeacherPinErr('');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Acak PIN
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={teacherNewPin}
                    onChange={(e) => {
                      setTeacherNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setTeacherPinErr('');
                    }}
                    placeholder="6 digit angka acak"
                    required
                    autoFocus
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm tracking-widest"
                  />
                  <p className="text-[11px] text-slate-500">
                    PIN disimpan dalam bentuk terenkripsi di server dan tidak akan tampil lagi setelah dialog ini ditutup.
                  </p>
                  {teacherPinErr && (
                    <p className="text-xs text-rose-600 font-medium">{teacherPinErr}</p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setResetPinTeacher(null);
                      setIssuedTeacherOneTimePin(null);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Simpan PIN Baru
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* Modal Edit Tagihan Santri (Bendahara / Pembina) */}
      {editingBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateBill(editingBill.id, {
                category: editingBill.category,
                title: editingBill.title,
                description: editingBill.description,
                month: editingBill.month,
                amount: editingBill.amount,
                dueDate: editingBill.dueDate,
                status: editingBill.status,
              });
              setEditingBill(null);
            }}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-3.5 pb-safe max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Tagihan Santri</h3>
                <p className="text-xs text-slate-500">
                  {students.find((s) => s.id === editingBill.studentId)?.name ?? ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Pos</label>
                <select
                  value={editingBill.category}
                  onChange={(e) =>
                    setEditingBill({
                      ...editingBill,
                      category: e.target.value as BillCategory,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
                >
                  {(yayasanRole !== 'bendahara_tpa' || editingBill.category === 'SPP') && (
                    <option value="SPP">SPP (Unit RA)</option>
                  )}
                  {(yayasanRole !== 'bendahara_ra' || editingBill.category === 'Syahriah TPA') && (
                    <option value="Syahriah TPA">Syahriah TPA (Unit TPA)</option>
                  )}
                  {(yayasanRole !== 'bendahara_tpa' || editingBill.category === 'Tabungan Wajib') && (
                    <option value="Tabungan Wajib">Tabungan Wajib</option>
                  )}
                  <option value="Uang Kegiatan">Uang Kegiatan</option>
                  {(yayasanRole !== 'bendahara_tpa' || editingBill.category === 'Uang Ekskul') && (
                    <option value="Uang Ekskul">Uang Ekskul</option>
                  )}
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editingBill.status}
                  onChange={(e) =>
                    setEditingBill({
                      ...editingBill,
                      status: e.target.value as BillStatus,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-colors"
                >
                  <option value="Belum Lunas">Belum Lunas</option>
                  <option value="Menunggu Verifikasi Bendahara">
                    Menunggu Verifikasi Bendahara
                  </option>
                  <option value="Bayar Tunai di Kantor (Menunggu Pelunasan)">
                    Bayar Tunai di Kantor (Menunggu Pelunasan)
                  </option>
                  <option value="Lunas">Lunas</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Judul Tagihan</label>
              <input
                type="text"
                value={editingBill.title}
                onChange={(e) => setEditingBill({ ...editingBill, title: e.target.value })}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan</label>
              <input
                type="text"
                value={editingBill.description}
                onChange={(e) =>
                  setEditingBill({ ...editingBill, description: e.target.value })
                }
                className="w-full min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={editingBill.amount}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, amount: Number(e.target.value) })
                  }
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jatuh Tempo</label>
                <input
                  type="date"
                  value={editingBill.dueDate}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, dueDate: e.target.value })
                  }
                  required
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Periode Bulan</label>
              <input
                type="text"
                value={editingBill.month}
                onChange={(e) => setEditingBill({ ...editingBill, month: e.target.value })}
                required
                className="w-full min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  const billToDelete = editingBill;
                  setEditingBill(null);
                  handleRequestDeleteBill(billToDelete);
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Tagihan</span>
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold transition-colors"
              >
                Simpan Perubahan Tagihan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edit Transaksi Buku Kas Umum (Bendahara / Pembina) */}
      {editingCash && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
                updateCashbookEntry(editingCash.id, {
                  unit: resolveRecordUnit(editingCash),
                  date: editingCash.date,
                  category: editingCash.category,
                  type: editingCash.type,
                  description: editingCash.description,
                  amount: editingCash.amount,
                  verified: editingCash.verified,
                });
                setEditingCash(null);
              }}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit Transaksi Buku Kas Umum
              </h3>
              <button
                type="button"
                onClick={() => setEditingCash(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['RA', 'TPA'] as const).map((u) => {
                const active = resolveRecordUnit(editingCash) === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setEditingCash({ ...editingCash, unit: u })}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold border ${
                      active
                        ? u === 'TPA'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                          : 'bg-sky-50 border-sky-500 text-sky-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {u === 'RA' ? 'Unit RA' : 'Unit TPA'}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['Masuk', 'Keluar'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEditingCash({ ...editingCash, type: t })}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                    editingCash.type === t
                      ? 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Uang {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  value={editingCash.date}
                  onChange={(e) => setEditingCash({ ...editingCash, date: e.target.value })}
                  required
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori Pos</label>
                <select
                  value={editingCash.category}
                  onChange={(e) => {
                    const nextCat = e.target.value as CashbookCategory;
                    setEditingCash({
                      ...editingCash,
                      category: nextCat,
                      unit: nextCat === 'Syahriah TPA' ? 'TPA' : editingCash.unit,
                    });
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Operasional">Operasional</option>
                  <option value="ATK">ATK</option>
                  <option value="Konsumsi">Konsumsi</option>
                  <option value="Uang Kegiatan">Uang Kegiatan</option>
                  <option value="Uang Ekskul">Uang Ekskul</option>
                  <option value="SPP">SPP (Unit RA)</option>
                  <option value="Syahriah TPA">Syahriah TPA (Unit TPA)</option>
                  <option value="Tabungan Wajib">Tabungan Wajib</option>
                  <option value="Tabungan Harian">Tabungan Harian</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Uraian Transaksi
              </label>
              <input
                type="text"
                value={editingCash.description}
                onChange={(e) =>
                  setEditingCash({ ...editingCash, description: e.target.value })
                }
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={editingCash.amount}
                  onChange={(e) =>
                    setEditingCash({ ...editingCash, amount: Number(e.target.value) })
                  }
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editingCash.verified ? 'true' : 'false'}
                  onChange={(e) =>
                    setEditingCash({
                      ...editingCash,
                      verified: e.target.value === 'true',
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="true">Terverifikasi</option>
                  <option value="false">Menunggu Validasi</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-semibold transition-colors"
            >
              Simpan Perubahan Kas
            </button>
          </form>
        </div>
      )}

      {/* Modal Koreksi Saldo Tabungan Santri (Bendahara / Pembina / Admin) */}
      {showAdjustSavingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              adjustStudentSavings(adjStudentId, adjSavingsType, adjNewBalance, adjReason);
              setShowAdjustSavingsModal(false);
            }}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Koreksi &amp; Update Saldo Tabungan
                </h3>
                <p className="text-xs text-slate-500">
                  Hanya Bendahara, Admin, atau Pembina Yayasan yang dapat mengubah saldo resmi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdjustSavingsModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Santri
              </label>
              <select
                value={adjStudentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setAdjStudentId(id);
                  const stu = students.find((s) => s.id === id);
                  if (stu) {
                    setAdjNewBalance(
                      adjSavingsType === 'Tabungan Wajib'
                        ? stu.mandatorySavingsBalance
                        : stu.dailySavingsBalance
                    );
                  }
                }}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {students
                  .filter((s) => resolveRecordUnit(s) === 'RA')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatClassGroupLabel(s.classGroup)})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['Tabungan Harian', 'Tabungan Wajib'] as SavingsType[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setAdjSavingsType(st);
                    const stu = students.find((s) => s.id === adjStudentId);
                    if (stu) {
                      setAdjNewBalance(
                        st === 'Tabungan Wajib'
                          ? stu.mandatorySavingsBalance
                          : stu.dailySavingsBalance
                      );
                    }
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                    adjSavingsType === st
                      ? 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Saldo Akhir Baru (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={adjNewBalance}
                onChange={(e) => setAdjNewBalance(Number(e.target.value))}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Koreksi / Catatan Audit
              </label>
              <input
                type="text"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-semibold transition-colors"
            >
              Simpan Perubahan Saldo Tabungan
            </button>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Konfirmasi Hapus Data</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda yakin ingin menghapus <strong className="text-slate-900">{deleteTarget.label}</strong>?
                {(deleteTarget.kind === 'cashbook' ||
                  deleteTarget.kind === 'receipt' ||
                  deleteTarget.kind === 'bill' ||
                  deleteTarget.kind === 'savingsTx') &&
                  ' Saldo kas, saldo tabungan, kuitansi, dan status pembayaran terkait di akun Bendahara, Guru, dan Wali Murid akan otomatis disesuaikan.'}{' '}
                Tindakan ini tidak dapat dibatalkan secara otomatis.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Preview Foto Bukti Transfer Mandiri */}
      {previewProofBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Bukti Transfer Bank Mandiri — {previewProofBatch.studentName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pengirim: {previewProofBatch.senderName} · {formatDateTimeDMY(previewProofBatch.submittedAt)}
                </p>
                {(previewProofBatch.receiptNo || previewProofBatch.status) && (
                  <p className="text-[11px] font-mono-num text-teal-700 font-semibold mt-0.5">
                    {previewProofBatch.status || 'Terverifikasi'}
                    {previewProofBatch.receiptNo ? ` · ${previewProofBatch.receiptNo}` : ''}
                    {previewProofBatch.paidAt ? ` · Lunas ${formatDateTimeDMY(previewProofBatch.paidAt)}` : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewProofBatch(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center max-h-[60vh] overflow-y-auto">
              <img
                src={previewProofBatch.image}
                alt={`Bukti transfer ${previewProofBatch.studentName}`}
                className="max-h-[55vh] w-auto rounded-xl border border-slate-200 bg-white shadow-sm object-contain"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Total Nominal:{' '}
                <strong className="font-mono-num text-sky-700">
                  {formatRupiah(previewProofBatch.totalAmount)}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previewProofBatch.status === 'Lunas' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const items = previewProofBatch.items;
                        setPreviewProofBatch(null);
                        handleViewBillsReceipt(items);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Lihat Kuitansi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBillsReceiptPdf(previewProofBatch.items)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Unduh PDF</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleDownloadProofJpg(
                      previewProofBatch.image,
                      previewProofBatch.studentName,
                      previewProofBatch.periodMonth ||
                        previewProofBatch.items[0]?.month
                    )
                  }
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh JPG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewProofBatch(null)}
                  className="min-h-[36px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  Tutup Pratinjau
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tolak / Minta Upload Ulang Bukti Transfer */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rejectPendingTransfer(rejectTarget.billIds, rejectReason);
              setRejectTarget(null);
            }}
            className="w-full sm:max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Tolak / Minta Upload Ulang
                </h3>
                <p className="text-xs text-slate-500">
                  {rejectTarget.studentName} · {formatRupiah(rejectTarget.totalAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">
                Pilih Alasan Cepat:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Foto bukti transfer buram / terpotong.',
                  'Nominal transfer tidak sesuai total tagihan.',
                  'Dana belum masuk mutasi Mandiri 7700123456.',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReason(preset)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-700 font-medium text-left transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Penolakan (Tampil di Portal Wali Murid)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
                className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Kirim Penolakan
              </button>
            </div>
          </form>
        </div>
      )}

      <WhatsAppComposerModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={
          yayasanRole === 'bendahara_ra' || activeUnitFilter === 'RA'
            ? `Kirim Pesan WhatsApp ke Wali Murid RA (${activeRoleMeta.title})`
            : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
              ? `Kirim Pesan WhatsApp ke Wali Santri TPA (${activeRoleMeta.title})`
              : `Kirim Pesan WhatsApp ke Wali Murid (${activeRoleMeta.title})`
        }
        subtitle={
          yayasanRole === 'bendahara_ra' || activeUnitFilter === 'RA'
            ? 'Khusus wali murid Unit RA — pilih penerima dari kelompok RA, gunakan template cepat, lalu kirim langsung via WhatsApp.'
            : yayasanRole === 'bendahara_tpa' || activeUnitFilter === 'TPA'
              ? 'Khusus wali santri Unit TPA — pilih penerima dari kelompok TPA, gunakan template cepat, lalu kirim langsung via WhatsApp.'
              : 'Pilih wali murid RA atau wali santri TPA, gunakan template cepat, lalu kirim langsung via WhatsApp.'
        }
        lockPhoneInput={isUnitLockedTreasurer}
        contacts={unitStudents
          .filter((s) => {
            if (s.status !== 'Aktif') return false;
            const studentUnit = resolveRecordUnit(s);
            if (yayasanRole === 'bendahara_ra') return studentUnit === 'RA';
            if (yayasanRole === 'bendahara_tpa') return studentUnit === 'TPA';
            return matchesUnitFilter(studentUnit, activeUnitFilter);
          })
          .map<WhatsAppContactTarget>((s) => {
            const studentUnit = resolveRecordUnit(s);
            const unpaidBills = unitBills.filter(
              (b) => b.studentId === s.id && b.status === 'Belum Lunas'
            );
            const unpaidTotal = unpaidBills.reduce((sum, b) => sum + b.amount, 0);
            const unpaidSummary =
              unpaidBills.length > 0
                ? `${unpaidBills.map((b) => b.title).join(', ')} (Total ${formatRupiah(unpaidTotal)})`
                : undefined;
            return {
              id: s.id,
              name: s.parentName || `Wali ${s.name}`,
              roleLabel: studentUnit === 'TPA' ? 'Wali Santri TPA' : 'Wali Murid RA',
              phone: s.parentPhone,
              studentName: s.name,
              classGroup: s.classGroup,
              templates: buildWaliTemplates({
                parentName: s.parentName,
                studentName: s.name,
                classGroup: s.classGroup,
                unit: studentUnit,
                senderRoleLabel: activeRoleMeta.title,
                senderName: currentSession?.fullName || activeRoleMeta.person,
                unpaidSummary,
              }),
            };
          })}
        initialContactId={waInitialContactId}
      />

      <WhatsAppComposerModal
        open={waTeacherModalOpen}
        onClose={() => setWaTeacherModalOpen(false)}
        title={`Kirim Pesan WhatsApp ke Guru / Wali Kelas`}
        subtitle="Pilih guru atau Kepala RA, sesuaikan isi pesan, lalu kirim langsung melalui WhatsApp."
        contacts={teachers.map<WhatsAppContactTarget>((t) => ({
          id: t.id,
          name: t.name,
          roleLabel: t.role,
          phone: t.phone,
          classGroup: t.classGroup,
          templates: buildTeacherAdminTemplates({
            teacherName: t.name,
            teacherRole: t.role,
            classGroup: t.classGroup,
            senderName: currentSession?.fullName || activeRoleMeta.person,
            senderRoleLabel: activeRoleMeta.title,
          }),
        }))}
        initialContactId={waInitialTeacherId}
      />

      <LogoutConfirmModal
        open={showLogoutConfirm}
        userName={currentSession?.fullName || activeRoleMeta.person}
        roleLabel={activeRoleMeta.title}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => void logout()}
      />

      {studentExportModal.open && (
        <Suspense fallback={null}>
          <StudentExportModal
            open={studentExportModal.open}
            onClose={() =>
              setStudentExportModal((prev) => ({ ...prev, open: false }))
            }
            preferredFormat={studentExportModal.format}
            students={unitStudents}
            academicYearOptions={academicYearOptions}
            activeUnitFilter={activeUnitFilter}
            currentClassFilter={adminClassFilter}
            currentSelectedClasses={effectiveAdminSelectedClasses}
            currentMengajiFilter={adminMengajiFilter}
            selectedTableStudentIds={selectedStudentIds}
            onExported={(format, filename, count, scopeLabel) => {
              const subject =
                activeUnitFilter === 'TPA'
                  ? 'Santri TPA'
                  : activeUnitFilter === 'RA'
                    ? 'Siswa RA'
                    : 'Murid';
              pushToast(
                format === 'pdf'
                  ? `PDF Data ${subject} Diunduh`
                  : `Excel Data ${subject} Diunduh`,
                `${filename} (${count} ${subject.toLowerCase()} · ${scopeLabel})`,
                format === 'pdf' ? 'sky' : 'teal'
              );
            }}
          />
        </Suspense>
      )}

      {teacherExportModal.open && (
        <Suspense fallback={null}>
          <TeacherExportModal
            open={teacherExportModal.open}
            onClose={() =>
              setTeacherExportModal((prev) => ({ ...prev, open: false }))
            }
            preferredFormat={teacherExportModal.format}
            teachers={teachers}
            teacherEmails={Object.fromEntries(
              teachers.map((t) => [t.id, resolveTeacherEmail(t, findTeacherAccount(t))])
            )}
            onExported={(format, filename, count, scopeLabel) => {
              pushToast(
                format === 'pdf'
                  ? 'PDF Data Guru Diunduh'
                  : 'Excel Data Guru Diunduh',
                `${filename} (${count} guru · ${scopeLabel})`,
                format === 'pdf' ? 'sky' : 'teal'
              );
            }}
          />
        </Suspense>
      )}
      <ReceiptModal
        receipt={activeBendaharaReceipt}
        onClose={() => setActiveBendaharaReceipt(null)}
        onDeleteReceipt={handleRequestDeleteReceipt}
        canEditNote={['bendahara', 'bendahara_ra', 'bendahara_tpa', 'pembina', 'admin'].includes(
          currentSession?.role || ''
        )}
        canEditPaymentMethod={[
          'bendahara',
          'bendahara_ra',
          'bendahara_tpa',
          'pembina',
          'admin',
        ].includes(currentSession?.role || '')}
      />

      <DigitalCardModal
        student={cardModalStudent}
        onClose={() => setCardModalStudent(null)}
      />

      <BatchCardPrintModal
        open={showBatchCardPrintModal}
        onClose={() => setShowBatchCardPrintModal(false)}
        allStudents={unitStudents}
        selectedStudentIds={selectedStudentIds}
        activeUnitFilter={activeUnitFilter}
      />

      {qrScannerState.open && (
        <Suspense fallback={null}>
          <QrCardScannerModal
            open={qrScannerState.open}
            onClose={() => setQrScannerState((prev) => ({ ...prev, open: false }))}
            defaultActionTab={qrScannerState.tab}
            defaultDateIso={attendanceDayFilter}
            allowedUnit={activeUnitFilter}
            allowFinancePayment={true}
            allowAttendanceInput={
              yayasanRole === 'admin' ||
              yayasanRole === 'pembina' ||
              yayasanRole === 'kepala_tpa'
            }
            allowSavingsInput={activeUnitFilter !== 'TPA'}
            onOpenDigitalCard={(stu) => {
              setQrScannerState((prev) => ({ ...prev, open: false }));
              setCardModalStudent(stu);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
