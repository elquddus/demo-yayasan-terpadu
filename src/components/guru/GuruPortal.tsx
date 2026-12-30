import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Banknote,
  Bell,
  BellRing,
  BookHeart,
  BookOpen,
  CalendarDays,
  CalendarOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileDown,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Coins,
  QrCode,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  UserCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  ACTIVE_SCHOOL_DAY_ISO,
  SCHOOL_INFO,
  TODAY_ISO,
} from '../../data/initialData';
import {
  AttendanceRecord,
  AttendanceStatus,
  ClassGroup,
  DailyJournal,
  SavingsTransaction,
  SavingsType,
  SchoolUnit,
  Student,
} from '../../types/school';
import { getUnitTheme, syncBrowserThemeColor } from '../../utils/unitTheme';
import { isSavingsTxAppliedToBalance } from '../../utils/savingsBalance';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatDateID,
  formatHijriDateID,
  formatRupiah,
  getCurrentTimeWIB,
  getDefaultSchoolDayISO,
  getLocalTodayISO,
  getSchoolWeekdaysForDate,
  getWeekdayNameID,
  isSchoolWeekday,
  parseLocalISO,
} from '../../utils/formatters';
import {
  getCalendarEventsForDate,
  getCalendarUnitBadgeMeta,
  getHolidayEventForDate,
  getUpcomingCalendarEvents,
  isHolidayCalendarEvent,
} from '../../utils/academicCalendar';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import {
  ALL_CLASS_GROUPS,
  getTeacherClassGroups,
  getTeacherTeachingClasses,
  getUnitTerminology,
  matchesUnitFilter,
  RA_CLASS_GROUPS,
  resolveRecordUnit,
  TPA_HALAQAH_GROUPS,
} from '../../utils/unitConfig';
import { buildWaliTemplates, WhatsAppContactTarget } from '../../utils/whatsapp';
import { ChangePinModal } from '../auth/ChangePinModal';
import { LogoutConfirmModal } from '../auth/LogoutConfirmModal';
import { DigitalCardModal } from '../common/DigitalCardModal';
import type { QrScannerInitialTab } from '../common/QrCardScannerModal';
import { SocialMediaFollowBar } from '../common/SocialMediaFollowBar';
import { WhatsAppComposerModal } from '../common/WhatsAppComposerModal';
import { LiveDateBadge } from '../LiveDateBadge';
import { NotificationBell } from '../notifications/NotificationBell';
import { PushNotificationBanner } from '../notifications/PushNotificationBanner';
import { ProfileAvatar } from '../ProfileAvatar';
import { FOUNDATION_LOGO_SRC, PWAInstallTriggerButton, SchoolEmblem } from '../PWAModal';
import { StudentDetailEditModal } from './StudentDetailEditModal';
import { TeacherAttendancePanel } from './TeacherAttendancePanel';
import {
  MobileGuruBankingHome,
  MobileGuruMoreSheet,
} from './MobileGuruBankingHome';
import { GuruDesktopDashboard } from './GuruDesktopDashboard';

const AcademicCalendarPanel = lazy(() =>
  import('../common/AcademicCalendarPanel').then((m) => ({
    default: m.AcademicCalendarPanel,
  }))
);
const NotulenRapatPanel = lazy(() =>
  import('../common/NotulenRapatPanel').then((m) => ({
    default: m.NotulenRapatPanel,
  }))
);
const QrCardScannerModal = lazy(() =>
  import('../common/QrCardScannerModal').then((m) => ({
    default: m.QrCardScannerModal,
  }))
);

type GuruTab = 'beranda' | 'presensi' | 'absensi' | 'tabungan' | 'jurnal' | 'kalender' | 'notulen' | 'rekap';

const CLASS_GROUPS: ClassGroup[] = ALL_CLASS_GROUPS;

const HOLIDAY_REASON_OPTIONS = [
  'Libur Nasional / Tanggal Merah',
  'Kegiatan Sekolah / Outing Class',
  'Cuti Bersama',
  'Rapat Guru / KKG',
  'Libur Semester / Akhir Tahun',
] as const;

export const GuruPortal: React.FC<{
  onOpenPWAModal: () => void;
  onOpenUserGuide: () => void;
}> = ({ onOpenPWAModal, onOpenUserGuide }) => {
  const {
    students,
    teachers,
    attendance,
    leaveNotices,
    savingsTx,
    journals,
    announcements,
    academicCalendar,
    selectedTeacherClass,
    setSelectedTeacherClass,
    currentSession,
    logout,
    confirmLeaveNotice,
    saveClassAttendance,
    resetClassAttendance,
    recordTeacherSavingsDeposit,
    confirmSavingsDepositByTeacher,
    rejectSavingsDepositByTeacher,
    deleteSavingsTransaction,
    sendDailyJournal,
    updateStudent,
    updateStudentPhoto,
    updateTeacherPhoto,
    pushToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<GuruTab>('beranda');
  const [guruSearch, setGuruSearch] = useState('');
  const [showMobileHome, setShowMobileHome] = useState<boolean>(true);
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState<boolean>(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const promptedMustChangePinRef = useRef(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('guru_sidebar_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waInitialContactId, setWaInitialContactId] = useState<string | undefined>(undefined);
  const [studentModalState, setStudentModalState] = useState<{
    studentId: string;
    initialMode: 'view' | 'edit';
  } | null>(null);
  const [cardModalStudent, setCardModalStudent] = useState<Student | null>(null);
  const [qrScannerState, setQrScannerState] = useState<{
    open: boolean;
    tab: QrScannerInitialTab;
  }>({ open: false, tab: 'absensi' });

  useEffect(() => {
    if (currentSession?.mustChangePin && !promptedMustChangePinRef.current) {
      promptedMustChangePinRef.current = true;
      setShowChangePinModal(true);
    }
  }, [currentSession?.mustChangePin]);

  useEffect(() => {
    try {
      window.localStorage.setItem('guru_sidebar_open', String(isSidebarOpen));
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
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDayIso, setSelectedDayIso] = useState<string>(() =>
    getDefaultSchoolDayISO(getLocalTodayISO())
  );
  const prevDefaultDayRef = useRef<string>(getDefaultSchoolDayISO(liveTodayIso));

  // Automatically switch attendance day/date when calendar date rolls over
  useEffect(() => {
    const syncToday = () => {
      const nextToday = getLocalTodayISO();
      if (nextToday !== liveTodayIso) {
        const nextDefault = getDefaultSchoolDayISO(nextToday);
        setLiveTodayIso(nextToday);
        setSelectedDayIso((curr) =>
          curr === prevDefaultDayRef.current ? nextDefault : curr
        );
        if (selectedDayIso === prevDefaultDayRef.current) {
          setWeekOffset(0);
        }
        prevDefaultDayRef.current = nextDefault;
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
  }, [liveTodayIso, selectedDayIso]);

  const [draftMap, setDraftMap] = useState<
    Record<string, Record<string, AttendanceStatus>>
  >({});
  const [draftHolidayNoteMap, setDraftHolidayNoteMap] = useState<Record<string, string>>({});
  const [showHolidayMenu, setShowHolidayMenu] = useState<boolean>(false);
  const [customHolidayText, setCustomHolidayText] = useState<string>('');
  const [lastSavedMap, setLastSavedMap] = useState<Record<string, string>>({});

  const draftKey = `${selectedTeacherClass}__${selectedDayIso}`;
  const currentDraft = draftMap[draftKey];
  const hasUnsavedChanges = Boolean(currentDraft);
  const lastSavedTime = lastSavedMap[draftKey];
  const currentDraftHolidayNote = draftHolidayNoteMap[draftKey];

  const defaultTodaySchoolIso = useMemo(
    () => getDefaultSchoolDayISO(liveTodayIso),
    [liveTodayIso]
  );

  const activeWeekdays = useMemo(
    () => getSchoolWeekdaysForDate(liveTodayIso, weekOffset),
    [liveTodayIso, weekOffset]
  );

  const selectedDayMeta = useMemo(() => {
    const found = activeWeekdays.find((d) => d.date === selectedDayIso);
    if (found) return found;
    const dayName = getWeekdayNameID(selectedDayIso) || 'Hari Sekolah';
    const shortDay = dayName.slice(0, 3);
    const shortDate = formatDateDMY(selectedDayIso);
    return {
      date: selectedDayIso,
      dayName,
      shortDay,
      label: `${shortDay}, ${shortDate}`,
    };
  }, [activeWeekdays, selectedDayIso]);

  const currentTeacher = useMemo(() => {
    if (currentSession?.teacherId) {
      const byId = teachers.find((t) => t.id === currentSession.teacherId);
      if (byId) return byId;
    }
    return (
      teachers.find((t) => getTeacherClassGroups(t).includes(selectedTeacherClass)) ||
      teachers.find((t) => t.classGroup === 'RA B1') ||
      teachers[0]
    );
  }, [teachers, selectedTeacherClass, currentSession?.teacherId]);

  const assignedTeacherClasses = useMemo(() => {
    const list = getTeacherTeachingClasses(currentTeacher);
    if (list.length > 0) return list;
    return currentSession?.classGroup ? [currentSession.classGroup] : [];
  }, [currentTeacher, currentSession?.classGroup]);

  const activeUnit: SchoolUnit = useMemo(
    () =>
      resolveRecordUnit({
        unit: getTeacherClassGroups(currentTeacher).includes(selectedTeacherClass)
          ? currentTeacher?.unit
          : currentSession?.role === 'guru' && currentSession?.classGroup === selectedTeacherClass
            ? currentSession?.unit
            : undefined,
        classGroup: selectedTeacherClass,
      }),
    [currentTeacher, selectedTeacherClass, currentSession?.role, currentSession?.classGroup, currentSession?.unit]
  );

  const isTPA = activeUnit === 'TPA';
  const unitTerms = useMemo(() => getUnitTerminology(activeUnit), [activeUnit]);
  const teacherName =
    currentTeacher?.name ||
    currentSession?.fullName ||
    (isTPA ? 'Ustadz / Pengajar TPA' : 'Wali Kelas RA');
  const teacherRole =
    currentTeacher?.role || (isTPA ? 'Ustadz / Pengajar Halaqah' : 'Wali Kelas RA');
  const teacherPhotoUrl = currentTeacher?.photoUrl;
  const teacherId = currentTeacher?.id;

  const isClassLockedByAccount = Boolean(
    currentSession?.role === 'guru' && currentSession.classGroup
  );

  const classStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          !s.archived &&
          s.classGroup === selectedTeacherClass &&
          resolveRecordUnit(s) === activeUnit
      ),
    [students, selectedTeacherClass, activeUnit]
  );

  const classStudentIds = useMemo(
    () => new Set(classStudents.map((s) => s.id)),
    [classStudents]
  );

  const classAttendance = useMemo(
    () => attendance.filter((a) => classStudentIds.has(a.studentId)),
    [attendance, classStudentIds]
  );

  const pendingLeaveNotices = useMemo(
    () =>
      leaveNotices.filter(
        (n) => n.classGroup === selectedTeacherClass && !n.confirmedByTeacher
      ),
    [leaveNotices, selectedTeacherClass]
  );

  const matchedTeacherAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          matchesUnitFilter(a.unit, activeUnit) &&
          (a.target === 'Semua Wali & Guru' ||
            a.target === 'Seluruh Guru' ||
            a.target === 'Guru Kelas')
      ),
    [announcements, activeUnit]
  );

  const teacherAnnouncements = useMemo(
    () => matchedTeacherAnnouncements.filter((a) => !a.archived),
    [matchedTeacherAnnouncements]
  );

  const archivedTeacherAnnouncements = useMemo(
    () => matchedTeacherAnnouncements.filter((a) => Boolean(a.archived)),
    [matchedTeacherAnnouncements]
  );

  const [showArchivedAnnouncements, setShowArchivedAnnouncements] = useState(false);
  const isViewingArchivedAnnouncements =
    showArchivedAnnouncements && archivedTeacherAnnouncements.length > 0;

  const announcementStorageKey = `mj_guru_read_announcements_${currentSession?.accountId || 'default'}`;
  const announcementCollapseKey = `mj_guru_announcements_collapsed_${currentSession?.accountId || 'default'}`;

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
      new Set([...readAnnouncementIds, ...teacherAnnouncements.map((a) => a.id)])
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
    () => teacherAnnouncements.filter((a) => !readAnnouncementIds.includes(a.id)).length,
    [teacherAnnouncements, readAnnouncementIds]
  );

  const selectedDayCalendarEvents = useMemo(
    () =>
      getCalendarEventsForDate(academicCalendar, selectedDayIso, {
        role: 'guru',
        unit: activeUnit,
        classGroups: [selectedTeacherClass],
      }),
    [academicCalendar, selectedDayIso, activeUnit, selectedTeacherClass]
  );

  const selectedDayHoliday = useMemo(
    () =>
      getHolidayEventForDate(academicCalendar, selectedDayIso, {
        role: 'guru',
        unit: activeUnit,
        classGroups: [selectedTeacherClass],
      }),
    [academicCalendar, selectedDayIso, activeUnit, selectedTeacherClass]
  );

  const selectedDayRegularEvents = useMemo(
    () => selectedDayCalendarEvents.filter((ev) => !isHolidayCalendarEvent(ev)),
    [selectedDayCalendarEvents]
  );

  const upcomingCalendarEvents = useMemo(
    () =>
      getUpcomingCalendarEvents(
        academicCalendar,
        liveTodayIso,
        {
          role: 'guru',
          unit: activeUnit,
          classGroups:
            assignedTeacherClasses.length > 0
              ? assignedTeacherClasses
              : [selectedTeacherClass],
        },
        3
      ),
    [academicCalendar, liveTodayIso, activeUnit, assignedTeacherClasses, selectedTeacherClass]
  );

  const pendingParentSavings = useMemo(
    () =>
      savingsTx.filter(
        (tx) =>
          classStudentIds.has(tx.studentId) &&
          tx.validationStatus === 'Menunggu Konfirmasi Wali Kelas'
      ),
    [savingsTx, classStudentIds]
  );

  const pendingParentSavingsTotal = useMemo(
    () => pendingParentSavings.reduce((sum, tx) => sum + tx.amount, 0),
    [pendingParentSavings]
  );

  const todayTeacherDeposits = useMemo(
    () =>
      savingsTx.filter(
        (tx) =>
          classStudentIds.has(tx.studentId) &&
          tx.validationStatus !== 'Menunggu Konfirmasi Wali Kelas' &&
          (tx.recordedBy.includes(teacherName) ||
            tx.recordedBy.includes('Wali Kelas') ||
            tx.note.includes(`kelas ${selectedTeacherClass}`) ||
            tx.note.includes(`(${selectedTeacherClass})`) ||
            tx.recordedBy.includes('Ibu') ||
            tx.recordedBy.includes('Ustadz')) &&
          (tx.date === liveTodayIso ||
            tx.date === TODAY_ISO ||
            tx.validationStatus === 'Menunggu Validasi' ||
            tx.validationStatus === 'Ditolak')
      ),
    [savingsTx, classStudentIds, teacherName, selectedTeacherClass, liveTodayIso]
  );

  const todayDepositTotal = useMemo(
    () =>
      todayTeacherDeposits
        .filter((tx) => tx.validationStatus !== 'Ditolak')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [todayTeacherDeposits]
  );

  const classSavingsSummary = useMemo(() => {
    const mandatoryTotal = classStudents.reduce(
      (sum, s) => sum + (s.mandatorySavingsBalance || 0),
      0
    );
    const dailyTotal = classStudents.reduce(
      (sum, s) => sum + (s.dailySavingsBalance || 0),
      0
    );
    return {
      mandatoryTotal,
      dailyTotal,
      grandTotal: mandatoryTotal + dailyTotal,
    };
  }, [classStudents]);

  const [savHistoryTypeFilter, setSavHistoryTypeFilter] = useState<'Semua' | SavingsType>('Semua');
  const [savHistoryStudentFilter, setSavHistoryStudentFilter] = useState<string>('Semua');
  const [savHistoryDateFilter, setSavHistoryDateFilter] = useState<string>('');
  const [showClassBalanceBreakdown, setShowClassBalanceBreakdown] = useState<boolean>(false);
  const [deleteSavingsTarget, setDeleteSavingsTarget] = useState<SavingsTransaction | null>(null);
  const savingsHistoryRef = useRef<HTMLDivElement>(null);

  const scrollToSavingsHistory = () => {
    requestAnimationFrame(() => {
      savingsHistoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const classSavingsHistory = useMemo(() => {
    return savingsTx
      .filter(
        (tx) =>
          classStudentIds.has(tx.studentId) &&
          tx.validationStatus !== 'Menunggu Konfirmasi Wali Kelas'
      )
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.time || '').localeCompare(a.time || '');
      });
  }, [savingsTx, classStudentIds]);

  const todayClassDeposits = useMemo(
    () =>
      classSavingsHistory.filter(
        (tx) =>
          tx.date === liveTodayIso &&
          tx.direction === 'Masuk' &&
          isSavingsTxAppliedToBalance(tx)
      ),
    [classSavingsHistory, liveTodayIso]
  );

  const todayClassDepositsTotal = useMemo(
    () => todayClassDeposits.reduce((sum, tx) => sum + tx.amount, 0),
    [todayClassDeposits]
  );

  const filteredClassSavingsHistory = useMemo(() => {
    return classSavingsHistory.filter((tx) => {
      if (savHistoryTypeFilter !== 'Semua' && tx.savingsType !== savHistoryTypeFilter) {
        return false;
      }
      if (savHistoryStudentFilter !== 'Semua' && tx.studentId !== savHistoryStudentFilter) {
        return false;
      }
      if (savHistoryDateFilter && tx.date !== savHistoryDateFilter) {
        return false;
      }
      return true;
    });
  }, [
    classSavingsHistory,
    savHistoryTypeFilter,
    savHistoryStudentFilter,
    savHistoryDateFilter,
  ]);

  const filteredClassSavingsTotal = useMemo(
    () =>
      filteredClassSavingsHistory
        .filter((tx) => isSavingsTxAppliedToBalance(tx))
        .reduce(
          (sum, tx) => sum + (tx.direction === 'Keluar' ? -tx.amount : tx.amount),
          0
        ),
    [filteredClassSavingsHistory]
  );

  const getDayEntry = (rec?: AttendanceRecord) => {
    if (!rec) return undefined;
    return (
      rec.weeklyLog?.[selectedDayIso] ??
      (selectedDayIso === ACTIVE_SCHOOL_DAY_ISO
        ? {
            status: rec.status,
            arrivalTime: rec.arrivalTime,
            pickupTime: rec.pickupTime,
            pickupBy: rec.pickupBy,
            note: rec.note,
          }
        : undefined)
    );
  };

  const getEffectiveStatus = (studentId: string): AttendanceStatus => {
    if (currentDraft && currentDraft[studentId]) {
      return currentDraft[studentId];
    }
    const rec = classAttendance.find((a) => a.studentId === studentId);
    return getDayEntry(rec)?.status ?? 'Belum Absen';
  };

  const setDraftStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftMap((prev) => {
      const base: Record<string, AttendanceStatus> = { ...(prev[draftKey] ?? {}) };
      if (!prev[draftKey]) {
        for (const s of classStudents) {
          const rec = classAttendance.find((a) => a.studentId === s.id);
          base[s.id] = getDayEntry(rec)?.status ?? 'Belum Absen';
        }
      }
      base[studentId] = status;
      return { ...prev, [draftKey]: base };
    });
  };

  const setDraftClassAll = (status: 'Hadir' | 'Libur', holidayReason?: string) => {
    setDraftMap((prev) => {
      const nextEntries: Record<string, AttendanceStatus> = {};
      for (const s of classStudents) {
        nextEntries[s.id] = status;
      }
      return { ...prev, [draftKey]: nextEntries };
    });
    if (status === 'Libur' && holidayReason) {
      setDraftHolidayNoteMap((prev) => ({ ...prev, [draftKey]: holidayReason }));
    } else if (status === 'Hadir') {
      setDraftHolidayNoteMap((prev) => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
    }
  };

  const applyHolidayPreset = (reason: string) => {
    const clean = reason.trim();
    if (!clean) return;
    setDraftClassAll('Libur', clean);
    setShowHolidayMenu(false);
    setCustomHolidayText('');
  };

  const activeHolidayNote = useMemo(() => {
    if (currentDraftHolidayNote) return currentDraftHolidayNote;
    for (const s of classStudents) {
      const rec = classAttendance.find((a) => a.studentId === s.id);
      const entry = getDayEntry(rec);
      if (entry?.status === 'Libur' && entry.note) {
        return entry.note;
      }
    }
    return undefined;
  }, [currentDraftHolidayNote, classStudents, classAttendance, selectedDayIso]);

  const handleSaveAttendance = () => {
    const entriesToSave: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      entriesToSave[s.id] = getEffectiveStatus(s.id);
    }
    saveClassAttendance(
      selectedTeacherClass,
      selectedDayIso,
      entriesToSave,
      activeHolidayNote
    );
    setDraftMap((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setDraftHolidayNoteMap((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setLastSavedMap((prev) => ({
      ...prev,
      [draftKey]: getCurrentTimeWIB(),
    }));
  };

  const handleResetAttendance = () => {
    setDraftMap((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setDraftHolidayNoteMap((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setLastSavedMap((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setShowHolidayMenu(false);
    resetClassAttendance(selectedTeacherClass, selectedDayIso);
  };

  const stats = useMemo(() => {
    let hadir = 0;
    let sakitIzin = 0;
    let alpa = 0;
    let libur = 0;
    for (const s of classStudents) {
      let st: AttendanceStatus;
      if (currentDraft && currentDraft[s.id]) {
        st = currentDraft[s.id];
      } else {
        const rec = classAttendance.find((a) => a.studentId === s.id);
        const entry =
          rec?.weeklyLog?.[selectedDayIso] ??
          (selectedDayIso === ACTIVE_SCHOOL_DAY_ISO ? { status: rec?.status } : undefined);
        st = entry?.status ?? 'Belum Absen';
      }
      if (st === 'Hadir') hadir++;
      if (st === 'Sakit' || st === 'Izin') sakitIzin++;
      if (st === 'Alpa') alpa++;
      if (st === 'Libur') libur++;
    }
    return {
      total: classStudents.length,
      hadir,
      sakitIzin,
      alpa,
      libur,
    };
  }, [classStudents, classAttendance, selectedDayIso, currentDraft]);

  // Savings input state
  const [savStudentId, setSavStudentId] = useState<string>('');
  const [savType, setSavType] = useState<SavingsType>('Tabungan Harian');
  const [savAmount, setSavAmount] = useState<number>(10000);
  const [savCustomMode, setSavCustomMode] = useState<boolean>(false);
  const savInputRef = useRef<HTMLInputElement>(null);

  // Journal & Setoran Mengaji form state
  const [jrnStudentId, setJrnStudentId] = useState<string>('');
  const [jrnHafalan, setJrnHafalan] = useState<string>('QS. Al-Maun Ayat 1-5 & Doa Sebelum Makan');
  const [jrnIqra, setJrnIqra] = useState<string>('Iqra 3 Halaman 19 (Lancar)');
  const [jrnSetoranType, setJrnSetoranType] = useState<'Iqra' | 'Al-Qur\'an' | 'Tahfidz'>('Iqra');
  const [jrnSetoranDetail, setJrnSetoranDetail] = useState<string>('Iqra 3 Halaman 18–19');
  const [jrnSetoranQuality, setJrnSetoranQuality] = useState<'Lancar' | 'Cukup Lancar' | 'Perlu Murajaah'>('Lancar');
  const [jrnMood, setJrnMood] = useState<DailyJournal['mood']>('Ceria & Aktif');
  const [jrnNote, setJrnNote] = useState<string>('');

  const activeSavStudentId =
    savStudentId && classStudentIds.has(savStudentId)
      ? savStudentId
      : classStudents[0]?.id || '';

  const selectedSavStudent = classStudents.find((s) => s.id === activeSavStudentId);

  const activeJrnStudentId =
    jrnStudentId && classStudentIds.has(jrnStudentId)
      ? jrnStudentId
      : classStudents[0]?.id || '';

  const selectedJrnStudent = classStudents.find((s) => s.id === activeJrnStudentId);

  const handleSaveDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSavStudentId || savAmount < 1000) return;
    recordTeacherSavingsDeposit(activeSavStudentId, savAmount, teacherName, savType);
    setSavAmount(savType === 'Tabungan Wajib' ? 20000 : 10000);
    setSavCustomMode(false);
  };

  const handleSendJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJrnStudentId || !jrnNote.trim()) return;
    if (isTPA) {
      sendDailyJournal({
        studentId: activeJrnStudentId,
        unit: 'TPA',
        teacherName,
        hafalan: jrnHafalan,
        iqraProgress: `${jrnSetoranType}: ${jrnSetoranDetail} (${jrnSetoranQuality})`,
        setoranType: jrnSetoranType,
        setoranDetail: jrnSetoranDetail.trim() || jrnIqra,
        setoranQuality: jrnSetoranQuality,
        bukuPenghubungNote: jrnNote.trim(),
        mood: jrnMood,
        activityNote: jrnNote.trim(),
      });
    } else {
      sendDailyJournal({
        studentId: activeJrnStudentId,
        unit: 'RA',
        teacherName,
        hafalan: jrnHafalan,
        iqraProgress: jrnIqra,
        mood: jrnMood,
        activityNote: jrnNote.trim(),
      });
    }
    setJrnNote('');
  };

  const navItems: {
    id: GuruTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = isTPA
    ? [
        {
          id: 'beranda',
          label: 'Beranda Ustadz',
          mobileLabel: 'Beranda',
          icon: Home,
        },
        {
          id: 'presensi',
          label: 'Presensi Saya',
          mobileLabel: 'Presensi',
          icon: UserCheck,
        },
        {
          id: 'absensi',
          label: 'Absensi Halaqah',
          mobileLabel: 'Absensi',
          icon: ClipboardCheck,
          badge: pendingLeaveNotices.length || undefined,
        },
        { id: 'jurnal', label: 'Setoran Mengaji', mobileLabel: 'Mengaji', icon: BookHeart },
        { id: 'kalender', label: 'Kalender', mobileLabel: 'Kalender', icon: CalendarDays },
        { id: 'notulen', label: 'Notulen Rapat', mobileLabel: 'Notulen', icon: FileText },
        { id: 'rekap', label: 'Rekap Excel', mobileLabel: 'Rekap', icon: FileSpreadsheet },
      ]
    : [
        {
          id: 'beranda',
          label: 'Beranda Guru',
          mobileLabel: 'Beranda',
          icon: Home,
        },
        {
          id: 'presensi',
          label: 'Presensi Saya',
          mobileLabel: 'Presensi',
          icon: UserCheck,
        },
        {
          id: 'absensi',
          label: 'Absensi & Kehadiran',
          mobileLabel: 'Absensi',
          icon: ClipboardCheck,
          badge: pendingLeaveNotices.length || undefined,
        },
        {
          id: 'tabungan',
          label: 'Tabungan',
          mobileLabel: 'Tabungan',
          icon: Coins,
          badge: pendingParentSavings.length || undefined,
        },
        { id: 'jurnal', label: 'Jurnal Harian', mobileLabel: 'Jurnal', icon: BookHeart },
        { id: 'kalender', label: 'Kalender', mobileLabel: 'Kalender', icon: CalendarDays },
        { id: 'notulen', label: 'Notulen Rapat', mobileLabel: 'Notulen', icon: FileText },
        { id: 'rekap', label: 'Rekap Excel', mobileLabel: 'Rekap', icon: FileSpreadsheet },
      ];

  useEffect(() => {
    if (isTPA && activeTab === 'tabungan') {
      setActiveTab('absensi');
    }
  }, [isTPA, activeTab]);

  const unitTheme = getUnitTheme(isTPA ? 'TPA' : 'RA');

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
            unit={isTPA ? 'TPA' : 'RA'}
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
              {isTPA ? 'Portal Ustadz TPA' : 'Portal Guru & Wali Kelas'}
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

        {/* Compact Class / Halaqah Selector (Never squeezes main nav menu) */}
        <div className="px-3.5 py-3 border-b border-white/15 space-y-2 shrink-0 bg-black/10">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="guru-sidebar-class-select"
              className="text-[10px] font-bold uppercase tracking-wider text-[#E8D59C] truncate"
            >
              {isClassLockedByAccount
                ? isTPA
                  ? 'Halaqah Tugas Ustadz'
                  : 'Kelas Tugas Wali Kelas'
                : 'Pilih Kelas / Halaqah'}
            </label>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-white/15 border border-[#D4AF37]/40 text-[#F5E7B8]">
              {unitTerms.unitShort}
            </span>
          </div>

          {isClassLockedByAccount ? (
            assignedTeacherClasses.length > 3 ? (
              <div className="relative">
                <select
                  id="guru-sidebar-class-select"
                  value={selectedTeacherClass}
                  onChange={(e) => setSelectedTeacherClass(e.target.value as ClassGroup)}
                  className="w-full min-h-[38px] pl-3 pr-8 py-1.5 rounded-xl border border-white/25 text-xs font-bold bg-white text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#D4AF37] transition-colors"
                >
                  {assignedTeacherClasses.map((grp) => (
                    <option key={grp} value={grp}>
                      {isTPA ? '' : 'Kelompok '}
                      {formatClassGroupLabel(grp)}
                    </option>
                  ))}
                </select>
              </div>
            ) : assignedTeacherClasses.length > 1 ? (
              <div className="space-y-1 max-h-[120px] overflow-y-auto pr-0.5">
                {assignedTeacherClasses.map((grp) => {
                  const active = grp === selectedTeacherClass;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setSelectedTeacherClass(grp)}
                      className={`w-full min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold text-left flex items-center justify-between gap-1.5 transition-colors ${
                        active
                          ? 'bg-white border-[#D4AF37] text-[#1A2E23] shadow-sm'
                          : 'bg-white/10 border-white/15 text-white/90 hover:bg-white/20'
                      }`}
                    >
                      <span className="truncate">
                        {isTPA ? '' : 'Kelompok '}
                        {formatClassGroupLabel(grp)}
                      </span>
                      <Lock
                        className={`w-3 h-3 shrink-0 ${
                          active ? 'text-[#D96B27]' : 'text-[#E8D59C]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D4AF37]/40 bg-white/15 text-white text-xs font-bold flex items-center justify-between gap-2">
                <span className="truncate">
                  {isTPA ? '' : 'Kelompok '}
                  {formatClassGroupLabel(selectedTeacherClass)}
                </span>
                <Lock className="w-3.5 h-3.5 shrink-0 text-[#F5E7B8]" />
              </div>
            )
          ) : (
            <select
              id="guru-sidebar-class-select"
              value={selectedTeacherClass}
              onChange={(e) => setSelectedTeacherClass(e.target.value as ClassGroup)}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-white/25 text-xs font-bold bg-white text-[#1A2E23] shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#D4AF37] transition-colors"
            >
              <optgroup label="Unit RA (Raudhatul Athfal)">
                {RA_CLASS_GROUPS.map((grp) => (
                  <option key={grp} value={grp}>
                    Kelompok {formatClassGroupLabel(grp)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Unit TPA (Halaqah Mengaji)">
                {TPA_HALAQAH_GROUPS.map((grp) => (
                  <option key={grp} value={grp}>
                    {formatClassGroupLabel(grp)}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </div>

        <nav
          aria-label="Menu Utama Guru"
          className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-1 bg-islamic-pattern-sidebar"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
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

        <div className="px-3 py-3 border-t border-white/10 bg-black/15 bg-islamic-pattern-sidebar space-y-2 shrink-0">
          <div className="rounded-xl bg-white/10 border border-white/15 p-2 flex items-center gap-2.5">
            <ProfileAvatar
              src={teacherPhotoUrl}
              name={teacherName}
              size="sm"
              tone={isTPA ? 'emerald' : 'teal'}
              editable={Boolean(teacherId)}
              ariaLabel={`Ubah foto profil ${teacherName}`}
              onUpload={(photoUrl, sizeBytes) => {
                if (teacherId) updateTeacherPhoto(teacherId, photoUrl, sizeBytes);
              }}
              onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {teacherName}
              </div>
              <div className="text-[11px] text-white/75 truncate mt-0.5">
                {teacherRole}
              </div>
            </div>
          </div>
          <PWAInstallTriggerButton onOpenModal={onOpenPWAModal} />
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/90 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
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
        {/* Sticky Top Header (Clean white on desktop, Islamic dark on mobile) */}
        <header
          className={`sticky top-0 z-20 pt-safe transition-colors duration-300 ${
            showMobileHome ? 'hidden md:block ' : ''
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
                  setActiveTab('beranda');
                }}
                className="hidden md:flex items-center relative w-full max-w-sm lg:max-w-md"
              >
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={guruSearch}
                  onChange={(e) => setGuruSearch(e.target.value)}
                  placeholder="Cari nama santri, materi, catatan wali murid..."
                  aria-label="Cari nama santri, materi, catatan wali murid"
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 border border-slate-200/90 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0E93B8] focus:ring-2 focus:ring-[#0E93B8]/15 transition-all"
                />
              </form>

              <div className="md:hidden shrink-0">
                <SchoolEmblem className="w-9 h-9" unit={isTPA ? 'TPA' : 'RA'} />
              </div>
              <div className="md:hidden shrink-0">
                <ProfileAvatar
                  src={teacherPhotoUrl}
                  name={teacherName}
                  size="md"
                  tone={isTPA ? 'emerald' : 'sky'}
                  editable={Boolean(teacherId)}
                  ariaLabel={`Ubah foto profil ${teacherName}`}
                  onUpload={(photoUrl, sizeBytes) => {
                    if (teacherId) updateTeacherPhoto(teacherId, photoUrl, sizeBytes);
                  }}
                  onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                />
              </div>
              <div className="md:hidden min-w-0 flex-1">
                <h1 className="font-serif-brand text-sm font-bold text-white whitespace-normal break-words leading-snug">
                  Assalamu&apos;alaikum, {teacherName}
                </h1>
                <p className="text-[11px] text-white/85 mt-0.5 truncate">
                  {isTPA ? 'Pengajar' : 'Wali Kelas'} {formatClassGroupLabel(selectedTeacherClass)}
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
                <div className="hidden md:block h-6 w-px bg-slate-200" aria-hidden="true" />
                <div className="hidden md:flex items-center gap-2.5 shrink-0">
                  <ProfileAvatar
                    src={teacherPhotoUrl}
                    name={teacherName}
                    size="md"
                    tone={isTPA ? 'emerald' : 'sky'}
                    editable={Boolean(teacherId)}
                    ariaLabel={`Ubah foto profil ${teacherName}`}
                    onUpload={(photoUrl, sizeBytes) => {
                      if (teacherId) updateTeacherPhoto(teacherId, photoUrl, sizeBytes);
                    }}
                    onUploadError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
                  />
                  <div className="hidden lg:block leading-tight min-w-0 max-w-[190px]">
                    <div className="text-xs font-bold text-[#0F2744] truncate">
                      {teacherName}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                      {isTPA ? 'Pengajar' : 'Wali Kelas'} {formatClassGroupLabel(selectedTeacherClass)}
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
                          setWaInitialContactId(undefined);
                          setWaModalOpen(true);
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2.5 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>Kirim WA Wali</span>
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

          {/* Mobile Class Switcher */}
          {(!isClassLockedByAccount || assignedTeacherClasses.length > 1) && (
            <div className="md:hidden px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
              {(isClassLockedByAccount ? assignedTeacherClasses : CLASS_GROUPS).map((grp) => {
                const active = grp === selectedTeacherClass;
                return (
                  <button
                    key={grp}
                    onClick={() => setSelectedTeacherClass(grp)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? isTPA
                          ? 'bg-white text-[#0F766E] shadow-xs ring-1 ring-[#C59B27]/50'
                          : 'bg-white text-[#1B3B6F] shadow-xs ring-1 ring-[#C59B27]/50'
                        : 'bg-white/15 text-white/90 hover:bg-white/25'
                    }`}
                  >
                    {formatClassGroupLabel(grp)}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        <main
          className={`flex-1 ${
            isSidebarOpen ? 'max-w-[1440px]' : 'max-w-none'
          } w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-28 md:pb-10 space-y-6`}
        >
          {showMobileHome && (
            <MobileGuruBankingHome
              isTPA={isTPA}
              unit={activeUnit}
              schoolName={isTPA ? SCHOOL_INFO.tpaName : SCHOOL_INFO.raName}
              teacherName={teacherName}
              teacherRole={teacherRole}
              teacherPhotoUrl={teacherPhotoUrl}
              selectedClass={selectedTeacherClass}
              availableClasses={
                isClassLockedByAccount ? assignedTeacherClasses : CLASS_GROUPS
              }
              canSwitchClass={
                !isClassLockedByAccount || assignedTeacherClasses.length > 1
              }
              onSelectClass={(cls) => setSelectedTeacherClass(cls)}
              stats={stats}
              pendingLeaveCount={pendingLeaveNotices.length}
              pendingSavingsCount={pendingParentSavings.length}
              announcementsCount={teacherAnnouncements.length}
              announcements={teacherAnnouncements}
              unreadAnnouncementsCount={unreadAnnouncementsCount}
              readAnnouncementIds={readAnnouncementIds}
              onToggleAnnouncementRead={toggleAnnouncementRead}
              onMarkAllAnnouncementsRead={markAllAnnouncementsRead}
              academicCalendar={academicCalendar}
              onNavigateTab={(tab) => {
                setShowMobileHome(false);
                setActiveTab(tab);
              }}
              onOpenQrScanner={(tab) =>
                setQrScannerState({ open: true, tab: tab || 'absensi' })
              }
              onOpenWhatsApp={() => {
                setWaInitialContactId(undefined);
                setWaModalOpen(true);
              }}
              onOpenMoreMenu={() => setShowMobileMoreSheet(true)}
            />
          )}

          <div className={showMobileHome ? 'hidden md:block space-y-6' : 'space-y-6'}>
          {activeTab === 'beranda' && (
            <div className="hidden md:block">
            <GuruDesktopDashboard
              isTPA={isTPA}
              unit={activeUnit}
              schoolName={isTPA ? SCHOOL_INFO.tpaName : SCHOOL_INFO.raName}
              teacherName={teacherName}
              teacherRole={teacherRole}
              selectedClass={selectedTeacherClass}
              availableClasses={
                isClassLockedByAccount ? assignedTeacherClasses : CLASS_GROUPS
              }
              canSwitchClass={
                !isClassLockedByAccount || assignedTeacherClasses.length > 1
              }
              onSelectClass={(cls) => setSelectedTeacherClass(cls)}
              students={classStudents}
              attendance={classAttendance}
              journals={journals}
              leaveNotices={leaveNotices}
              announcements={teacherAnnouncements}
              upcomingEvents={upcomingCalendarEvents}
              todayIso={liveTodayIso}
              pendingSavingsCount={pendingParentSavings.length}
              searchQuery={guruSearch}
              onNavigateTab={(tab) => {
                setShowMobileHome(false);
                setActiveTab(tab);
              }}
              onOpenStudentDetail={(studentId) =>
                setStudentModalState({ studentId, initialMode: 'view' })
              }
              onQuickSetStatus={(studentId, status) => {
                const entries: Record<string, AttendanceStatus> = {};
                for (const s of classStudents) {
                  entries[s.id] = s.id === studentId ? status : getEffectiveStatus(s.id);
                }
                saveClassAttendance(selectedTeacherClass, selectedDayIso, entries, activeHolidayNote);
              }}
              onConfirmLeave={(noticeId) => confirmLeaveNotice(noticeId, teacherName)}
              onSelectStudentForJournal={(studentId) => {
                setJrnStudentId(studentId);
                setShowMobileHome(false);
                setActiveTab('jurnal');
              }}
              onOpenQrScanner={(tab) => setQrScannerState({ open: true, tab })}
              onOpenWhatsApp={() => {
                setWaInitialContactId(undefined);
                setWaModalOpen(true);
              }}
            />
            </div>
          )}
          {activeTab === 'absensi' && (
            <>
              {/* Quick Summary Strip */}
              <section
                className={`grid gap-3 ${
                  isTPA ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'
                }`}
              >
                <div
                  className={`rounded-2xl ${unitTheme.heroBannerBg} border border-[#C59B27]/35 shadow-sm p-4 min-w-0 overflow-hidden`}
                >
                  <div
                    className={`text-xs truncate ${
                      isTPA ? 'text-teal-50/90' : 'text-blue-100/90'
                    }`}
                  >
                    Total {unitTerms.learnerPlural} ({formatClassGroupLabel(selectedTeacherClass)})
                  </div>
                  <div className="text-lg sm:text-xl xl:text-2xl font-mono-num font-bold mt-1 whitespace-nowrap">
                    {stats.total} {unitTerms.learnerSingular}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-4 min-w-0 overflow-hidden">
                  <div className="text-xs text-slate-500 truncate">Hadir ({selectedDayMeta.dayName})</div>
                  <div className="text-lg sm:text-xl xl:text-2xl font-mono-num font-bold text-teal-600 mt-1 whitespace-nowrap">
                    {stats.hadir} {unitTerms.learnerSingular}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200 p-4 min-w-0 overflow-hidden">
                  <div className="text-xs text-slate-500 truncate">
                    Sakit / Izin &amp; Alpa ({selectedDayMeta.dayName})
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 tabular-nums">
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className="text-lg sm:text-xl xl:text-2xl font-mono-num font-bold text-amber-600">
                        {stats.sakitIzin}
                      </span>
                      <span className="text-xs font-semibold text-amber-700/80">Sakit/Izin</span>
                    </span>
                    <span className="text-slate-300 select-none" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                      <span className="text-lg sm:text-xl xl:text-2xl font-mono-num font-bold text-rose-600">
                        {stats.alpa}
                      </span>
                      <span className="text-xs font-semibold text-rose-600/80">Alpa</span>
                    </span>
                  </div>
                </div>
                {!isTPA && (
                  <div className="rounded-2xl bg-white border border-slate-200 p-4 min-w-0 overflow-hidden">
                    <div className="text-xs text-slate-500 truncate">Titipan Tabungan Hari Ini</div>
                    <div className="text-lg sm:text-xl xl:text-2xl font-mono-num font-bold mt-1 whitespace-nowrap text-sky-700">
                      {formatRupiah(todayDepositTotal)}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 1: ABSENSI & PENJEMPUTAN HARIAN */}
          {activeTab === 'absensi' && (
            <div className="space-y-5">
              {/* Live Leave Notices from Parents */}
              {pendingLeaveNotices.length > 0 && (
                <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <BellRing className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Pemberitahuan Kabar Izin / Sakit Baru dari Wali Murid ({pendingLeaveNotices.length})
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {pendingLeaveNotices.map((notice) => (
                      <div
                        key={notice.id}
                        className="rounded-xl bg-white border border-amber-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500">
                            {notice.type} · {formatDateID(notice.date)} · Dikirim pukul{' '}
                            {notice.submittedAt} oleh {notice.parentName}
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {notice.studentName} ({notice.classGroup})
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{notice.reason}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setWaInitialContactId(notice.studentId);
                              setWaModalOpen(true);
                            }}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>Balas WA</span>
                          </button>
                          <button
                            onClick={() => confirmLeaveNotice(notice.id, teacherName)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Konfirmasi Diterima</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Daftar Santri & Absensi Satu Klik (Senin - Jumat) */}
              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Absensi Santri (Senin – Jumat) — Kelompok {selectedTeacherClass}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Jadwal KBM efektif Senin – Jumat (Sabtu &amp; Minggu libur). Ketuk status untuk mencatat kehadiran santri.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                      {!isSchoolWeekday(liveTodayIso) && (
                        <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
                          Hari ini {getWeekdayNameID(liveTodayIso)}, {formatDateID(liveTodayIso)} (Akhir Pekan Libur)
                        </span>
                      )}
                      <span
                        className={`text-xs font-semibold px-3 py-1.5 rounded-xl border tabular-nums inline-flex items-center gap-1.5 ${unitTheme.softBadge}`}
                      >
                        <span>
                          {selectedDayMeta.dayName}, {formatDateID(selectedDayMeta.date)}
                        </span>
                        {selectedDayIso === liveTodayIso && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-white text-[10px] font-bold ${
                              isTPA ? 'bg-[#0F766E]' : 'bg-[#1B3B6F]'
                            }`}
                          >
                            Hari Ini
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Weekday Selector Senin - Jumat & Tombol Aksi Cepat */}
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextOffset = weekOffset - 1;
                          const nextWeek = getSchoolWeekdaysForDate(liveTodayIso, nextOffset);
                          setWeekOffset(nextOffset);
                          setSelectedDayIso(nextWeek[0].date);
                        }}
                        aria-label="Pekan sebelumnya"
                        title="Pekan sebelumnya"
                        className="min-h-[38px] w-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {activeWeekdays.map((day) => {
                        const active = day.date === selectedDayIso;
                        const isToday = day.date === liveTodayIso;
                        const dayEvents = getCalendarEventsForDate(
                          academicCalendar,
                          day.date,
                          {
                            role: 'guru',
                            unit: activeUnit,
                            classGroups: [selectedTeacherClass],
                          }
                        );
                        const dayHoliday = dayEvents.find((ev) => isHolidayCalendarEvent(ev));
                        const dayTitle = dayHoliday
                          ? `Libur Kalender: ${dayHoliday.title}`
                          : dayEvents.length > 0
                            ? `Agenda Kalender: ${dayEvents.map((e) => e.title).join(', ')}`
                            : undefined;
                        return (
                          <button
                            key={day.date}
                            type="button"
                            title={dayTitle}
                            onClick={() => setSelectedDayIso(day.date)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors tabular-nums inline-flex items-center gap-1.5 ${
                              active
                                ? isTPA
                                  ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs ring-1 ring-[#C59B27]/35'
                                  : 'bg-[#1B3B6F] border-[#1B3B6F] text-white shadow-xs ring-1 ring-[#C59B27]/35'
                                : dayHoliday
                                  ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                  : isToday
                                    ? isTPA
                                      ? 'bg-[#EAF7F6] border-[#9FD5B8] text-[#0F766E] hover:bg-[#D5EFED]'
                                      : 'bg-[#EEF3FA] border-[#B2C8E8] text-[#1B3B6F] hover:bg-[#DFE9F7]'
                                    : 'bg-[#F9F7F2] border-[#E6E1D6] text-[#1A2E23] hover:bg-[#F3EFE6]'
                            }`}
                          >
                            <span>{day.label}</span>
                            {dayHoliday ? (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  active ? 'bg-rose-100' : 'bg-rose-500'
                                }`}
                                title={`Libur: ${dayHoliday.title}`}
                              />
                            ) : dayEvents.length > 0 ? (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  active ? 'bg-[#F5E7B8]' : 'bg-[#C59B27]'
                                }`}
                                title={dayTitle}
                              />
                            ) : isToday ? (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  active
                                    ? 'bg-[#F5E7B8]'
                                    : isTPA
                                      ? 'bg-[#0F766E]'
                                      : 'bg-[#1B3B6F]'
                                }`}
                                title="Hari Ini"
                              />
                            ) : null}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          const nextOffset = weekOffset + 1;
                          const nextWeek = getSchoolWeekdaysForDate(liveTodayIso, nextOffset);
                          setWeekOffset(nextOffset);
                          setSelectedDayIso(nextWeek[0].date);
                        }}
                        aria-label="Pekan berikutnya"
                        title="Pekan berikutnya"
                        className="min-h-[38px] w-9 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2] hover:bg-[#F3EFE6] text-[#5A655E] flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      {(selectedDayIso !== defaultTodaySchoolIso || weekOffset !== 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setWeekOffset(0);
                            setSelectedDayIso(defaultTodaySchoolIso);
                          }}
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                            isTPA
                              ? 'border-[#B5E0DC] bg-[#EAF7F6] hover:bg-[#D5EFED] text-[#0F766E]'
                              : 'border-[#C9D8EE] bg-[#EEF3FA] hover:bg-[#DFE9F7] text-[#1B3B6F]'
                          }`}
                        >
                          Hari Ini
                        </button>
                      )}
                    </div>

                    <div className="relative flex flex-wrap items-center gap-2 self-start xl:self-auto">
                      <button
                        type="button"
                        onClick={() =>
                          setQrScannerState({ open: true, tab: 'absensi' })
                        }
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-white border border-[#C59B27]/40 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors ${
                          isTPA
                            ? 'bg-[#0F766E] hover:bg-[#115E59]'
                            : 'bg-[#1B3B6F] hover:bg-[#142D56]'
                        }`}
                      >
                        <QrCode className="w-4 h-4 text-[#F5E7B8]" />
                        <span>Scan QR Kartu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowHolidayMenu(false);
                          setDraftClassAll('Hadir');
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors ${
                          stats.total > 0 && stats.hadir === stats.total
                            ? 'bg-[#0B5E58] text-white ring-1 ring-[#C59B27]/40'
                            : 'bg-[#EAF7F6] hover:bg-[#D5EFED] border border-[#A3D8D3] text-[#0F766E]'
                        }`}
                      >
                        <CheckCheck className="w-4 h-4" />
                        <span>Hadir Semua</span>
                      </button>
                      <button
                        type="button"
                        aria-expanded={showHolidayMenu}
                        onClick={() => setShowHolidayMenu((prev) => !prev)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                          stats.total > 0 && stats.libur === stats.total
                            ? 'bg-slate-800 border-slate-800 text-white shadow-sm'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <CalendarOff className="w-4 h-4" />
                        <span>
                          {stats.total > 0 && stats.libur === stats.total && activeHolidayNote
                            ? `Libur · ${activeHolidayNote}`
                            : 'Libur'}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            showHolidayMenu ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showHolidayMenu && (
                        <div className="absolute left-0 xl:left-auto xl:right-0 top-full mt-1.5 w-72 sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-xl z-30 p-3 space-y-2">
                          <div className="px-1.5 py-1 border-b border-slate-100">
                            <div className="text-xs font-bold text-slate-900">
                              Pilih Keterangan Libur
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Berlaku untuk {selectedTeacherClass} ({selectedDayMeta.label})
                            </div>
                          </div>

                          <div className="space-y-1">
                            {HOLIDAY_REASON_OPTIONS.map((opt) => {
                              const isChosen = activeHolidayNote === opt && stats.libur === stats.total;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => applyHolidayPreset(opt)}
                                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                                    isChosen
                                      ? 'bg-sky-50 text-sky-800 border border-sky-200 font-semibold'
                                      : 'text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  <span>{opt}</span>
                                  {isChosen && <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-1.5">
                            <label className="block text-[11px] font-semibold text-slate-600 px-1">
                              Keterangan Lainnya (Opsional)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={customHolidayText}
                                onChange={(e) => setCustomHolidayText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    applyHolidayPreset(customHolidayText);
                                  }
                                }}
                                placeholder="Misal: Peringatan Maulid Nabi..."
                                className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                              />
                              <button
                                type="button"
                                disabled={!customHolidayText.trim()}
                                onClick={() => applyHolidayPreset(customHolidayText)}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                              >
                                Terapkan
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {hasUnsavedChanges && (
                  <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Ada perubahan absensi yang <strong>belum disimpan</strong>. Simpan sekarang agar langsung terlihat di Dashboard Admin &amp; Wali Murid.
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveAttendance}
                      className="min-h-[30px] px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Sekarang</span>
                    </button>
                  </div>
                )}

                {selectedDayHoliday && (
                  <div className="px-5 py-3 bg-rose-50/90 border-b border-rose-200 text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2">
                      <CalendarOff className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">
                          Hari Libur Kalender Akademik: {selectedDayHoliday.title}
                        </span>
                        <span className="text-rose-700/90">
                          {' '}
                          ({formatHijriDateID(selectedDayIso)})
                          {selectedDayHoliday.description
                            ? ` — ${selectedDayHoliday.description}`
                            : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {stats.total > 0 && stats.libur === stats.total ? (
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-[11px] font-semibold">
                          ✓ Tersinkron Libur
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => applyHolidayPreset(selectedDayHoliday.title)}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                        >
                          Terapkan Libur Kalender
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('kalender')}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-100/60 text-rose-700 text-[11px] font-semibold transition-colors whitespace-nowrap"
                      >
                        Lihat Kalender
                      </button>
                    </div>
                  </div>
                )}

                {selectedDayRegularEvents.length > 0 && (
                  <div className="px-5 py-2.5 bg-sky-50/80 border-b border-sky-200 text-xs text-sky-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <CalendarDays className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Agenda Kalender Hari Ini: </span>
                        {selectedDayRegularEvents
                          .map(
                            (ev) =>
                              `${ev.title}${ev.location ? ` (${ev.location})` : ''}`
                          )
                          .join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('kalender')}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white border border-sky-200 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold whitespace-nowrap self-start sm:self-auto"
                    >
                      Detail Agenda
                    </button>
                  </div>
                )}

                {stats.total > 0 && stats.libur === stats.total && (
                  <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 text-xs text-slate-700 flex items-center gap-2">
                    <CalendarOff className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>
                      <strong>{selectedDayMeta.label}</strong> ditandai sebagai{' '}
                      <strong>{activeHolidayNote || 'Hari Libur'}</strong> untuk kelompok{' '}
                      {selectedTeacherClass} (tidak dihitung dalam rekap alpa/kehadiran). Klik{' '}
                      <strong>Hadir Semua</strong> atau pilih status per santri jika KBM aktif.
                    </span>
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const rec = classAttendance.find((a) => a.studentId === stu.id);
                    const dayEntry = getDayEntry(rec);
                    const status = getEffectiveStatus(stu.id);
                    const statuses: AttendanceStatus[] = ['Hadir', 'Sakit', 'Izin', 'Alpa', 'Libur'];
                    const displayNote =
                      status === 'Libur'
                        ? activeHolidayNote || dayEntry?.note || 'Hari Libur Sekolah'
                        : dayEntry?.note;

                    return (
                      <div
                        key={stu.id}
                        className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <ProfileAvatar
                            src={stu.photoUrl}
                            name={stu.name}
                            size="md"
                            tone="sky"
                            editable
                            ariaLabel={`Ubah foto profil ${stu.name}`}
                            onUpload={(photoUrl, sizeBytes) =>
                              updateStudentPhoto(stu.id, photoUrl, sizeBytes)
                            }
                            onUploadError={(msg) =>
                              pushToast('Gagal Mengunggah Foto', msg, 'amber')
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStudentModalState({
                                    studentId: stu.id,
                                    initialMode: 'view',
                                  })
                                }
                                title={`Lihat detail data ${stu.name}`}
                                className="text-left text-sm sm:text-base font-bold text-slate-900 hover:text-sky-700 hover:underline decoration-sky-400/70 underline-offset-2 leading-snug whitespace-normal break-words transition-colors"
                              >
                                {stu.name}
                              </button>
                              <span className="text-xs text-slate-400 tabular-nums shrink-0">
                                NIS {stu.nis}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                              <span>Wali: {stu.parentName}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setStudentModalState({
                                    studentId: stu.id,
                                    initialMode: 'view',
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors ${
                                  isTPA
                                    ? 'bg-teal-50 hover:bg-teal-100 border-teal-200 text-teal-700'
                                    : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-700'
                                }`}
                                title={`Lihat atau ubah data ${stu.name}`}
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Data / Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCardModalStudent(stu)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold transition-colors"
                                title={`Lihat ${isTPA ? 'Kartu Santri' : 'Kartu Murid'} Digital ${stu.name}`}
                              >
                                <CreditCard className="w-3 h-3" />
                                <span>{isTPA ? 'Kartu Santri' : 'Kartu Murid'}</span>
                              </button>
                              {stu.parentPhone && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWaInitialContactId(stu.id);
                                    setWaModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold transition-colors"
                                  title={`Kirim pesan WhatsApp ke ${stu.parentName}`}
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>WA Wali</span>
                                </button>
                              )}
                              {isTPA && (stu.mengajiLevel || stu.mengajiDetail) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-700 font-medium">
                                    {[stu.mengajiLevel, stu.mengajiDetail]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                </>
                              )}
                              {dayEntry?.arrivalTime && status === 'Hadir' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-teal-700 font-medium tabular-nums">
                                    Datang {dayEntry.arrivalTime}
                                  </span>
                                </>
                              )}
                              {displayNote && status !== 'Hadir' && status !== 'Belum Absen' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-medium ${
                                      status === 'Libur' ? 'text-slate-600' : 'text-amber-700'
                                    }`}
                                  >
                                    {displayNote}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
                            {statuses.map((st) => {
                              const active = status === st;
                              let activeCls = 'bg-sky-500 text-white shadow-sm';
                              if (st === 'Hadir')
                                activeCls = 'bg-teal-500 text-white shadow-sm';
                              if (st === 'Sakit' || st === 'Izin')
                                activeCls = 'bg-amber-400 text-slate-900 shadow-sm';
                              if (st === 'Alpa')
                                activeCls = 'bg-rose-500 text-white shadow-sm';
                              if (st === 'Libur')
                                activeCls = 'bg-slate-700 text-white shadow-sm';

                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => setDraftStudentStatus(stu.id, st)}
                                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    active
                                      ? activeCls
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Footer Action Bar: Save Absensi & Reset Absensi */}
                <div className="px-5 py-4 bg-slate-50/90 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    {hasUnsavedChanges ? (
                      <span className="font-semibold text-amber-700">
                        Status draft diubah · Klik Save Absensi untuk menyimpan ({selectedDayMeta.label})
                      </span>
                    ) : lastSavedTime ? (
                      <span className="font-medium text-teal-700">
                        Absensi {selectedDayMeta.label} tersimpan pukul {lastSavedTime}
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Pilih status kehadiran santri di atas, lalu klik Save Absensi untuk menyimpan atau Reset Absensi untuk mengulang.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleResetAttendance}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset Absensi</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAttendance}
                      className={`min-h-[42px] px-5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm shadow-[#D96B27]/20 transition-colors ${
                        hasUnsavedChanges ? 'ring-2 ring-[#D96B27]/35' : ''
                      }`}
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Absensi</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Agenda Kalender Akademik Terdekat (Terintegrasi) */}
              {upcomingCalendarEvents.length > 0 && (
                <section className="rounded-2xl bg-white border border-[#E6E1D6] p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${unitTheme.softIconBg}`}
                      >
                        <CalendarDays className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#1A2E23]">
                          Agenda Kalender Akademik Terdekat
                        </h3>
                        <p className="text-xs text-[#5A655E]">
                          Jadwal kegiatan &amp; hari libur resmi yang berlaku untuk {selectedTeacherClass}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('kalender')}
                      className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                        isTPA
                          ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
                          : 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
                      }`}
                    >
                      <span>Buka Kalender</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {upcomingCalendarEvents.map((ev) => {
                      const isHol = isHolidayCalendarEvent(ev);
                      const unitBadge = getCalendarUnitBadgeMeta(ev.unit);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setActiveTab('kalender')}
                          className={`text-left rounded-xl border p-3.5 transition-colors ${
                            isHol
                              ? 'bg-rose-50/60 border-rose-200 hover:border-rose-300'
                              : 'bg-[#F9F7F2]/80 border-[#E6E1D6] hover:border-[#C59B27]/60'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isHol
                                  ? 'bg-rose-100 text-rose-700'
                                  : unitTheme.softBadge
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
                          <div className="text-sm font-bold text-[#1A2E23] line-clamp-2">
                            {ev.title}
                          </div>
                          <div className="mt-1 text-[11px] font-medium text-[#5A655E]">
                            {ev.startDate === ev.endDate
                              ? formatDateID(ev.startDate)
                              : `${formatDateID(ev.startDate)} – ${formatDateID(ev.endDate)}`}
                          </div>
                          <div className={`text-[11px] font-medium ${unitTheme.accentText}`}>
                            {formatHijriDateID(ev.startDate)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Media Sosial Resmi Yayasan (Untuk Guru RA & Ustadz/Guru TPA) */}
              <SocialMediaFollowBar
                variant="card"
                label="Follow Us On Social Media"
                description="Lihat dan bagikan dokumentasi kegiatan resmi RA & TPA Cendekia Nusantara kepada wali murid melalui Instagram, TikTok, dan YouTube."
              />
            </div>
          )}

          {/* TAB 2: KONFIRMASI & CATATAN TABUNGAN WAJIB / HARIAN (WALI KELAS RA) */}
          {activeTab === 'tabungan' && !isTPA && (
            <div className="space-y-6">
              {/* Ringkasan Total Saldo Tabungan Kelas */}
              <section className="rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-[#E6E1D6]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F9F7F2]/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#EEF3FA] text-[#1B3B6F] border border-[#C9D8EE] flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-[#1A2E23]">
                        Total Saldo Tabungan Kelas {formatClassGroupLabel(selectedTeacherClass)}
                      </h2>
                      <p className="text-xs text-[#5A655E]">
                        Akumulasi saldo aktif seluruh {classStudents.length} siswa di kelas Anda.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowClassBalanceBreakdown((prev) => !prev)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#C9D8EE] bg-white hover:bg-[#EEF3FA] text-[#1B3B6F] text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors cursor-pointer"
                  >
                    <span>
                      {showClassBalanceBreakdown
                        ? 'Tutup Rincian Per Siswa'
                        : 'Lihat Saldo Per Siswa'}
                    </span>
                    {showClassBalanceBreakdown ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSavHistoryTypeFilter('Semua');
                      setSavHistoryStudentFilter('Semua');
                      setSavHistoryDateFilter('');
                      setShowClassBalanceBreakdown((prev) => !prev);
                    }}
                    aria-pressed={showClassBalanceBreakdown}
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B3B6F] ${
                      showClassBalanceBreakdown
                        ? 'border-[#1B3B6F] bg-[#EEF3FA] ring-2 ring-[#1B3B6F]/25 shadow-xs'
                        : 'border-[#C9D8EE] bg-[#EEF3FA]/70 hover:bg-[#EEF3FA] hover:border-[#1B3B6F]/70 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-[#1B3B6F]">
                        Total Saldo Kelas
                      </span>
                      <ChevronRight
                        className={`w-3.5 h-3.5 text-[#1B3B6F] shrink-0 transition-transform ${
                          showClassBalanceBreakdown ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                    <div className="font-mono-num text-base sm:text-lg font-bold text-[#1B3B6F] mt-1 tabular-nums">
                      {formatRupiah(classSavingsSummary.grandTotal)}
                    </div>
                    <div className="text-[11px] text-[#5A655E] mt-0.5">
                      {showClassBalanceBreakdown
                        ? `Rincian ${classStudents.length} siswa terbuka`
                        : `Klik lihat saldo ${classStudents.length} siswa`}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextFilter =
                        savHistoryTypeFilter === 'Tabungan Wajib' && !savHistoryDateFilter
                          ? 'Semua'
                          : 'Tabungan Wajib';
                      setSavHistoryTypeFilter(nextFilter);
                      setSavHistoryDateFilter('');
                      if (nextFilter === 'Tabungan Wajib') {
                        setSavType('Tabungan Wajib');
                        if (!savCustomMode) setSavAmount(20000);
                        scrollToSavingsHistory();
                      }
                    }}
                    aria-pressed={
                      savHistoryTypeFilter === 'Tabungan Wajib' && !savHistoryDateFilter
                    }
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                      savHistoryTypeFilter === 'Tabungan Wajib' && !savHistoryDateFilter
                        ? 'border-sky-600 bg-sky-100/80 ring-2 ring-sky-500/25 shadow-xs'
                        : 'border-sky-200/80 bg-sky-50/50 hover:bg-sky-50 hover:border-sky-400 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-sky-800">
                        Tabungan Wajib Kelas
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                    </div>
                    <div className="font-mono-num text-base sm:text-lg font-bold text-sky-900 mt-1 tabular-nums">
                      {formatRupiah(classSavingsSummary.mandatoryTotal)}
                    </div>
                    <div className="text-[11px] text-sky-700/90 mt-0.5 font-medium">
                      {savHistoryTypeFilter === 'Tabungan Wajib' && !savHistoryDateFilter
                        ? 'Filter riwayat Wajib aktif'
                        : 'Klik lihat riwayat Wajib'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextFilter =
                        savHistoryTypeFilter === 'Tabungan Harian' && !savHistoryDateFilter
                          ? 'Semua'
                          : 'Tabungan Harian';
                      setSavHistoryTypeFilter(nextFilter);
                      setSavHistoryDateFilter('');
                      if (nextFilter === 'Tabungan Harian') {
                        setSavType('Tabungan Harian');
                        if (!savCustomMode) setSavAmount(10000);
                        scrollToSavingsHistory();
                      }
                    }}
                    aria-pressed={
                      savHistoryTypeFilter === 'Tabungan Harian' && !savHistoryDateFilter
                    }
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      savHistoryTypeFilter === 'Tabungan Harian' && !savHistoryDateFilter
                        ? 'border-teal-600 bg-teal-100/80 ring-2 ring-teal-500/25 shadow-xs'
                        : 'border-teal-200/80 bg-teal-50/50 hover:bg-teal-50 hover:border-teal-400 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-teal-800">
                        Tabungan Harian Kelas
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    </div>
                    <div className="font-mono-num text-base sm:text-lg font-bold text-teal-900 mt-1 tabular-nums">
                      {formatRupiah(classSavingsSummary.dailyTotal)}
                    </div>
                    <div className="text-[11px] text-teal-700/90 mt-0.5 font-medium">
                      {savHistoryTypeFilter === 'Tabungan Harian' && !savHistoryDateFilter
                        ? 'Filter riwayat Harian aktif'
                        : 'Klik lihat riwayat Harian'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const isTodayActive = savHistoryDateFilter === liveTodayIso;
                      setSavHistoryTypeFilter('Semua');
                      setSavHistoryStudentFilter('Semua');
                      setSavHistoryDateFilter(isTodayActive ? '' : liveTodayIso);
                      if (!isTodayActive) {
                        scrollToSavingsHistory();
                      }
                    }}
                    aria-pressed={savHistoryDateFilter === liveTodayIso}
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D96B27] ${
                      savHistoryDateFilter === liveTodayIso
                        ? 'border-[#D96B27] bg-[#FDF4ED] ring-2 ring-[#D96B27]/25 shadow-xs'
                        : 'border-[#E6E1D6] bg-white hover:bg-[#F9F7F2] hover:border-[#D96B27]/60 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-[#5A655E]">
                        Setoran Hari Ini
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />
                    </div>
                    <div className="font-mono-num text-base sm:text-lg font-bold text-[#1A2E23] mt-1 tabular-nums">
                      {formatRupiah(todayClassDepositsTotal)}
                    </div>
                    <div className="text-[11px] text-[#5A655E] mt-0.5">
                      {savHistoryDateFilter === liveTodayIso
                        ? `Filter hari ini aktif (${todayClassDeposits.length} transaksi)`
                        : `${todayClassDeposits.length} transaksi hari ini · Klik filter`}
                    </div>
                  </button>
                </div>

                {showClassBalanceBreakdown && (
                  <div className="border-t border-[#E6E1D6] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2.5 px-4 font-semibold">Nama Siswa</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Saldo Wajib</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Saldo Harian</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Total Saldo</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Riwayat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {classStudents.map((stu) => {
                          const total =
                            (stu.mandatorySavingsBalance || 0) +
                            (stu.dailySavingsBalance || 0);
                          return (
                            <tr key={stu.id} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-4 font-semibold text-slate-900">
                                {stu.name}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num text-sky-700">
                                {formatRupiah(stu.mandatorySavingsBalance)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num text-teal-700">
                                {formatRupiah(stu.dailySavingsBalance)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900">
                                {formatRupiah(total)}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSavHistoryStudentFilter(stu.id)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                  Filter
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Antrean Konfirmasi Setoran dari Wali Murid */}
              <section
                className={`rounded-2xl border overflow-hidden ${
                  pendingParentSavings.length > 0
                    ? 'bg-amber-50/40 border-amber-300 shadow-xs'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div
                  className={`px-5 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    pendingParentSavings.length > 0
                      ? 'bg-amber-50 border-amber-200/80'
                      : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        pendingParentSavings.length > 0
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Clock className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900">
                          Konfirmasi Setoran Tabungan dari Wali Murid
                        </h2>
                        {pendingParentSavings.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-200/90 text-amber-900 text-[11px] font-bold tabular-nums">
                            {pendingParentSavings.length} Menunggu
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Untuk setoran tunai/cash yang diserahkan ke Wali Kelas (Tabungan Wajib &amp; Tabungan Harian). Khusus Tabungan Wajib via Transfer Bank atau Tunai ke Bendahara diverifikasi langsung oleh Bendahara.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setQrScannerState({ open: true, tab: 'tabungan' })
                      }
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-white border border-[#C59B27]/40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors cursor-pointer ${
                        isTPA
                          ? 'bg-[#0F766E] hover:bg-[#115E59]'
                          : 'bg-[#1B3B6F] hover:bg-[#142D56]'
                      }`}
                    >
                      <QrCode className="w-4 h-4 text-[#F5E7B8]" />
                      <span>Scan QR Kartu</span>
                    </button>
                    {pendingParentSavings.length > 0 && (
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-[11px] font-medium text-amber-800">
                          Total Menunggu Konfirmasi
                        </div>
                        <div className="font-mono-num text-sm font-bold text-amber-900">
                          {formatRupiah(pendingParentSavingsTotal)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {pendingParentSavings.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-slate-500 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>
                      Tidak ada pengajuan setoran tabungan dari wali murid kelas{' '}
                      <strong>{selectedTeacherClass}</strong> yang menunggu konfirmasi.
                    </span>
                  </div>
                ) : (
                  <div className="divide-y divide-amber-200/70 bg-white">
                    {pendingParentSavings.map((tx) => {
                      const stu = students.find((s) => s.id === tx.studentId);
                      const isMandatory = tx.savingsType === 'Tabungan Wajib';
                      return (
                        <div
                          key={tx.id}
                          className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {stu?.name ?? '-'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                  isMandatory
                                    ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                    : 'bg-teal-50 text-teal-700 border border-teal-200'
                                }`}
                              >
                                {tx.savingsType}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                                <Banknote className="w-3.5 h-3.5" />
                                Tunai / Cash
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              Diajukan {formatDateID(tx.date)} {tx.time} · Belum masuk saldo
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                            <div className="font-mono-num text-base font-bold text-slate-900 sm:mr-2">
                              {formatRupiah(tx.amount)}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  confirmSavingsDepositByTeacher(tx.id, teacherName)
                                }
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Konfirmasi Terima Tunai</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  rejectSavingsDepositByTeacher(tx.id, teacherName)
                                }
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Tolak</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                <form
                  onSubmit={handleSaveDeposit}
                  className="lg:col-span-2 rounded-2xl bg-white border border-[#E6E1D6] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#EEF3FA] text-[#1B3B6F] border border-[#C9D8EE] flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#1A2E23]">
                        Catat Setoran Tunai Tabungan (Wali Kelas)
                      </h2>
                      <p className="text-xs text-[#5A655E]">
                        Catat uang tunai Tabungan Wajib atau Tabungan Harian yang diterima di kelas. Tabungan Harian khusus tunai ke Wali Kelas; Tabungan Wajib juga bisa via Transfer/Tunai Bendahara.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1A2E23] mb-1.5">
                      Jenis Tabungan
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F9F7F2] border border-[#E6E1D6]">
                      {(['Tabungan Wajib', 'Tabungan Harian'] as const).map((type) => {
                        const active = savType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              setSavType(type);
                              if (!savCustomMode) {
                                setSavAmount(type === 'Tabungan Wajib' ? 20000 : 10000);
                              }
                            }}
                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1B3B6F] text-white shadow-xs'
                                : 'text-[#5A655E] hover:text-[#1B3B6F]'
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="guru-savings-student-select"
                      className="block text-xs font-medium text-[#1A2E23] mb-1.5"
                    >
                      Pilih {unitTerms.learnerSingular} ({formatClassGroupLabel(selectedTeacherClass)})
                    </label>
                    <div className="relative">
                      <select
                        id="guru-savings-student-select"
                        value={activeSavStudentId}
                        onChange={(e) => setSavStudentId(e.target.value)}
                        disabled={classStudents.length === 0}
                        className="w-full min-h-[44px] appearance-none pl-3.5 pr-10 py-2 rounded-xl border border-[#E6E1D6] hover:border-[#C9D8EE] text-sm font-medium text-[#1A2E23] bg-white truncate focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/25 focus:border-[#1B3B6F] disabled:bg-[#F9F7F2] disabled:text-[#8A8F8C] disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {classStudents.length === 0 ? (
                          <option value="">
                            Belum ada {unitTerms.learnerSingular.toLowerCase()} di kelas ini
                          </option>
                        ) : (
                          classStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))
                        )}
                      </select>
                      <ChevronDown className="pointer-events-none w-4 h-4 text-[#5A655E] absolute right-3.5 top-1/2 -translate-y-1/2" />
                    </div>
                    {selectedSavStudent && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div
                          className={`rounded-xl border px-3 py-2 transition-colors ${
                            savType === 'Tabungan Wajib'
                              ? 'border-[#C9D8EE] bg-[#EEF3FA]/80'
                              : 'border-[#E6E1D6] bg-[#F9F7F2]/70'
                          }`}
                        >
                          <p
                            className={`text-[11px] font-medium ${
                              savType === 'Tabungan Wajib' ? 'text-[#1B3B6F]' : 'text-[#5A655E]'
                            }`}
                          >
                            Saldo Wajib
                          </p>
                          <p className="font-mono-num tabular-nums text-xs sm:text-sm font-bold text-[#1A2E23] mt-0.5 truncate">
                            {formatRupiah(selectedSavStudent.mandatorySavingsBalance)}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border px-3 py-2 transition-colors ${
                            savType === 'Tabungan Harian'
                              ? 'border-[#C9D8EE] bg-[#EEF3FA]/80'
                              : 'border-[#E6E1D6] bg-[#F9F7F2]/70'
                          }`}
                        >
                          <p
                            className={`text-[11px] font-medium ${
                              savType === 'Tabungan Harian' ? 'text-[#1B3B6F]' : 'text-[#5A655E]'
                            }`}
                          >
                            Saldo Harian
                          </p>
                          <p className="font-mono-num tabular-nums text-xs sm:text-sm font-bold text-[#1A2E23] mt-0.5 truncate">
                            {formatRupiah(selectedSavStudent.dailySavingsBalance)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1A2E23] mb-1.5">
                      Nominal Setoran Tunai (Rp)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {[5000, 10000, 20000, 50000].map((v) => {
                        const isPresetActive = !savCustomMode && savAmount === v;
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => {
                              setSavCustomMode(false);
                              setSavAmount(v);
                            }}
                            className={`flex-1 min-w-[56px] min-h-[38px] px-2.5 rounded-lg text-xs font-mono-num font-semibold border transition-colors cursor-pointer ${
                              isPresetActive
                                ? 'bg-[#EEF3FA] border-[#1B3B6F] text-[#1B3B6F]'
                                : 'border-[#E6E1D6] text-[#5A655E] hover:bg-[#F9F7F2]'
                            }`}
                          >
                            {v / 1000}rb
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setSavCustomMode(true);
                          if ([5000, 10000, 20000, 50000].includes(savAmount)) {
                            setSavAmount(0);
                          }
                          requestAnimationFrame(() => {
                            savInputRef.current?.focus();
                          });
                        }}
                        className={`flex-1 min-w-[104px] min-h-[38px] px-3 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                          savCustomMode || ![5000, 10000, 20000, 50000].includes(savAmount)
                            ? 'bg-[#EEF3FA] border-[#1B3B6F] text-[#1B3B6F]'
                            : 'border-[#E6E1D6] text-[#5A655E] hover:bg-[#F9F7F2]'
                        }`}
                      >
                        Nominal Lain
                      </button>
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#5A655E]">
                        Rp
                      </span>
                      <input
                        ref={savInputRef}
                        type="text"
                        inputMode="numeric"
                        aria-label="Nominal setoran tabungan tunai"
                        placeholder="Masukkan nominal lainnya (min. 1.000)"
                        value={savAmount > 0 ? savAmount.toLocaleString('id-ID') : ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '');
                          const val = digits ? Number(digits) : 0;
                          setSavAmount(val);
                          if (![5000, 10000, 20000, 50000].includes(val)) {
                            setSavCustomMode(true);
                          }
                        }}
                        className={`w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border font-mono-num text-sm font-semibold text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#1B3B6F]/30 focus:border-[#1B3B6F] ${
                          savCustomMode || ![5000, 10000, 20000, 50000].includes(savAmount)
                            ? 'border-[#1B3B6F] bg-[#EEF3FA]/40'
                            : 'border-[#E6E1D6]'
                        }`}
                      />
                    </div>
                    {savAmount < 1000 && (
                      <p className="text-[11px] text-[#B85316] font-medium mt-1">
                        Masukkan nominal setoran minimal Rp 1.000.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savAmount < 1000}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] disabled:bg-[#E6E1D6] disabled:text-[#8A8F8C] disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Catat Terima Tunai ({savType})</span>
                  </button>
                </form>

                <div
                  ref={savingsHistoryRef}
                  className="lg:col-span-3 rounded-2xl bg-white border border-slate-200 overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-slate-100 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Riwayat Transaksi Tabungan Kelas ({formatClassGroupLabel(selectedTeacherClass)})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Menampilkan {filteredClassSavingsHistory.length} dari {classSavingsHistory.length} transaksi · Lengkap dengan tanggal &amp; hapus transaksi
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-[11px] text-slate-500">Total Terfilter</div>
                        <span className="font-mono-num text-sm font-bold text-[#1B3B6F]">
                          {formatRupiah(Math.max(0, filteredClassSavingsTotal))}
                        </span>
                      </div>
                    </div>

                    {/* Filter Bar: Jenis, Siswa, Tanggal */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100">
                        {(['Semua', 'Tabungan Wajib', 'Tabungan Harian'] as const).map((typeOpt) => (
                          <button
                            key={typeOpt}
                            type="button"
                            onClick={() => setSavHistoryTypeFilter(typeOpt)}
                            className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              savHistoryTypeFilter === typeOpt
                                ? 'bg-white text-[#1B3B6F] shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {typeOpt === 'Semua'
                              ? 'Semua'
                              : typeOpt === 'Tabungan Wajib'
                                ? 'Wajib'
                                : 'Harian'}
                          </button>
                        ))}
                      </div>

                      <select
                        value={savHistoryStudentFilter}
                        onChange={(e) => setSavHistoryStudentFilter(e.target.value)}
                        aria-label="Filter riwayat tabungan per siswa"
                        className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 font-medium"
                      >
                        <option value="Semua">Semua Siswa</option>
                        {classStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="date"
                          value={savHistoryDateFilter}
                          onChange={(e) => setSavHistoryDateFilter(e.target.value)}
                          aria-label="Filter berdasarkan tanggal transaksi"
                          className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 font-mono-num"
                        />
                        {(savHistoryDateFilter ||
                          savHistoryStudentFilter !== 'Semua' ||
                          savHistoryTypeFilter !== 'Semua') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSavHistoryTypeFilter('Semua');
                              setSavHistoryStudentFilter('Semua');
                              setSavHistoryDateFilter('');
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-600 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {filteredClassSavingsHistory.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      {classSavingsHistory.length === 0
                        ? `Belum ada riwayat transaksi tabungan di kelas ${formatClassGroupLabel(selectedTeacherClass)}.`
                        : 'Tidak ada transaksi tabungan yang cocok dengan filter tanggal/siswa ini.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                      {filteredClassSavingsHistory.map((tx) => {
                        const stu = students.find((s) => s.id === tx.studentId);
                        const isRejected = tx.validationStatus === 'Ditolak';
                        const isMandatory = tx.savingsType === 'Tabungan Wajib';
                        const isOut = tx.direction === 'Keluar';
                        return (
                          <div
                            key={tx.id}
                            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold text-slate-900">
                                  {stu?.name ?? '-'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                    isMandatory
                                      ? 'bg-sky-50 text-sky-700 border border-sky-100'
                                      : 'bg-teal-50 text-teal-700 border border-teal-100'
                                  }`}
                                >
                                  {tx.savingsType}
                                </span>
                                {isOut && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                    Keluar
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                  <CalendarDays className="w-3.5 h-3.5 text-[#1B3B6F] shrink-0" />
                                  <span>{formatDateID(tx.date)}</span>
                                  {tx.time ? (
                                    <span className="text-slate-400">· {tx.time}</span>
                                  ) : null}
                                </span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-500 truncate">{tx.recordedBy}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                              <div className="text-left sm:text-right">
                                <div
                                  className={`font-mono-num text-sm font-bold ${
                                    isRejected
                                      ? 'text-rose-500 line-through'
                                      : isOut
                                        ? 'text-amber-700'
                                        : 'text-teal-600'
                                  }`}
                                >
                                  {isRejected ? '' : isOut ? '-' : '+'}
                                  {formatRupiah(tx.amount)}
                                </div>
                                <div
                                  className={`text-[11px] font-medium ${
                                    tx.validationStatus === 'Tervalidasi'
                                      ? 'text-teal-600'
                                      : isRejected
                                        ? 'text-rose-600'
                                        : 'text-amber-600'
                                  }`}
                                >
                                  {tx.validationStatus}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setDeleteSavingsTarget(tx)}
                                title={`Hapus transaksi tabungan ${stu?.name ?? ''}`}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: JURNAL HARIAN (RA) / SETORAN MENGAJI & BUKU PENGHUBUNG (TPA) */}
          {activeTab === 'jurnal' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSendJournal}
                className="lg:col-span-6 xl:col-span-5 min-w-0 rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isTPA
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    <BookHeart className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900">
                      {isTPA ? 'Setoran Mengaji & Buku Penghubung' : 'Jurnal Harian & Buku Penghubung'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isTPA
                        ? 'Catat setoran Iqra / Al-Qur\'an & pesan penghubung langsung ke HP Wali Santri'
                        : 'Kirim laporan perkembangan harian siswa langsung ke HP Wali Murid'}
                    </p>
                  </div>
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="guru-journal-student-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5 whitespace-normal break-words"
                  >
                    Pilih {unitTerms.learnerSingular} ({formatClassGroupLabel(selectedTeacherClass)})
                  </label>
                  <select
                    id="guru-journal-student-select"
                    value={activeJrnStudentId}
                    onChange={(e) => setJrnStudentId(e.target.value)}
                    disabled={classStudents.length === 0}
                    title={selectedJrnStudent?.name}
                    className={`w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-slate-300 text-[13px] sm:text-sm font-medium text-slate-900 bg-white focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer ${
                      isTPA
                        ? 'focus:ring-emerald-500/25 focus:border-emerald-500'
                        : 'focus:ring-sky-500/25 focus:border-sky-500'
                    }`}
                  >
                    {classStudents.length === 0 ? (
                      <option value="">
                        Belum ada {unitTerms.learnerSingular.toLowerCase()} di kelas ini
                      </option>
                    ) : (
                      classStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))
                    )}
                  </select>
                  {selectedJrnStudent && (
                    <div
                      className={`mt-2 rounded-xl border px-3 py-2 text-xs leading-snug ${
                        isTPA
                          ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                          : 'bg-sky-50/60 border-sky-200/80 text-sky-950'
                      }`}
                    >
                      <div className="font-semibold whitespace-normal break-words">
                        {selectedJrnStudent.name}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 whitespace-normal break-words">
                        {formatClassGroupLabel(selectedJrnStudent.classGroup)}
                        {selectedJrnStudent.parentName
                          ? ` · Wali: ${selectedJrnStudent.parentName}`
                          : ''}
                      </div>
                    </div>
                  )}
                </div>

                {isTPA ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Jenis Setoran
                        </label>
                        <select
                          value={jrnSetoranType}
                          onChange={(e) =>
                            setJrnSetoranType(
                              e.target.value as 'Iqra' | 'Al-Qur\'an' | 'Tahfidz'
                            )
                          }
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="Iqra">Iqra</option>
                          <option value="Al-Qur'an">Al-Qur&apos;an</option>
                          <option value="Tahfidz">Tahfidz</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Kelancaran Bacaan
                        </label>
                        <select
                          value={jrnSetoranQuality}
                          onChange={(e) =>
                            setJrnSetoranQuality(
                              e.target.value as 'Lancar' | 'Cukup Lancar' | 'Perlu Murajaah'
                            )
                          }
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="Lancar">Lancar</option>
                          <option value="Cukup Lancar">Cukup Lancar</option>
                          <option value="Perlu Murajaah">Perlu Murajaah</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Detail Jilid / Surah &amp; Halaman Setoran
                      </label>
                      <input
                        type="text"
                        value={jrnSetoranDetail}
                        onChange={(e) => setJrnSetoranDetail(e.target.value)}
                        placeholder="Contoh: Iqra 4 Halaman 12 / QS. Al-Baqarah Ayat 1-10"
                        required
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Hafalan Surah Pendek / Doa / Murajaah
                      </label>
                      <input
                        type="text"
                        value={jrnHafalan}
                        onChange={(e) => setJrnHafalan(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Capaian Hafalan Surat / Doa Harian
                      </label>
                      <input
                        type="text"
                        value={jrnHafalan}
                        onChange={(e) => setJrnHafalan(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Progress Iqra / Membaca
                      </label>
                      <input
                        type="text"
                        value={jrnIqra}
                        onChange={(e) => setJrnIqra(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isTPA ? 'Sikap & Fokus Santri di Halaqah' : 'Sikap & Mood Anak di Kelas'}
                  </label>
                  <select
                    value={jrnMood}
                    onChange={(e) =>
                      setJrnMood(e.target.value as DailyJournal['mood'])
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Ceria & Aktif">Ceria &amp; Aktif</option>
                    <option value="Tenang & Fokus">Tenang &amp; Fokus</option>
                    <option value="Semangat Bermain">Semangat Bermain</option>
                    <option value="Perlu Pendampingan">Perlu Pendampingan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isTPA
                      ? 'Catatan Buku Penghubung Ustadz untuk Wali Santri'
                      : 'Catatan Perkembangan & Aktivitas'}
                  </label>
                  <textarea
                    rows={3}
                    value={jrnNote}
                    onChange={(e) => setJrnNote(e.target.value)}
                    placeholder={
                      isTPA
                        ? 'Contoh: Makharijul huruf sudah membaik, mohon dibantu murajaah halaman 18 di rumah bersama orang tua.'
                        : 'Contoh: Hari ini ananda sangat lancar membaca huruf hijaiyah dan makan bekal dengan tertib...'
                    }
                    required
                    className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <button
                  type="submit"
                  className={`w-full min-h-[46px] py-2.5 px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm ${
                    isTPA
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-sky-500 hover:bg-sky-600'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {isTPA
                      ? 'Simpan Setoran & Kirim ke Wali Santri'
                      : 'Kirim Laporan ke Wali Murid'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWaInitialContactId(activeJrnStudentId);
                    setWaModalOpen(true);
                  }}
                  className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Hubungi Wali {unitTerms.learnerSingular} via WhatsApp</span>
                </button>
              </form>

              <div className="lg:col-span-6 xl:col-span-7 min-w-0 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {isTPA
                      ? `Riwayat Setoran Mengaji (${formatClassGroupLabel(selectedTeacherClass)})`
                      : `Jurnal Terkirim (${formatClassGroupLabel(selectedTeacherClass)})`}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      isTPA
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-sky-50 text-sky-700 border border-sky-200'
                    }`}
                  >
                    {unitTerms.unitShort}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {journals
                    .filter((j) => classStudentIds.has(j.studentId))
                    .map((j) => {
                      const stu = students.find((s) => s.id === j.studentId);
                      return (
                        <div key={j.id} className="p-4 sm:px-5 space-y-2">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span className="font-bold text-slate-900 text-sm">
                              {stu?.name}
                            </span>
                            <span className="tabular-nums">{formatDateID(j.date)}</span>
                          </div>
                          {isTPA && (j.setoranType || j.setoranQuality) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {j.setoranType && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                                  {j.setoranType}: {j.setoranDetail || j.iqraProgress}
                                </span>
                              )}
                              {j.setoranQuality && (
                                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-semibold">
                                  {j.setoranQuality}
                                </span>
                              )}
                            </div>
                          )}
                          <div
                            className={`text-xs font-medium ${
                              isTPA ? 'text-emerald-700' : 'text-sky-700'
                            }`}
                          >
                            {j.hafalan} · {j.iqraProgress} · Mood: {j.mood}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {j.bukuPenghubungNote || j.activityNote}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: REKAP & EKSPOR ABSENSI KELAS (SENIN - JUMAT) */}
          {activeTab === 'rekap' && (
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Rekap Kehadiran Senin – Jumat Kelas {selectedTeacherClass} (November 2026)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Matriks kehadiran mingguan Senin – Jumat &amp; rekap bulanan (H: Hadir · S: Sakit · I: Izin · A: Alpa · L: Libur)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const { exportAttendanceExcel } = await import('../../utils/excelExport');
                      exportAttendanceExcel(
                        students,
                        attendance,
                        selectedTeacherClass,
                        'November 2026'
                      );
                      pushToast(
                        'File Excel (.xlsx) Diunduh',
                        `Rekap absensi Senin–Jumat kelas ${selectedTeacherClass} berhasil diekspor.`,
                        'teal'
                      );
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Unduh Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const filename = downloadTableReportPdf({
                        title: `Rekap Absensi Senin – Jumat (${selectedTeacherClass})`,
                        subtitle: `Periode: November 2026 | Jadwal KBM: Senin – Jumat (Sabtu & Minggu Libur)`,
                        columns: [
                          { header: 'No', width: 22 },
                          { header: 'Nama Santri', width: 130 },
                          { header: 'Sen', width: 32, align: 'center' },
                          { header: 'Sel', width: 32, align: 'center' },
                          { header: 'Rab', width: 32, align: 'center' },
                          { header: 'Kam', width: 32, align: 'center' },
                          { header: 'Jum', width: 32, align: 'center' },
                          { header: 'H', width: 36, align: 'right' },
                          { header: 'S', width: 36, align: 'right' },
                          { header: 'I', width: 36, align: 'right' },
                          { header: 'A', width: 36, align: 'right' },
                          { header: '%', width: 67, align: 'right' },
                        ],
                        rows: classStudents.map((s, idx) => {
                          const rec = classAttendance.find((a) => a.studentId === s.id);
                          const sum = rec?.monthlySummary ?? {
                            hadir: 0,
                            sakit: 0,
                            izin: 0,
                            alpa: 0,
                          };
                          const tot = sum.hadir + sum.sakit + sum.izin + sum.alpa;
                          const pct = tot > 0 ? Math.round((sum.hadir / tot) * 1000) / 10 : 0;
                          const codes = activeWeekdays.map((d) => {
                            const st =
                              rec?.weeklyLog?.[d.date]?.status ??
                              (d.date === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : undefined);
                            if (st === 'Hadir') return 'H';
                            if (st === 'Sakit') return 'S';
                            if (st === 'Izin') return 'I';
                            if (st === 'Alpa') return 'A';
                            if (st === 'Libur') return 'L';
                            return '-';
                          });
                          return [
                            idx + 1,
                            s.name,
                            ...codes,
                            sum.hadir,
                            sum.sakit,
                            sum.izin,
                            sum.alpa,
                            `${pct}%`,
                          ];
                        }),
                        summaryLabel: `TOTAL SANTRI KELOMPOK ${selectedTeacherClass}`,
                        summaryValue: `${classStudents.length} Santri`,
                        filename: `Rekap_Absensi_Senin_Jumat_${selectedTeacherClass.replace(/\s+/g, '_')}.pdf`,
                      });
                      pushToast('File PDF (.pdf) Diunduh', filename, 'sky');
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>Unduh PDF (.pdf)</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-3 px-4 font-semibold">Santri</th>
                      {activeWeekdays.map((d) => (
                        <th
                          key={d.date}
                          className="py-3 px-2.5 font-semibold text-center whitespace-nowrap"
                          title={d.dayName}
                        >
                          {d.shortDay}
                        </th>
                      ))}
                      <th className="py-3 px-3 font-semibold text-right">Hadir</th>
                      <th className="py-3 px-3 font-semibold text-right">Sakit</th>
                      <th className="py-3 px-3 font-semibold text-right">Izin</th>
                      <th className="py-3 px-3 font-semibold text-right">Alpa</th>
                      <th className="py-3 px-4 font-semibold text-right">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classStudents.map((s) => {
                      const rec = classAttendance.find((a) => a.studentId === s.id);
                      const sum = rec?.monthlySummary ?? {
                        hadir: 0,
                        sakit: 0,
                        izin: 0,
                        alpa: 0,
                      };
                      const total = sum.hadir + sum.sakit + sum.izin + sum.alpa;
                      const pct =
                        total > 0 ? Math.round((sum.hadir / total) * 1000) / 10 : 0;

                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {s.name}
                          </td>
                          {activeWeekdays.map((d) => {
                            const st =
                              rec?.weeklyLog?.[d.date]?.status ??
                              (d.date === ACTIVE_SCHOOL_DAY_ISO ? rec?.status : 'Belum Absen');
                            let code = '—';
                            let badgeCls = 'text-slate-400 bg-slate-50';
                            if (st === 'Hadir') {
                              code = 'H';
                              badgeCls = 'bg-teal-50 text-teal-700';
                            } else if (st === 'Sakit') {
                              code = 'S';
                              badgeCls = 'bg-amber-50 text-amber-700';
                            } else if (st === 'Izin') {
                              code = 'I';
                              badgeCls = 'bg-sky-50 text-sky-700';
                            } else if (st === 'Alpa') {
                              code = 'A';
                              badgeCls = 'bg-rose-50 text-rose-700';
                            } else if (st === 'Libur') {
                              code = 'L';
                              badgeCls = 'bg-slate-200 text-slate-700';
                            }
                            return (
                              <td key={d.date} className="py-3 px-2.5 text-center">
                                <span
                                  title={`${d.label}: ${st}`}
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold ${badgeCls}`}
                                >
                                  {code}
                                </span>
                              </td>
                            );
                          })}
                          <td className="py-3 px-3 text-right font-mono-num text-teal-700 font-semibold">
                            {sum.hadir}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                            {sum.sakit}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                            {sum.izin}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                            {sum.alpa}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num font-bold text-sky-700">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 0: PRESENSI SAYA (CHECK-IN HARIAN GURU RA & TPA) */}
          {activeTab === 'presensi' && (
            <TeacherAttendancePanel
              unit={activeUnit}
              teacherName={
                currentTeacher?.name || currentSession?.fullName || 'Guru Cendekia Nusantara'
              }
              roleLabel={
                currentTeacher?.classGroup ||
                (isTPA ? 'Ustadz / Guru TPA' : 'Guru RA')
              }
            />
          )}

          {/* TAB 5: KALENDER AKADEMIK */}
          {activeTab === 'kalender' && (
            <Suspense
              fallback={
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Memuat Kalender Akademik...
                </div>
              }
            >
              <AcademicCalendarPanel
                canManage={false}
                viewerRole="guru"
                viewerClassGroups={
                  assignedTeacherClasses.length > 0
                    ? assignedTeacherClasses
                    : [selectedTeacherClass]
                }
                unitFilter={activeUnit}
              />
            </Suspense>
          )}

          {/* TAB 6: NOTULEN RAPAT (READ-ONLY SCOPED BY UNIT & SEMUA PEGAWAI) */}
          {activeTab === 'notulen' && (
            <Suspense
              fallback={
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Memuat Notulen Rapat...
                </div>
              }
            >
              <NotulenRapatPanel viewerRole="guru" viewerUnit={activeUnit} />
            </Suspense>
          )}
          </div>
        </main>
      </div>

      {/* Mobile Slide-Up More Sheet */}
      <MobileGuruMoreSheet
        open={showMobileMoreSheet}
        onClose={() => setShowMobileMoreSheet(false)}
        teacherName={teacherName}
        teacherRole={teacherRole}
        isTPA={isTPA}
        onGoHome={() => setShowMobileHome(true)}
        onNavigateTab={(tab) => {
          setShowMobileHome(false);
          setActiveTab(tab);
        }}
        onOpenQrScanner={(tab) => setQrScannerState({ open: true, tab })}
        onOpenWhatsApp={() => {
          setWaInitialContactId(undefined);
          setWaModalOpen(true);
        }}
        onOpenChangePin={() => setShowChangePinModal(true)}
        onOpenUserGuide={onOpenUserGuide}
        onOpenLogout={() => setShowLogoutConfirm(true)}
      />

      {/* Mobile Floating Pill Bottom Navigation */}
      <nav
        aria-label="Navigasi Bawah Mobile Guru"
        className="md:hidden fixed bottom-3 left-3 right-3 z-30 pb-safe no-print pointer-events-none"
      >
        <div className="pointer-events-auto relative mx-auto max-w-md h-[64px] rounded-[28px] bg-white/95 backdrop-blur-md border border-[#E6E1D6] shadow-[0_14px_34px_-10px_rgba(17,45,87,0.28)] grid grid-cols-5 items-center px-2">
          <button
            type="button"
            onClick={() => setShowMobileHome(true)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              showMobileHome
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="w-5 h-5" />
            <span
              className={`text-[10px] leading-tight ${
                showMobileHome ? 'font-bold' : 'font-medium'
              }`}
            >
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMobileHome(false);
              setActiveTab('absensi');
            }}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              !showMobileHome && activeTab === 'absensi'
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <div className="relative">
              <ClipboardCheck className="w-5 h-5" />
              {pendingLeaveNotices.length > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#D96B27] text-white text-[9px] font-bold flex items-center justify-center">
                  {pendingLeaveNotices.length}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] leading-tight ${
                !showMobileHome && activeTab === 'absensi' ? 'font-bold' : 'font-medium'
              }`}
            >
              Absensi
            </span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setQrScannerState({ open: true, tab: 'absensi' })}
              aria-label="Scan QR Kartu"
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
            onClick={() => {
              setShowMobileHome(false);
              setActiveTab('jurnal');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              !showMobileHome && activeTab === 'jurnal'
                ? isTPA
                  ? 'text-[#0F766E]'
                  : 'text-[#112D57]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <BookHeart className="w-5 h-5" />
            <span
              className={`text-[10px] leading-tight ${
                !showMobileHome && activeTab === 'jurnal' ? 'font-bold' : 'font-medium'
              }`}
            >
              {isTPA ? 'Mengaji' : 'Jurnal'}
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
      <WhatsAppComposerModal
        open={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        title={`Kirim Pesan WhatsApp ke Wali ${unitTerms.learnerSingular} (${formatClassGroupLabel(selectedTeacherClass)})`}
        subtitle={`Pilih ${unitTerms.learnerSingular.toLowerCase()}/wali ${unitTerms.groupLabel.toLowerCase()} Anda dan kirim pesan langsung melalui WhatsApp.`}
        initialContactId={waInitialContactId}
        contacts={classStudents.map<WhatsAppContactTarget>((stu) => ({
          id: stu.id,
          name: stu.parentName || `Wali ${stu.name}`,
          roleLabel: 'Wali Murid',
          phone: stu.parentPhone,
          studentName: stu.name,
          classGroup: stu.classGroup,
          templates: buildWaliTemplates({
            parentName: stu.parentName,
            studentName: stu.name,
            classGroup: stu.classGroup,
            senderRoleLabel: `${isTPA ? 'Pengajar' : 'Wali Kelas'} ${formatClassGroupLabel(selectedTeacherClass)}`,
            senderName: teacherName,
          }),
        }))}
      />

      <StudentDetailEditModal
        student={
          studentModalState
            ? classStudents.find((s) => s.id === studentModalState.studentId) || null
            : null
        }
        unit={activeUnit}
        initialMode={studentModalState?.initialMode ?? 'view'}
        onClose={() => setStudentModalState(null)}
        onSave={(studentId, updates) => updateStudent(studentId, updates)}
        onOpenWhatsApp={(studentId) => {
          setWaInitialContactId(studentId);
          setWaModalOpen(true);
        }}
        onPhotoError={(msg) => pushToast('Gagal Mengunggah Foto', msg, 'amber')}
      />

      <ChangePinModal
        open={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
        userName={currentSession?.fullName || teacherName}
        roleLabel={`${isTPA ? 'Ustadz' : 'Wali Kelas'} ${formatClassGroupLabel(selectedTeacherClass)}`}
        phoneLabel={currentTeacher?.phone}
        recommendedPrompt={Boolean(currentSession?.mustChangePin)}
      />

      <DigitalCardModal
        student={cardModalStudent}
        onClose={() => setCardModalStudent(null)}
      />

      {qrScannerState.open && (
        <Suspense fallback={null}>
          <QrCardScannerModal
            open={qrScannerState.open}
            onClose={() => setQrScannerState((prev) => ({ ...prev, open: false }))}
            defaultActionTab={qrScannerState.tab}
            defaultDateIso={selectedDayIso}
            allowedUnit={activeUnit}
            allowFinancePayment={false}
            allowAttendanceInput={true}
            allowSavingsInput={!isTPA}
            onOpenDigitalCard={(stu) => {
              setQrScannerState((prev) => ({ ...prev, open: false }));
              setCardModalStudent(stu);
            }}
          />
        </Suspense>
      )}

      {deleteSavingsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteSavingsTarget(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                Hapus Transaksi Tabungan?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda yakin ingin menghapus transaksi{' '}
                <strong className="text-slate-900">
                  {deleteSavingsTarget.savingsType} ({formatRupiah(deleteSavingsTarget.amount)})
                </strong>{' '}
                atas nama{' '}
                <strong className="text-slate-900">
                  {students.find((s) => s.id === deleteSavingsTarget.studentId)?.name ?? 'Siswa'}
                </strong>{' '}
                pada tanggal{' '}
                <strong className="text-slate-900">
                  {formatDateID(deleteSavingsTarget.date)}
                  {deleteSavingsTarget.time ? ` (${deleteSavingsTarget.time})` : ''}
                </strong>
                ?
              </p>
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Saldo tabungan siswa akan otomatis disesuaikan kembali setelah transaksi ini dihapus.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteSavingsTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const txId = deleteSavingsTarget.id;
                  setDeleteSavingsTarget(null);
                  deleteSavingsTransaction(txId);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      <LogoutConfirmModal
        open={showLogoutConfirm}
        userName={currentSession?.fullName || teacherName}
        roleLabel={`${isTPA ? 'Ustadz' : 'Wali Kelas'} ${formatClassGroupLabel(selectedTeacherClass)}`}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => void logout()}
      />
    </div>
  );
};
