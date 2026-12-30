import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  FileDown,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import {
  ClassGroup,
  MengajiLevel,
  Student,
  UnitFilterMode,
} from '../../types/school';
import { exportCustomStudentsExcel } from '../../utils/excelExport';
import { formatClassGroupLabel } from '../../utils/formatters';
import { downloadTableReportPdf } from '../../utils/reportPdf';
import {
  RA_CLASS_GROUPS,
  resolveRecordUnit,
  TPA_HALAQAH_GROUPS,
} from '../../utils/unitConfig';

type ExportScopeMode = 'all' | 'class' | 'custom';
type MengajiFilterValue = 'Semua' | MengajiLevel | 'Belum Diatur';

interface StudentExportModalProps {
  open: boolean;
  onClose: () => void;
  preferredFormat: 'pdf' | 'excel';
  students: Student[];
  academicYearOptions: string[];
  activeUnitFilter?: UnitFilterMode;
  currentClassFilter: ClassGroup | 'Semua';
  currentSelectedClasses?: ClassGroup[];
  currentMengajiFilter?: MengajiFilterValue;
  selectedTableStudentIds: string[];
  onExported: (
    format: 'pdf' | 'excel',
    filename: string,
    count: number,
    scopeLabel: string
  ) => void;
}

export const StudentExportModal: React.FC<StudentExportModalProps> = ({
  open,
  onClose,
  preferredFormat,
  students,
  academicYearOptions,
  activeUnitFilter = 'ALL',
  currentClassFilter,
  currentSelectedClasses = [],
  currentMengajiFilter = 'Semua',
  selectedTableStudentIds,
  onExported,
}) => {
  const isTPA = activeUnitFilter === 'TPA';
  const isRA = activeUnitFilter === 'RA';
  const studentNoun = isTPA ? 'Santri' : isRA ? 'Siswa' : 'Murid';
  const groupNoun = isTPA ? 'Halaqah' : isRA ? 'Kelas' : 'Kelas / Halaqah';

  // Dynamically build available classes/halaqah matching the active unit AND actual students
  const availableClasses = useMemo<ClassGroup[]>(() => {
    const base: ClassGroup[] = isTPA
      ? [...TPA_HALAQAH_GROUPS]
      : isRA
        ? [...RA_CLASS_GROUPS]
        : [...RA_CLASS_GROUPS, ...TPA_HALAQAH_GROUPS];
    const seen = new Set<ClassGroup>(base);
    const extras: ClassGroup[] = [];
    for (const s of students) {
      if (s.classGroup && !seen.has(s.classGroup)) {
        seen.add(s.classGroup);
        extras.push(s.classGroup);
      }
    }
    return [...base, ...extras];
  }, [isTPA, isRA, students]);

  const hasLongGroupNames = useMemo(
    () => !isRA || availableClasses.some((cg) => cg.length > 10),
    [isRA, availableClasses]
  );

  const [scopeMode, setScopeMode] = useState<ExportScopeMode>('all');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Per-class / per-halaqah mode state
  const [singleClass, setSingleClass] = useState<ClassGroup>(
    availableClasses[0] || 'RA A1'
  );

  // Custom mode state
  const [customClasses, setCustomClasses] = useState<ClassGroup[]>(availableClasses);
  const [customGender, setCustomGender] = useState<'Semua' | 'L' | 'P'>('Semua');
  const [customMengaji, setCustomMengaji] = useState<MengajiFilterValue>('Semua');
  const [customYear, setCustomYear] = useState<string>('Semua');
  const [customArchive, setCustomArchive] = useState<'aktif' | 'arsip' | 'semua'>('aktif');
  const [customSearch, setCustomSearch] = useState<string>('');
  const [customSelectedIds, setCustomSelectedIds] = useState<string[]>([]);

  // Helper to filter students under custom criteria
  const getCustomFilteredStudents = (
    classes: ClassGroup[],
    gender: 'Semua' | 'L' | 'P',
    mengaji: MengajiFilterValue,
    year: string,
    archive: 'aktif' | 'arsip' | 'semua'
  ) => {
    return students.filter((s) => {
      if (classes.length > 0 && !classes.includes(s.classGroup)) return false;
      if (gender !== 'Semua' && s.gender !== gender) return false;
      if (mengaji === 'Belum Diatur' && s.mengajiLevel) return false;
      if (mengaji !== 'Semua' && mengaji !== 'Belum Diatur' && s.mengajiLevel !== mengaji) {
        return false;
      }
      const effYear = s.academicYear || SCHOOL_INFO.academicYear;
      if (year !== 'Semua' && effYear !== year) return false;
      if (archive === 'aktif' && s.archived) return false;
      if (archive === 'arsip' && !s.archived) return false;
      return true;
    });
  };

  // Initialize sensible defaults whenever modal opens, synced with active unit & table filters
  useEffect(() => {
    if (!open) return;

    const firstPopulatedClass =
      availableClasses.find((cls) =>
        students.some((s) => !s.archived && s.classGroup === cls)
      ) ??
      availableClasses[0] ??
      'RA A1';

    const validPresetClasses = currentSelectedClasses.filter((cg) =>
      availableClasses.includes(cg)
    );
    const effectivePresetMengaji = currentMengajiFilter || 'Semua';

    if (selectedTableStudentIds.length > 0) {
      setScopeMode('custom');
      setSingleClass(firstPopulatedClass);
      setCustomClasses(availableClasses);
      setCustomGender('Semua');
      setCustomMengaji('Semua');
      setCustomYear('Semua');
      setCustomArchive('semua');
      setCustomSearch('');
      setCustomSelectedIds(selectedTableStudentIds);
    } else if (
      validPresetClasses.length > 1 ||
      effectivePresetMengaji !== 'Semua'
    ) {
      const targetClasses =
        validPresetClasses.length > 0 ? validPresetClasses : availableClasses;
      const matched = students.filter((s) => {
        if (s.archived) return false;
        if (!targetClasses.includes(s.classGroup)) return false;
        if (effectivePresetMengaji === 'Belum Diatur') return !s.mengajiLevel;
        if (effectivePresetMengaji !== 'Semua') {
          return s.mengajiLevel === effectivePresetMengaji;
        }
        return true;
      });
      setScopeMode('custom');
      setSingleClass(validPresetClasses[0] ?? firstPopulatedClass);
      setCustomClasses(targetClasses);
      setCustomGender('Semua');
      setCustomMengaji(effectivePresetMengaji);
      setCustomYear('Semua');
      setCustomArchive('aktif');
      setCustomSearch('');
      setCustomSelectedIds(matched.map((s) => s.id));
    } else if (
      validPresetClasses.length === 1 ||
      (currentClassFilter !== 'Semua' && availableClasses.includes(currentClassFilter))
    ) {
      const targetClass =
        validPresetClasses[0] ?? (currentClassFilter as ClassGroup);
      setScopeMode('class');
      setSingleClass(targetClass);
      const matchingActive = students.filter(
        (s) => !s.archived && s.classGroup === targetClass
      );
      setCustomClasses([targetClass]);
      setCustomGender('Semua');
      setCustomMengaji('Semua');
      setCustomYear('Semua');
      setCustomArchive('aktif');
      setCustomSearch('');
      setCustomSelectedIds(matchingActive.map((s) => s.id));
    } else {
      setScopeMode('all');
      setSingleClass(firstPopulatedClass);
      const activeIds = students.filter((s) => !s.archived).map((s) => s.id);
      setCustomClasses(availableClasses);
      setCustomGender('Semua');
      setCustomMengaji('Semua');
      setCustomYear('Semua');
      setCustomArchive('aktif');
      setCustomSearch('');
      setCustomSelectedIds(activeIds);
    }
    setIncludeArchived(false);
  }, [
    open,
    availableClasses,
    currentClassFilter,
    currentSelectedClasses,
    currentMengajiFilter,
    selectedTableStudentIds,
    students,
  ]);

  const customCandidateStudents = useMemo(() => {
    const base = getCustomFilteredStudents(
      customClasses,
      customGender,
      customMengaji,
      customYear,
      customArchive
    );
    const q = customSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.classGroup.toLowerCase().includes(q) ||
        (s.mengajiLevel || '').toLowerCase().includes(q) ||
        (s.mengajiDetail || '').toLowerCase().includes(q)
    );
  }, [
    students,
    customClasses,
    customGender,
    customMengaji,
    customYear,
    customArchive,
    customSearch,
  ]);

  const archivedCount = useMemo(
    () => students.filter((s) => Boolean(s.archived)).length,
    [students]
  );

  // Final students list that will be exported based on active mode
  const targetStudents = useMemo(() => {
    let list: Student[] = [];
    if (scopeMode === 'all') {
      list = includeArchived ? students : students.filter((s) => !s.archived);
    } else if (scopeMode === 'class') {
      list = students.filter(
        (s) => s.classGroup === singleClass && (includeArchived || !s.archived)
      );
    } else {
      const selectedSet = new Set(customSelectedIds);
      list = students.filter((s) => selectedSet.has(s.id));
    }

    // Sort neatly by class/halaqah order, then alphabetically by name
    return [...list].sort((a, b) => {
      const idxA = availableClasses.indexOf(a.classGroup);
      const idxB = availableClasses.indexOf(b.classGroup);
      const classDiff = (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
      if (classDiff !== 0) return classDiff;
      return a.name.localeCompare(b.name, 'id-ID');
    });
  }, [scopeMode, includeArchived, students, singleClass, customSelectedIds, availableClasses]);

  const maleCount = useMemo(
    () => targetStudents.filter((s) => s.gender === 'L').length,
    [targetStudents]
  );
  const femaleCount = useMemo(
    () => targetStudents.filter((s) => s.gender === 'P').length,
    [targetStudents]
  );
  const iqroCount = useMemo(
    () => targetStudents.filter((s) => s.mengajiLevel === 'Iqro').length,
    [targetStudents]
  );
  const alQuranCount = useMemo(
    () => targetStudents.filter((s) => s.mengajiLevel === "Al Qur'an").length,
    [targetStudents]
  );

  const scopeMeta = useMemo(() => {
    if (scopeMode === 'all') {
      const baseLabel = isTPA
        ? 'Semua Santri TPA'
        : isRA
          ? 'Semua Siswa RA'
          : 'Semua Murid';
      return {
        label: includeArchived ? `${baseLabel} (Termasuk Arsip)` : `${baseLabel} Aktif`,
        suffix: includeArchived
          ? `Semua_${studentNoun}_Termasuk_Arsip`
          : `Semua_${studentNoun}`,
      };
    }
    if (scopeMode === 'class') {
      const formattedGroup = formatClassGroupLabel(singleClass);
      return {
        label: includeArchived
          ? `${isTPA ? '' : 'Kelompok '}${formattedGroup} (Termasuk Arsip)`
          : `${isTPA ? '' : 'Kelompok '}${formattedGroup}`,
        suffix: `${isTPA ? 'Halaqah' : 'Kelas'}_${singleClass.replace(/[^a-zA-Z0-9]+/g, '_')}`,
      };
    }
    const distinctClasses = Array.from(new Set(targetStudents.map((s) => s.classGroup)));
    const classPart =
      distinctClasses.length > 0 && distinctClasses.length <= 2
        ? distinctClasses.map((c) => formatClassGroupLabel(c)).join(', ')
        : `${distinctClasses.length} ${groupNoun}`;
    const mengajiPart =
      customMengaji !== 'Semua' ? ` · ${customMengaji}` : '';
    return {
      label: `Custom (${targetStudents.length} ${studentNoun} · ${classPart}${mengajiPart})`,
      suffix: `Custom_${targetStudents.length}_${studentNoun}${
        customMengaji !== 'Semua'
          ? `_${customMengaji.replace(/[^a-zA-Z0-9]+/g, '_')}`
          : ''
      }`,
    };
  }, [
    scopeMode,
    includeArchived,
    singleClass,
    targetStudents,
    isTPA,
    isRA,
    studentNoun,
    groupNoun,
    customMengaji,
  ]);

  const toggleCustomClass = (cls: ClassGroup) => {
    const nextClasses = customClasses.includes(cls)
      ? customClasses.filter((c) => c !== cls)
      : [...customClasses, cls];
    setCustomClasses(nextClasses);
    if (nextClasses.length === 0) {
      setCustomSelectedIds([]);
      return;
    }
    const matched = getCustomFilteredStudents(
      nextClasses,
      customGender,
      customMengaji,
      customYear,
      customArchive
    );
    setCustomSelectedIds(matched.map((s) => s.id));
  };

  const applyCustomFilterSelection = (
    nextGender: 'Semua' | 'L' | 'P',
    nextMengaji: MengajiFilterValue,
    nextYear: string,
    nextArchive: 'aktif' | 'arsip' | 'semua'
  ) => {
    setCustomGender(nextGender);
    setCustomMengaji(nextMengaji);
    setCustomYear(nextYear);
    setCustomArchive(nextArchive);
    if (customClasses.length === 0) {
      setCustomSelectedIds([]);
      return;
    }
    const matched = getCustomFilteredStudents(
      customClasses,
      nextGender,
      nextMengaji,
      nextYear,
      nextArchive
    );
    setCustomSelectedIds(matched.map((s) => s.id));
  };

  const handleDownloadPdf = () => {
    if (targetStudents.length === 0) return;

    const allTargetTpa =
      isTPA || targetStudents.every((s) => resolveRecordUnit(s) === 'TPA');
    const hasAnyTpa =
      allTargetTpa || targetStudents.some((s) => resolveRecordUnit(s) === 'TPA');

    const safeSuffix =
      scopeMeta.suffix.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') ||
      'Export';

    const filename = allTargetTpa
      ? downloadTableReportPdf({
          title: 'Data Master Santri TPA Cendekia Nusantara',
          subtitle: `Cakupan: ${scopeMeta.label} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
          columns: [
            { header: 'No', width: 22 },
            { header: 'NIS', width: 48 },
            { header: 'Nama Santri', width: 112 },
            { header: 'L/P', width: 22, align: 'center' },
            { header: 'Halaqah', width: 92 },
            { header: 'Mengaji', width: 70 },
            { header: 'Wali / No. HP', width: 115 },
            { header: 'Status', width: 42 },
          ],
          rows: targetStudents.map((s, idx) => [
            idx + 1,
            s.nis,
            s.name,
            s.gender,
            formatClassGroupLabel(s.classGroup),
            s.mengajiLevel
              ? s.mengajiDetail
                ? `${s.mengajiLevel} (${s.mengajiDetail})`
                : s.mengajiLevel
              : '-',
            `${s.parentName || '-'} (${s.parentPhone || '-'})`,
            s.archived ? 'Arsip' : s.status,
          ]),
          summaryLabel: 'TOTAL SANTRI TPA DIUNDUH',
          summaryValue: `${targetStudents.length} Santri (L: ${maleCount}, P: ${femaleCount} · Iqro: ${iqroCount}, Al Qur'an: ${alQuranCount})`,
          filename: `Data_Santri_TPA_Cendekia_Nusantara_${safeSuffix}.pdf`,
        })
      : hasAnyTpa
        ? downloadTableReportPdf({
            title: 'Data Master Siswa RA & Santri TPA',
            subtitle: `Cakupan: ${scopeMeta.label} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
            columns: [
              { header: 'No', width: 22 },
              { header: 'NIS', width: 48 },
              { header: 'Nama Murid / Santri', width: 114 },
              { header: 'L/P', width: 22, align: 'center' },
              { header: 'Kelas / Halaqah', width: 92 },
              { header: 'Mengaji', width: 62 },
              { header: 'Wali / No. HP', width: 121 },
              { header: 'Status', width: 42 },
            ],
            rows: targetStudents.map((s, idx) => [
              idx + 1,
              s.nis,
              s.name,
              s.gender,
              formatClassGroupLabel(s.classGroup),
              s.mengajiLevel || '-',
              `${s.parentName || '-'} (${s.parentPhone || '-'})`,
              s.archived ? 'Arsip' : s.status,
            ]),
            summaryLabel: 'TOTAL MURID & SANTRI DIUNDUH',
            summaryValue: `${targetStudents.length} Murid (L: ${maleCount}, P: ${femaleCount})`,
            filename: `Data_Siswa_Santri_Cendekia_Nusantara_${safeSuffix}.pdf`,
          })
        : downloadTableReportPdf({
            title: 'Data Master Siswa RA Cendekia Nusantara',
            subtitle: `Cakupan: ${scopeMeta.label} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
            columns: [
              { header: 'No', width: 24 },
              { header: 'NIS', width: 56 },
              { header: 'Nama Murid', width: 134 },
              { header: 'L/P', width: 26, align: 'center' },
              { header: 'Kelas', width: 46 },
              { header: 'Orang Tua / No. HP', width: 147 },
              { header: 'Status', width: 90 },
            ],
            rows: targetStudents.map((s, idx) => [
              idx + 1,
              s.nis,
              s.name,
              s.gender,
              formatClassGroupLabel(s.classGroup),
              `${s.parentName || '-'} (${s.parentPhone || '-'})`,
              s.archived ? 'Arsip' : s.status,
            ]),
            summaryLabel: 'TOTAL SISWA RA DIUNDUH',
            summaryValue: `${targetStudents.length} Siswa (L: ${maleCount}, P: ${femaleCount})`,
            filename: `Data_Siswa_RA_Cendekia_Nusantara_${safeSuffix}.pdf`,
          });

    onExported('pdf', filename, targetStudents.length, scopeMeta.label);
    onClose();
  };

  const handleDownloadExcel = () => {
    if (targetStudents.length === 0) return;
    const filename = exportCustomStudentsExcel(
      targetStudents,
      scopeMeta.label,
      scopeMeta.suffix,
      activeUnitFilter
    );
    onExported('excel', filename, targetStudents.length, scopeMeta.label);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Unduh Data ${studentNoun} PDF dan Excel`}
    >
      <div className="w-full sm:max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isTPA
                ? 'Unduh Data Santri TPA (PDF & Excel)'
                : isRA
                  ? 'Unduh Data Siswa RA (PDF & Excel)'
                  : 'Unduh Data Siswa & Santri (PDF & Excel)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isTPA
                ? 'Pilih cakupan data santri TPA: semua santri, per halaqah, atau pilihan custom (termasuk tingkat mengaji).'
                : `Pilih cakupan data ${studentNoun.toLowerCase()}: semua ${studentNoun.toLowerCase()}, per ${groupNoun.toLowerCase()}, atau pilihan custom.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal unduh"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Scope Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: `Semua ${studentNoun}`, icon: Users },
                { id: 'class', label: `Per ${isTPA ? 'Halaqah' : 'Kelas'}`, icon: GraduationCap },
                { id: 'custom', label: 'Custom', icon: Filter },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = scopeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScopeMode(tab.id)}
                  className={`min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? isTPA
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* MODE 1: SEMUA MURID / SANTRI */}
          {scopeMode === 'all' && (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  isTPA
                    ? 'bg-emerald-50/70 border-emerald-200/80'
                    : 'bg-sky-50/70 border-sky-200/80'
                }`}
              >
                <div
                  className={`text-xs font-bold ${
                    isTPA ? 'text-emerald-900' : 'text-sky-900'
                  }`}
                >
                  {isTPA
                    ? 'Ringkasan Seluruh Halaqah TPA'
                    : isRA
                      ? 'Ringkasan Seluruh Kelompok Kelas RA'
                      : 'Ringkasan Seluruh Kelas RA & Halaqah TPA'}
                </div>
                <div
                  className={`grid gap-2 ${
                    hasLongGroupNames
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-2 sm:grid-cols-5'
                  }`}
                >
                  {availableClasses.map((cls) => {
                    const count = students.filter(
                      (s) => s.classGroup === cls && (includeArchived || !s.archived)
                    ).length;
                    return (
                      <div
                        key={cls}
                        className={`rounded-lg bg-white border px-2.5 py-2 ${
                          hasLongGroupNames
                            ? 'flex items-center justify-between gap-2 text-left'
                            : 'text-center'
                        } ${isTPA ? 'border-emerald-100' : 'border-sky-100'}`}
                      >
                        <div className="text-[11px] font-semibold text-slate-700 truncate">
                          {formatClassGroupLabel(cls)}
                        </div>
                        <div
                          className={`text-sm font-bold font-mono-num shrink-0 ${
                            isTPA ? 'text-emerald-700' : 'text-sky-700'
                          }`}
                        >
                          {count}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {archivedCount > 0 && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(e) => setIncludeArchived(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>
                    Sertakan {studentNoun.toLowerCase()} berstatus Arsip ({archivedCount}{' '}
                    {studentNoun.toLowerCase()})
                  </span>
                </label>
              )}
            </div>
          )}

          {/* MODE 2: PER KELAS / PER HALAQAH */}
          {scopeMode === 'class' && (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  {isTPA
                    ? 'Pilih Halaqah TPA yang Akan Diunduh'
                    : `Pilih ${groupNoun} yang Akan Diunduh`}
                </div>
                <div
                  className={`grid gap-2 ${
                    hasLongGroupNames
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-2 sm:grid-cols-5'
                  }`}
                >
                  {availableClasses.map((cls) => {
                    const active = singleClass === cls;
                    const count = students.filter(
                      (s) => s.classGroup === cls && (includeArchived || !s.archived)
                    ).length;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setSingleClass(cls)}
                        className={`min-h-[54px] px-3 py-2 rounded-xl border transition-all ${
                          hasLongGroupNames
                            ? 'flex items-center justify-between gap-2 text-left'
                            : 'text-center'
                        } ${
                          active
                            ? isTPA
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-sky-600 border-sky-600 text-white shadow-xs'
                            : isTPA
                              ? 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 text-slate-800'
                              : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 text-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">
                          {formatClassGroupLabel(cls)}
                        </div>
                        <div
                          className={`text-[11px] font-mono-num shrink-0 ${
                            hasLongGroupNames ? '' : 'mt-0.5'
                          } ${
                            active
                              ? isTPA
                                ? 'text-emerald-100'
                                : 'text-sky-100'
                              : 'text-slate-500'
                          }`}
                        >
                          {count} {studentNoun.toLowerCase()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {archivedCount > 0 && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(e) => setIncludeArchived(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>
                    Sertakan {studentNoun.toLowerCase()} arsip di{' '}
                    {formatClassGroupLabel(singleClass)}
                  </span>
                </label>
              )}
            </div>
          )}

          {/* MODE 3: CUSTOM */}
          {scopeMode === 'custom' && (
            <div className="space-y-3">
              {/* Multi-select class/halaqah chips */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Pilih {groupNoun} (Bisa Lebih dari Satu)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        customClasses.length === availableClasses.length
                          ? []
                          : availableClasses;
                      setCustomClasses(next);
                      const matched =
                        next.length === 0
                          ? []
                          : getCustomFilteredStudents(
                              next,
                              customGender,
                              customMengaji,
                              customYear,
                              customArchive
                            );
                      setCustomSelectedIds(matched.map((s) => s.id));
                    }}
                    className={`text-[11px] font-semibold ${
                      isTPA
                        ? 'text-emerald-600 hover:text-emerald-700'
                        : 'text-sky-600 hover:text-sky-700'
                    }`}
                  >
                    {customClasses.length === availableClasses.length
                      ? `Hapus Semua ${isTPA ? 'Halaqah' : 'Kelas'}`
                      : `Pilih Semua ${isTPA ? 'Halaqah' : 'Kelas'}`}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableClasses.map((cls) => {
                    const selected = customClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => toggleCustomClass(cls)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          selected
                            ? isTPA
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                              : 'bg-sky-50 border-sky-400 text-sky-800'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {formatClassGroupLabel(cls)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extra Custom Filters (including Tingkat Mengaji for TPA / ALL) */}
              <div
                className={`grid grid-cols-1 gap-2 ${
                  !isRA ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
                }`}
              >
                <select
                  aria-label="Filter Jenis Kelamin Custom"
                  value={customGender}
                  onChange={(e) =>
                    applyCustomFilterSelection(
                      e.target.value as 'Semua' | 'L' | 'P',
                      customMengaji,
                      customYear,
                      customArchive
                    )
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="Semua">Semua L/P</option>
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>

                {!isRA && (
                  <select
                    aria-label="Filter Tingkat Mengaji Custom"
                    value={customMengaji}
                    onChange={(e) =>
                      applyCustomFilterSelection(
                        customGender,
                        e.target.value as MengajiFilterValue,
                        customYear,
                        customArchive
                      )
                    }
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-medium ${
                      customMengaji !== 'Semua'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <option value="Semua">Semua Tingkat Mengaji</option>
                    <option value="Iqro">Tingkat: Iqro</option>
                    <option value="Al Qur'an">Tingkat: Al Qur&apos;an</option>
                    <option value="Belum Diatur">Tingkat: Belum Diatur</option>
                  </select>
                )}

                <select
                  aria-label="Filter Tahun Ajaran Custom"
                  value={customYear}
                  onChange={(e) =>
                    applyCustomFilterSelection(
                      customGender,
                      customMengaji,
                      e.target.value,
                      customArchive
                    )
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="Semua">Semua Tahun Ajaran</option>
                  {academicYearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      T.A {yr}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter Status Arsip Custom"
                  value={customArchive}
                  onChange={(e) =>
                    applyCustomFilterSelection(
                      customGender,
                      customMengaji,
                      customYear,
                      e.target.value as 'aktif' | 'arsip' | 'semua'
                    )
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="aktif">{studentNoun} Aktif</option>
                  <option value="arsip">
                    {studentNoun} Arsip ({archivedCount})
                  </option>
                  <option value="semua">Semua (Aktif + Arsip)</option>
                </select>
              </div>

              {/* Search + Selection Helpers */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customSearch}
                      onChange={(e) => setCustomSearch(e.target.value)}
                      placeholder={`Cari ${studentNoun.toLowerCase()} tertentu (nama, NIS, wali)...`}
                      className="w-full min-h-[34px] pl-8 pr-3 py-1 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCustomSelectedIds((prev) =>
                          Array.from(
                            new Set([
                              ...prev,
                              ...customCandidateStudents.map((s) => s.id),
                            ])
                          )
                        )
                      }
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckSquare className="w-3 h-3" />
                      <span>Pilih Tampil ({customCandidateStudents.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomSelectedIds([])}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Square className="w-3 h-3" />
                      <span>Kosongkan</span>
                    </button>
                    {selectedTableStudentIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCustomSelectedIds(selectedTableStudentIds)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-semibold"
                      >
                        Pilihan Tabel ({selectedTableStudentIds.length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Scrollable student checklist */}
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-52 overflow-y-auto bg-white">
                  {customCandidateStudents.length === 0 ? (
                    <div className="py-6 px-4 text-center text-xs text-slate-400">
                      Tidak ada {studentNoun.toLowerCase()} yang sesuai dengan filter custom di atas.
                    </div>
                  ) : (
                    customCandidateStudents.map((s) => {
                      const checked = customSelectedIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-50 transition-colors ${
                            checked ? 'bg-sky-50/40' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setCustomSelectedIds((prev) =>
                                  e.target.checked
                                    ? [...prev, s.id]
                                    : prev.filter((id) => id !== s.id)
                                );
                              }}
                              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
                            />
                            <span className="min-w-0 truncate">
                              <span className="font-semibold text-slate-900">
                                {s.name}
                              </span>
                              <span className="text-slate-400 font-mono-num ml-1.5">
                                ({s.nis})
                              </span>
                            </span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                s.gender === 'L'
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {s.gender}
                            </span>
                            {s.mengajiLevel && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                                {s.mengajiLevel}
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold max-w-[140px] truncate">
                              {formatClassGroupLabel(s.classGroup)}
                            </span>
                            {s.archived && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Arsip
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer with Summary + Dual Download Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 pb-safe">
          <div className="text-xs text-slate-600">
            Siap diunduh:{' '}
            <span className="font-bold text-slate-900 font-mono-num">
              {targetStudents.length} {studentNoun}
            </span>{' '}
            <span className="text-slate-400">
              (L: {maleCount} · P: {femaleCount}
              {!isRA && (iqroCount > 0 || alQuranCount > 0)
                ? ` · Iqro: ${iqroCount} · Al Qur'an: ${alQuranCount}`
                : ''}
              )
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleDownloadPdf}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                preferredFormat === 'pdf'
                  ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-xs'
                  : 'bg-white hover:bg-sky-50 border border-sky-200 text-sky-700'
              }`}
            >
              <FileDown className="w-4 h-4" />
              <span>Unduh PDF (.pdf)</span>
            </button>
            <button
              type="button"
              disabled={targetStudents.length === 0}
              onClick={handleDownloadExcel}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                preferredFormat === 'excel'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                  : 'bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-700'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Unduh Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
