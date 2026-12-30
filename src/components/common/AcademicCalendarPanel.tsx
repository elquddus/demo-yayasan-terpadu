import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Calendar,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileDown,
  List,
  MapPin,
  Moon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  AcademicCalendarCategory,
  AcademicCalendarEvent,
  AcademicCalendarTarget,
  ClassGroup,
  UnitFilterMode,
} from '../../types/school';
import {
  CalendarCheck2,
  Megaphone,
} from 'lucide-react';
import {
  formatClassGroupLabel,
  formatDateDMY,
  formatHijriDateID,
  formatHijriMonthRangeID,
  getHijriDateParts,
  getLocalTodayISO,
  HijriDateParts,
} from '../../utils/formatters';
import {
  getCalendarUnitBadgeMeta,
  isHolidayCalendarEvent,
  matchesCalendarEventScope,
} from '../../utils/academicCalendar';
import {
  getNationalHolidayByDate,
  getNationalHolidaysForMonth,
  isNationalHolidayEventId,
  mergeWithNationalHolidays,
} from '../../data/nationalHolidays';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import {
  RA_CLASS_GROUPS,
  TPA_HALAQAH_GROUPS,
} from '../../utils/unitConfig';
import { getUnitTheme } from '../../utils/unitTheme';

interface AcademicCalendarPanelProps {
  canManage?: boolean;
  viewerRole?:
    | 'admin'
    | 'kepala_tpa'
    | 'pembina'
    | 'bendahara'
    | 'bendahara_ra'
    | 'bendahara_tpa'
    | 'guru'
    | 'wali';
  viewerClassGroups?: ClassGroup[];
  unitFilter?: UnitFilterMode;
  openAddTrigger?: number;
  initialAddDate?: string;
  onBackHome?: () => void;
}

const MONTH_NAMES_ID = [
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

const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const CATEGORY_LIST: AcademicCalendarCategory[] = [
  'Kegiatan Belajar',
  'Libur & Tanggal Merah',
  'Ujian & Rapor',
  'Kegiatan Islam & PHBI',
  'Outing & Ekskul',
  'Rapat & Parenting',
];

const BASE_TARGETS: AcademicCalendarTarget[] = [
  'Semua Warga Sekolah',
  'Wali Murid',
  'Guru & Staf',
];

const TPA_SESSION_TARGETS: AcademicCalendarTarget[] = [
  'Halaqah Pagi',
  'Halaqah Siang',
  'Halaqah Sore',
];

const CATEGORY_STYLES: Record<
  AcademicCalendarCategory,
  { badge: string; chip: string; dot: string; border: string }
> = {
  'Kegiatan Belajar': {
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    chip: 'bg-sky-100 text-sky-900',
    dot: 'bg-sky-500',
    border: 'border-l-sky-500',
  },
  'Libur & Tanggal Merah': {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    chip: 'bg-rose-100 text-rose-900',
    dot: 'bg-rose-500',
    border: 'border-l-rose-500',
  },
  'Ujian & Rapor': {
    badge: 'bg-violet-50 text-violet-800 border-violet-200',
    chip: 'bg-violet-100 text-violet-900',
    dot: 'bg-violet-500',
    border: 'border-l-violet-500',
  },
  'Kegiatan Islam & PHBI': {
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    chip: 'bg-teal-100 text-teal-900',
    dot: 'bg-teal-500',
    border: 'border-l-teal-500',
  },
  'Outing & Ekskul': {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    chip: 'bg-amber-100 text-amber-900',
    dot: 'bg-amber-500',
    border: 'border-l-amber-500',
  },
  'Rapat & Parenting': {
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    chip: 'bg-indigo-100 text-indigo-900',
    dot: 'bg-indigo-500',
    border: 'border-l-indigo-500',
  },
};

function parseIsoDateParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map((n) => Number(n));
  if (!y || !m || !d) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }
  return { year: y, month: m, day: d };
}

function toIsoDate(year: number, month1Based: number, day: number): string {
  const m = String(month1Based).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  const sMs = Date.UTC(s.year, s.month - 1, s.day);
  const eMs = Date.UTC(e.year, e.month - 1, e.day);
  return Math.max(1, Math.round((eMs - sMs) / 86_400_000) + 1);
}

function diffDaysFromToday(todayIso: string, targetIso: string): number {
  const t = parseIsoDateParts(todayIso);
  const g = parseIsoDateParts(targetIso);
  const tMs = Date.UTC(t.year, t.month - 1, t.day);
  const gMs = Date.UTC(g.year, g.month - 1, g.day);
  return Math.round((gMs - tMs) / 86_400_000);
}

function formatDateRangeID(startIso: string, endIso: string): string {
  if (!endIso || startIso === endIso) {
    return formatDateDMY(startIso);
  }
  return `${formatDateDMY(startIso)} – ${formatDateDMY(endIso)}`;
}

function addOneDayIso(iso: string): string {
  const p = parseIsoDateParts(iso);
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function escapeIcsText(val: string): string {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function downloadEventsAsIcs(
  events: AcademicCalendarEvent[],
  fileName: string,
  calendarTitle = 'Kalender Akademik Portal Pendidikan Cendekia Nusantara'
): void {
  if (events.length === 0) return;
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Portal Pendidikan Cendekia Nusantara//Kalender Akademik//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarTitle)}`,
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  for (const ev of events) {
    const dtStart = ev.startDate.replace(/-/g, '');
    const dtEndExclusive = addOneDayIso(ev.endDate || ev.startDate).replace(/-/g, '');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@cendekianusantara.sch.id`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEndExclusive}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    const descParts = [
      ev.description,
      `Kategori: ${ev.category}`,
      `Tahun Ajaran: ${ev.academicYear} (Semester ${ev.semester})`,
      `Peserta: ${ev.target}`,
    ].filter(Boolean);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AcademicCalendarPanel: React.FC<AcademicCalendarPanelProps> = ({
  canManage = false,
  viewerRole = 'admin',
  viewerClassGroups = [],
  unitFilter = 'ALL',
  openAddTrigger = 0,
  initialAddDate,
  onBackHome,
}) => {
  const {
    academicCalendar,
    addAcademicEvent,
    updateAcademicEvent,
    deleteAcademicEvent,
    syncAcademicHolidayToAttendance,
    pushToast,
  } = useSchool();
  const unitTheme = getUnitTheme(unitFilter);

  const todayIso = getLocalTodayISO();
  const todayParts = parseIsoDateParts(todayIso);

  const [viewYear, setViewYear] = useState<number>(todayParts.year);
  const [viewMonth, setViewMonth] = useState<number>(todayParts.month); // 1..12
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'kalender' | 'daftar'>('kalender');

  const [yearFilter, setYearFilter] = useState<string>('Semua');
  const [semesterFilter, setSemesterFilter] = useState<'Semua' | 'Ganjil' | 'Genap'>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | AcademicCalendarCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicCalendarEvent | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formUnit, setFormUnit] = useState<UnitFilterMode>(unitFilter);
  const [formCategory, setFormCategory] =
    useState<AcademicCalendarCategory>('Kegiatan Belajar');
  const [formStartDate, setFormStartDate] = useState(todayIso);
  const [formEndDate, setFormEndDate] = useState(todayIso);
  const [formAcademicYear, setFormAcademicYear] = useState('2026/2027');
  const [formSemester, setFormSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [formTarget, setFormTarget] = useState<AcademicCalendarTarget>('Semua Warga Sekolah');
  const [formLocation, setFormLocation] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsHoliday, setFormIsHoliday] = useState(false);
  const [formSyncHolidayAttendance, setFormSyncHolidayAttendance] = useState(true);
  const [formPublishAnnouncement, setFormPublishAnnouncement] = useState(true);
  const [formNotifyUsers, setFormNotifyUsers] = useState(true);

  const unitHeadingLabel =
    unitFilter === 'TPA'
      ? 'Kalender Akademik TPA Cendekia Nusantara'
      : unitFilter === 'RA'
        ? 'Kalender Akademik RA Cendekia Nusantara'
        : 'Kalender Akademik Portal Pendidikan Cendekia Nusantara';

  const modalTargetOptions = useMemo<AcademicCalendarTarget[]>(() => {
    if (formUnit === 'RA') {
      return [...BASE_TARGETS, ...RA_CLASS_GROUPS];
    }
    if (formUnit === 'TPA') {
      return [...BASE_TARGETS, ...TPA_SESSION_TARGETS, ...TPA_HALAQAH_GROUPS];
    }
    return [
      ...BASE_TARGETS,
      ...RA_CLASS_GROUPS,
      ...TPA_SESSION_TARGETS,
      ...TPA_HALAQAH_GROUPS,
    ];
  }, [formUnit]);

  useEffect(() => {
    if (!modalOpen) {
      setFormUnit(unitFilter);
    }
  }, [unitFilter, modalOpen]);

  useEffect(() => {
    if (!modalTargetOptions.includes(formTarget)) {
      setFormTarget('Semua Warga Sekolah');
    }
  }, [modalTargetOptions, formTarget]);

  const lastHandledAddTriggerRef = useRef<number>(0);
  useEffect(() => {
    if (
      canManage &&
      openAddTrigger > 0 &&
      openAddTrigger !== lastHandledAddTriggerRef.current
    ) {
      lastHandledAddTriggerRef.current = openAddTrigger;
      openCreateModal(initialAddDate || todayIso);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddTrigger, initialAddDate, canManage]);

  const availableAcademicYears = useMemo(() => {
    const set = new Set<string>(['2026/2027', '2027/2028']);
    for (const ev of academicCalendar) {
      if (ev.academicYear && ev.academicYear !== '2025/2026') {
        set.add(ev.academicYear);
      }
    }
    return Array.from(set).sort().reverse();
  }, [academicCalendar]);

  const combinedCalendarEvents = useMemo(
    () => mergeWithNationalHolidays(academicCalendar),
    [academicCalendar]
  );

  const monthNationalHolidays = useMemo(
    () => getNationalHolidaysForMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Filter visibility by viewer role, active unit, and class/halaqoh scope
  const roleVisibleEvents = useMemo(() => {
    return combinedCalendarEvents.filter((ev) =>
      matchesCalendarEventScope(ev, {
        role: canManage ? 'admin' : viewerRole,
        unit: unitFilter,
        classGroups: viewerClassGroups,
      })
    );
  }, [combinedCalendarEvents, canManage, viewerRole, viewerClassGroups, unitFilter]);

  const calendarContentRef = useRef<HTMLDivElement | null>(null);

  const scrollToCalendarContent = () => {
    window.requestAnimationFrame(() => {
      calendarContentRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const baseFilteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roleVisibleEvents
      .filter((ev) => {
        if (yearFilter !== 'Semua' && ev.academicYear !== yearFilter) return false;
        if (semesterFilter !== 'Semua' && ev.semester !== semesterFilter) return false;
        if (q) {
          const hay = `${ev.title} ${ev.description} ${ev.location || ''} ${ev.category} ${ev.target}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [roleVisibleEvents, yearFilter, semesterFilter, searchQuery]);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'Semua') return baseFilteredEvents;
    if (categoryFilter === 'Libur & Tanggal Merah') {
      return baseFilteredEvents.filter(
        (ev) => ev.category === 'Libur & Tanggal Merah' || ev.isHoliday
      );
    }
    return baseFilteredEvents.filter((ev) => ev.category === categoryFilter);
  }, [baseFilteredEvents, categoryFilter]);

  // Build calendar cells for current viewMonth (Monday-first grid)
  const calendarCells = useMemo(() => {
    const firstDayDate = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    // JS getUTCDay(): 0=Sun, 1=Mon...6=Sat -> Convert to Mon=0..Sun=6
    const startWeekdayOffset = (firstDayDate.getUTCDay() + 6) % 7;

    const cells: {
      iso: string;
      day: number;
      inCurrentMonth: boolean;
      isSunday: boolean;
      events: AcademicCalendarEvent[];
      hijri: HijriDateParts | null;
    }[] = [];

    // Leading days from previous month
    const prevMonthLastDate = new Date(Date.UTC(viewYear, viewMonth - 1, 0));
    const prevYear = prevMonthLastDate.getUTCFullYear();
    const prevMonth = prevMonthLastDate.getUTCMonth() + 1;
    const prevDaysCount = prevMonthLastDate.getUTCDate();

    for (let i = startWeekdayOffset - 1; i >= 0; i -= 1) {
      const d = prevDaysCount - i;
      const iso = toIsoDate(prevYear, prevMonth, d);
      const dayEvents = filteredEvents.filter((ev) => iso >= ev.startDate && iso <= ev.endDate);
      cells.push({
        iso,
        day: d,
        inCurrentMonth: false,
        isSunday: (cells.length % 7) === 6,
        events: dayEvents,
        hijri: getHijriDateParts(iso),
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = toIsoDate(viewYear, viewMonth, d);
      const dayEvents = filteredEvents.filter((ev) => iso >= ev.startDate && iso <= ev.endDate);
      cells.push({
        iso,
        day: d,
        inCurrentMonth: true,
        isSunday: (cells.length % 7) === 6,
        events: dayEvents,
        hijri: getHijriDateParts(iso),
      });
    }

    // Trailing days to complete the last week row (35 or 42 cells)
    const nextMonthDate = new Date(Date.UTC(viewYear, viewMonth, 1));
    const nextYear = nextMonthDate.getUTCFullYear();
    const nextMonth = nextMonthDate.getUTCMonth() + 1;
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const iso = toIsoDate(nextYear, nextMonth, nextDay);
      const dayEvents = filteredEvents.filter((ev) => iso >= ev.startDate && iso <= ev.endDate);
      cells.push({
        iso,
        day: nextDay,
        inCurrentMonth: false,
        isSunday: (cells.length % 7) === 6,
        events: dayEvents,
        hijri: getHijriDateParts(iso),
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth, filteredEvents]);

  const hijriMonthRange = useMemo(
    () => formatHijriMonthRangeID(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const todayHijriLabel = useMemo(() => formatHijriDateID(todayIso), [todayIso]);

  const monthStartIso = toIsoDate(viewYear, viewMonth, 1);
  const monthDaysCount = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const monthEndIso = toIsoDate(viewYear, viewMonth, monthDaysCount);

  const monthEvents = useMemo(() => {
    return filteredEvents.filter(
      (ev) => ev.endDate >= monthStartIso && ev.startDate <= monthEndIso
    );
  }, [filteredEvents, monthStartIso, monthEndIso]);

  const displayedSideEvents = useMemo(() => {
    if (selectedDateIso) {
      return filteredEvents.filter(
        (ev) => selectedDateIso >= ev.startDate && selectedDateIso <= ev.endDate
      );
    }
    return monthEvents;
  }, [selectedDateIso, filteredEvents, monthEvents]);

  const upcomingEvent = useMemo(() => {
    return (
      filteredEvents.find((ev) => ev.endDate >= todayIso) ||
      baseFilteredEvents.find((ev) => ev.endDate >= todayIso) ||
      null
    );
  }, [filteredEvents, baseFilteredEvents, todayIso]);

  const holidayCount = useMemo(
    () =>
      baseFilteredEvents.filter(
        (ev) => ev.isHoliday || ev.category === 'Libur & Tanggal Merah'
      ).length,
    [baseFilteredEvents]
  );

  const handleKpiAllAgenda = () => {
    setCategoryFilter('Semua');
    setSearchQuery('');
    setSelectedDateIso(null);
    setViewMode('daftar');
    scrollToCalendarContent();
  };

  const handleKpiCurrentMonth = () => {
    setCategoryFilter('Semua');
    setSelectedDateIso(null);
    setViewMode('kalender');
    scrollToCalendarContent();
  };

  const handleKpiHolidays = () => {
    if (categoryFilter === 'Libur & Tanggal Merah') {
      setCategoryFilter('Semua');
    } else {
      setCategoryFilter('Libur & Tanggal Merah');
      setSelectedDateIso(null);
      setViewMode('daftar');
    }
    scrollToCalendarContent();
  };

  const handleKpiUpcoming = () => {
    if (upcomingEvent) {
      if (
        categoryFilter !== 'Semua' &&
        upcomingEvent.category !== categoryFilter &&
        !(categoryFilter === 'Libur & Tanggal Merah' && upcomingEvent.isHoliday)
      ) {
        setCategoryFilter('Semua');
      }
      const startParts = parseIsoDateParts(upcomingEvent.startDate);
      setViewYear(startParts.year);
      setViewMonth(startParts.month);
      setSelectedDateIso(upcomingEvent.startDate);
      setViewMode('kalender');
      scrollToCalendarContent();
      return;
    }
    goToday();
    setViewMode('kalender');
    if (canManage) {
      openCreateModal(todayIso);
    } else {
      scrollToCalendarContent();
    }
  };

  const handleCardKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    action: () => void
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };

  // Grouped by Year-Month for full timeline view
  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, { label: string; events: AcademicCalendarEvent[] }>();
    for (const ev of filteredEvents) {
      const p = parseIsoDateParts(ev.startDate);
      const key = `${p.year}-${String(p.month).padStart(2, '0')}`;
      const label = `${MONTH_NAMES_ID[p.month - 1]} ${p.year}`;
      if (!groups.has(key)) {
        groups.set(key, { label, events: [] });
      }
      groups.get(key)!.events.push(ev);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredEvents]);

  const goPrevMonth = () => {
    setSelectedDateIso(null);
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedDateIso(null);
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setSelectedDateIso(todayIso);
  };

  const openCreateModal = (prefillDate?: string) => {
    const dateToUse = prefillDate || selectedDateIso || todayIso;
    const dp = parseIsoDateParts(dateToUse);
    setEditingEvent(null);
    setFormTitle('');
    setFormUnit(unitFilter);
    setFormCategory('Kegiatan Belajar');
    setFormStartDate(dateToUse);
    setFormEndDate(dateToUse);
    setFormAcademicYear(yearFilter !== 'Semua' ? yearFilter : '2026/2027');
    setFormSemester(dp.month >= 7 ? 'Ganjil' : 'Genap');
    setFormTarget('Semua Warga Sekolah');
    setFormLocation('');
    setFormDescription('');
    setFormIsHoliday(false);
    setFormSyncHolidayAttendance(true);
    setFormPublishAnnouncement(true);
    setFormNotifyUsers(true);
    setModalOpen(true);
  };

  const openEditModal = (ev: AcademicCalendarEvent) => {
    setEditingEvent(ev);
    setFormTitle(ev.title);
    setFormUnit(ev.unit || 'ALL');
    setFormCategory(ev.category);
    setFormStartDate(ev.startDate);
    setFormEndDate(ev.endDate);
    setFormAcademicYear(ev.academicYear);
    setFormSemester(ev.semester);
    setFormTarget(ev.target);
    setFormLocation(ev.location || '');
    setFormDescription(ev.description);
    setFormIsHoliday(isHolidayCalendarEvent(ev));
    setFormSyncHolidayAttendance(true);
    setFormPublishAnnouncement(false);
    setFormNotifyUsers(false);
    setModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formStartDate) return;
    const effectiveEnd = formEndDate && formEndDate >= formStartDate ? formEndDate : formStartDate;

    if (editingEvent) {
      updateAcademicEvent(editingEvent.id, {
        title: formTitle.trim(),
        unit: formUnit,
        description: formDescription.trim(),
        startDate: formStartDate,
        endDate: effectiveEnd,
        category: formCategory,
        academicYear: formAcademicYear,
        semester: formSemester,
        target: formTarget,
        location: formLocation.trim() || undefined,
        isHoliday: formIsHoliday || formCategory === 'Libur & Tanggal Merah',
      });
    } else {
      addAcademicEvent(
        {
          title: formTitle.trim(),
          unit: formUnit,
          description: formDescription.trim(),
          startDate: formStartDate,
          endDate: effectiveEnd,
          category: formCategory,
          academicYear: formAcademicYear,
          semester: formSemester,
          target: formTarget,
          location: formLocation.trim() || undefined,
          isHoliday: formIsHoliday || formCategory === 'Libur & Tanggal Merah',
        },
        {
          notifyUsers: formNotifyUsers,
          publishToAnnouncements: formPublishAnnouncement,
          syncHolidayToAttendance: formSyncHolidayAttendance,
        }
      );
      const startParts = parseIsoDateParts(formStartDate);
      setViewYear(startParts.year);
      setViewMonth(startParts.month);
      setSelectedDateIso(formStartDate);
    }
    setModalOpen(false);
  };

  const handleExportAllIcs = () => {
    if (filteredEvents.length === 0) {
      pushToast('Tidak Ada Agenda', 'Belum ada agenda pada filter yang dipilih untuk diekspor.', 'amber');
      return;
    }
    const slug = yearFilter === 'Semua' ? 'semua-tahun' : yearFilter.replace(/\//g, '-');
    downloadEventsAsIcs(
      filteredEvents,
      `kalender-akademik-cendekia-nusantara-${slug}.ics`,
      unitHeadingLabel
    );
    pushToast(
      'File Kalender (.ics) Diunduh',
      `${filteredEvents.length} agenda siap diimpor ke Google Calendar atau Apple Calendar.`,
      'teal'
    );
  };

  const handleExportPdf = () => {
    if (filteredEvents.length === 0) {
      pushToast(
        'Tidak Ada Agenda',
        'Belum ada agenda pada filter yang dipilih untuk diunduh sebagai PDF.',
        'amber'
      );
      return;
    }
    const slug = yearFilter === 'Semua' ? 'Semua_Tahun' : yearFilter.replace(/[^a-zA-Z0-9]+/g, '_');
    const sorted = [...filteredEvents].sort((a, b) => a.startDate.localeCompare(b.startDate));
    const holidayCount = sorted.filter((ev) => isHolidayCalendarEvent(ev)).length;
    const filename = downloadTableReportPdf({
      title: unitHeadingLabel,
      subtitle: `Tahun Ajaran: ${yearFilter === 'Semua' ? 'Semua T.A.' : yearFilter} | Semester: ${semesterFilter} | Kategori: ${categoryFilter}`,
      columns: [
        { header: 'No', width: 24 },
        { header: 'Tanggal', width: 94 },
        { header: 'Agenda / Kegiatan', width: 155 },
        { header: 'Kategori', width: 92 },
        { header: 'Sasaran', width: 82 },
        { header: 'Unit / T.A', width: 76 },
      ],
      rows: sorted.map((ev, idx) => [
        idx + 1,
        formatDateRangeID(ev.startDate, ev.endDate),
        ev.location ? `${ev.title} (${ev.location})` : ev.title,
        ev.category,
        ev.target,
        `${getCalendarUnitBadgeMeta(ev.unit).label} · ${ev.academicYear}`,
      ]),
      summaryLabel: 'TOTAL AGENDA KALENDER AKADEMIK',
      summaryValue: `${sorted.length} Agenda (${holidayCount} Hari Libur)`,
      filename: `Kalender_Akademik_Cendekia_Nusantara_${slug}.pdf`,
    });
    pushToast(
      'PDF Kalender Akademik Diunduh',
      `${filename} (${sorted.length} agenda)`,
      'sky'
    );
  };

  const renderUpcomingCountdown = (ev: AcademicCalendarEvent): string => {
    if (todayIso >= ev.startDate && todayIso <= ev.endDate) return 'Berlangsung Hari Ini';
    const diff = diffDaysFromToday(todayIso, ev.startDate);
    if (diff === 1) return 'Besok';
    if (diff > 1) return `${diff} hari lagi`;
    return formatDateRangeID(ev.startDate, ev.endDate);
  };

  const renderEventCard = (ev: AcademicCalendarEvent) => {
    const style = CATEGORY_STYLES[ev.category] || CATEGORY_STYLES['Kegiatan Belajar'];
    const durationDays = diffDaysInclusive(ev.startDate, ev.endDate);
    const startParts = parseIsoDateParts(ev.startDate);
    const isOngoing = todayIso >= ev.startDate && todayIso <= ev.endDate;
    const isHoliday = isHolidayCalendarEvent(ev);
    const hijriStart = formatHijriDateID(ev.startDate);
    const unitMeta = getCalendarUnitBadgeMeta(ev.unit);

    return (
      <div
        key={ev.id}
        className="rounded-2xl bg-white border border-[#E6E1D6] hover:border-[#C59B27]/60 hover:shadow-sm transition-all overflow-hidden"
      >
        {/* Main Content Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-start gap-3.5">
            {/* Color-Keyed Compact Calendar Tile */}
            <div
              className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 ${style.badge}`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider leading-none opacity-85">
                {SHORT_MONTH_NAMES_ID[startParts.month - 1]}
              </span>
              <span className="text-lg font-bold font-mono-num tabular-nums leading-tight mt-0.5">
                {startParts.day}
              </span>
            </div>

            {/* Title & Clean Unboxed Metadata */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5A655E]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A2E23]">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                  <span>{ev.category}</span>
                </span>
                <span className="text-[#D4CEC2] select-none" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold leading-tight ${unitMeta.className}`}
                >
                  {unitMeta.label}
                </span>
                <span className="text-[#D4CEC2] select-none" aria-hidden="true">
                  ·
                </span>
                <span className="tabular-nums">
                  Smt {ev.semester} {ev.academicYear}
                </span>
                {isNationalHolidayEventId(ev.id) ? (
                  <>
                    <span className="text-[#D4CEC2] select-none" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-bold ${
                        ev.createdBy === 'Cuti Bersama' ? 'text-[#8A6A16]' : 'text-rose-600'
                      }`}
                    >
                      {ev.createdBy === 'Cuti Bersama' ? 'Cuti Bersama RI' : 'Libur Nasional RI'}
                    </span>
                  </>
                ) : isHoliday ? (
                  <>
                    <span className="text-[#D4CEC2] select-none" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-rose-600">Hari Libur</span>
                  </>
                ) : null}
                {isOngoing && (
                  <>
                    <span className="text-[#D4CEC2] select-none" aria-hidden="true">
                      ·
                    </span>
                    <span className={`font-bold ${unitTheme.accentText}`}>Berlangsung Hari Ini</span>
                  </>
                )}
              </div>

              <h4 className="text-sm font-bold text-[#1A2E23] leading-snug mt-1 break-words">
                {ev.title}
              </h4>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5A655E] mt-1.5">
                <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                  <Clock className={`w-3.5 h-3.5 shrink-0 ${unitTheme.accentText}`} />
                  <span>
                    {formatDateRangeID(ev.startDate, ev.endDate)}
                    {durationDays > 1 ? ` (${durationDays} hari)` : ''}
                  </span>
                </span>
                {hijriStart && (
                  <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${unitTheme.accentText}`}>
                    <Moon className="w-3 h-3 text-[#C59B27] shrink-0" />
                    <span>{hijriStart}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{ev.target}</span>
                </span>
                {ev.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span>{ev.location}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {ev.description && (
            <p className="text-xs text-slate-600 leading-relaxed pt-2.5 border-t border-slate-100">
              {ev.description}
            </p>
          )}
        </div>

        {/* Dedicated Footer Action Bar */}
        <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {canManage && isHoliday && (
              <button
                type="button"
                onClick={() => syncAcademicHolidayToAttendance(ev.id)}
                title="Terapkan hari libur ini ke Absensi Harian santri/murid"
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span>Sinkron Absensi</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => {
                downloadEventsAsIcs(
                  [ev],
                  `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.ics`,
                  unitHeadingLabel
                );
                pushToast('Disimpan ke Kalender (.ics)', ev.title, 'sky');
              }}
              title="Simpan ke Google / Apple Calendar (.ics)"
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 text-slate-600 hover:text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Simpan .ics</span>
            </button>

            {canManage && !isNationalHolidayEventId(ev.id) && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(ev)}
                  title="Edit agenda"
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 text-slate-600 hover:text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Edit</span>
                </button>
                {confirmDeleteId === ev.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deleteAcademicEvent(ev.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold whitespace-nowrap transition-colors"
                    >
                      Ya, Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-semibold whitespace-nowrap transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(ev.id)}
                    title="Hapus agenda"
                    aria-label="Hapus agenda"
                    className="min-h-[32px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const isTpaUnit = unitFilter === 'TPA';
  const mobileHeroBg = isTpaUnit
    ? 'bg-gradient-to-br from-[#0B4F4A] via-[#0F766E] to-[#115E59]'
    : 'bg-gradient-to-br from-[#0C2142] via-[#112D57] to-[#1B3B6F]';
  const mobileAccentText = isTpaUnit ? 'text-[#0F766E]' : 'text-[#112D57]';
  const mobileAccentBg = isTpaUnit ? 'bg-[#0F766E]' : 'bg-[#112D57]';
  const shortCategoryLabels: Record<'Semua' | AcademicCalendarCategory, string> = {
    Semua: 'Semua',
    'Kegiatan Belajar': 'Belajar',
    'Libur & Tanggal Merah': 'Libur',
    'Ujian & Rapor': 'Ujian',
    'Kegiatan Islam & PHBI': 'Islam',
    'Outing & Ekskul': 'Outing',
    'Rapat & Parenting': 'Rapat',
  };

  const renderMobileEventRow = (ev: AcademicCalendarEvent) => {
    const isHoliday = isHolidayCalendarEvent(ev);
    const isNational = isNationalHolidayEventId(ev.id);
    const style = CATEGORY_STYLES[ev.category];
    const sp = parseIsoDateParts(ev.startDate);
    return (
      <div
        key={ev.id}
        className="rounded-2xl bg-white border border-[#E6E1D6] p-3 flex items-center gap-3 shadow-2xs"
      >
        <div
          className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 border ${
            isHoliday
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : isTpaUnit
                ? 'bg-emerald-50 text-[#0F766E] border-emerald-200'
                : 'bg-[#EEF3FA] text-[#112D57] border-[#D4E0F2]'
          }`}
        >
          <span className="text-sm font-bold leading-none tabular-nums">
            {String(sp.day).padStart(2, '0')}
          </span>
          <span className="text-[9px] font-bold uppercase mt-0.5 leading-none">
            {SHORT_MONTH_NAMES_ID[sp.month - 1]}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[#112D57] leading-snug line-clamp-1">
            {ev.title}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${style.badge}`}
            >
              {shortCategoryLabels[ev.category]}
            </span>
            <span className="text-[10px] text-slate-500 truncate">
              {formatDateRangeID(ev.startDate, ev.endDate)}
            </span>
          </div>
          {ev.location && (
            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{ev.location}</span>
            </div>
          )}
        </div>

        {canManage && !isNational && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openEditModal(ev)}
              aria-label="Edit agenda"
              className="w-8 h-8 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center border border-slate-200"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteAcademicEvent(ev.id)}
              aria-label="Hapus agenda"
              className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* MODERN M-BANKING MOBILE VIEW */}
      <div className="md:hidden -mx-4 -mt-5 pb-4 bg-[#F9F7F2] min-h-[calc(100vh-5rem)]">
        {/* Curved Mini-Hero */}
        <div className={`relative z-0 ${mobileHeroBg} bg-islamic-pattern-dark text-white rounded-b-[28px] px-4 pt-safe pb-12 overflow-hidden`}>
          <div className="flex items-center justify-between gap-2 pt-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  aria-label="Kembali ke beranda"
                  className="w-9 h-9 rounded-full bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="font-serif-brand text-lg font-bold text-white leading-tight truncate">
                  Kalender
                </h2>
                <p className="text-[11px] text-[#F5E7B8] truncate">
                  {hijriMonthRange}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                aria-label="Unduh PDF Kalender"
                className="w-9 h-9 rounded-full bg-white/15 border border-white/25 text-white flex items-center justify-center active:scale-95 transition-transform"
              >
                <FileDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleExportAllIcs}
                aria-label="Simpan ke Kalender HP"
                className="w-9 h-9 rounded-full bg-white/15 border border-white/25 text-white flex items-center justify-center active:scale-95 transition-transform"
              >
                <Download className="w-4 h-4" />
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  aria-label="Tambah agenda"
                  className="w-9 h-9 rounded-full bg-[#D96B27] text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Overlapping KPI Strip */}
        <div className="relative z-10 px-4 -mt-7">
          <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3 shadow-[0_10px_24px_-12px_rgba(17,45,87,0.22)] grid grid-cols-3 divide-x divide-slate-100 text-center">
            <button
              type="button"
              onClick={handleKpiCurrentMonth}
              className="px-2"
            >
              <div className={`text-base font-bold tabular-nums leading-none ${mobileAccentText}`}>
                {monthEvents.length}
              </div>
              <div className="text-[10px] font-medium text-slate-500 mt-1">
                Bulan Ini
              </div>
            </button>
            <button
              type="button"
              onClick={handleKpiHolidays}
              className="px-2"
            >
              <div className="text-base font-bold tabular-nums leading-none text-rose-600">
                {holidayCount}
              </div>
              <div className="text-[10px] font-medium text-slate-500 mt-1">
                Libur
              </div>
            </button>
            <button
              type="button"
              onClick={handleKpiAllAgenda}
              className="px-2"
            >
              <div className="text-base font-bold tabular-nums leading-none text-[#D96B27]">
                {baseFilteredEvents.length}
              </div>
              <div className="text-[10px] font-medium text-slate-500 mt-1">
                Semua
              </div>
            </button>
          </div>
        </div>

        <div className="px-4 mt-4 space-y-3.5">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFECE3]">
            <button
              type="button"
              onClick={() => setViewMode('kalender')}
              className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                viewMode === 'kalender'
                  ? 'bg-white text-[#112D57] shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Kalender</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daftar')}
              className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                viewMode === 'daftar'
                  ? 'bg-white text-[#112D57] shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Daftar</span>
            </button>
          </div>

          {/* Horizontal Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-4 px-4">
            {(['Semua', ...CATEGORY_LIST] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? `${mobileAccentBg} text-white border-transparent`
                      : 'bg-white text-slate-600 border-[#E6E1D6]'
                  }`}
                >
                  {shortCategoryLabels[cat]}
                </button>
              );
            })}
          </div>

          {viewMode === 'kalender' ? (
            <>
              {/* Compact Month Calendar Card */}
              <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={goPrevMonth}
                    aria-label="Bulan sebelumnya"
                    className="w-8 h-8 rounded-xl bg-[#F9F7F2] text-[#112D57] flex items-center justify-center active:scale-95 transition-transform"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-center min-w-0">
                    <div className="text-sm font-bold text-[#112D57] leading-tight">
                      {MONTH_NAMES_ID[viewMonth - 1]} {viewYear}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goToday}
                      className={`h-8 px-2.5 rounded-xl text-[10px] font-bold border ${
                        isTpaUnit
                          ? 'bg-emerald-50 text-[#0F766E] border-emerald-200'
                          : 'bg-[#EEF3FA] text-[#112D57] border-[#D4E0F2]'
                      }`}
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={goNextMonth}
                      aria-label="Bulan berikutnya"
                      className="w-8 h-8 rounded-xl bg-[#F9F7F2] text-[#112D57] flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 mb-1.5 text-center">
                  {WEEKDAY_HEADERS.map((wd, idx) => (
                    <div
                      key={wd}
                      className={`text-[10px] font-bold ${
                        idx === 6 ? 'text-rose-500' : 'text-slate-400'
                      }`}
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                {/* Calendar Cells */}
                <div className="grid grid-cols-7 gap-y-1">
                  {calendarCells.map((cell) => {
                    const isToday = cell.iso === todayIso;
                    const isSelected = cell.iso === selectedDateIso;
                    const hasHoliday = cell.events.some((ev) => isHolidayCalendarEvent(ev));
                    const isRedDay = cell.isSunday || hasHoliday;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() =>
                          setSelectedDateIso((prev) => (prev === cell.iso ? null : cell.iso))
                        }
                        className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                          isSelected
                            ? `${mobileAccentBg} text-white shadow-xs`
                            : isToday
                              ? isTpaUnit
                                ? 'bg-emerald-50 text-[#0F766E] ring-1 ring-emerald-300'
                                : 'bg-[#EEF3FA] text-[#112D57] ring-1 ring-sky-300'
                              : !cell.inCurrentMonth
                                ? 'text-slate-300'
                                : isRedDay
                                  ? 'text-rose-600'
                                  : 'text-slate-700'
                        }`}
                      >
                        <span className="text-xs font-bold leading-none tabular-nums">
                          {cell.day}
                        </span>
                        <div className="flex items-center justify-center gap-0.5 h-1.5">
                          {cell.events.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected
                                  ? 'bg-[#F5E7B8]'
                                  : CATEGORY_STYLES[ev.category].dot
                              }`}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Date or Current Month Agenda List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="text-xs font-bold text-[#112D57] truncate">
                    {selectedDateIso
                      ? formatDateDMY(selectedDateIso)
                      : `Agenda ${MONTH_NAMES_ID[viewMonth - 1]}`}
                  </div>
                  {selectedDateIso ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDateIso(null)}
                      className={`text-[11px] font-semibold ${
                        isTpaUnit ? 'text-[#0F766E]' : 'text-sky-700'
                      }`}
                    >
                      Lihat sebulan
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {displayedSideEvents.length} agenda
                    </span>
                  )}
                </div>

                {displayedSideEvents.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-5 text-center text-xs text-slate-500">
                    Tidak ada agenda pada periode ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {displayedSideEvents.map(renderMobileEventRow)}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {groupedByMonth.length === 0 ? (
                <div className="rounded-2xl bg-white border border-dashed border-[#DFD8C8] p-6 text-center text-xs text-slate-500">
                  Belum ada agenda sesuai filter.
                </div>
              ) : (
                groupedByMonth.map(([monthKey, group]) => (
                  <div key={monthKey} className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-xs font-bold text-[#112D57]">
                        {group.label}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 tabular-nums">
                        {group.events.length} agenda
                      </span>
                    </div>
                    <div className="space-y-2">
                      {group.events.map(renderMobileEventRow)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP / TABLET VIEW (UNCHANGED) */}
      <div className="hidden md:block space-y-5">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#1A2E23] font-serif-display">
            {unitHeadingLabel}
          </h2>
          <p className="text-xs sm:text-sm text-[#5A655E] mt-0.5">
            {canManage
              ? 'Terintegrasi dengan Absensi Harian, Papan Pengumuman, Notifikasi & seluruh portal Unit RA dan TPA.'
              : 'Terintegrasi otomatis dengan jadwal KBM, hari libur absensi, pengumuman & agenda resmi sekolah.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#ECC1A1] bg-[#FDF3EC] hover:bg-[#FAE4D4] text-[#B85316] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <FileDown className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportAllIcs}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              unitFilter === 'RA'
                ? 'border-[#C9D8EE] bg-[#EEF3FA] hover:bg-[#DFE9F7] text-[#1B3B6F]'
                : unitFilter === 'TPA'
                  ? 'border-[#B5E0DC] bg-[#EAF7F6] hover:bg-[#D5EFED] text-[#0F766E]'
                  : 'border-[#DFD2AE] bg-[#F4EFE0] hover:bg-[#EAE1C9] text-[#0B5E58]'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Ekspor (.ics)</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-[#D96B27]/20 transition-colors"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Tambah Agenda</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Strip (Interaktif) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={viewMode === 'daftar' && categoryFilter === 'Semua' && !searchQuery}
          onClick={handleKpiAllAgenda}
          onKeyDown={(e) => handleCardKeyDown(e, handleKpiAllAgenda)}
          className={`rounded-2xl border p-4 min-w-0 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40 ${
            viewMode === 'daftar' && categoryFilter === 'Semua' && !searchQuery
              ? 'bg-[#F9F7F2] border-[#C59B27] ring-2 ring-[#C59B27]/20 shadow-xs'
              : 'bg-white border-[#E6E1D6] hover:border-[#C59B27]/60'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="text-[11px] font-semibold text-[#5A655E] truncate">
              Total Agenda Terjadwal
            </div>
            <span className="text-[10px] font-semibold text-[#5A655E] shrink-0">
              {viewMode === 'daftar' && categoryFilter === 'Semua' && !searchQuery
                ? 'Aktif'
                : 'Semua'}
            </span>
          </div>
          <div className="text-2xl font-bold font-mono-num text-[#1A2E23] mt-1">
            {baseFilteredEvents.length}
          </div>
          <div className="text-[11px] text-[#5A655E]/80 mt-0.5">
            {yearFilter === 'Semua' ? 'Semua Tahun Ajaran' : `T.A ${yearFilter}`}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={
            viewMode === 'kalender' && categoryFilter === 'Semua' && selectedDateIso === null
          }
          onClick={handleKpiCurrentMonth}
          onKeyDown={(e) => handleCardKeyDown(e, handleKpiCurrentMonth)}
          className={`rounded-2xl border p-4 min-w-0 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40 ${
            viewMode === 'kalender' && categoryFilter === 'Semua' && selectedDateIso === null
              ? unitFilter === 'RA'
                ? 'bg-[#EEF3FA]/75 border-[#1B3B6F] ring-2 ring-[#1B3B6F]/15 shadow-xs'
                : unitFilter === 'TPA'
                  ? 'bg-[#EAF7F6]/75 border-[#0F766E] ring-2 ring-[#0F766E]/15 shadow-xs'
                  : 'bg-[#F4EFE0]/75 border-[#0B5E58] ring-2 ring-[#C59B27]/25 shadow-xs'
              : unitFilter === 'RA'
                ? 'bg-white border-[#E6E1D6] hover:border-[#1B3B6F]/50'
                : unitFilter === 'TPA'
                  ? 'bg-white border-[#E6E1D6] hover:border-[#0F766E]/50'
                  : 'bg-white border-[#E6E1D6] hover:border-[#C59B27]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="text-[11px] font-semibold text-[#5A655E] truncate">
              Agenda {MONTH_NAMES_ID[viewMonth - 1]}
            </div>
            <span className={`text-[10px] font-semibold shrink-0 ${unitTheme.accentText}`}>
              {viewMode === 'kalender' && categoryFilter === 'Semua' && selectedDateIso === null
                ? 'Aktif'
                : 'Lihat'}
            </span>
          </div>
          <div className={`text-2xl font-bold font-mono-num mt-1 ${unitTheme.accentText}`}>
            {monthEvents.length}
          </div>
          <div className="text-[11px] text-[#5A655E]/80 mt-0.5">Tahun {viewYear}</div>
          {hijriMonthRange && (
            <div className={`text-[11px] font-semibold mt-1 flex items-start gap-1 max-w-full min-w-0 leading-snug ${unitTheme.accentText}`}>
              <Moon className="w-3 h-3 text-[#C59B27] shrink-0 mt-0.5" />
              <span className="min-w-0 break-words whitespace-normal">{hijriMonthRange}</span>
            </div>
          )}
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={categoryFilter === 'Libur & Tanggal Merah'}
          onClick={handleKpiHolidays}
          onKeyDown={(e) => handleCardKeyDown(e, handleKpiHolidays)}
          className={`rounded-2xl border p-4 min-w-0 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-rose-500 ${
            categoryFilter === 'Libur & Tanggal Merah'
              ? 'bg-rose-50/60 border-rose-400 ring-2 ring-rose-400/20 shadow-xs'
              : 'bg-white border-[#E6E1D6] hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="text-[11px] font-semibold text-[#5A655E] truncate">
              Hari Libur &amp; Cuti
            </div>
            <span className="text-[10px] font-semibold text-rose-600 shrink-0">
              {categoryFilter === 'Libur & Tanggal Merah' ? 'Aktif' : 'Filter'}
            </span>
          </div>
          <div className="text-2xl font-bold font-mono-num text-rose-600 mt-1">{holidayCount}</div>
          <div className="text-[11px] text-[#5A655E]/80 mt-0.5">Tanggal merah / libur semester</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-pressed={Boolean(
            upcomingEvent &&
              viewMode === 'kalender' &&
              selectedDateIso === upcomingEvent.startDate
          )}
          onClick={handleKpiUpcoming}
          onKeyDown={(e) => handleCardKeyDown(e, handleKpiUpcoming)}
          className={`rounded-2xl bg-gradient-to-br border p-4 min-w-0 cursor-pointer select-none transition-all hover:shadow-sm hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#C59B27]/40 ${
            unitFilter === 'RA'
              ? upcomingEvent &&
                viewMode === 'kalender' &&
                selectedDateIso === upcomingEvent.startDate
                ? 'from-[#EEF3FA] via-[#F7F9FD] to-[#FBF6E9]/70 border-[#1B3B6F] ring-2 ring-[#1B3B6F]/20 shadow-xs'
                : 'from-[#EEF3FA] via-[#F7F9FD] to-[#FBF6E9]/70 border-[#C9D8EE] hover:border-[#1B3B6F]/60'
              : unitFilter === 'TPA'
                ? upcomingEvent &&
                  viewMode === 'kalender' &&
                  selectedDateIso === upcomingEvent.startDate
                  ? 'from-[#EAF7F6] via-[#F5FBF8] to-[#FBF6E9]/70 border-[#0F766E] ring-2 ring-[#0F766E]/20 shadow-xs'
                  : 'from-[#EAF7F6] via-[#F5FBF8] to-[#FBF6E9]/70 border-[#B5E0DC] hover:border-[#0F766E]/60'
                : upcomingEvent &&
                  viewMode === 'kalender' &&
                  selectedDateIso === upcomingEvent.startDate
                  ? 'from-[#F4EFE0] via-[#F9F7F2] to-[#ECF4EF]/80 border-[#0B5E58] ring-2 ring-[#C59B27]/25 shadow-xs'
                  : 'from-[#F4EFE0] via-[#F9F7F2] to-[#ECF4EF]/80 border-[#DFD2AE] hover:border-[#C59B27]'
          }`}
        >
          <div className={`flex items-center justify-between gap-1.5 text-[11px] font-semibold ${unitTheme.accentText}`}>
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#C59B27] shrink-0" />
              <span className="truncate">Agenda Terdekat</span>
            </span>
            <span className={`text-[10px] font-semibold shrink-0 ${unitTheme.accentText}`}>
              {upcomingEvent ? 'Buka' : canManage ? '+ Tambah' : 'Hari Ini'}
            </span>
          </div>
          {upcomingEvent ? (
            <>
              <div className="text-xs font-bold text-[#1A2E23] mt-1 line-clamp-1">
                {upcomingEvent.title}
              </div>
              <div className="text-[11px] font-semibold text-[#D96B27] mt-0.5">
                {renderUpcomingCountdown(upcomingEvent)}
              </div>
            </>
          ) : (
            <div className="text-xs text-[#5A655E] mt-1.5">Belum ada agenda mendatang</div>
          )}
          {todayHijriLabel && (
            <div
              className={`mt-1.5 pt-1.5 border-t text-[10px] font-semibold flex items-start gap-1 max-w-full min-w-0 leading-snug ${unitTheme.accentText} ${
                unitFilter === 'RA'
                  ? 'border-[#C9D8EE]/70'
                  : unitFilter === 'TPA'
                    ? 'border-[#B5E0DC]/70'
                    : 'border-[#DFD2AE]/70'
              }`}
            >
              <Moon className="w-3 h-3 text-[#C59B27] shrink-0 mt-0.5" />
              <span className="min-w-0 break-words whitespace-normal">Hari ini: {todayHijriLabel}</span>
            </div>
          )}
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="rounded-2xl bg-white border border-[#E6E1D6] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 text-[#5A655E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kegiatan, lokasi..."
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E6E1D6] text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
            />
          </div>

          <select
            aria-label="Filter Tahun Ajaran"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white text-xs font-medium text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30"
          >
            <option value="Semua">Semua T.A</option>
            {availableAcademicYears.map((yr) => (
              <option key={yr} value={yr}>
                T.A {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Semester"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value as 'Semua' | 'Ganjil' | 'Genap')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white text-xs font-medium text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30"
          >
            <option value="Semua">Semua Semester</option>
            <option value="Ganjil">Semester Ganjil</option>
            <option value="Genap">Semester Genap</option>
          </select>

          <select
            aria-label="Filter Kategori Agenda"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'Semua' | AcademicCalendarCategory)
            }
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white text-xs font-medium text-[#1A2E23] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30"
          >
            <option value="Semua">Semua Kategori</option>
            {CATEGORY_LIST.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#F4F0E6] border border-[#E6E1D6] self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('kalender')}
            className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              viewMode === 'kalender'
                ? unitTheme.activeTabBtn
                : 'text-[#5A655E] hover:text-[#1A2E23]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Kalender Bulanan</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daftar')}
            className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              viewMode === 'daftar'
                ? unitTheme.activeTabBtn
                : 'text-[#5A655E] hover:text-[#1A2E23]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Daftar Tahunan</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: INTERACTIVE MONTHLY CALENDAR + AGENDA SIDEBAR */}
      {viewMode === 'kalender' ? (
        <div ref={calendarContentRef} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Calendar Grid */}
          <section className="xl:col-span-7 rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#E6E1D6]/70 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <CalendarDays className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${unitTheme.accentText}`} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm sm:text-base font-bold text-[#1A2E23] leading-tight">
                    {MONTH_NAMES_ID[viewMonth - 1]} {viewYear}
                  </h3>
                  {hijriMonthRange && (
                    <div className={`text-[11px] font-semibold flex items-start gap-1 mt-0.5 max-w-full min-w-0 leading-snug ${unitTheme.accentText}`}>
                      <Moon className="w-3 h-3 text-[#C59B27] shrink-0 mt-0.5" />
                      <span className="min-w-0 break-words whitespace-normal">
                        {hijriMonthRange}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Bulan sebelumnya"
                  className="w-8 h-8 rounded-lg border border-[#E6E1D6] hover:bg-[#F9F7F2] text-[#5A655E] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                    unitFilter === 'RA'
                      ? 'border-[#C9D8EE] bg-[#EEF3FA] hover:bg-[#DFE9F7] text-[#1B3B6F]'
                      : unitFilter === 'TPA'
                        ? 'border-[#B5E0DC] bg-[#EAF7F6] hover:bg-[#D5EFED] text-[#0F766E]'
                        : 'border-[#DFD2AE] bg-[#F4EFE0] hover:bg-[#EAE1C9] text-[#0B5E58]'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Bulan berikutnya"
                  className="w-8 h-8 rounded-lg border border-[#E6E1D6] hover:bg-[#F9F7F2] text-[#5A655E] flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-[#E6E1D6]/70 bg-[#F9F7F2]">
              {WEEKDAY_HEADERS.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-2 text-center text-[11px] font-bold uppercase tracking-wider ${
                    idx === 6 ? 'text-rose-600' : 'text-[#5A655E]'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-[#EFEBE2]">
              {calendarCells.map((cell) => {
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDateIso;
                const nationalHoliday = getNationalHolidayByDate(cell.iso);
                const hasHoliday =
                  Boolean(nationalHoliday) ||
                  cell.events.some(
                    (ev) => ev.isHoliday || ev.category === 'Libur & Tanggal Merah'
                  );
                const tooltipParts = [
                  formatDateRangeID(cell.iso, cell.iso),
                  cell.hijri ? cell.hijri.formatted : '',
                  nationalHoliday ? `${nationalHoliday.name} (${nationalHoliday.kind})` : '',
                ].filter(Boolean);

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    title={tooltipParts.join(' · ')}
                    onClick={() =>
                      setSelectedDateIso((prev) => (prev === cell.iso ? null : cell.iso))
                    }
                    className={`min-h-[72px] sm:min-h-[90px] p-1.5 text-left flex flex-col justify-between transition-colors relative ${
                      !cell.inCurrentMonth
                        ? 'bg-[#F9F7F2]/60 text-slate-400'
                        : hasHoliday || cell.isSunday
                          ? 'bg-rose-50/45 hover:bg-rose-50/85'
                          : 'bg-white hover:bg-[#F9F7F2]'
                    } ${
                      isSelected
                        ? unitFilter === 'RA'
                          ? 'ring-2 ring-inset ring-[#1B3B6F] bg-[#EEF3FA]/70 z-10'
                          : unitFilter === 'TPA'
                            ? 'ring-2 ring-inset ring-[#0F766E] bg-[#EAF7F6]/70 z-10'
                            : 'ring-2 ring-inset ring-[#0B5E58] bg-[#F4EFE0]/70 z-10'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-mono-num font-bold flex items-center justify-center shrink-0 ${
                          isToday
                            ? unitFilter === 'RA'
                              ? 'bg-[#1B3B6F] text-white shadow-xs'
                              : unitFilter === 'TPA'
                                ? 'bg-[#0F766E] text-white shadow-xs'
                                : 'bg-[#0B5E58] text-white shadow-xs'
                            : !cell.inCurrentMonth
                              ? 'text-slate-400'
                              : hasHoliday || cell.isSunday
                                ? 'text-rose-600'
                                : 'text-[#1A2E23]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="flex flex-col items-end min-w-0">
                        {cell.hijri && (
                          <span
                            className={`text-[9px] sm:text-[10px] font-mono-num leading-tight truncate max-w-full ${
                              cell.hijri.day === 1
                                ? 'px-1 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold'
                                : !cell.inCurrentMonth
                                  ? 'text-slate-400/80 font-medium'
                                  : 'text-emerald-700/85 font-medium'
                            }`}
                          >
                            {cell.hijri.day === 1
                              ? `1 ${cell.hijri.shortMonthName}`
                              : `${cell.hijri.day} H`}
                          </span>
                        )}
                        {cell.events.length > 0 && (
                          <span className="text-[9px] font-mono-num font-bold text-slate-400 sm:hidden">
                            {cell.events.length}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Desktop event pills */}
                    <div className="hidden sm:flex flex-col gap-0.5 mt-1 w-full">
                      {cell.events.slice(0, 2).map((ev) => {
                        const st =
                          CATEGORY_STYLES[ev.category] || CATEGORY_STYLES['Kegiatan Belajar'];
                        return (
                          <div
                            key={ev.id}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${st.chip}`}
                            title={ev.title}
                          >
                            {ev.title}
                          </div>
                        );
                      })}
                      {cell.events.length > 2 && (
                        <div className="text-[9px] font-bold text-slate-500 px-1">
                          +{cell.events.length - 2} lagi
                        </div>
                      )}
                    </div>

                    {/* Mobile color dots */}
                    {cell.events.length > 0 && (
                      <div className="flex sm:hidden items-center gap-0.5 mt-1 flex-wrap">
                        {cell.events.slice(0, 4).map((ev) => {
                          const st =
                            CATEGORY_STYLES[ev.category] || CATEGORY_STYLES['Kegiatan Belajar'];
                          return (
                            <span
                              key={ev.id}
                              className={`w-1.5 h-1.5 rounded-full ${st.dot}`}
                            />
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Daftar Hari Libur Nasional & Cuti Bersama Bulan Ini */}
            {monthNationalHolidays.length > 0 && (
              <div className="px-4 py-3 border-t border-rose-100 bg-rose-50/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider">
                    Libur Nasional &amp; Cuti Bersama {MONTH_NAMES_ID[viewMonth - 1]} {viewYear}
                  </span>
                  <span className="text-[10px] font-semibold text-rose-600 tabular-nums">
                    {monthNationalHolidays.length} hari
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {monthNationalHolidays.map((hol) => {
                    const holParts = parseIsoDateParts(hol.date);
                    const isPicked = selectedDateIso === hol.date;
                    const isCuti = hol.kind === 'Cuti Bersama';
                    return (
                      <button
                        key={hol.id}
                        type="button"
                        onClick={() =>
                          setSelectedDateIso((prev) => (prev === hol.date ? null : hol.date))
                        }
                        className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-2 transition-colors ${
                          isPicked
                            ? 'bg-rose-100/90 border-rose-300 text-rose-950'
                            : 'bg-white/90 border-rose-100 hover:border-rose-200 hover:bg-white text-slate-700'
                        }`}
                      >
                        <span
                          className={`font-mono-num tabular-nums font-bold px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                            isCuti
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {holParts.day} {SHORT_MONTH_NAMES_ID[holParts.month - 1]}
                        </span>
                        <span className="font-medium text-slate-800 truncate">{hol.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Category Legend */}
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {CATEGORY_LIST.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 text-[11px] text-slate-600"
                >
                  <span className={`w-2 h-2 rounded-full ${CATEGORY_STYLES[cat].dot}`} />
                  <span>{cat}</span>
                </span>
              ))}
            </div>
          </section>

          {/* Right Panel: Selected Day or Month Agenda List */}
          <section className="xl:col-span-5 space-y-3">
            <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedDateIso
                    ? `Agenda Tanggal ${formatDateRangeID(selectedDateIso, selectedDateIso)}`
                    : `Daftar Agenda ${MONTH_NAMES_ID[viewMonth - 1]} ${viewYear}`}
                </h3>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <Moon className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>
                      {selectedDateIso
                        ? formatHijriDateID(selectedDateIso)
                        : hijriMonthRange}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">·</span>
                  <span className="text-[11px] text-slate-500">
                    {displayedSideEvents.length} kegiatan ditemukan
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {selectedDateIso && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateIso(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
                  >
                    Semua Bulan Ini
                  </button>
                )}
                {canManage && selectedDateIso && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDateIso)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agenda</span>
                  </button>
                )}
              </div>
            </div>

            {displayedSideEvents.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center space-y-2.5">
                <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">
                  {selectedDateIso
                    ? 'Belum ada agenda pada tanggal ini'
                    : `Belum ada agenda pada bulan ${MONTH_NAMES_ID[viewMonth - 1]} ${viewYear}`}
                </div>
                <p className="text-[11px] text-slate-500">
                  {canManage
                    ? 'Tambahkan jadwal kegiatan, hari libur, atau rapat untuk tanggal ini.'
                    : 'Pilih bulan lain atau buka tampilan Daftar Tahunan untuk melihat seluruh jadwal.'}
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() =>
                      openCreateModal(selectedDateIso || toIsoDate(viewYear, viewMonth, 1))
                    }
                    className="mt-1 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Agenda</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">{displayedSideEvents.map(renderEventCard)}</div>
            )}
          </section>
        </div>
      ) : (
        /* VIEW 2: FULL ANNUAL TIMELINE LIST GROUPED BY MONTH */
        <div ref={calendarContentRef} className="space-y-5">
          {groupedByMonth.length === 0 ? (
            <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center space-y-2">
              <Calendar className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                Tidak ada agenda yang sesuai filter
              </div>
              <p className="text-xs text-slate-500">
                Ubah filter tahun ajaran, semester, kategori, atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            groupedByMonth.map(([monthKey, group]) => (
              <section key={monthKey} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                    <span>{group.label}</span>
                  </h3>
                  <span className="text-xs font-semibold text-slate-500">
                    {group.events.length} agenda
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {group.events.map(renderEventCard)}
                </div>
              </section>
            ))
          )}
        </div>
      )}
      </div>

      {/* MODAL TAMBAH / EDIT AGENDA AKADEMIK */}
      {canManage && modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingEvent ? 'Edit Agenda Kalender Akademik' : 'Tambah Agenda Kalender Akademik'}
                </h3>
                <p className="text-xs text-slate-500">
                  Otomatis tersinkron ke portal Guru, Wali Murid, Bendahara &amp; Pembina.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Kegiatan / Agenda
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Pembagian Rapor Semester Ganjil"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Agenda
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as AcademicCalendarCategory;
                      setFormCategory(nextCat);
                      if (nextCat === 'Libur & Tanggal Merah') {
                        setFormIsHoliday(true);
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {CATEGORY_LIST.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sasaran / Peserta
                  </label>
                  <select
                    value={formTarget}
                    onChange={(e) => setFormTarget(e.target.value as AcademicCalendarTarget)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {modalTargetOptions.map((t) => (
                      <option key={t} value={t}>
                        {formatClassGroupLabel(t)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cakupan Unit Pendidikan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'ALL', label: 'Semua Unit' },
                      { id: 'RA', label: 'Khusus Unit RA' },
                      { id: 'TPA', label: 'Khusus Unit TPA' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormUnit(opt.id)}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                        formUnit === opt.id
                          ? opt.id === 'TPA'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-sky-500 border-sky-500 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFormStartDate(next);
                      if (!formEndDate || formEndDate < next) {
                        setFormEndDate(next);
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    required
                    min={formStartDate}
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tahun Ajaran
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={formAcademicYear}
                    onChange={(e) => setFormAcademicYear(e.target.value)}
                    placeholder="2026/2027"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Semester
                  </label>
                  <select
                    value={formSemester}
                    onChange={(e) => setFormSemester(e.target.value as 'Ganjil' | 'Genap')}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Ganjil">Semester Ganjil</option>
                    <option value="Genap">Semester Genap</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lokasi Kegiatan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="Contoh: Aula RA Cendekia Nusantara"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan / Catatan
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Detail persiapan seragam, jam mulai, atau informasi penting bagi wali & guru..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsHoliday}
                    onChange={(e) => setFormIsHoliday(e.target.checked)}
                    className="w-4 h-4 rounded accent-rose-600"
                  />
                  <span className="text-xs font-semibold text-rose-900">
                    Tandai sebagai Hari Libur Sekolah (Tanggal Merah)
                  </span>
                </label>

                {formIsHoliday && (
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formSyncHolidayAttendance}
                      onChange={(e) => setFormSyncHolidayAttendance(e.target.checked)}
                      className="w-4 h-4 rounded accent-amber-600"
                    />
                    <span className="text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5">
                      <CalendarCheck2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Otomatis tandai Absensi Harian sebagai &ldquo;Libur&rdquo; pada tanggal tersebut</span>
                    </span>
                  </label>
                )}

                {!editingEvent && (
                  <>
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-teal-50/70 border border-teal-200/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPublishAnnouncement}
                        onChange={(e) => setFormPublishAnnouncement(e.target.checked)}
                        className="w-4 h-4 rounded accent-teal-600"
                      />
                      <span className="text-xs font-semibold text-teal-900 inline-flex items-center gap-1.5">
                        <Megaphone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span>Publikasikan juga ke Papan Pengumuman</span>
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-sky-50/70 border border-sky-200/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formNotifyUsers}
                        onChange={(e) => setFormNotifyUsers(e.target.checked)}
                        className="w-4 h-4 rounded accent-sky-600"
                      />
                      <span className="text-xs font-semibold text-sky-900 inline-flex items-center gap-1.5">
                        <BellRing className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span>Kirim Notifikasi Push ke Guru &amp; Wali Murid</span>
                      </span>
                    </label>
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm"
                >
                  {editingEvent ? 'Simpan Perubahan' : 'Simpan Agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
