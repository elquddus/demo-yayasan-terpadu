import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Banknote,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  FileText,
  HeartHandshake,
  Home,
  ImagePlus,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquareHeart,
  PanelLeftClose,
  PanelLeftOpen,
  Coins,
  Plus,
  QrCode,
  Receipt,
  Search,
  Send,
  Upload,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  OFFICIAL_BANK_ACCOUNT,
  OFFICIAL_OFFICE_PAYMENT,
  SCHOOL_INFO,
} from '../../data/initialData';
import { DigitalReceipt, PaymentMethod, SavingsType, SchoolUnit } from '../../types/school';
import {
  getTeacherClassGroups,
  getUnitTerminology,
  matchesUnitFilter,
  resolveRecordUnit,
} from '../../utils/unitConfig';
import { getUnitTheme, syncBrowserThemeColor } from '../../utils/unitTheme';
import {
  formatClassGroupLabel,
  formatDateID,
  formatDateTimeDMY,
  formatHijriDateID,
  formatRupiah,
  getDefaultSchoolDayISO,
  getLocalTodayISO,
  getSchoolWeekdaysForDate,
  getWeekdayNameID,
  isSchoolWeekday,
  normalizeWhatsAppPhone,
} from '../../utils/formatters';
import { isValidReceiptNo } from '../../utils/receiptLookup';
import {
  getCalendarUnitBadgeMeta,
  getHolidayEventForDate,
  getUpcomingCalendarEvents,
  isHolidayCalendarEvent,
} from '../../utils/academicCalendar';
import {
  compressTransferProofUnder80KB,
  formatFileSizeKB,
} from '../../utils/imageCompression';
import {
  buildSchoolStaffTemplates,
  WhatsAppContactTarget,
} from '../../utils/whatsapp';
import { ChangePinModal } from '../auth/ChangePinModal';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { DigitalCardModal, DigitalCardPreview } from '../common/DigitalCardModal';
import { SocialMediaFollowBar } from '../common/SocialMediaFollowBar';
import { WhatsAppComposerModal } from '../common/WhatsAppComposerModal';
import { LiveDateBadge } from '../LiveDateBadge';
import { NotificationBell } from '../notifications/NotificationBell';
import { PushNotificationBanner } from '../notifications/PushNotificationBanner';
import { PpdbPosterBanner } from '../ppdb/PpdbPosterBanner';
import { ProfileAvatar } from '../ProfileAvatar';
import { FOUNDATION_LOGO_SRC, PWAInstallTriggerButton, SchoolEmblem } from '../PWAModal';
import { ReceiptModal } from '../ReceiptModal';
import {
  MobileWaliBankingHome,
  MobileWaliJournalSheet,
  MobileWaliMoreSheet,
} from './MobileWaliBankingHome';
import { WaliDesktopDashboard } from './WaliDesktopDashboard';

const AcademicCalendarPanel = lazy(() =>
  import('../common/AcademicCalendarPanel').then((m) => ({
    default: m.AcademicCalendarPanel,
  }))
);
const ZiswafWaliPanel = lazy(() =>
  import('../ziswaf/ZiswafWaliPanel').then((m) => ({
    default: m.ZiswafWaliPanel,
  }))
);

type WaliTab = 'beranda' | 'tagihan' | 'tabungan' | 'ziswaf' | 'kehadiran' | 'kalender';
type CheckoutTab = 'mandiri' | 'tunai';

export const WaliPortal: React.FC<{
  onOpenPWAModal: () => void;
  onOpenUserGuide: () => void;
  onOpenPpdb?: (unit?: SchoolUnit) => void;
}> = ({ onOpenPWAModal, onOpenUserGuide, onOpenPpdb }) => {
  const {
    students,
    teachers,
    bills,
    receipts,
    savingsTx,
    attendance,
    leaveNotices,
    journals,
    announcements,
    academicCalendar,
    selectedChildId,
    setSelectedChildId,
    accounts,
    currentSession,
    logout,
    submitMandiriTransferProof,
    confirmOfficeCashPayment,
    depositDailySavingsFromParent,
    submitLeaveNotice,
    updateStudentPhoto,
    pushToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<WaliTab>('beranda');
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState(false);
  const [showMobileJournalSheet, setShowMobileJournalSheet] = useState(false);
  const [waliSearch, setWaliSearch] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const promptedMustChangePinRef = useRef(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('wali_sidebar_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waInitialContactId, setWaInitialContactId] = useState<string | undefined>(undefined);
  const [showDigitalCardModal, setShowDigitalCardModal] = useState(false);

  useEffect(() => {
    if (currentSession?.mustChangePin && !promptedMustChangePinRef.current) {
      promptedMustChangePinRef.current = true;
      setShowChangePinModal(true);
    }
  }, [currentSession?.mustChangePin]);

  useEffect(() => {
    try {
      window.localStorage.setItem('wali_sidebar_open', String(isSidebarOpen));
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
  const [liveTodayIso, setLiveTodayIso] = useState<string>(() => getLocalTodayISO());

  useEffect(() => {
    const syncToday = () => {
      const next = getLocalTodayISO();
      setLiveTodayIso((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(syncToday, 30000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);

  const currentWeekdays = useMemo(
    () => getSchoolWeekdaysForDate(liveTodayIso, 0),
    [liveTodayIso]
  );

  // Children belonging to this logged-in parent account (live synced via ID & WhatsApp phone)
  const myChildren = useMemo(() => {
    const activeStudents = students.filter(
      (s) => !s.archived && s.status !== 'Nonaktif'
    );
    if (currentSession?.role === 'wali') {
      const cleanSessionUser = currentSession.username.trim().toLowerCase();
      const liveAcc = accounts.find(
        (a) =>
          a.role === 'wali' &&
          (a.id === currentSession.accountId ||
            (cleanSessionUser && a.username.trim().toLowerCase() === cleanSessionUser))
      );
      const explicitIds = new Set<string>([
        ...(currentSession.studentIds || []),
        ...(liveAcc?.studentIds || []),
      ]);
      const sessionPhone = normalizeWhatsAppPhone(currentSession.username || '');
      const livePhone = normalizeWhatsAppPhone(liveAcc?.username || '');

      const matched = activeStudents.filter((s) => {
        if (explicitIds.has(s.id)) return true;
        const stuPhone = normalizeWhatsAppPhone(s.parentPhone || '');
        if (stuPhone.length >= 9 && (stuPhone === sessionPhone || stuPhone === livePhone)) {
          return true;
        }
        return false;
      });
      if (matched.length > 0) return matched;
      if (currentSession.accountId.startsWith('demo-')) {
        return activeStudents.filter((s) => s.isParentPortalChild);
      }
      return [];
    }
    return activeStudents.filter((s) => s.isParentPortalChild);
  }, [students, accounts, currentSession]);

  useEffect(() => {
    if (myChildren.length > 0 && !myChildren.some((c) => c.id === selectedChildId)) {
      setSelectedChildId(myChildren[0].id);
    }
  }, [myChildren, selectedChildId, setSelectedChildId]);

  const currentChild = myChildren.find((c) => c.id === selectedChildId) || myChildren[0];
  const activeChildId = currentChild?.id ?? '';

  const raChildren = useMemo(
    () => myChildren.filter((c) => resolveRecordUnit(c) === 'RA'),
    [myChildren]
  );
  const tpaChildren = useMemo(
    () => myChildren.filter((c) => resolveRecordUnit(c) === 'TPA'),
    [myChildren]
  );
  const hasMultipleUnits = raChildren.length > 0 && tpaChildren.length > 0;
  const activeUnit: SchoolUnit = currentChild ? resolveRecordUnit(currentChild) : 'RA';
  const isTPA = activeUnit === 'TPA';
  const unitTerms = useMemo(() => getUnitTerminology(activeUnit), [activeUnit]);

  const handleSwitchUnit = (targetUnit: SchoolUnit) => {
    const list = targetUnit === 'TPA' ? tpaChildren : raChildren;
    if (list.length > 0) {
      setSelectedChildId(list[0].id);
      setSelectedBillIds([]);
    }
  };

  const parentAccountDisplayName =
    currentChild?.parentName?.trim() ||
    currentSession?.fullName?.trim() ||
    SCHOOL_INFO.parentAccountName;

  const parentGreetingName = /^(ayah|bunda|bpk\.?|bapak|ibu|h\.|hj\.|ust\.?|wali\b)/i.test(
    parentAccountDisplayName
  )
    ? parentAccountDisplayName
    : `Ayah/Bunda ${parentAccountDisplayName}`;

  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.status === 'Aktif'),
    [teachers]
  );

  const unitTreasurerContactId = isTPA ? 'bendahara-tpa' : 'bendahara-ra';
  const unitTreasurerLabel = isTPA ? 'Bendahara TPA' : 'Bendahara RA';

  const normalizeClassKey = (value?: string | null) =>
    String(value || '')
      .trim()
      .toLowerCase()
      .replace(/\bhalaqoh\b/g, 'halaqah')
      .replace(/\s+/g, ' ');

  const homeroomContactsData = useMemo(() => {
    if (!currentChild) return [];
    const targetClassKey = normalizeClassKey(currentChild.classGroup);
    const seenIds = new Set<string>();
    const seenPhones = new Set<string>();
    const result: { id: string; name: string; phone: string }[] = [];

    for (const t of activeTeachers) {
      const matched = getTeacherClassGroups(t).some(
        (grp) => normalizeClassKey(grp) === targetClassKey
      );
      if (!matched) continue;
      const normPhone = normalizeWhatsAppPhone(t.phone || '');
      seenIds.add(t.id);
      if (normPhone.length >= 9) seenPhones.add(normPhone);
      result.push({ id: t.id, name: t.name, phone: t.phone });
    }

    for (const acc of accounts) {
      if (!acc.active || acc.role !== 'guru') continue;
      if (acc.id.startsWith('demo-')) continue;
      if (!acc.classGroup || normalizeClassKey(acc.classGroup) !== targetClassKey) continue;
      if (acc.teacherId && seenIds.has(acc.teacherId)) continue;
      const accPhone = normalizeWhatsAppPhone(acc.username || '');
      if (accPhone.length < 9 || seenPhones.has(accPhone)) continue;
      seenPhones.add(accPhone);
      result.push({
        id: acc.teacherId || `acc-homeroom-${acc.id}`,
        name: acc.fullName,
        phone: accPhone,
      });
    }

    return result;
  }, [accounts, activeTeachers, currentChild]);

  const unitTreasurerContactsData = useMemo(() => {
    if (!currentChild) return [];
    const targetTreasurerGroup = isTPA ? 'Bendahara TPA' : 'Bendahara RA';
    const otherTreasurerGroup = isTPA ? 'Bendahara RA' : 'Bendahara TPA';
    const targetAccountRole = isTPA ? 'bendahara_tpa' : 'bendahara_ra';

    const seenIds = new Set<string>();
    const seenPhones = new Set<string>();
    const result: { id: string; name: string; role: string; phone: string }[] = [];

    for (const t of activeTeachers) {
      const groups = getTeacherClassGroups(t);
      const roleLower = (t.role || '').toLowerCase();
      let isExactUnitTreasurer = false;

      if (groups.includes(targetTreasurerGroup)) {
        isExactUnitTreasurer = true;
      } else if (groups.includes(otherTreasurerGroup) || groups.includes('Bendahara Yayasan')) {
        isExactUnitTreasurer = false;
      } else if (roleLower.includes('bendahara') && !roleLower.includes('yayasan')) {
        if (isTPA) {
          isExactUnitTreasurer =
            !/\bra\b/i.test(roleLower) &&
            (/\btpa\b/i.test(roleLower) || resolveRecordUnit(t) === 'TPA');
        } else {
          isExactUnitTreasurer =
            !/\btpa\b/i.test(roleLower) &&
            (/\bra\b/i.test(roleLower) || resolveRecordUnit(t) === 'RA');
        }
      }

      if (!isExactUnitTreasurer) continue;
      const normPhone = normalizeWhatsAppPhone(t.phone || '');
      seenIds.add(t.id);
      if (normPhone.length >= 9) seenPhones.add(normPhone);
      result.push({
        id: t.id,
        name: t.name,
        role: t.role || unitTreasurerLabel,
        phone: t.phone,
      });
    }

    for (const acc of accounts) {
      if (!acc.active || acc.role !== targetAccountRole) continue;
      if (acc.id.startsWith('demo-')) continue;
      if (acc.teacherId && seenIds.has(acc.teacherId)) continue;
      const accPhone = normalizeWhatsAppPhone(acc.username || '');
      if (accPhone.length < 9 || seenPhones.has(accPhone)) continue;
      seenPhones.add(accPhone);
      result.push({
        id: acc.teacherId || `acc-treasurer-${acc.id}`,
        name: acc.fullName,
        role: unitTreasurerLabel,
        phone: accPhone,
      });
    }

    return result;
  }, [accounts, activeTeachers, currentChild, isTPA, unitTreasurerLabel]);

  const primaryUnitTreasurer = unitTreasurerContactsData[0];

  const waliWhatsAppContacts = useMemo<WhatsAppContactTarget[]>(() => {
    const ordered: WhatsAppContactTarget[] = [];

    if (!currentChild) {
      const adminContacts = activeTeachers.filter((t) => {
        const groups = getTeacherClassGroups(t);
        return (
          groups.includes('Kepala RA') ||
          groups.includes('Kepala TPA') ||
          groups.includes('Admin') ||
          /kepala|admin/i.test(t.role || '')
        );
      });
      for (const adm of adminContacts) {
        ordered.push({
          id: adm.classGroup === 'Kepala RA' ? 'kepala-ra' : adm.id,
          name: adm.name,
          roleLabel: adm.role || 'Admin Sekolah',
          phone: adm.phone,
          templates: buildSchoolStaffTemplates({
            recipientName: adm.name,
            recipientRoleLabel: adm.role || 'Admin Sekolah',
            parentName: parentAccountDisplayName,
            isFinance: false,
            unit: resolveRecordUnit(adm),
          }),
        });
      }
      return ordered;
    }

    const formattedClass = formatClassGroupLabel(currentChild.classGroup);
    const homeroomRolePrefix = isTPA ? 'Pengajar' : 'Wali Kelas';

    for (const homeroom of homeroomContactsData) {
      ordered.push({
        id: homeroom.id,
        name: homeroom.name,
        roleLabel: `${homeroomRolePrefix} ${formattedClass}`,
        phone: homeroom.phone,
        studentName: currentChild.name,
        classGroup: currentChild.classGroup,
        templates: buildSchoolStaffTemplates({
          recipientName: homeroom.name,
          recipientRoleLabel: `${homeroomRolePrefix} ${formattedClass}`,
          parentName: parentAccountDisplayName,
          studentName: currentChild.name,
          classGroup: currentChild.classGroup,
          isFinance: false,
          unit: activeUnit,
        }),
      });
    }

    unitTreasurerContactsData.forEach((treasurer, idx) => {
      const treasurerRoleLabel = treasurer.role || unitTreasurerLabel;
      ordered.push({
        id: idx === 0 ? unitTreasurerContactId : `${unitTreasurerContactId}-${treasurer.id}`,
        name: treasurer.name,
        roleLabel: treasurerRoleLabel,
        phone: treasurer.phone,
        studentName: currentChild.name,
        classGroup: currentChild.classGroup,
        templates: buildSchoolStaffTemplates({
          recipientName: treasurer.name,
          recipientRoleLabel: treasurerRoleLabel,
          parentName: parentAccountDisplayName,
          studentName: currentChild.name,
          classGroup: currentChild.classGroup,
          isFinance: true,
          unit: activeUnit,
        }),
      });
    });

    return ordered;
  }, [
    activeTeachers,
    activeUnit,
    currentChild,
    homeroomContactsData,
    isTPA,
    parentAccountDisplayName,
    unitTreasurerContactId,
    unitTreasurerContactsData,
    unitTreasurerLabel,
  ]);

  // Derived data for current child
  const childBills = useMemo(
    () => (activeChildId ? bills.filter((b) => b.studentId === activeChildId) : []),
    [bills, activeChildId]
  );
  const unpaidBills = useMemo(
    () => childBills.filter((b) => b.status === 'Belum Lunas'),
    [childBills]
  );
  const totalUnpaid = useMemo(
    () => unpaidBills.reduce((sum, b) => sum + b.amount, 0),
    [unpaidBills]
  );

  const childReceipts = useMemo(
    () => (activeChildId ? receipts.filter((r) => r.studentId === activeChildId) : []),
    [receipts, activeChildId]
  );

  const childSavingsTx = useMemo(
    () => (activeChildId ? savingsTx.filter((t) => t.studentId === activeChildId) : []),
    [savingsTx, activeChildId]
  );

  const pendingSavingsTx = useMemo(
    () =>
      childSavingsTx.filter(
        (t) =>
          t.validationStatus === 'Menunggu Konfirmasi Wali Kelas' ||
          (t.validationStatus === 'Menunggu Validasi' &&
            (t.balanceApplied === false || t.recordedBy.startsWith('Wali Murid')))
      ),
    [childSavingsTx]
  );

  const pendingMandatoryTotal = useMemo(
    () =>
      pendingSavingsTx
        .filter((t) => t.savingsType === 'Tabungan Wajib')
        .reduce((sum, t) => sum + t.amount, 0),
    [pendingSavingsTx]
  );

  const pendingDailyTotal = useMemo(
    () =>
      pendingSavingsTx
        .filter((t) => t.savingsType === 'Tabungan Harian')
        .reduce((sum, t) => sum + t.amount, 0),
    [pendingSavingsTx]
  );

  const homeroomTeacherName = homeroomContactsData[0]?.name || 'Wali Kelas';

  const childAttendance = useMemo(
    () => (activeChildId ? attendance.find((a) => a.studentId === activeChildId) : undefined),
    [attendance, activeChildId]
  );

  const childJournals = useMemo(
    () => (activeChildId ? journals.filter((j) => j.studentId === activeChildId) : []),
    [journals, activeChildId]
  );
  const latestJournal = childJournals[0];

  const childLeaveNotices = useMemo(
    () => (activeChildId ? leaveNotices.filter((n) => n.studentId === activeChildId) : []),
    [leaveNotices, activeChildId]
  );

  const matchedParentAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          (a.target === 'Semua Wali & Guru' || a.target === 'Wali Murid') &&
          matchesUnitFilter(a.unit, activeUnit)
      ),
    [announcements, activeUnit]
  );

  const parentAnnouncements = useMemo(
    () => matchedParentAnnouncements.filter((a) => !a.archived),
    [matchedParentAnnouncements]
  );

  const archivedParentAnnouncements = useMemo(
    () => matchedParentAnnouncements.filter((a) => Boolean(a.archived)),
    [matchedParentAnnouncements]
  );

  const [showArchivedAnnouncements, setShowArchivedAnnouncements] = useState(false);
  const isViewingArchivedAnnouncements =
    showArchivedAnnouncements && archivedParentAnnouncements.length > 0;

  const announcementStorageKey = `mj_wali_read_announcements_${currentSession?.accountId || 'default'}`;
  const announcementCollapseKey = `mj_wali_announcements_collapsed_${currentSession?.accountId || 'default'}`;

  const [readAnnouncementIds, setReadAnnouncementIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(announcementStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const [isAnnouncementsCollapsed, setIsAnnouncementsCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(announcementCollapseKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(announcementStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setReadAnnouncementIds(
        Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
      );
      setIsAnnouncementsCollapsed(window.localStorage.getItem(announcementCollapseKey) === '1');
    } catch {
      setReadAnnouncementIds([]);
      setIsAnnouncementsCollapsed(false);
    }
  }, [announcementStorageKey, announcementCollapseKey]);

  const persistReadAnnouncementIds = (nextIds: string[]) => {
    setReadAnnouncementIds(nextIds);
    try {
      window.localStorage.setItem(announcementStorageKey, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota errors
    }
  };

  const toggleAnnouncementRead = (id: string) => {
    const isRead = readAnnouncementIds.includes(id);
    const nextIds = isRead
      ? readAnnouncementIds.filter((item) => item !== id)
      : [...readAnnouncementIds, id];
    persistReadAnnouncementIds(nextIds);
  };

  const markAllAnnouncementsRead = () => {
    const merged = Array.from(
      new Set([...readAnnouncementIds, ...parentAnnouncements.map((a) => a.id)])
    );
    persistReadAnnouncementIds(merged);
  };

  const toggleAnnouncementsCollapsed = () => {
    setIsAnnouncementsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(announcementCollapseKey, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const unreadAnnouncementsCount = useMemo(
    () => parentAnnouncements.filter((a) => !readAnnouncementIds.includes(a.id)).length,
    [parentAnnouncements, readAnnouncementIds]
  );

  // Payment UI state
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState<CheckoutTab>('mandiri');
  const [senderName, setSenderName] = useState<string>(parentAccountDisplayName);
  const [proofImage, setProofImage] = useState<string>('');
  const [proofFileName, setProofFileName] = useState<string>('');
  const [proofSizeBytes, setProofSizeBytes] = useState<number>(0);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [copiedField, setCopiedField] = useState<'rekening' | 'nominal' | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<DigitalReceipt | null>(null);
  const [showReceiptListModal, setShowReceiptListModal] = useState(false);

  // Savings UI state
  const [mobileBillView, setMobileBillView] = useState<'unpaid' | 'history'>('unpaid');
  const [savingsFilter, setSavingsFilter] = useState<'Semua' | SavingsType>('Semua');
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositSavingsType, setDepositSavingsType] = useState<SavingsType>('Tabungan Harian');
  const [depositAmount, setDepositAmount] = useState<number>(50000);
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>('Bayar Cash / Tunai di Kantor');
  const [depositRecipient, setDepositRecipient] = useState<'Wali Kelas' | 'Bendahara'>('Wali Kelas');
  const [depositSenderName, setDepositSenderName] = useState<string>(parentAccountDisplayName);
  const [depositProofImage, setDepositProofImage] = useState<string>('');
  const [depositProofFileName, setDepositProofFileName] = useState<string>('');
  const [depositProofSizeBytes, setDepositProofSizeBytes] = useState<number>(0);
  const [isProcessingDepositProof, setIsProcessingDepositProof] = useState(false);

  // Leave form state
  const [leaveType, setLeaveType] = useState<'Sakit' | 'Izin'>('Izin');
  const [leaveDate, setLeaveDate] = useState<string>(() =>
    getDefaultSchoolDayISO(getLocalTodayISO())
  );
  const [leaveReason, setLeaveReason] = useState<string>('');
  const isLeaveDateValid = isSchoolWeekday(leaveDate);
  const leaveDateHoliday = useMemo(
    () =>
      getHolidayEventForDate(academicCalendar, leaveDate, {
        role: 'wali',
        unit: activeUnit,
        classGroups: currentChild ? [currentChild.classGroup] : [],
      }),
    [academicCalendar, leaveDate, activeUnit, currentChild]
  );

  // Keep selected bill IDs synced with valid unpaid bills of selected child
  const effectiveSelectedIds = useMemo(
    () => selectedBillIds.filter((id) => unpaidBills.some((b) => b.id === id)),
    [selectedBillIds, unpaidBills]
  );

  const selectedBillsList = useMemo(
    () => unpaidBills.filter((b) => effectiveSelectedIds.includes(b.id)),
    [unpaidBills, effectiveSelectedIds]
  );

  const selectedTotal = useMemo(
    () => selectedBillsList.reduce((sum, b) => sum + b.amount, 0),
    [selectedBillsList]
  );

  const toggleBillSelection = (id: string) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllUnpaid = () => {
    if (effectiveSelectedIds.length === unpaidBills.length) {
      setSelectedBillIds([]);
    } else {
      setSelectedBillIds(unpaidBills.map((b) => b.id));
    }
  };

  const openDepositModal = (type: SavingsType) => {
    setDepositSavingsType(type);
    setDepositAmount(type === 'Tabungan Wajib' ? 20000 : 50000);
    setDepositMethod(
      type === 'Tabungan Wajib' ? 'Transfer Bank Mandiri' : 'Bayar Cash / Tunai di Kantor'
    );
    setDepositRecipient('Wali Kelas');
    setDepositSenderName(parentAccountDisplayName);
    setDepositProofImage('');
    setDepositProofFileName('');
    setDepositProofSizeBytes(0);
    setShowDepositModal(true);
  };

  const openPaymentModal = () => {
    if (effectiveSelectedIds.length === 0) {
      pushToast(
        'Pilih Tagihan Terlebih Dahulu',
        'Centang minimal 1 pos tagihan yang akan dibayar.',
        'amber'
      );
      return;
    }
    setShowPaymentModal(true);
  };

  const handleCopyText = (text: string, type: 'rekening' | 'nominal', label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(type);
    setTimeout(() => setCopiedField(null), 2000);
    pushToast(`${label} Disalin`, text, 'sky');
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast('Format File Tidak Didukung', 'Pilih file gambar (JPG/PNG) bukti transfer.', 'amber');
      return;
    }
    setIsProcessingImage(true);
    try {
      const compressed = await compressTransferProofUnder80KB(file);
      setProofImage(compressed.dataUrl);
      setProofFileName(file.name);
      setProofSizeBytes(compressed.sizeBytes);
      pushToast(
        'Bukti Transfer Siap (< 100 KB)',
        `Ukuran otomatis dikompres menjadi ${formatFileSizeKB(compressed.sizeBytes)} dan akan diunggah permanen ke Supabase Storage.`,
        'teal'
      );
    } catch {
      pushToast('Gagal Membaca Gambar', 'Silakan pilih foto bukti transfer lainnya.', 'amber');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSubmitMandiriTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveSelectedIds.length === 0 || !proofImage || !senderName.trim()) return;
    setIsProcessingImage(true);
    try {
      submitMandiriTransferProof(
        effectiveSelectedIds,
        senderName.trim(),
        proofImage,
        proofFileName
      );
      setSelectedBillIds([]);
      setProofImage('');
      setProofFileName('');
      setProofSizeBytes(0);
      setShowPaymentModal(false);
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleConfirmOfficeCash = () => {
    if (effectiveSelectedIds.length === 0) return;
    confirmOfficeCashPayment(effectiveSelectedIds);
    setSelectedBillIds([]);
    setShowPaymentModal(false);
  };

  const handleDepositProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast('Format File Tidak Didukung', 'Pilih file gambar (JPG/PNG) bukti transfer.', 'amber');
      return;
    }
    setIsProcessingDepositProof(true);
    try {
      const compressed = await compressTransferProofUnder80KB(file);
      setDepositProofImage(compressed.dataUrl);
      setDepositProofFileName(file.name);
      setDepositProofSizeBytes(compressed.sizeBytes);
      pushToast(
        'Bukti Transfer Siap',
        `Foto bukti transfer dikompres menjadi ${formatFileSizeKB(compressed.sizeBytes)}.`,
        'teal'
      );
    } catch {
      pushToast('Gagal Membaca Gambar', 'Silakan pilih foto bukti transfer lainnya.', 'amber');
    } finally {
      setIsProcessingDepositProof(false);
    }
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChild || depositAmount < 1000) return;
    const isMandatory = depositSavingsType === 'Tabungan Wajib';
    const isTransfer = isMandatory && depositMethod === 'Transfer Bank Mandiri';
    if (isTransfer && (!depositProofImage || !depositSenderName.trim())) {
      pushToast(
        'Lengkapi Bukti Transfer',
        'Masukkan nama pengirim dan unggah bukti transfer Bank Mandiri terlebih dahulu.',
        'amber'
      );
      return;
    }
    depositDailySavingsFromParent(
      currentChild.id,
      depositAmount,
      isTransfer ? 'Transfer Bank Mandiri' : 'Bayar Cash / Tunai di Kantor',
      depositSavingsType,
      {
        recipient: isMandatory ? (isTransfer ? 'Bendahara' : depositRecipient) : 'Wali Kelas',
        senderName: isTransfer ? depositSenderName.trim() : undefined,
        proofImageDataUrl: isTransfer ? depositProofImage : undefined,
        proofFileName: isTransfer ? depositProofFileName : undefined,
      }
    );
    setDepositProofImage('');
    setDepositProofFileName('');
    setDepositProofSizeBytes(0);
    setShowDepositModal(false);
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentChild || !leaveReason.trim()) return;
    if (!isSchoolWeekday(leaveDate)) {
      pushToast(
        'Hari Libur Sekolah (Sabtu & Minggu)',
        'Absensi dan pengajuan izin/sakit hanya berlaku pada hari sekolah Senin – Jumat.',
        'amber'
      );
      return;
    }
    submitLeaveNotice(currentChild.id, leaveType, leaveReason.trim(), leaveDate);
    setLeaveReason('');
  };

  const filteredSavingsTx = useMemo(() => {
    if (savingsFilter === 'Semua') return childSavingsTx;
    return childSavingsTx.filter((t) => t.savingsType === savingsFilter);
  }, [childSavingsTx, savingsFilter]);

  const totalSavings =
    (currentChild?.mandatorySavingsBalance ?? 0) + (currentChild?.dailySavingsBalance ?? 0);

  const attendanceStatusText = useMemo(() => {
    if (!childAttendance) return 'Belum Absen';
    if (childAttendance.pickupTime) {
      return `Sudah Dijemput (${childAttendance.pickupTime}) oleh ${childAttendance.pickupBy}`;
    }
    if (childAttendance.status === 'Hadir') {
      return `Hadir - Diantar pukul ${childAttendance.arrivalTime || '07:15 WIB'}`;
    }
    return `${childAttendance.status}${childAttendance.note ? ` · ${childAttendance.note}` : ''}`;
  }, [childAttendance]);

  const upcomingAcademicEvents = useMemo(() => {
    const childClasses = (isTPA ? tpaChildren : raChildren).map(
      (c) => c.classGroup
    );
    return getUpcomingCalendarEvents(
      academicCalendar,
      liveTodayIso,
      {
        role: 'wali',
        unit: activeUnit,
        classGroups: childClasses,
      },
      3
    );
  }, [academicCalendar, liveTodayIso, isTPA, tpaChildren, raChildren, activeUnit]);

  const navItems: {
    id: WaliTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'beranda', label: 'Beranda', mobileLabel: 'Beranda', icon: Home },
    {
      id: 'tagihan',
      label: isTPA ? 'Syahriah TPA' : 'Tagihan SPP',
      mobileLabel: isTPA ? 'Syahriah' : 'Tagihan',
      icon: CreditCard,
      badge: unpaidBills.length || undefined,
    },
    {
      id: 'tabungan',
      label: isTPA ? 'Setoran Mengaji' : 'Tabungan',
      mobileLabel: isTPA ? 'Mengaji' : 'Tabungan',
      icon: isTPA ? BookOpen : Coins,
      badge: !isTPA && pendingSavingsTx.length ? pendingSavingsTx.length : undefined,
    },
    {
      id: 'ziswaf',
      label: 'ZISWAF & Program Donasi',
      mobileLabel: 'ZISWAF',
      icon: HeartHandshake,
    },
    { id: 'kehadiran', label: 'Kehadiran', mobileLabel: 'Kehadiran', icon: CalendarCheck },
    { id: 'kalender', label: 'Kalender', mobileLabel: 'Kalender', icon: CalendarDays },
  ];

  const unitTheme = getUnitTheme(activeUnit);

  useEffect(() => {
    syncBrowserThemeColor(unitTheme.primaryHex);
  }, [unitTheme.primaryHex]);

  return (
    <div className="min-h-screen bg-[#F9F7F2] md:bg-[#F4F7FA] text-[#1A2E23] mj-theme-scope flex flex-col md:flex-row">
      {/* Desktop / Tablet Adaptive Unit Sidebar */}
      <aside
        aria-hidden={!isSidebarOpen}
        className={`hidden md:flex md:w-60 lg:w-64 xl:w-[272px] md:flex-col md:fixed md:inset-y-0 z-30 overflow-hidden transition-all duration-200 ease-in-out ${
          isTPA ? 'bg-[#0D6E67] border-r border-[#14847C]' : 'bg-[#132E51] border-r border-white/10'
        } text-white ${
          isSidebarOpen
            ? 'md:translate-x-0'
            : 'md:-translate-x-full md:pointer-events-none'
        }`}
      >
        <div
          className={`px-4 py-4 flex items-center gap-2.5 shrink-0 transition-colors duration-200 border-b border-white/10 bg-islamic-pattern-dark ${
            isTPA ? 'bg-[#0F766E]' : 'bg-[#132E51]'
          }`}
        >
          <SchoolEmblem
            className="w-10 h-10 shrink-0 ring-2 ring-[#D4AF37]/40 rounded-full bg-white"
            unit={activeUnit}
            srcOverride={FOUNDATION_LOGO_SRC}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium text-white/75 leading-tight truncate">
              Yayasan
            </div>
            <div className="font-serif-brand text-[14px] font-bold tracking-wide text-white leading-tight truncate mt-0.5">
              CENDEKIA NUSANTARA
            </div>
            <div className="text-[10px] text-white/65 leading-tight truncate mt-0.5">
              Portal Wali Murid
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            title="Lipat sidebar"
            aria-label="Lipat sidebar"
            className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white/75 hover:text-white flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 border-b border-white/15 shrink-0 space-y-2.5 bg-black/10 bg-islamic-pattern-sidebar">
          {hasMultipleUnits && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/20 border border-white/15">
              <button
                type="button"
                onClick={() => handleSwitchUnit('RA')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  !isTPA
                    ? 'bg-white text-[#1B3B6F] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Unit RA ({raChildren.length})
              </button>
              <button
                type="button"
                onClick={() => handleSwitchUnit('TPA')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                  isTPA
                    ? 'bg-white text-[#0F766E] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Unit TPA ({tpaChildren.length})
              </button>
            </div>
          )}
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#E8D59C]">
            Profil {unitTerms.studentPlural} Aktif
          </div>
          <div className="space-y-1.5">
            {myChildren.map((child) => {
              const selected = child.id === activeChildId;
              const childUnit = resolveRecordUnit(child);
              return (
                <button
                  key={child.id}
                  onClick={() => {
                    setSelectedChildId(child.id);
                    setSelectedBillIds([]);
                  }}
                  className={`w-full min-h-[48px] px-3 py-2 rounded-xl text-left flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'bg-white text-[#1A2E23] border border-[#D4AF37] shadow-sm'
                      : 'hover:bg-white/10 border border-transparent text-white/90'
                  }`}
                >
                  <ProfileAvatar
                    src={child.photoUrl}
                    name={child.name}
                    size="sm"
                    shape="rounded"
                    tone={selected ? (childUnit === 'TPA' ? 'emerald' : 'sky') : 'slate'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-bold truncate ${selected ? 'text-[#1A2E23]' : 'text-white'}`}>{child.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          childUnit === 'TPA'
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-[#1B3B6F] text-white'
                        }`}
                      >
                        {childUnit}
                      </span>
                    </div>
                    <div className={`text-[11px] truncate ${selected ? 'text-[#5A655E]' : 'text-[#E8D59C]'}`}>
                      {childUnit === 'TPA' ? child.classGroup : `Kelompok ${formatClassGroupLabel(child.classGroup)}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-1 bg-islamic-pattern-sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-[13px] font-semibold transition-all duration-150 ${
                  active
                    ? isTPA
                      ? 'bg-white text-[#0F766E] shadow-sm'
                      : 'bg-white text-[#132E51] shadow-sm'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? isTPA
                          ? 'text-[#0F766E]'
                          : 'text-[#132E51]'
                        : 'text-white/75'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center text-[10px] font-bold tabular-nums shrink-0 ${
                      active
                        ? isTPA
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#132E51] text-white'
                        : 'bg-[#E06D1F] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="px-3.5 py-3 border-t border-white/10 bg-black/15 bg-islamic-pattern-sidebar space-y-2 shrink-0">
          <PWAInstallTriggerButton onOpenModal={onOpenPWAModal} />
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/90 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Keluar Akun</span>
          </button>
          <p className="pt-0.5 text-[10px] font-medium text-white/65 text-center">
            Portal Wali Murid · T.A {SCHOOL_INFO.academicYear}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-in-out ${
          isSidebarOpen ? 'md:pl-60 lg:pl-64 xl:pl-[272px]' : 'md:pl-0'
        }`}
      >
        {/* Top Bar (Clean white on desktop, Islamic dark on mobile) */}
        <header
          className={`sticky top-0 z-20 pt-safe transition-colors duration-300 ${
            (activeTab === 'beranda' ||
              activeTab === 'tagihan' ||
              activeTab === 'tabungan' ||
              activeTab === 'kehadiran' ||
              activeTab === 'ziswaf') &&
            (myChildren.length > 0 || activeTab === 'ziswaf')
              ? 'hidden md:block '
              : ''
          }${
            isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
          } md:bg-white text-white md:text-[#0F2744] border-b border-[#C59B27]/45 md:border-slate-200/80 shadow-sm md:shadow-none`}
        >
          <div
            aria-hidden="true"
            className={`md:hidden pointer-events-none absolute inset-0 ${unitTheme.headerBarBg}`}
          />
          <div className={`relative z-10 w-full h-0.5 transition-all duration-300 ${unitTheme.headerAccentStrip} md:hidden`} />
          <div
            className={`relative z-20 ${
              isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
            } mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  title="Buka sidebar"
                  aria-label="Buka sidebar"
                  className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F2744] shrink-0 transition-colors"
                >
                  <PanelLeftOpen className="w-[18px] h-[18px]" />
                </button>
              )}

              {/* Desktop Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = waliSearch.trim().toLowerCase();
                  if (!q) return;
                  if (/tagih|spp|syahriah|bayar/.test(q)) setActiveTab('tagihan');
                  else if (/tabung|mengaji|setor|hafal/.test(q)) setActiveTab('tabungan');
                  else if (/izin|sakit|hadir|absen/.test(q)) setActiveTab('kehadiran');
                  else if (/ziswaf|infaq|donasi|sedekah/.test(q)) setActiveTab('ziswaf');
                  else if (/kalender|agenda|libur/.test(q)) setActiveTab('kalender');
                  else if (/kuitansi|struk|bukti/.test(q)) setShowReceiptListModal(true);
                }}
                className="hidden md:flex items-center relative w-full max-w-sm lg:max-w-md"
              >
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={waliSearch}
                  onChange={(e) => setWaliSearch(e.target.value)}
                  placeholder="Cari layanan, tagihan, pengumuman..."
                  aria-label="Cari layanan, tagihan, pengumuman"
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200/90 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0E93B8] focus:ring-2 focus:ring-[#0E93B8]/15 transition-all"
                />
              </form>

              <div className="md:hidden shrink-0">
                <SchoolEmblem className="w-9 h-9 sm:w-8 sm:h-8" unit={activeUnit} />
              </div>
              <div className="md:hidden min-w-0 flex-1">
                <h1 className="font-serif-brand text-[13px] font-bold text-white leading-snug truncate">
                  Assalamu&apos;alaikum, {parentGreetingName}
                </h1>
                <p className="text-[11px] text-white/80 truncate mt-0.5">
                  {SCHOOL_INFO.name}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2.5 shrink-0 pt-2 sm:pt-0 border-t border-white/15 sm:border-t-0">
              <div className="sm:hidden min-w-0">
                <LiveDateBadge compact variant="onDark" />
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#0EA5E9] md:bg-[#E0F2FE] border border-white/25 md:border-[#7DD3FC] text-white md:text-[#0369A1] text-[10px] font-bold uppercase tracking-wider shrink-0 whitespace-nowrap">
                MODE DEMO
              </span>
              <div className="hidden md:block">
                <LiveDateBadge variant="default" />
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <div className="hidden md:block">
                  <NotificationBell variant="default" />
                </div>
                <div className="md:hidden">
                  <NotificationBell variant="onDark" />
                </div>
                <button
                  onClick={() => setShowReceiptListModal(true)}
                  className="hidden sm:flex min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2744] items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Receipt className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span>Kuitansi ({childReceipts.length})</span>
                </button>
                <div className="hidden md:block h-6 w-px bg-slate-200" aria-hidden="true" />
                <div className="hidden md:flex items-center gap-2 shrink-0">
                  <ProfileAvatar
                    src={currentChild?.photoUrl}
                    name={parentGreetingName}
                    size="sm"
                    tone={isTPA ? 'emerald' : 'sky'}
                  />
                  <div className="hidden lg:block leading-tight min-w-0 max-w-[160px]">
                    <div className="text-xs font-bold text-[#0F2744] truncate">
                      {parentGreetingName}
                    </div>
                    <div className="text-[10px] font-medium text-emerald-600 truncate">
                      ● Aktif
                    </div>
                  </div>
                </div>
                <div className="relative" ref={headerMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowHeaderMenu((prev) => !prev)}
                    aria-label="Buka menu tindakan"
                    aria-expanded={showHeaderMenu}
                    aria-haspopup="menu"
                    title="Menu lainnya"
                    className={`min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                      showHeaderMenu
                        ? 'bg-white/25 border-[#F5E7B8] text-white md:bg-slate-100 md:border-slate-300 md:text-[#0F2744]'
                        : 'bg-white/10 border-white/25 text-white md:bg-white md:border-slate-200 md:text-slate-600 md:hover:bg-slate-50 md:hover:text-[#0F2744]'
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
                      className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-slate-200 shadow-xl p-2.5 space-y-1.5 z-40"
                    >
                      <div className="px-2 py-1 border-b border-slate-100">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Menu Cepat
                        </p>
                      </div>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          if (waliWhatsAppContacts.length === 0) {
                            pushToast(
                              'Kontak WhatsApp Belum Tersedia',
                              `Nomor WhatsApp ${isTPA ? 'pengajar halaqah' : 'wali kelas'} atau ${unitTreasurerLabel} belum terdaftar.`,
                              'amber'
                            );
                            return;
                          }
                          setWaInitialContactId(undefined);
                          setWaModalOpen(true);
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2.5 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>
                          Chat {isTPA ? 'Pengajar' : 'Wali Kelas'} / {unitTreasurerLabel}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          onOpenUserGuide();
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/70 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>Panduan Pengguna (PDF)</span>
                      </button>

                      <div
                        onClick={() => setShowHeaderMenu(false)}
                        className="w-full"
                      >
                        <PWAInstallTriggerButton onOpenModal={onOpenPWAModal} />
                      </div>

                      <div className="border-t border-slate-100 pt-1.5">
                        <PushNotificationBanner compact />
                      </div>

                      <div className="border-t border-slate-100 pt-1.5 space-y-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setShowChangePinModal(true);
                          }}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold flex items-center gap-2.5 transition-colors"
                        >
                          <KeyRound className="w-4 h-4 shrink-0" />
                          <span>Ganti PIN</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowHeaderMenu(false);
                            setShowLogoutConfirm(true);
                          }}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-2.5 transition-colors"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>Keluar Akun</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Tablet Date Strip */}
          <div className="hidden sm:block md:hidden px-4 sm:px-6 pb-2 -mt-0.5">
            <LiveDateBadge compact variant="onDark" />
          </div>

          {/* Mobile Child Switcher Strip */}
          <div className="md:hidden px-4 pb-2.5 flex items-center gap-2 overflow-x-auto">
            {myChildren.map((child) => {
              const selected = child.id === activeChildId;
              return (
                <button
                  key={child.id}
                  onClick={() => {
                    setSelectedChildId(child.id);
                    setSelectedBillIds([]);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 ${
                    selected
                      ? isTPA
                        ? 'bg-white text-[#0F766E] font-semibold shadow-xs ring-1 ring-[#C59B27]/50'
                        : 'bg-white text-[#1B3B6F] font-semibold shadow-xs ring-1 ring-[#C59B27]/50'
                      : 'bg-white/15 text-white/90 hover:bg-white/25 font-medium'
                  }`}
                >
                  <ProfileAvatar
                    src={child.photoUrl}
                    name={child.name}
                    size="xs"
                    tone={selected ? (isTPA ? 'emerald' : 'sky') : 'whiteOnSky'}
                  />
                  <span>{child.name}</span>
                  <span
                    className={
                      selected
                        ? isTPA
                          ? 'text-[#0F766E]/75'
                          : 'text-[#1B3B6F]/75'
                        : 'text-white/75'
                    }
                  >
                    · {formatClassGroupLabel(child.classGroup)}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        <main
          className={`flex-1 ${
            isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
          } w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-28 md:pb-10 space-y-6`}
        >

          {activeTab === 'kalender' ? (
            <Suspense
              fallback={
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Memuat Kalender Akademik...
                </div>
              }
            >
              <AcademicCalendarPanel
                canManage={false}
                viewerRole="wali"
                viewerClassGroups={(isTPA ? tpaChildren : raChildren).map((c) => c.classGroup)}
                unitFilter={activeUnit}
                onBackHome={() => setActiveTab('beranda')}
              />
            </Suspense>
          ) : activeTab === 'ziswaf' ? (
            <Suspense
              fallback={
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Memuat Layanan ZISWAF...
                </div>
              }
            >
              <ZiswafWaliPanel
                donorName={parentAccountDisplayName}
                studentName={currentChild?.name || ''}
                onPushToast={pushToast}
                onBackHome={() => setActiveTab('beranda')}
                isTPA={isTPA}
              />
            </Suspense>
          ) : myChildren.length === 0 ? (
            <section className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3 max-w-xl mx-auto mt-6">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Data Ananda Belum Tertaut ke Akun Ini
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Akun <strong>@{currentSession?.username}</strong> belum ditautkan dengan data santri RA Cendekia Nusantara. Silakan hubungi <strong>Admin / Kepala RA</strong> untuk menautkan data ananda ke akun ini.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWaInitialContactId('kepala-ra');
                    setWaModalOpen(true);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Hubungi Admin / Kepala RA (WA)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar Akun</span>
                </button>
              </div>
            </section>
          ) : (
            <>
          {/* Unit Switcher Pill Bar when Wali Murid has children in BOTH Unit RA & Unit TPA (hidden on Beranda since hero banner includes it) */}
          {hasMultipleUnits && activeTab !== 'beranda' && (
            <div
              className={`${
                activeTab === 'tagihan' ||
                activeTab === 'tabungan' ||
                activeTab === 'kehadiran'
                  ? 'hidden md:flex '
                  : 'flex '
              }rounded-2xl bg-white border border-[#E6E1D6] p-3 flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm`}
            >
              <div className="flex items-center gap-2 text-xs text-[#5A655E]">
                <Building2
                  className={`w-4 h-4 shrink-0 ${
                    isTPA ? 'text-[#0F766E]' : 'text-[#1B3B6F]'
                  }`}
                />
                <span>
                  Ananda terdaftar di <strong className="text-[#1A2E23]">Unit RA</strong> &amp; <strong className="text-[#1A2E23]">Unit TPA</strong>. Pilih unit untuk berpindah halaman:
                </span>
              </div>
              <div className="inline-flex p-1 rounded-full bg-[#F9F7F2] border border-[#E6E1D6] self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => handleSwitchUnit('RA')}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    !isTPA
                      ? 'bg-[#1B3B6F] text-white shadow-sm'
                      : 'text-[#5A655E] hover:text-[#1B3B6F]'
                  }`}
                >
                  Unit RA ({raChildren.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchUnit('TPA')}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isTPA
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-[#5A655E] hover:text-[#0F766E]'
                  }`}
                >
                  Unit TPA ({tpaChildren.length})
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: BERANDA */}
          {activeTab === 'beranda' && (
            <>
              <MobileWaliBankingHome
                isTPA={isTPA}
                unit={activeUnit}
                schoolName={isTPA ? SCHOOL_INFO.tpaName : SCHOOL_INFO.raName}
                parentDisplayName={parentAccountDisplayName}
                currentChild={currentChild}
                allChildren={myChildren}
                onSelectChild={(childId) => {
                  setSelectedChildId(childId);
                  setSelectedBillIds([]);
                }}
                hasMultipleUnits={hasMultipleUnits}
                raCount={raChildren.length}
                tpaCount={tpaChildren.length}
                onSwitchUnit={(u) => handleSwitchUnit(u)}
                totalUnpaid={totalUnpaid}
                unpaidBillsCount={unpaidBills.length}
                totalSavings={totalSavings}
                pendingSavingsCount={pendingSavingsTx.length}
                attendanceStatusText={attendanceStatusText}
                attendanceBadgeShort={
                  childAttendance?.status === 'Hadir'
                    ? 'Hadir'
                    : childAttendance?.status === 'Izin'
                      ? 'Izin'
                      : childAttendance?.status === 'Sakit'
                        ? 'Sakit'
                        : childAttendance?.status === 'Alpa'
                          ? 'Alpa'
                          : 'Belum'
                }
                announcementsCount={parentAnnouncements.length}
                unreadAnnouncementsCount={unreadAnnouncementsCount}
                announcements={parentAnnouncements}
                readAnnouncementIds={readAnnouncementIds}
                onToggleAnnouncementRead={toggleAnnouncementRead}
                onMarkAllAnnouncementsRead={markAllAnnouncementsRead}
                upcomingEvents={upcomingAcademicEvents}
                journals={childJournals}
                onOpenJournal={() => setShowMobileJournalSheet(true)}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onOpenDigitalCard={() => setShowDigitalCardModal(true)}
                onOpenWhatsApp={() => {
                  setWaInitialContactId(undefined);
                  setWaModalOpen(true);
                }}
                onOpenMoreMenu={() => setShowMobileMoreSheet(true)}
              />

              <div className="hidden md:block">
                <WaliDesktopDashboard
                  isTPA={isTPA}
                  unit={activeUnit}
                  schoolName={isTPA ? SCHOOL_INFO.tpaName : SCHOOL_INFO.raName}
                  parentDisplayName={parentAccountDisplayName}
                  currentChild={currentChild}
                  allChildren={myChildren}
                  onSelectChild={(childId) => {
                    setSelectedChildId(childId);
                    setSelectedBillIds([]);
                  }}
                  hasMultipleUnits={hasMultipleUnits}
                  raCount={raChildren.length}
                  tpaCount={tpaChildren.length}
                  onSwitchUnit={(u) => handleSwitchUnit(u)}
                  attendance={childAttendance}
                  attendanceStatusText={attendanceStatusText}
                  unpaidBills={unpaidBills}
                  totalUnpaid={totalUnpaid}
                  totalSavings={totalSavings}
                  pendingSavingsCount={pendingSavingsTx.length}
                  journals={childJournals}
                  leaveNotices={childLeaveNotices}
                  announcements={parentAnnouncements}
                  upcomingEvents={upcomingAcademicEvents}
                  todayIso={liveTodayIso}
                  receiptsCount={childReceipts.length}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onOpenDigitalCard={() => setShowDigitalCardModal(true)}
                  onOpenReceipts={() => setShowReceiptListModal(true)}
                  onOpenWhatsApp={() => {
                    setWaInitialContactId(undefined);
                    setWaModalOpen(true);
                  }}
                  onUpdateChildPhoto={(studentId, photoUrl, sizeBytes) =>
                    updateStudentPhoto(studentId, photoUrl, sizeBytes)
                  }
                  onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                />
              </div>

              <div className="hidden">
              {/* Unit-Adaptive (RA Deep Navy / TPA Tosca) Summary Hero Card */}
              <section
                className={`rounded-2xl p-5 sm:p-7 border border-[#C59B27]/35 shadow-lg ${unitTheme.heroBannerBg}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-white/15">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ProfileAvatar
                      src={currentChild.photoUrl}
                      name={currentChild.name}
                      size="xl"
                      tone="whiteOnSky"
                      editable
                      ariaLabel={`Ubah foto profil ${currentChild.name}`}
                      onUpload={(photoUrl, sizeBytes) =>
                        updateStudentPhoto(currentChild.id, photoUrl, sizeBytes)
                      }
                      onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/90 font-medium">
                        <span className="px-2 py-0.5 rounded-md bg-white/15 border border-[#F5E7B8]/40 text-[#F5E7B8] font-bold text-[10px]">
                          {unitTerms.unitShortName}
                        </span>
                        <span>
                          Ringkasan {unitTerms.studentSingular} · NIS {currentChild.nis}
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold mt-0.5 leading-snug whitespace-normal break-words">
                        {currentChild.name} —{' '}
                        {isTPA
                          ? currentChild.classGroup
                          : `Kelompok ${formatClassGroupLabel(currentChild.classGroup)}`}
                      </h2>
                      <div className="text-[11px] text-white/80 mt-0.5">
                        Ketuk foto profil untuk unggah / ganti foto ananda (&lt; 20 KB)
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowDigitalCardModal(true)}
                      className={`inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold shadow-sm transition-colors cursor-pointer ${
                        isTPA
                          ? 'text-[#0F766E] hover:bg-[#EAF7F6]'
                          : 'text-[#1B3B6F] hover:bg-[#EEF3FA]'
                      }`}
                    >
                      <QrCode className="w-4 h-4 shrink-0" />
                      <span>{isTPA ? 'Kartu Santri' : 'Kartu Murid'}</span>
                    </button>
                    <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-medium backdrop-blur-sm">
                      <UserCheck className="w-4 h-4 text-[#F5E7B8] shrink-0" />
                      <span>{attendanceStatusText}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 pt-5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('tagihan')}
                    className="group text-left rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.99] backdrop-blur-sm p-4 min-w-0 overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                      <span className="truncate">
                        {isTPA ? 'Total Syahriah TPA Belum Lunas' : 'Total Tagihan Belum Lunas'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white/75 group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all" />
                    </div>
                    <div className="text-lg sm:text-xl xl:text-2xl font-bold font-mono-num mt-1 whitespace-nowrap">
                      {formatRupiah(totalUnpaid)}
                    </div>
                    <div className="text-[11px] text-white/85 mt-1">
                      {unpaidBills.length > 0
                        ? `${unpaidBills.length} pos ${isTPA ? 'syahriah' : 'tagihan'} menunggu pembayaran`
                        : 'Alhamdulillah, seluruh tagihan sudah lunas'}
                    </div>
                  </button>

                  {isTPA ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('tabungan')}
                      className="group text-left rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.99] backdrop-blur-sm p-4 min-w-0 overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                        <span className="truncate">
                          Setoran Mengaji Terbaru (Iqra / Al-Qur&apos;an)
                        </span>
                        <ChevronRight className="w-4 h-4 text-white/75 group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all" />
                      </div>
                      <div className="text-base sm:text-lg font-bold mt-1 truncate">
                        {latestJournal?.setoranDetail || latestJournal?.iqraProgress || 'Belum ada setoran'}
                      </div>
                      <div className="text-[11px] text-white/85 mt-1 truncate">
                        {latestJournal
                          ? `${latestJournal.setoranType || 'Mengaji'} · ${latestJournal.setoranQuality || latestJournal.mood} (${formatDateID(latestJournal.date)})`
                          : `Halaqah ${currentChild.classGroup}`}
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('tabungan')}
                      className="group text-left rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.99] backdrop-blur-sm p-4 min-w-0 overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                        <span className="truncate">
                          Total Saldo Tabungan (Wajib + Harian)
                        </span>
                        <ChevronRight className="w-4 h-4 text-white/75 group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all" />
                      </div>
                      <div className="text-lg sm:text-xl xl:text-2xl font-bold font-mono-num mt-1 whitespace-nowrap">
                        {formatRupiah(totalSavings)}
                      </div>
                      <div className="text-[11px] text-white/85 mt-1 tabular-nums">
                        Wajib {formatRupiah(currentChild.mandatorySavingsBalance)} · Harian{' '}
                        {formatRupiah(currentChild.dailySavingsBalance)}
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('kehadiran')}
                    className="group text-left sm:col-span-2 lg:col-span-1 rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.99] backdrop-blur-sm p-4 min-w-0 overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                      <span className="truncate">
                        {isTPA ? 'Kehadiran Mengaji Bulan Ini' : 'Kehadiran Bulan Ini'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white/75 group-hover:text-white group-hover:translate-x-0.5 shrink-0 transition-all" />
                    </div>
                    <div className="text-lg sm:text-xl xl:text-2xl font-bold font-mono-num mt-1 whitespace-nowrap">
                      {childAttendance?.monthlySummary.hadir ?? 0} Hari Hadir
                    </div>
                    <div className="text-[11px] text-white/85 mt-1 tabular-nums">
                      Sakit {childAttendance?.monthlySummary.sakit ?? 0} · Izin{' '}
                      {childAttendance?.monthlySummary.izin ?? 0} · Alpa{' '}
                      {childAttendance?.monthlySummary.alpa ?? 0}
                    </div>
                  </button>
                </div>
              </section>

              {/* Akses Cepat */}
              <section>
                <h3 className="text-sm font-bold text-slate-900 mb-3">Akses Cepat</h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveTab('tagihan')}
                    className="min-h-[76px] p-4 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-left flex items-center gap-3.5 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {isTPA ? 'Bayar Syahriah TPA' : 'Bayar SPP & Tagihan'}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {unpaidBills.length} item belum lunas
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab('tabungan');
                      if (!isTPA) openDepositModal('Tabungan Harian');
                    }}
                    className="min-h-[76px] p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 text-left flex items-center gap-3.5 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                      {isTPA ? <BookOpen className="w-5 h-5" /> : <Coins className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {isTPA ? 'Setoran Mengaji' : 'Setor Tabungan'}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {isTPA ? 'Iqra, Al-Qur’an & Penghubung' : 'Tabungan Harian fleksibel'}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('kehadiran')}
                    className="min-h-[76px] p-4 rounded-2xl bg-white border border-slate-200 hover:border-amber-300 hover:bg-amber-50/40 text-left flex items-center gap-3.5 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                      <Send className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        Kabar Izin / Sakit
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        Kirim langsung ke {unitTerms.teacherSingular}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setShowReceiptListModal(true)}
                    className="min-h-[76px] p-4 rounded-2xl bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-left flex items-center gap-3.5 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        Kuitansi Digital
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {childReceipts.length} kuitansi tersimpan
                      </div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Kartu Digital 2 Sisi (Kartu Murid RA / Kartu Santri TPA) */}
              <section className="rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${unitTheme.softIconBg}`}>
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900">
                        {isTPA ? 'Kartu Santri Digital (TPA)' : 'Kartu Murid Digital (RA)'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tunjukkan QR Code untuk absensi {isTPA ? 'mengaji & syahriah TPA' : 'harian, SPP/Infaq & tabungan'} · Ukuran standar ID Card 85.6mm × 54mm
                      </p>
                    </div>
                  </div>
                </div>
                <DigitalCardPreview student={currentChild} />
              </section>

              {/* Pengumuman Sekolah (tepat setelah Akses Cepat) */}
              <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          Pengumuman Sekolah
                        </h3>
                        {parentAnnouncements.length > 0 && (
                          unreadAnnouncementsCount > 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold tabular-nums shrink-0">
                              {unreadAnnouncementsCount} belum dibaca
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                              <CheckCheck className="w-3 h-3" />
                              <span>Semua dibaca</span>
                            </span>
                          )
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Info resmi {unitTerms.institutionName} · {parentAnnouncements.length} pengumuman
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {archivedParentAnnouncements.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isAnnouncementsCollapsed) {
                            toggleAnnouncementsCollapsed();
                          }
                          setShowArchivedAnnouncements((prev) => !prev);
                        }}
                        className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          isViewingArchivedAnnouncements
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        <Archive className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isViewingArchivedAnnouncements
                            ? 'Kembali ke Aktif'
                            : `Arsip (${archivedParentAnnouncements.length})`}
                        </span>
                      </button>
                    )}
                    {!isViewingArchivedAnnouncements && unreadAnnouncementsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAnnouncementsRead}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Sudah Baca Semua</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleAnnouncementsCollapsed}
                      aria-expanded={!isAnnouncementsCollapsed}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      {isAnnouncementsCollapsed ? (
                        <>
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          <span>Buka</span>
                        </>
                      ) : (
                        <>
                          <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                          <span>Lipat</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {!isAnnouncementsCollapsed && (
                  isViewingArchivedAnnouncements ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/70 border border-amber-200/80 px-3 py-2 text-xs text-amber-900">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Archive className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Menampilkan {archivedParentAnnouncements.length} pengumuman yang diarsipkan oleh Admin.</span>
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {archivedParentAnnouncements.map((ann) => (
                          <article
                            key={ann.id}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 flex flex-col justify-between gap-2.5 min-w-0 opacity-90"
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-500 tabular-nums truncate">
                                  {formatDateID(ann.date)} · {ann.author}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                                  Diarsipkan
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold leading-snug text-slate-700">
                                {ann.title}
                              </h4>
                              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                                {ann.content}
                              </p>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ) : parentAnnouncements.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Belum ada pengumuman aktif terbaru untuk {isTPA ? 'Wali Santri' : 'Wali Murid'}.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {parentAnnouncements.map((ann) => {
                        const isRead = readAnnouncementIds.includes(ann.id);
                        return (
                          <article
                            key={ann.id}
                            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 min-w-0 transition-colors ${
                              isRead
                                ? 'bg-slate-50/70 border-slate-200/80'
                                : 'bg-amber-50/35 border-amber-200/90'
                            }`}
                          >
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-500 tabular-nums truncate">
                                  {formatDateID(ann.date)} · {ann.author}
                                </span>
                                {!isRead && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                                    Baru
                                  </span>
                                )}
                              </div>
                              <h4
                                className={`text-sm font-semibold leading-snug ${
                                  isRead ? 'text-slate-700' : 'text-slate-900'
                                }`}
                              >
                                {ann.title}
                              </h4>
                              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                                {ann.content}
                              </p>
                            </div>
                            <div className="pt-2 border-t border-slate-200/60 flex items-center justify-end">
                              <button
                                type="button"
                                onClick={() => toggleAnnouncementRead(ann.id)}
                                title={
                                  isRead
                                    ? 'Sudah dibaca (klik untuk tandai belum dibaca)'
                                    : 'Tandai pengumuman ini sudah dibaca'
                                }
                                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                  isRead
                                    ? 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700'
                                    : 'bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-700'
                                }`}
                              >
                                {isRead ? (
                                  <>
                                    <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sudah Dibaca</span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3.5 h-3.5 shrink-0" />
                                    <span>Tandai Sudah Baca</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )
                )}
              </section>

              {/* Tagihan Belum Lunas Ananda di Dashboard Beranda */}
              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        unpaidBills.length > 0
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-teal-50 text-teal-600'
                      }`}
                    >
                      {unpaidBills.length > 0 ? (
                        <AlertCircle className="w-5 h-5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          Tagihan Belum Lunas — {currentChild.nickname}
                        </h3>
                        {unpaidBills.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px] font-mono-num font-semibold">
                            {unpaidBills.length} item · {formatRupiah(totalUnpaid)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {unpaidBills.length > 0
                          ? 'Rincian pos tagihan yang belum dibayarkan (SPP, Tabungan Wajib, Kegiatan & Ekskul)'
                          : 'Alhamdulillah, semua tagihan ananda periode ini sudah lunas'}
                      </p>
                    </div>
                  </div>

                  {unpaidBills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBillIds(unpaidBills.map((b) => b.id));
                        setActiveTab('tagihan');
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors self-start sm:self-auto shrink-0"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Bayar Semua ({formatRupiah(totalUnpaid)})</span>
                    </button>
                  )}
                </div>

                {unpaidBills.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {unpaidBills.map((bill) => (
                      <div
                        key={bill.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-semibold text-sky-700">
                              Pos {bill.category}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-500">{bill.month}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-amber-700 font-medium tabular-nums">
                              Jatuh tempo {formatDateID(bill.dueDate)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {bill.title}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {bill.description}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-left sm:text-right">
                            <div className="text-sm font-mono-num font-bold text-slate-900">
                              {formatRupiah(bill.amount)}
                            </div>
                            <div className="text-[11px] font-semibold text-amber-600">
                              Belum Lunas
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBillIds([bill.id]);
                              setActiveTab('tagihan');
                            }}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition-colors"
                          >
                            Bayar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Catatan Harian Guru (RA) / Setoran Mengaji & Buku Penghubung (TPA) */}
              <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isTPA ? 'bg-emerald-50 text-emerald-600' : 'bg-sky-50 text-sky-600'
                      }`}
                    >
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {isTPA
                          ? 'Setoran Mengaji & Buku Penghubung Ustadz'
                          : 'Jurnal Harian dari Guru Kelas'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {isTPA
                          ? `${currentChild.classGroup} · Unit TPA Cendekia Nusantara`
                          : `Buku Penghubung Digital · Kelompok ${formatClassGroupLabel(currentChild.classGroup)}`}
                      </p>
                    </div>
                  </div>
                  {latestJournal && (
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatDateID(latestJournal.date)}
                    </span>
                  )}
                </div>

                {latestJournal ? (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                        <div className="text-[11px] font-medium text-emerald-700">
                          {isTPA
                            ? `Setoran ${latestJournal.setoranType || "Iqra / Al-Qur'an"}`
                            : 'Capaian Iqra / Membaca'}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-1">
                          {latestJournal.setoranDetail || latestJournal.iqraProgress}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-3.5">
                        <div className="text-[11px] font-medium text-sky-700">
                          Hafalan Surat &amp; Doa
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-1">
                          {latestJournal.hafalan}
                        </div>
                      </div>
                      <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3.5">
                        <div className="text-[11px] font-medium text-amber-700">
                          {isTPA ? 'Kelancaran & Adab Santri' : 'Sikap & Mood Ananda'}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-1">
                          {isTPA && latestJournal.setoranQuality
                            ? `${latestJournal.setoranQuality} · ${latestJournal.mood}`
                            : latestJournal.mood}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                      <div className="text-xs font-medium text-slate-500 mb-1">
                        {isTPA
                          ? `Catatan Buku Penghubung (${latestJournal.teacherName}):`
                          : `Aktivitas & Perkembangan Hari Ini (${latestJournal.teacherName}):`}
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {latestJournal.bukuPenghubungNote || latestJournal.activityNote}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    {isTPA
                      ? 'Belum ada catatan setoran mengaji & buku penghubung yang dikirim Ustadz hari ini.'
                      : 'Belum ada jurnal harian yang dikirim hari ini.'}
                  </p>
                )}
              </section>

              {/* Agenda Kalender Akademik Terdekat */}
              <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                      <CalendarDays className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Agenda Kalender Akademik Terdekat
                      </h3>
                      <p className="text-xs text-slate-500">
                        Jadwal kegiatan, evaluasi &amp; hari libur resmi{' '}
                        {isTPA ? 'TPA Cendekia Nusantara' : 'RA Cendekia Nusantara'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('kalender')}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                  >
                    <span>Lihat Kalender Lengkap</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {upcomingAcademicEvents.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Belum ada agenda kalender akademik terdekat.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {upcomingAcademicEvents.map((ev) => {
                      const isHol = isHolidayCalendarEvent(ev);
                      const unitBadge = getCalendarUnitBadgeMeta(ev.unit);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setActiveTab('kalender')}
                          className={`text-left rounded-xl border p-3.5 transition-colors hover:border-sky-300 ${
                            isHol
                              ? 'bg-rose-50/60 border-rose-200'
                              : 'bg-slate-50/70 border-slate-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isHol
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-sky-100 text-sky-700'
                              }`}
                            >
                              {ev.category}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${unitBadge.className}`}
                            >
                              {unitBadge.label}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 line-clamp-2">
                            {ev.title}
                          </div>
                          <div className="mt-1 text-[11px] font-medium text-slate-500">
                            {ev.startDate === ev.endDate
                              ? formatDateID(ev.startDate)
                              : `${formatDateID(ev.startDate)} – ${formatDateID(ev.endDate)}`}
                          </div>
                          <div className="text-[11px] font-medium text-teal-700">
                            {formatHijriDateID(ev.startDate)}
                          </div>
                          {ev.description && (
                            <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                              {ev.description}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Kartu Informasi & Brosur PPDB Sesuai Unit Aktif (RA: Discount Siblings | TPA: Santri Baru TPA) */}
              <PpdbPosterBanner
                variant={activeUnit === 'TPA' ? 'wali-tpa-card' : 'wali-ra-card'}
                onOpenPpdb={onOpenPpdb}
              />

              {/* Informasi Sekolah & Media Sosial Resmi */}
              <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">
                      Informasi Sekolah · {unitTerms.institutionName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      {SCHOOL_INFO.address}
                    </p>
                  </div>
                </div>
                <SocialMediaFollowBar
                  variant="inline"
                  label="Follow Us On Social Media"
                  description="Dokumentasi kegiatan belajar, peringatan hari besar Islam, dan informasi resmi Yayasan Cendekia Nusantara."
                />
              </section>
              </div>
            </>
          )}

          {/* TAB 2: TAGIHAN & PEMBAYARAN */}
          {activeTab === 'tagihan' && (
            <>
              {/* Mobile m-banking view */}
              <div className="md:hidden -mx-4 -mt-5 pb-20 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
                <div
                  className={`relative pt-safe pb-12 px-4 rounded-b-[28px] text-white overflow-hidden bg-islamic-pattern-dark ${
                    isTPA
                      ? 'bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#115E59]'
                      : 'bg-gradient-to-br from-[#0C2142] via-[#112D57] to-[#1B3B6F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('beranda')}
                      aria-label="Kembali ke beranda"
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <h2 className="font-serif-brand text-base font-bold text-white truncate">
                      {isTPA ? 'Syahriah & Tagihan' : 'Tagihan'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        if (!primaryUnitTreasurer) {
                          pushToast(
                            `Kontak ${unitTreasurerLabel} Belum Tersedia`,
                            `Nomor WhatsApp ${unitTreasurerLabel} belum terdaftar di data guru.`,
                            'amber'
                          );
                          return;
                        }
                        setWaInitialContactId(unitTreasurerContactId);
                        setWaModalOpen(true);
                      }}
                      aria-label={`Chat WA ${unitTreasurerLabel}`}
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                    >
                      <MessageCircle className="w-4 h-4 text-[#F5E7B8]" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-white/75">Total belum lunas</div>
                      <div className="font-mono-num text-2xl font-bold text-white leading-tight mt-0.5 truncate">
                        {formatRupiah(totalUnpaid)}
                      </div>
                      <div className="text-[11px] text-[#F5E7B8] mt-0.5 truncate">
                        {currentChild.name} · {unpaidBills.length} item
                      </div>
                    </div>
                    {unpaidBills.length > 0 && (
                      <button
                        type="button"
                        onClick={selectAllUnpaid}
                        className="h-8 px-3 rounded-full bg-white text-[#112D57] text-[11px] font-bold shrink-0 shadow-xs"
                      >
                        {effectiveSelectedIds.length === unpaidBills.length
                          ? 'Batal semua'
                          : 'Pilih semua'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Segmented Toggle */}
                <div className="px-4 -mt-5 relative z-10">
                  <div className="bg-white rounded-2xl p-1 border border-[#E6E1D6] shadow-sm grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setMobileBillView('unpaid')}
                      className={`h-9 rounded-xl text-xs font-bold transition-all ${
                        mobileBillView === 'unpaid'
                          ? isTPA
                            ? 'bg-[#0F766E] text-white shadow-xs'
                            : 'bg-[#112D57] text-white shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Belum Lunas ({unpaidBills.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileBillView('history')}
                      className={`h-9 rounded-xl text-xs font-bold transition-all ${
                        mobileBillView === 'history'
                          ? isTPA
                            ? 'bg-[#0F766E] text-white shadow-xs'
                            : 'bg-[#112D57] text-white shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      Riwayat ({childBills.filter((b) => b.status !== 'Belum Lunas').length})
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                <div className="px-4 mt-4 space-y-2.5">
                  {mobileBillView === 'unpaid' ? (
                    unpaidBills.length === 0 ? (
                      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-8 text-center space-y-1.5">
                        <CheckCircle2 className="w-9 h-9 text-teal-500 mx-auto" />
                        <div className="text-sm font-bold text-[#112D57]">Semua lunas</div>
                        <div className="text-xs text-slate-500">
                          Tidak ada tunggakan untuk {currentChild.name}.
                        </div>
                      </div>
                    ) : (
                      unpaidBills.map((bill) => {
                        const checked = effectiveSelectedIds.includes(bill.id);
                        return (
                          <label
                            key={bill.id}
                            className={`rounded-2xl bg-white border p-3.5 flex items-center gap-3 cursor-pointer shadow-2xs transition-colors ${
                              checked
                                ? isTPA
                                  ? 'border-[#0F766E] bg-[#F0FBF9]'
                                  : 'border-sky-500 bg-sky-50/50'
                                : 'border-[#E6E1D6]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBillSelection(bill.id)}
                              className="w-5 h-5 rounded border-slate-300 text-[#112D57] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#112D57] truncate">
                                {bill.title}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {bill.category} · {bill.month} · JT {formatDateID(bill.dueDate)}
                              </div>
                              {bill.rejectionReason && (
                                <div className="mt-1.5 text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 truncate">
                                  Upload ulang: {bill.rejectionReason}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num text-xs font-bold text-[#112D57]">
                                {formatRupiah(bill.amount)}
                              </div>
                              <div className="text-[10px] font-semibold text-[#D96B27] mt-0.5">
                                Belum
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )
                  ) : childBills.filter((b) => b.status !== 'Belum Lunas').length === 0 ? (
                    <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
                      Belum ada riwayat pembayaran.
                    </div>
                  ) : (
                    childBills
                      .filter((b) => b.status !== 'Belum Lunas')
                      .map((bill) => {
                        const linkedReceipt = childReceipts.find(
                          (r) => r.receiptNo === bill.receiptNo
                        );
                        const isPending =
                          bill.status === 'Menunggu Verifikasi Bendahara' ||
                          bill.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)';
                        return (
                          <div
                            key={bill.id}
                            className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 flex items-center gap-3 shadow-2xs"
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                isPending
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {isPending ? (
                                <Clock className="w-4 h-4" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#112D57] truncate">
                                {bill.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {isPending ? 'Proses verifikasi' : 'Lunas'} ·{' '}
                                {bill.paidAt ? formatDateTimeDMY(bill.paidAt) : bill.month}
                              </div>
                            </div>
                            <div className="text-right shrink-0 flex flex-col items-end gap-1">
                              <div className="font-mono-num text-xs font-bold text-[#112D57]">
                                {formatRupiah(bill.amount)}
                              </div>
                              {linkedReceipt && (
                                <button
                                  type="button"
                                  onClick={() => setActiveReceipt(linkedReceipt)}
                                  className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 text-[10px] font-bold"
                                >
                                  Kuitansi
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>

                {/* Floating Checkout Bar above bottom nav */}
                {mobileBillView === 'unpaid' && effectiveSelectedIds.length > 0 && (
                  <div className="md:hidden fixed bottom-[86px] left-4 right-4 z-25">
                    <div className="rounded-2xl bg-[#112D57] text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[10px] text-white/75">
                          {effectiveSelectedIds.length} tagihan dipilih
                        </div>
                        <div className="font-mono-num text-sm font-bold text-[#F5E7B8] truncate">
                          {formatRupiah(selectedTotal)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={openPaymentModal}
                        className="h-10 px-4 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Bayar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Desktop / Tablet view unchanged */}
              <div className="hidden md:block space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Tagihan &amp; Pembayaran — {currentChild.name}
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Pos tagihan dipisahkan agar transparan. Centang satu atau beberapa pos untuk dibayar sekaligus.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      if (!primaryUnitTreasurer) {
                        pushToast(
                          `Kontak ${unitTreasurerLabel} Belum Tersedia`,
                          `Nomor WhatsApp ${unitTreasurerLabel} belum terdaftar di data guru.`,
                          'amber'
                        );
                        return;
                      }
                      setWaInitialContactId(unitTreasurerContactId);
                      setWaModalOpen(true);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Tanya {unitTreasurerLabel} (WA)</span>
                  </button>
                  {unpaidBills.length > 0 && (
                    <button
                      onClick={selectAllUnpaid}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      {effectiveSelectedIds.length === unpaidBills.length
                        ? 'Batalkan Semua Pilihan'
                        : `Pilih Semua Belum Lunas (${unpaidBills.length})`}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-slate-100/80 border border-slate-200 px-4 py-2.5 flex items-center gap-2.5 text-xs text-slate-600">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <span>
                  Data induk santri, nominal tagihan, &amp; pembukuan resmi hanya dapat diubah oleh Admin, Bendahara, atau Manajemen Yayasan.
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Daftar Pos Tagihan */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        Tagihan Belum Lunas ({unpaidBills.length})
                      </span>
                      <span className="text-xs text-slate-500">
                        Kelompok {currentChild.classGroup}
                      </span>
                    </div>

                    {unpaidBills.length === 0 ? (
                      <div className="p-8 text-center space-y-2">
                        <CheckCircle2 className="w-10 h-10 text-teal-500 mx-auto" />
                        <div className="text-sm font-semibold text-slate-900">
                          Semua Tagihan Telah Lunas
                        </div>
                        <p className="text-xs text-slate-500">
                          Terima kasih Ayah/Bunda, tidak ada tunggakan tagihan untuk {currentChild.name}.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {unpaidBills.map((bill) => {
                          const checked = effectiveSelectedIds.includes(bill.id);
                          return (
                            <label
                              key={bill.id}
                              className={`flex items-start gap-3.5 p-4 sm:p-5 cursor-pointer transition-colors ${
                                checked ? 'bg-sky-50/60' : 'hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleBillSelection(bill.id)}
                                className="mt-1 w-5 h-5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0 cursor-pointer"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                  <span className="font-semibold text-sky-700">
                                    Pos {bill.category}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{bill.month}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    Jatuh tempo {formatDateID(bill.dueDate)}
                                  </span>
                                </div>
                                <div className="text-sm sm:text-base font-semibold text-slate-900 mt-0.5">
                                  {bill.title}
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {bill.description}
                                </p>
                                {bill.rejectionReason && (
                                  <div className="mt-2 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-700 flex items-start gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span>
                                      <strong>Perlu Upload Ulang:</strong> {bill.rejectionReason}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-sm sm:text-base font-mono-num font-bold text-slate-900">
                                  {formatRupiah(bill.amount)}
                                </div>
                                <div className="text-[11px] font-medium text-amber-600 mt-0.5">
                                  Belum Lunas
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Riwayat Tagihan & Status Verifikasi */}
                  <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        Status Proses &amp; Riwayat Kuitansi
                      </span>
                      <span className="text-xs text-slate-500">
                        {childBills.filter((b) => b.status !== 'Belum Lunas').length} item
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {childBills
                        .filter((b) => b.status !== 'Belum Lunas')
                        .map((bill) => {
                          const linkedReceipt = childReceipts.find(
                            (r) => r.receiptNo === bill.receiptNo
                          );
                          const isPendingTransfer =
                            bill.status === 'Menunggu Verifikasi Bendahara';
                          const isPendingCash =
                            bill.status === 'Bayar Tunai di Kantor (Menunggu Pelunasan)';

                          return (
                            <div
                              key={bill.id}
                              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                      isPendingTransfer
                                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                        : isPendingCash
                                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                          : 'bg-teal-50 text-teal-700 border border-teal-200'
                                    }`}
                                  >
                                    {bill.status}
                                  </span>
                                  <span>Pos {bill.category}</span>
                                  {bill.paymentMethod && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{bill.paymentMethod}</span>
                                    </>
                                  )}
                                </div>
                                <div className="text-sm font-semibold text-slate-900">
                                  {bill.title}
                                </div>
                                {isPendingTransfer && (
                                  <div className="text-xs text-amber-700">
                                    Pengirim: {bill.transferSenderName || '-'} · Dikirim{' '}
                                    {formatDateTimeDMY(bill.submittedAt)}
                                  </div>
                                )}
                                {isPendingCash && (
                                  <div className="text-xs text-slate-500">
                                    Dikonfirmasi {formatDateTimeDMY(bill.submittedAt)} · Siapkan uang pas di Kantor Bendahara ({OFFICIAL_OFFICE_PAYMENT.operationalHours})
                                  </div>
                                )}
                                {isValidReceiptNo(bill.receiptNo) && (
                                  <div className="text-xs font-mono-num text-slate-500">
                                    No. {bill.receiptNo} · {formatDateTimeDMY(bill.paidAt)}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                <span className="font-mono-num text-sm font-bold text-slate-900">
                                  {formatRupiah(bill.amount)}
                                </span>
                                {linkedReceipt && (
                                  <button
                                    onClick={() => setActiveReceipt(linkedReceipt)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Kuitansi</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>

                {/* Panel Ringkasan & Tombol Bayar Sekarang */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-5 lg:sticky lg:top-24">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Ringkasan Pembayaran
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {effectiveSelectedIds.length} pos tagihan dipilih
                    </p>
                  </div>

                  <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600">Total Tagihan</span>
                    <span className="text-xl font-mono-num font-bold text-sky-700">
                      {formatRupiah(selectedTotal)}
                    </span>
                  </div>

                  {selectedBillsList.length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {selectedBillsList.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-600"
                        >
                          <span className="truncate">{b.title}</span>
                          <span className="font-mono-num font-semibold text-slate-800 shrink-0">
                            {formatRupiah(b.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 text-xs">
                    <div className="font-semibold text-slate-800">
                      2 Metode Pembayaran Resmi RA:
                    </div>
                    <div className="flex items-start gap-2 text-slate-600">
                      <Landmark className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Transfer Bank Mandiri</strong> ({OFFICIAL_BANK_ACCOUNT.accountNumber} a.n. {OFFICIAL_BANK_ACCOUNT.accountHolder})
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-slate-600">
                      <Building2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Bayar Cash / Tunai di Kantor</strong> Bendahara RA Cendekia Nusantara
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={effectiveSelectedIds.length === 0}
                    onClick={openPaymentModal}
                    className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Bayar Sekarang</span>
                  </button>
                </div>
              </div>
            </div>
            </>
          )}

          {/* TAB 3: SETORAN MENGAJI & BUKU PENGHUBUNG (TPA) ATAU TABUNGAN ANANDA (RA) */}
          {activeTab === 'tabungan' && isTPA && (
            <>
              {/* Mobile m-banking view: Setoran Mengaji TPA */}
              <div className="md:hidden -mx-4 -mt-5 pb-6 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
                <div className="relative pt-safe pb-8 px-4 rounded-b-[28px] bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#115E59] bg-islamic-pattern-dark text-white overflow-hidden">
                  <div className="flex items-center justify-between gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('beranda')}
                      aria-label="Kembali ke beranda"
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <h2 className="font-serif-brand text-base font-bold text-white truncate">
                      Setoran Mengaji
                    </h2>
                    <div className="w-9 h-9" aria-hidden="true" />
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-white/75">{currentChild.classGroup}</div>
                      <div className="text-xl font-bold text-white leading-tight mt-0.5 truncate">
                        {currentChild.name}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[#F5E7B8] text-xs font-bold tabular-nums shrink-0">
                      {childJournals.length} Setoran
                    </span>
                  </div>
                </div>

                <div className="px-4 mt-4 space-y-2.5">
                  {childJournals.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-8 text-center space-y-1.5">
                      <BookOpen className="w-8 h-8 text-[#0F766E] mx-auto opacity-80" />
                      <div className="text-sm font-bold text-[#112D57]">Belum ada setoran</div>
                      <div className="text-xs text-slate-500">
                        Catatan mengaji dari Ustadz akan tampil di sini.
                      </div>
                    </div>
                  ) : (
                    childJournals.map((j) => (
                      <article
                        key={j.id}
                        className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-lg bg-[#EAF7F6] text-[#0F766E] text-[10px] font-bold truncate">
                              {j.setoranType || "Iqra / Al-Qur'an"}
                            </span>
                            {j.setoranQuality && (
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                                  j.setoranQuality === 'Lancar'
                                    ? 'bg-sky-50 text-sky-700'
                                    : j.setoranQuality === 'Cukup Lancar'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {j.setoranQuality}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                            {formatDateID(j.date)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-[#EAF7F6]/70 px-2.5 py-2">
                            <div className="text-[10px] font-semibold text-[#0F766E]">Bacaan</div>
                            <div className="text-xs font-bold text-[#112D57] truncate">
                              {j.setoranDetail || j.iqraProgress}
                            </div>
                          </div>
                          <div className="rounded-xl bg-sky-50/70 px-2.5 py-2">
                            <div className="text-[10px] font-semibold text-sky-700">Hafalan</div>
                            <div className="text-xs font-bold text-[#112D57] truncate">
                              {j.hafalan || '-'}
                            </div>
                          </div>
                        </div>
                        {(j.bukuPenghubungNote || j.activityNote) && (
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {j.bukuPenghubungNote || j.activityNote}
                          </p>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </div>

              {/* Desktop / Tablet view unchanged */}
              <div className="hidden md:block space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold mb-1">
                    Unit TPA · {currentChild.classGroup}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Riwayat Setoran Mengaji &amp; Buku Penghubung — {currentChild.name}
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Pantau perkembangan setoran Iqra, Al-Qur&apos;an, hafalan &amp; pesan Ustadz secara real-time.
                  </p>
                </div>
              </div>

              {childJournals.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Belum Ada Riwayat Setoran Mengaji
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Catatan setoran Iqra/Al-Qur&apos;an dan Buku Penghubung dari Ustadz {currentChild.classGroup} akan langsung tampil di sini setelah diinput.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {childJournals.map((j) => (
                    <article
                      key={j.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                            {j.setoranType || "Iqra / Al-Qur'an"}
                          </span>
                          {j.setoranQuality && (
                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                j.setoranQuality === 'Lancar'
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                  : j.setoranQuality === 'Cukup Lancar'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {j.setoranQuality}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {formatDateID(j.date)} · {j.teacherName}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-3">
                          <div className="text-[11px] font-semibold text-emerald-700">
                            Detail Bacaan / Jilid / Surah
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {j.setoranDetail || j.iqraProgress}
                          </div>
                        </div>
                        <div className="rounded-xl bg-sky-50/60 border border-sky-100 p-3">
                          <div className="text-[11px] font-semibold text-sky-700">
                            Hafalan &amp; Murajaah
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {j.hafalan || '-'}
                          </div>
                        </div>
                      </div>

                      {(j.bukuPenghubungNote || j.activityNote) && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1">
                            Catatan Buku Penghubung Ustadz
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {j.bukuPenghubungNote || j.activityNote}
                          </p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
            </>
          )}

          {activeTab === 'tabungan' && !isTPA && (
            <>
              {/* Mobile m-banking view: Tabungan RA */}
              <div className="md:hidden -mx-4 -mt-5 pb-6 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
                <div className="relative pt-safe pb-14 px-4 rounded-b-[28px] bg-gradient-to-br from-[#0C2142] via-[#112D57] to-[#1B3B6F] bg-islamic-pattern-dark text-white overflow-hidden">
                  <div className="flex items-center justify-between gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('beranda')}
                      aria-label="Kembali ke beranda"
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <h2 className="font-serif-brand text-base font-bold text-white truncate">
                      Tabungan
                    </h2>
                    <button
                      type="button"
                      onClick={() => openDepositModal('Tabungan Wajib')}
                      aria-label="Setor tabungan"
                      className="h-9 px-3 rounded-full bg-[#D96B27] hover:bg-[#BF5819] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Setor</span>
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="text-[11px] text-white/75">Total saldo ananda</div>
                    <div className="font-mono-num text-2xl font-bold text-white leading-tight mt-0.5">
                      {formatRupiah(
                        currentChild.mandatorySavingsBalance + currentChild.dailySavingsBalance
                      )}
                    </div>
                    <div className="text-[11px] text-[#F5E7B8] mt-0.5 truncate">
                      {currentChild.name}
                    </div>
                  </div>
                </div>

                {/* 2 Compact Balance Cards Overlapping Hero */}
                <div className="px-4 -mt-9 relative z-10 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[#1B3B6F]">Wajib</span>
                      <Wallet className="w-4 h-4 text-[#1B3B6F] shrink-0" />
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#112D57] truncate">
                      {formatRupiah(currentChild.mandatorySavingsBalance)}
                    </div>
                    {pendingMandatoryTotal > 0 && (
                      <div className="text-[10px] font-semibold text-amber-700 truncate">
                        Pending +{formatRupiah(pendingMandatoryTotal)}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => openDepositModal('Tabungan Wajib')}
                      className="w-full h-8 rounded-xl bg-[#112D57] text-white text-[11px] font-bold"
                    >
                      + Setor
                    </button>
                  </div>

                  <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-sky-700">Harian</span>
                      <Coins className="w-4 h-4 text-sky-700 shrink-0" />
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#112D57] truncate">
                      {formatRupiah(currentChild.dailySavingsBalance)}
                    </div>
                    {pendingDailyTotal > 0 && (
                      <div className="text-[10px] font-semibold text-amber-700 truncate">
                        Pending +{formatRupiah(pendingDailyTotal)}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => openDepositModal('Tabungan Harian')}
                      className="w-full h-8 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold"
                    >
                      + Setor
                    </button>
                  </div>
                </div>

                {/* Filter + Compact Mutation List */}
                <div className="px-4 mt-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#112D57]">Mutasi</h3>
                    <div className="inline-flex bg-white border border-[#E6E1D6] p-0.5 rounded-xl">
                      {(
                        [
                          { id: 'Semua', label: 'Semua' },
                          { id: 'Tabungan Wajib', label: 'Wajib' },
                          { id: 'Tabungan Harian', label: 'Harian' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSavingsFilter(tab.id)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                            savingsFilter === tab.id
                              ? 'bg-[#112D57] text-white'
                              : 'text-slate-500'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredSavingsTx.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
                      Belum ada mutasi tabungan.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredSavingsTx.map((tx) => {
                        const isWaitingTeacher =
                          tx.validationStatus === 'Menunggu Konfirmasi Wali Kelas';
                        const isWaitingBendahara =
                          tx.validationStatus === 'Menunggu Validasi' &&
                          (tx.balanceApplied === false || tx.recordedBy.startsWith('Wali Murid'));
                        const isPendingApproval = isWaitingTeacher || isWaitingBendahara;
                        const isRejected = tx.validationStatus === 'Ditolak';
                        const isTransferTx =
                          tx.paymentMethod === 'Transfer Bank Mandiri' ||
                          Boolean(tx.transferProofImage) ||
                          /transfer/i.test(tx.note);

                        return (
                          <div
                            key={tx.id}
                            className="rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-center gap-3 shadow-2xs"
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                isRejected
                                  ? 'bg-rose-50 text-rose-600'
                                  : isPendingApproval
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-sky-50 text-sky-700'
                              }`}
                            >
                              {isTransferTx ? (
                                <Landmark className="w-4 h-4" />
                              ) : (
                                <Coins className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#112D57] truncate">
                                {tx.savingsType === 'Tabungan Wajib' ? 'Setor Wajib' : 'Setor Harian'}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {isTransferTx ? 'Transfer' : 'Tunai'} · {formatDateID(tx.date)}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`font-mono-num text-xs font-bold ${
                                  isRejected
                                    ? 'text-rose-500 line-through'
                                    : isPendingApproval
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {isRejected ? '' : '+'}
                                {formatRupiah(tx.amount)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {isPendingApproval
                                  ? 'Pending'
                                  : isRejected
                                    ? 'Ditolak'
                                    : 'Masuk'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop / Tablet view unchanged */}
              <div className="hidden md:block space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Tabungan Ananda — {currentChild.name}
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Saldo terpisah antara Tabungan Wajib Akhir Tahun dan Tabungan Harian Sukarela.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openDepositModal('Tabungan Wajib')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-sm font-bold flex items-center justify-center gap-2 self-start sm:self-auto shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Setor Tabungan</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[#5A655E] leading-relaxed">
                <Landmark className="w-4 h-4 text-[#1B3B6F] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1A2E23]">Tabungan Wajib</strong> dapat disetor melalui{' '}
                  <strong className="text-[#1A2E23]">Transfer Bank Mandiri</strong> (verifikasi Bendahara) maupun{' '}
                  <strong className="text-[#1A2E23]">Tunai / Cash ke Wali Kelas ({homeroomTeacherName}) atau Bendahara</strong>. Khusus{' '}
                  <strong className="text-[#1A2E23]">Tabungan Harian</strong> hanya melayani setoran{' '}
                  <strong className="text-[#1A2E23]">Tunai / Cash ke Wali Kelas</strong>.
                </span>
              </div>

              {/* 2 Kartu Saldo Terpisah */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-gradient-to-br from-[#1B3B6F] via-[#173461] to-[#132B52] border border-[#C59B27]/35 text-white p-5 sm:p-6 shadow-md min-w-0 overflow-hidden flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white/85">
                        Tabungan Wajib (Pelepasan / Akhir Tahun)
                      </span>
                      <Wallet className="w-5 h-5 text-[#F5E7B8] shrink-0" />
                    </div>
                    <div className="text-2xl xl:text-3xl font-mono-num font-bold mt-3 whitespace-nowrap">
                      {formatRupiah(currentChild.mandatorySavingsBalance)}
                    </div>
                    {pendingMandatoryTotal > 0 && (
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C59B27]/25 border border-[#F5E7B8]/40 text-[#F5E7B8] text-[11px] font-semibold">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Menunggu verifikasi/konfirmasi: +{formatRupiah(pendingMandatoryTotal)}
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-white/80 mt-2 leading-relaxed">
                      Dapat disetorkan melalui Transfer Bank Mandiri (verifikasi Bendahara) atau Tunai/Cash ke Wali Kelas ({homeroomTeacherName}) / Bendahara.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-white/15">
                    <span className="text-[11px] font-medium text-white/85 inline-flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5 shrink-0 text-[#F5E7B8]" />
                      <span>Transfer Bank · Tunai Wali Kelas / Bendahara</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openDepositModal('Tabungan Wajib')}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#EEF3FA] text-[#1B3B6F] text-xs font-bold whitespace-nowrap self-start sm:self-auto shadow-xs transition-colors cursor-pointer"
                    >
                      + Setor Wajib
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#E6E1D6] p-5 sm:p-6 min-w-0 overflow-hidden flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1B3B6F]">
                        Tabungan Harian / Sukarela (Fleksibel)
                      </span>
                      <Coins className="w-5 h-5 text-[#1B3B6F] shrink-0" />
                    </div>
                    <div className="text-2xl xl:text-3xl font-mono-num font-bold text-[#1A2E23] mt-3 whitespace-nowrap">
                      {formatRupiah(currentChild.dailySavingsBalance)}
                    </div>
                    {pendingDailyTotal > 0 && (
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDF3EC] border border-[#ECC1A1] text-[#B85316] text-[11px] font-semibold">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#D96B27]" />
                        <span>
                          Menunggu konfirmasi Wali Kelas: +{formatRupiah(pendingDailyTotal)}
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-[#5A655E] mt-2 leading-relaxed">
                      Tabungan sukarela fleksibel yang khusus disetorkan secara tunai/cash langsung ke Wali Kelas ({homeroomTeacherName}). Saldo bertambah setelah dikonfirmasi Wali Kelas.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-[#E6E1D6]">
                    <span className="text-[11px] font-medium text-[#5A655E] inline-flex items-center gap-1.5">
                      <Banknote className="w-3.5 h-3.5 shrink-0 text-[#1B3B6F]" />
                      <span>Khusus Tunai ke Wali Kelas</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openDepositModal('Tabungan Harian')}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#EEF3FA] hover:bg-[#DCE7F7] border border-[#C9D8EE] text-[#1B3B6F] text-xs font-bold whitespace-nowrap self-start sm:self-auto transition-colors cursor-pointer"
                    >
                      + Setor Harian
                    </button>
                  </div>
                </div>
              </div>

              {/* Riwayat Mutasi Tabungan */}
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Riwayat Mutasi Tabungan
                  </h3>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
                    {(['Semua', 'Tabungan Wajib', 'Tabungan Harian'] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          onClick={() => setSavingsFilter(tab)}
                          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                            savingsFilter === tab
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {filteredSavingsTx.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada mutasi pada kategori {savingsFilter}.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSavingsTx.map((tx) => {
                      const isWaitingTeacher =
                        tx.validationStatus === 'Menunggu Konfirmasi Wali Kelas';
                      const isWaitingBendahara =
                        tx.validationStatus === 'Menunggu Validasi' &&
                        (tx.balanceApplied === false || tx.recordedBy.startsWith('Wali Murid'));
                      const isPendingApproval = isWaitingTeacher || isWaitingBendahara;
                      const isRejected = tx.validationStatus === 'Ditolak';
                      const isTransferTx =
                        tx.paymentMethod === 'Transfer Bank Mandiri' ||
                        Boolean(tx.transferProofImage) ||
                        /transfer/i.test(tx.note);
                      return (
                        <div
                          key={tx.id}
                          className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                            isPendingApproval ? 'bg-amber-50/40' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-semibold text-sky-700">
                                {tx.savingsType}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                  isTransferTx
                                    ? 'bg-sky-50 border-sky-200 text-sky-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                {isTransferTx
                                  ? 'Transfer Bank'
                                  : tx.recipientRole === 'Bendahara'
                                    ? 'Tunai · Bendahara'
                                    : 'Tunai · Wali Kelas'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatDateID(tx.date)} {tx.time}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  tx.validationStatus === 'Tervalidasi'
                                    ? 'text-teal-600 font-medium'
                                    : isRejected
                                      ? 'text-rose-600 font-medium'
                                      : 'text-amber-700 font-semibold'
                                }
                              >
                                {isWaitingBendahara
                                  ? 'Menunggu Verifikasi Bendahara'
                                  : tx.validationStatus}
                              </span>
                            </div>
                            <div className="text-sm font-medium text-slate-900 mt-0.5">
                              {tx.note}
                            </div>
                            <div className="text-xs text-slate-500">
                              Dicatat oleh: {tx.recordedBy}
                            </div>
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            <div
                              className={`text-sm font-mono-num font-bold ${
                                isRejected
                                  ? 'text-rose-500 line-through'
                                  : isPendingApproval
                                    ? 'text-amber-700'
                                    : 'text-teal-600'
                              }`}
                            >
                              {isRejected ? '' : '+'}
                              {formatRupiah(tx.amount)}
                            </div>
                            <div
                              className={`text-xs font-mono-num ${
                                isPendingApproval
                                  ? 'text-amber-700 font-medium'
                                  : isRejected
                                    ? 'text-rose-500'
                                    : 'text-slate-500'
                              }`}
                            >
                              {isPendingApproval
                                ? 'Belum masuk saldo'
                                : isRejected
                                  ? 'Tidak masuk saldo'
                                  : `Saldo: ${formatRupiah(tx.balanceAfter)}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            </>
          )}

          {/* TAB 4: KEHADIRAN & PERIZINAN */}
          {activeTab === 'kehadiran' && (
            <>
              {/* Mobile m-banking view: Kehadiran & Izin */}
              <div className="md:hidden -mx-4 -mt-5 pb-6 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
                <div
                  className={`relative pt-safe pb-14 px-4 rounded-b-[28px] text-white overflow-hidden bg-islamic-pattern-dark ${
                    isTPA
                      ? 'bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#115E59]'
                      : 'bg-gradient-to-br from-[#0C2142] via-[#112D57] to-[#1B3B6F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('beranda')}
                      aria-label="Kembali ke beranda"
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <h2 className="font-serif-brand text-base font-bold text-white truncate">
                      Kehadiran
                    </h2>
                    <div className="w-9 h-9" aria-hidden="true" />
                  </div>
                  <div className="mt-4">
                    <div className="text-[11px] text-white/75">
                      {isSchoolWeekday(liveTodayIso)
                        ? `${getWeekdayNameID(liveTodayIso)}, ${formatDateID(liveTodayIso)}`
                        : 'Akhir Pekan'}
                    </div>
                    <div className="text-lg font-bold text-white mt-0.5 truncate">
                      {currentChild.name}
                    </div>
                    <div className="text-[11px] text-[#F5E7B8] mt-0.5 truncate">
                      {attendanceStatusText}
                    </div>
                  </div>
                </div>

                {/* 4-Column Monthly Strip Overlapping Hero */}
                <div className="px-4 -mt-9 relative z-10">
                  <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-sm grid grid-cols-4 divide-x divide-slate-100">
                    {[
                      {
                        label: 'Hadir',
                        val: childAttendance?.monthlySummary.hadir ?? 0,
                        cls: 'text-emerald-700',
                      },
                      {
                        label: 'Sakit',
                        val: childAttendance?.monthlySummary.sakit ?? 0,
                        cls: 'text-amber-600',
                      },
                      {
                        label: 'Izin',
                        val: childAttendance?.monthlySummary.izin ?? 0,
                        cls: 'text-sky-700',
                      },
                      {
                        label: 'Alpa',
                        val: childAttendance?.monthlySummary.alpa ?? 0,
                        cls: 'text-rose-600',
                      },
                    ].map((st) => (
                      <div key={st.label} className="flex flex-col items-center text-center px-1">
                        <span className="text-[10px] font-medium text-slate-500">{st.label}</span>
                        <span className={`font-mono-num text-base font-bold mt-0.5 ${st.cls}`}>
                          {st.val}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Compact 5-Column Weekday Strip */}
                <div className="px-4 mt-4 space-y-4">
                  <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#112D57]">Pekan ini</h3>
                      <span className="text-[10px] text-slate-500">Sen – Jum</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {currentWeekdays.map((day) => {
                        const dayEntry =
                          childAttendance?.weeklyLog?.[day.date] ??
                          (childAttendance?.date === day.date
                            ? {
                                status: childAttendance.status,
                                arrivalTime: childAttendance.arrivalTime,
                                note: childAttendance.note,
                              }
                            : undefined);
                        const isTodayCard = day.date === liveTodayIso;
                        const st = dayEntry?.status ?? 'Belum';
                        const badgeCls =
                          st === 'Hadir'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : st === 'Sakit' || st === 'Izin'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : st === 'Alpa'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : st === 'Libur'
                                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                                  : 'bg-[#F9F7F2] text-slate-400 border-[#E6E1D6]';

                        return (
                          <div
                            key={day.date}
                            className={`rounded-xl border py-2 px-1 flex flex-col items-center text-center gap-1 ${
                              isTodayCard
                                ? isTPA
                                  ? 'border-[#0F766E] ring-1 ring-[#0F766E]/25 bg-[#F0FBF9]'
                                  : 'border-[#112D57] ring-1 ring-[#112D57]/20 bg-[#EEF3FA]/70'
                                : 'border-[#EFECE3] bg-white'
                            }`}
                          >
                            <span className="text-[10px] font-semibold text-slate-500">
                              {day.dayName.slice(0, 3)}
                            </span>
                            <span className="text-xs font-bold text-[#112D57] tabular-nums leading-none">
                              {day.date.slice(8, 10)}
                            </span>
                            <span
                              className={`px-1 py-0.5 rounded text-[9px] font-bold border leading-none ${badgeCls}`}
                            >
                              {st === 'Belum Absen' ? '-' : st.slice(0, 5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Compact Form Izin / Sakit */}
                  <form
                    onSubmit={handleLeaveSubmit}
                    className="rounded-2xl bg-white border border-[#E6E1D6] p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquareHeart className="w-4 h-4 text-[#D96B27]" />
                        <h3 className="text-sm font-bold text-[#112D57]">Ajukan Izin / Sakit</h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(['Izin', 'Sakit'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setLeaveType(t)}
                          className={`h-10 rounded-xl text-xs font-bold border transition-colors ${
                            leaveType === t
                              ? isTPA
                                ? 'bg-[#EAF7F6] border-[#0F766E] text-[#0B4F4A]'
                                : 'bg-[#EEF3FA] border-[#112D57] text-[#112D57]'
                              : 'bg-white border-[#E6E1D6] text-slate-500'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <input
                      type="date"
                      value={leaveDate}
                      onChange={(e) => setLeaveDate(e.target.value)}
                      required
                      aria-label="Tanggal izin"
                      className={`w-full h-11 px-3 rounded-xl border text-xs font-medium focus:outline-none ${
                        isLeaveDateValid ? 'border-[#E6E1D6]' : 'border-amber-400 bg-amber-50/40'
                      }`}
                    />
                    {!isLeaveDateValid && (
                      <div className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Akhir pekan libur. Pilih Senin – Jumat.
                      </div>
                    )}
                    {isLeaveDateValid && leaveDateHoliday && (
                      <div className="text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                        Hari libur: {leaveDateHoliday.title}.
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      placeholder={`Alasan singkat untuk guru ${currentChild.classGroup}...`}
                      required
                      className="w-full p-3 rounded-xl border border-[#E6E1D6] text-xs focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={!isLeaveDateValid}
                      className={`w-full h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm ${
                        isLeaveDateValid
                          ? 'bg-[#D96B27] hover:bg-[#BF5819] text-white'
                          : 'bg-[#E6E1D6] text-[#8A8F8C]'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim Kabar</span>
                    </button>
                  </form>

                  {/* Compact Leave History */}
                  {childLeaveNotices.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
                        Riwayat Izin
                      </h3>
                      {childLeaveNotices.slice(0, 4).map((ln) => (
                        <div
                          key={ln.id}
                          className="rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-start justify-between gap-2 shadow-2xs"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#112D57]">
                              {ln.type} · {formatDateID(ln.date)}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {ln.reason}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                              ln.confirmedByTeacher
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {ln.confirmedByTeacher ? 'Diterima' : 'Menunggu'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop / Tablet view unchanged */}
              <div className="hidden md:block space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Kehadiran &amp; Perizinan — {currentChild.name}
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Pantau jam kedatangan &amp; penjemputan ananda (jadwal KBM Senin – Jumat) serta kirim kabar izin/sakit langsung ke Wali Kelas {currentChild.classGroup}.
                </p>
              </div>

              {/* Ringkasan Bulanan */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    label: 'Hadir',
                    val: childAttendance?.monthlySummary.hadir ?? 0,
                    color: 'text-teal-600',
                  },
                  {
                    label: 'Sakit',
                    val: childAttendance?.monthlySummary.sakit ?? 0,
                    color: 'text-amber-600',
                  },
                  {
                    label: 'Izin',
                    val: childAttendance?.monthlySummary.izin ?? 0,
                    color: 'text-sky-600',
                  },
                  {
                    label: 'Alpa',
                    val: childAttendance?.monthlySummary.alpa ?? 0,
                    color: 'text-rose-600',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-white border border-slate-200 p-4 min-w-0 overflow-hidden"
                  >
                    <div className="text-xs text-slate-500 truncate">{stat.label} (Bulan Ini)</div>
                    <div className={`text-xl xl:text-2xl font-mono-num font-bold mt-1 whitespace-nowrap ${stat.color}`}>
                      {stat.val} Hari
                    </div>
                  </div>
                ))}
              </div>

              {/* Rekap Kehadiran Senin - Jumat Pekan Ini */}
              <div className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <div>
                    <h3 className="text-base font-bold text-[#1A2E23]">
                      Rekap Kehadiran Pekan Ini (Senin – Jumat)
                    </h3>
                    <p className="text-xs text-[#5A655E]">
                      {currentWeekdays[0] && currentWeekdays[4]
                        ? `${formatDateID(currentWeekdays[0].date)} – ${formatDateID(currentWeekdays[4].date)}`
                        : 'Senin – Jumat'}{' '}
                      · Hari efektif pembelajaran {unitTerms.unitShortName} (Sabtu &amp; Minggu libur).
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border self-start sm:self-auto ${
                      isTPA
                        ? 'text-[#0F766E] bg-[#EAF7F6] border-[#B5E0DC]'
                        : 'text-[#1B3B6F] bg-[#EEF3FA] border-[#C9D8EE]'
                    }`}
                  >
                    {isSchoolWeekday(liveTodayIso)
                      ? `Hari Ini: ${getWeekdayNameID(liveTodayIso)}, ${formatDateID(liveTodayIso)}`
                      : `Akhir Pekan (${getWeekdayNameID(liveTodayIso)}, ${formatDateID(liveTodayIso)})`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {currentWeekdays.map((day) => {
                    const dayEntry =
                      childAttendance?.weeklyLog?.[day.date] ??
                      (childAttendance?.date === day.date
                        ? {
                            status: childAttendance.status,
                            arrivalTime: childAttendance.arrivalTime,
                            pickupTime: childAttendance.pickupTime,
                            pickupBy: childAttendance.pickupBy,
                            note: childAttendance.note,
                          }
                        : undefined);
                    const isTodayCard = day.date === liveTodayIso;
                    const st = dayEntry?.status ?? 'Belum Absen';
                    let pillCls = 'bg-[#EFECE4] text-[#5A655E]';
                    if (st === 'Hadir') pillCls = 'bg-[#EAF7F6] text-[#0F766E] border border-[#B5E0DC]';
                    if (st === 'Sakit' || st === 'Izin')
                      pillCls = 'bg-[#FDF3EC] text-[#B85316] border border-[#ECC1A1]';
                    if (st === 'Alpa') pillCls = 'bg-rose-50 text-rose-700 border border-rose-200';
                    if (st === 'Libur') pillCls = 'bg-slate-200 text-slate-700 border border-slate-300';

                    return (
                      <div
                        key={day.date}
                        className={`rounded-xl border p-3 space-y-2 min-w-0 overflow-hidden ${
                          isTodayCard
                            ? isTPA
                              ? 'border-[#0F766E]/50 bg-[#EAF7F6]/80 ring-1 ring-[#B5E0DC]'
                              : 'border-[#1B3B6F]/50 bg-[#EEF3FA]/80 ring-1 ring-[#C9D8EE]'
                            : 'border-[#E6E1D6] bg-[#F9F7F2]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#1A2E23] flex items-center gap-1">
                            <span>{day.dayName}</span>
                            {isTodayCard && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-white text-[9px] font-bold ${
                                  isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
                                }`}
                              >
                                Hari Ini
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-[#5A655E] tabular-nums">
                            {day.label.split(', ')[1]}
                          </span>
                        </div>
                        <div>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${pillCls}`}
                          >
                            {st}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5A655E] space-y-0.5 leading-snug">
                          {dayEntry?.arrivalTime && (
                            <div className="tabular-nums">Datang: {dayEntry.arrivalTime}</div>
                          )}
                          {dayEntry?.note && st !== 'Hadir' && (
                            <div className="text-[#5A655E]/85 line-clamp-2">{dayEntry.note}</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-6">
                {/* Form Kirim Kabar Izin / Sakit */}
                <form
                  onSubmit={handleLeaveSubmit}
                  className="rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2.5">
                    <MessageSquareHeart className="w-5 h-5 text-[#D96B27]" />
                    <div>
                      <h3 className="text-base font-bold text-[#1A2E23]">
                        Kirim Kabar Izin / Sakit
                      </h3>
                      <p className="text-xs text-[#5A655E]">
                        Pesan langsung masuk ke notifikasi Guru Kelas {currentChild.classGroup}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(['Izin', 'Sakit'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setLeaveType(t)}
                        className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                          leaveType === t
                            ? isTPA
                              ? 'bg-[#EAF7F6] border-[#0F766E] text-[#0B4F4A] shadow-xs'
                              : 'bg-[#EEF3FA] border-[#1B3B6F] text-[#1B3B6F] shadow-xs'
                            : 'bg-white border-[#E6E1D6] text-[#5A655E] hover:bg-[#F9F7F2]'
                        }`}
                      >
                        Kabar {t}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1A2E23] mb-1.5">
                      Tanggal Tidak Masuk (Senin – Jumat)
                    </label>
                    <input
                      type="date"
                      value={leaveDate}
                      onChange={(e) => setLeaveDate(e.target.value)}
                      required
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 ${
                        isLeaveDateValid
                          ? isTPA
                            ? 'border-[#E6E1D6] focus:ring-[#0F766E]'
                            : 'border-[#E6E1D6] focus:ring-[#1B3B6F]'
                          : 'border-amber-400 bg-amber-50/40 focus:ring-amber-500'
                      }`}
                    />
                    {!isLeaveDateValid ? (
                      <p className="mt-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Tanggal yang dipilih ({getWeekdayNameID(leaveDate)}) adalah hari libur akhir pekan. Absensi &amp; perizinan berlaku Senin – Jumat.
                      </p>
                    ) : leaveDateHoliday ? (
                      <div className="mt-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-2 flex items-start justify-between gap-2">
                        <span>
                          Tanggal ini tercatat sebagai <strong>Hari Libur Kalender Akademik ({leaveDateHoliday.title})</strong>. Tidak perlu mengajukan izin tidak masuk.
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('kalender')}
                          className="shrink-0 underline font-semibold text-rose-800 hover:text-rose-900"
                        >
                          Kalender
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#5A655E]/80">
                        Hari dipilih: {getWeekdayNameID(leaveDate)} ({formatHijriDateID(leaveDate)}) · KBM aktif Senin – Jumat
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1A2E23] mb-1.5">
                      Keterangan / Alasan untuk Guru Kelas
                    </label>
                    <textarea
                      rows={3}
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      placeholder={`Contoh: Mohon izin ananda ${currentChild.nickname} hari ini sedang istirahat karena demam ringan...`}
                      required
                      className={`w-full p-3.5 rounded-xl border border-[#E6E1D6] text-sm focus:outline-none focus:ring-2 ${
                        isTPA ? 'focus:ring-[#0F766E]' : 'focus:ring-[#1B3B6F]'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!isLeaveDateValid}
                    className={`w-full min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm ${
                      isLeaveDateValid
                        ? 'bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white cursor-pointer'
                        : 'bg-[#E6E1D6] text-[#8A8F8C] cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>Kirim Kabar ke Wali Kelas &amp; Admin</span>
                  </button>

                  {childLeaveNotices.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="text-xs font-semibold text-slate-600">
                        Riwayat Kabar Izin / Sakit Terkirim
                      </div>
                      {childLeaveNotices.map((ln) => (
                        <div
                          key={ln.id}
                          className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">
                              {ln.type} · {formatDateID(ln.date)}
                            </span>
                            <span
                              className={
                                ln.confirmedByTeacher
                                  ? 'text-teal-600 font-semibold'
                                  : 'text-amber-600 font-semibold'
                              }
                            >
                              {ln.confirmedByTeacher
                                ? `Dikonfirmasi Guru (${ln.confirmedAt})`
                                : 'Menunggu Konfirmasi Guru'}
                            </span>
                          </div>
                          <p className="text-slate-600">{ln.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              </div>
            </div>
            </>
          )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Slide-Up More Sheet */}
      {currentChild && (
        <MobileWaliMoreSheet
          open={showMobileMoreSheet}
          onClose={() => setShowMobileMoreSheet(false)}
          parentDisplayName={parentAccountDisplayName}
          childName={currentChild.name}
          isTPA={isTPA}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onOpenJournal={() => setShowMobileJournalSheet(true)}
          onOpenDigitalCard={() => setShowDigitalCardModal(true)}
          onOpenWhatsApp={() => {
            setWaInitialContactId(undefined);
            setWaModalOpen(true);
          }}
          onOpenChangePin={() => setShowChangePinModal(true)}
          onOpenUserGuide={onOpenUserGuide}
          onOpenLogout={() => setShowLogoutConfirm(true)}
        />
      )}

      {/* Mobile Slide-Up Jurnal Harian / Setoran Mengaji Sheet */}
      {currentChild && (
        <MobileWaliJournalSheet
          open={showMobileJournalSheet}
          onClose={() => setShowMobileJournalSheet(false)}
          childName={currentChild.name}
          isTPA={isTPA}
          journals={childJournals}
        />
      )}

      {/* Mobile Floating Pill Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Bawah Mobile Wali"
        className="md:hidden fixed bottom-3 left-3 right-3 z-30 pb-safe no-print pointer-events-none"
      >
        <div className="pointer-events-auto relative mx-auto max-w-md h-[64px] rounded-[28px] bg-white/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_14px_34px_-10px_rgba(17,45,87,0.28)] grid grid-cols-5 items-center px-2">
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeTab === 'beranda'
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="w-5 h-5" />
            <span
              className={`text-[10px] leading-tight ${
                activeTab === 'beranda' ? 'font-bold' : 'font-medium'
              }`}
            >
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tagihan')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeTab === 'tagihan'
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <div className="relative">
              <CreditCard className="w-5 h-5" />
              {unpaidBills.length > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#D96B27] text-white text-[9px] font-bold flex items-center justify-center">
                  {unpaidBills.length}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] leading-tight ${
                activeTab === 'tagihan' ? 'font-bold' : 'font-medium'
              }`}
            >
              {isTPA ? 'Syahriah' : 'Tagihan'}
            </span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setShowDigitalCardModal(true)}
              aria-label="Kartu Digital QR"
              className={`-mt-7 w-14 h-14 rounded-full text-white flex items-center justify-center border-4 border-[#F9F7F2] shadow-[0_10px_24px_-6px_rgba(17,45,87,0.5)] active:scale-95 transition-transform ${
                isTPA
                  ? 'bg-gradient-to-br from-[#0F766E] to-[#115E59]'
                  : 'bg-gradient-to-br from-[#1B3B6F] to-[#112D57]'
              }`}
            >
              <QrCode className="w-6 h-6 text-[#F5E7B8]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('ziswaf')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeTab === 'ziswaf'
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <HeartHandshake className="w-5 h-5" />
            <span
              className={`text-[10px] leading-tight ${
                activeTab === 'ziswaf' ? 'font-bold' : 'font-medium'
              }`}
            >
              Ziswaf
            </span>
          </button>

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

      {/* Modal Setor Tabungan Wajib (Transfer & Tunai Wali Kelas/Bendahara) / Tabungan Harian (Khusus Tunai Wali Kelas) */}
      {showDepositModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleDepositSubmit}
            className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden pb-safe"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Setor {depositSavingsType}
                </h3>
                <p className="text-xs text-slate-500">
                  Ananda {currentChild.name} ({currentChild.classGroup})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDepositModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 block">
                  Jenis Tabungan (Terpisah dari SPP)
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                  {(['Tabungan Wajib', 'Tabungan Harian'] as const).map((type) => {
                    const active = depositSavingsType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setDepositSavingsType(type);
                          if (type === 'Tabungan Wajib' && depositAmount === 50000) {
                            setDepositAmount(20000);
                          }
                          if (type === 'Tabungan Harian') {
                            setDepositMethod('Bayar Cash / Tunai di Kantor');
                            setDepositRecipient('Wali Kelas');
                          }
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-sky-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 block">
                  Pilih Nominal Setoran
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[20000, 50000, 100000, 200000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDepositAmount(val)}
                      className={`min-h-[42px] rounded-xl text-xs font-mono-num font-semibold border transition-colors cursor-pointer ${
                        depositAmount === val
                          ? 'bg-sky-50 border-sky-500 text-sky-700'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatRupiah(val)}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Nominal setoran tabungan"
                    placeholder="Masukkan nominal (contoh: 20.000)"
                    value={depositAmount > 0 ? depositAmount.toLocaleString('id-ID') : ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      setDepositAmount(digits ? Number(digits) : 0);
                    }}
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 font-mono-num text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  />
                </div>
                {depositAmount < 1000 && (
                  <p className="text-[11px] text-amber-700 font-medium">
                    Masukkan nominal setoran minimal Rp 1.000.
                  </p>
                )}
              </div>

              {/* Metode Setoran */}
              {depositSavingsType === 'Tabungan Wajib' ? (
                <div className="space-y-3">
                  <label className="text-xs font-medium text-slate-700 block">
                    Metode Setoran Tabungan Wajib
                  </label>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setDepositMethod('Transfer Bank Mandiri');
                        setDepositRecipient('Bendahara');
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        depositMethod === 'Transfer Bank Mandiri'
                          ? 'bg-white text-sky-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Landmark className="w-3.5 h-3.5 shrink-0" />
                      <span>Transfer Bank</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepositMethod('Bayar Cash / Tunai di Kantor')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        depositMethod !== 'Transfer Bank Mandiri'
                          ? 'bg-white text-teal-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Banknote className="w-3.5 h-3.5 shrink-0" />
                      <span>Cash / Tunai</span>
                    </button>
                  </div>

                  {depositMethod === 'Transfer Bank Mandiri' ? (
                    <div className="space-y-3.5">
                      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-sky-900 uppercase tracking-wide">
                            Rekening {OFFICIAL_BANK_ACCOUNT.bankName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200 text-[10px] font-bold text-sky-700">
                            Verifikasi Bendahara
                          </span>
                        </div>
                        <div className="rounded-lg bg-white border border-sky-100 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[10px] text-slate-500">Nomor Rekening</div>
                              <div className="font-mono-num text-base font-bold text-slate-900">
                                {OFFICIAL_BANK_ACCOUNT.accountNumber}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  OFFICIAL_BANK_ACCOUNT.accountNumber,
                                  'rekening',
                                  'No. Rekening'
                                )
                              }
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedField === 'rekening' ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>Salin</span>
                            </button>
                          </div>
                          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="text-slate-500">Atas Nama</span>
                            <span className="font-bold text-slate-900">
                              {OFFICIAL_BANK_ACCOUNT.accountHolder}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Nama Pengirim (Sesuai Rekening)
                        </label>
                        <input
                          type="text"
                          value={depositSenderName}
                          onChange={(e) => setDepositSenderName(e.target.value)}
                          placeholder="Nama pemilik rekening pengirim"
                          required
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Upload Bukti Transfer Tabungan Wajib
                        </label>
                        {!depositProofImage ? (
                          <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-sky-400 bg-slate-50/70 hover:bg-sky-50/30 p-4 cursor-pointer transition-colors">
                            <ImagePlus className="w-6 h-6 text-sky-600" />
                            <span className="text-xs font-semibold text-slate-700">
                              {isProcessingDepositProof
                                ? 'Memproses gambar...'
                                : 'Pilih Foto / Screenshot Bukti Transfer'}
                            </span>
                            <span className="text-[11px] text-slate-500 text-center">
                              Format JPG/PNG · Otomatis dikompres
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleDepositProofFileChange}
                              className="hidden"
                            />
                          </label>
                        ) : (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                            <div className="rounded-lg overflow-hidden bg-white border border-slate-200 max-h-44 flex items-center justify-center">
                              <img
                                src={depositProofImage}
                                alt="Bukti transfer tabungan wajib"
                                className="max-h-44 w-auto object-contain"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="text-slate-700 font-medium truncate">
                                  {depositProofFileName || 'bukti-transfer.jpg'}
                                </div>
                                {depositProofSizeBytes > 0 && (
                                  <div className="text-[11px] text-teal-700 font-semibold">
                                    {formatFileSizeKB(depositProofSizeBytes)}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <label className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-sky-700 font-semibold cursor-pointer">
                                  Ganti
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleDepositProofFileChange}
                                    className="hidden"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDepositProofImage('');
                                    setDepositProofFileName('');
                                    setDepositProofSizeBytes(0);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <label className="text-xs font-medium text-slate-700 block">
                        Serahkan Tunai / Cash Ke
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDepositRecipient('Wali Kelas')}
                          className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                            depositRecipient === 'Wali Kelas'
                              ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">
                            Wali Kelas ({currentChild.classGroup})
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {homeroomTeacherName} · Dikonfirmasi Wali Kelas
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDepositRecipient('Bendahara')}
                          className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                            depositRecipient === 'Bendahara'
                              ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/30'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">
                            Bendahara Sekolah
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Kantor Yayasan · Divalidasi Bendahara &amp; Kuitansi
                          </div>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                        {depositRecipient === 'Bendahara'
                          ? `Serahkan uang tunai Tabungan Wajib langsung ke Bendahara di Kantor Sekolah (${OFFICIAL_OFFICE_PAYMENT.operationalHours}). Saldo bertambah dan kuitansi terbit setelah divalidasi Bendahara.`
                          : `Serahkan uang tunai Tabungan Wajib ke Wali Kelas (${homeroomTeacherName}) pada ${OFFICIAL_OFFICE_PAYMENT.operationalHours}. Saldo bertambah setelah dikonfirmasi Wali Kelas.`}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700 block">
                    Metode &amp; Konfirmasi Setoran
                  </label>
                  <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                        <Banknote className="w-4 h-4 text-teal-600 shrink-0" />
                        <span>Khusus Tunai / Cash ke Wali Kelas</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[10px] font-bold text-teal-700 shrink-0">
                        Konfirmasi Wali Kelas
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Khusus <strong>Tabungan Harian</strong> hanya melayani setoran tunai/cash langsung ke <strong>Wali Kelas ({homeroomTeacherName} · {currentChild.classGroup})</strong> pada {OFFICIAL_OFFICE_PAYMENT.operationalHours} (tidak melalui transfer atau bendahara). <strong>Saldo baru tercatat setelah dikonfirmasi oleh Wali Kelas.</strong>
                    </p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  depositAmount < 1000 ||
                  isProcessingDepositProof ||
                  (depositSavingsType === 'Tabungan Wajib' &&
                    depositMethod === 'Transfer Bank Mandiri' &&
                    (!depositProofImage || !depositSenderName.trim()))
                }
                className={`w-full min-h-[46px] py-2.5 px-4 rounded-xl disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  depositSavingsType === 'Tabungan Wajib' &&
                  depositMethod === 'Transfer Bank Mandiri'
                    ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                    : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {depositSavingsType === 'Tabungan Wajib' &&
                  depositMethod === 'Transfer Bank Mandiri'
                    ? `Kirim Bukti Transfer ${formatRupiah(depositAmount)}`
                    : depositSavingsType === 'Tabungan Wajib' &&
                        depositRecipient === 'Bendahara'
                      ? `Ajukan Tunai ke Bendahara ${formatRupiah(depositAmount)}`
                      : `Ajukan Setoran Tunai ${formatRupiah(depositAmount)}`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2 Pilihan Metode Pembayaran Resmi (Transfer Bank Mandiri & Tunai di Kantor) */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden pb-safe">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pembayaran Tagihan — {currentChild.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih salah satu metode pembayaran resmi {SCHOOL_INFO.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2 Payment Method Tabs */}
            <div className="px-5 pt-4 space-y-2.5 shrink-0">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setCheckoutTab('mandiri')}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    checkoutTab === 'mandiri'
                      ? 'bg-white text-sky-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Transfer Bank Mandiri</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutTab('tunai')}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    checkoutTab === 'tunai'
                      ? 'bg-white text-teal-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span>Bayar Cash / Tunai di Kantor</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {checkoutTab === 'mandiri' ? (
                <form onSubmit={handleSubmitMandiriTransfer} className="space-y-4">
                  {/* Rekening Resmi Bank Mandiri */}
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-sky-900 uppercase tracking-wide">
                        Rekening Resmi {OFFICIAL_BANK_ACCOUNT.bankName}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200 text-[11px] font-semibold text-sky-700">
                        Tanpa Biaya Gateway
                      </span>
                    </div>

                    <div className="rounded-xl bg-white border border-sky-100 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-500">Nomor Rekening</div>
                          <div className="font-mono-num text-lg font-bold text-slate-900 tracking-wide">
                            {OFFICIAL_BANK_ACCOUNT.accountNumber}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              OFFICIAL_BANK_ACCOUNT.accountNumber,
                              'rekening',
                              'No. Rekening'
                            )
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          {copiedField === 'rekening' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Salin No. Rekening</span>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-500">Atas Nama</span>
                        <span className="font-bold text-slate-900">
                          {OFFICIAL_BANK_ACCOUNT.accountHolder}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-500">Total Nominal Transfer</div>
                          <div className="font-mono-num text-lg font-bold text-sky-700">
                            {formatRupiah(selectedTotal)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(String(selectedTotal), 'nominal', 'Nominal Transfer')
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                        >
                          {copiedField === 'nominal' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Salin Nominal</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Formulir Upload Bukti Transfer */}
                  <div className="rounded-2xl border border-slate-200 p-4 space-y-3.5">
                    <div className="text-xs font-bold text-slate-900">
                      Upload Bukti Transfer Bank Mandiri
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Foto / Screenshot Bukti Transfer
                      </label>
                      {!proofImage ? (
                        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-sky-400 bg-slate-50/70 hover:bg-sky-50/30 p-5 cursor-pointer transition-colors">
                          <ImagePlus className="w-7 h-7 text-sky-600" />
                          <span className="text-xs font-semibold text-slate-700">
                            {isProcessingImage
                              ? 'Memproses gambar...'
                              : 'Pilih atau Unggah Foto Bukti Transfer'}
                          </span>
                          <span className="text-[11px] text-slate-500 text-center">
                            Format JPG/PNG · Otomatis dikompres &lt; 80 KB (simpan gratis Firestore)
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProofFileChange}
                            className="hidden"
                          />
                        </label>
                      ) : (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                          <div className="relative rounded-lg overflow-hidden bg-white border border-slate-200 max-h-56 flex items-center justify-center">
                            <img
                              src={proofImage}
                              alt="Pratinjau bukti transfer"
                              className="max-h-56 w-auto object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="text-slate-700 font-medium truncate">
                                {proofFileName || 'bukti-transfer.jpg'}
                              </div>
                              {proofSizeBytes > 0 && (
                                <div className="text-[11px] text-teal-700 font-semibold">
                                  Ukuran terkompres: {formatFileSizeKB(proofSizeBytes)} (&lt; 80 KB)
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <label className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-sky-700 font-semibold cursor-pointer">
                                Ganti Foto
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleProofFileChange}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setProofImage('');
                                  setProofFileName('');
                                  setProofSizeBytes(0);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 text-rose-600 font-semibold"
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Nama Pengirim (Sesuai Rekening / Catatan Transfer)
                      </label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="Contoh: H. Ahmad Fauzi / Ibu Ratna Dewi"
                        required
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!proofImage || !senderName.trim() || isProcessingImage}
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Kirim Bukti Transfer</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  {/* Info Pembayaran Tunai di Kantor */}
                  <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          {OFFICIAL_OFFICE_PAYMENT.location}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {OFFICIAL_OFFICE_PAYMENT.address}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-teal-100 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Jam Operasional Kantor</span>
                        <span className="font-bold text-slate-900">
                          {OFFICIAL_OFFICE_PAYMENT.operationalHours}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {OFFICIAL_OFFICE_PAYMENT.note}
                      </div>
                    </div>
                  </div>

                  {/* Rincian Item & Uang Pas */}
                  <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="text-xs font-bold text-slate-900">
                      Rincian Item Tagihan ({selectedBillsList.length} item)
                    </div>
                    <div className="divide-y divide-slate-100">
                      {selectedBillsList.map((b) => (
                        <div
                          key={b.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-800 truncate">{b.title}</div>
                            <div className="text-[11px] text-slate-500">Pos {b.category}</div>
                          </div>
                          <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                            {formatRupiah(b.amount)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Total Uang Pas yang Disiapkan
                      </span>
                      <span className="font-mono-num text-lg font-bold text-teal-700">
                        {formatRupiah(selectedTotal)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmOfficeCash}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Konfirmasi Akan Bayar Tunai di Kantor</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Daftar Kuitansi */}
      {showReceiptListModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden pb-safe">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kuitansi Digital — {currentChild.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Klik kuitansi untuk membuka atau mencetak bukti resmi
                </p>
              </div>
              <button
                onClick={() => setShowReceiptListModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              {childReceipts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Belum ada kuitansi untuk ananda ini.
                </p>
              ) : (
                childReceipts.map((r) => (
                  <button
                    key={r.receiptNo}
                    onClick={() => {
                      setShowReceiptListModal(false);
                      setActiveReceipt(r);
                    }}
                    className="w-full p-4 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-left flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-bold text-sky-700">
                        {r.receiptNo}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDateTimeDMY(r.paidAt)} · {r.paymentMethod}
                      </div>
                      <div className="text-xs text-slate-700 mt-1 truncate">
                        {r.items.map((i) => i.category).join(', ')}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-bold text-teal-600">
                        {formatRupiah(r.totalAmount)}
                      </div>
                      <div className="text-[11px] text-sky-600 font-medium">
                        Buka Kuitansi
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Kartu Murid / Kartu Santri Digital Modal */}
      <DigitalCardModal
        student={showDigitalCardModal && currentChild ? currentChild : null}
        onClose={() => setShowDigitalCardModal(false)}
      />

      {/* Kuitansi Digital Modal */}
      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />

      {/* WhatsApp Composer Modal untuk Menghubungi Wali Kelas & Bendahara Unit */}
      <WhatsAppComposerModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={currentChild ? `WA ${isTPA ? 'Pengajar' : 'Guru'}` : 'WA Admin'}
        subtitle={
          currentChild
            ? `${formatClassGroupLabel(currentChild.classGroup)} · ${unitTreasurerLabel}`
            : 'Hubungi admin sekolah'
        }
        initialContactId={waInitialContactId}
        contacts={waliWhatsAppContacts}
        lockPhoneInput={Boolean(currentChild)}
      />

      {/* Dialog Ganti PIN Login 6 Digit */}
      <ChangePinModal
        open={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
        userName={parentAccountDisplayName}
        roleLabel="Wali Murid"
        phoneLabel={currentChild?.parentPhone}
        recommendedPrompt={Boolean(currentSession?.mustChangePin)}
      />

      {/* Dialog Konfirmasi Keluar / Logout */}
      <LogoutConfirmModal
        open={showLogoutConfirm}
        userName={parentAccountDisplayName}
        roleLabel="Wali Murid"
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => void logout()}
      />
    </div>
  );
};
