import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  FileDown,
  FileSpreadsheet,
  Filter,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import { Teacher } from '../../types/school';
import { exportCustomTeachersExcel } from '../../utils/excelExport';
import { formatClassGroupLabel } from '../../utils/formatters';
import { downloadTableReportPdf } from '../../utils/reportPdf';

type TeacherExportScopeMode = 'all' | 'custom';

interface TeacherExportModalProps {
  open: boolean;
  onClose: () => void;
  preferredFormat: 'pdf' | 'excel';
  teachers: Teacher[];
  teacherEmails: Record<string, string>;
  onExported: (
    format: 'pdf' | 'excel',
    filename: string,
    count: number,
    scopeLabel: string
  ) => void;
}

export const TeacherExportModal: React.FC<TeacherExportModalProps> = ({
  open,
  onClose,
  preferredFormat,
  teachers,
  teacherEmails,
  onExported,
}) => {
  const [scopeMode, setScopeMode] = useState<TeacherExportScopeMode>('all');
  const [includeInactive, setIncludeInactive] = useState(true);

  // Custom mode filters
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Nonaktif'>('Semua');
  const [groupFilter, setGroupFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const groupOptions = useMemo(() => {
    const unique = Array.from(new Set(teachers.map((t) => t.classGroup).filter(Boolean)));
    return unique;
  }, [teachers]);

  const inactiveCount = useMemo(
    () => teachers.filter((t) => t.status === 'Nonaktif').length,
    [teachers]
  );

  useEffect(() => {
    if (!open) return;
    setScopeMode('all');
    setIncludeInactive(true);
    setStatusFilter('Semua');
    setGroupFilter('Semua');
    setSearchQuery('');
    setSelectedIds(teachers.map((t) => t.id));
  }, [open, teachers]);

  const filterCustomCandidates = (
    status: 'Semua' | 'Aktif' | 'Nonaktif',
    group: string
  ) => {
    return teachers.filter((t) => {
      if (status !== 'Semua' && t.status !== status) return false;
      if (group !== 'Semua' && t.classGroup !== group) return false;
      return true;
    });
  };

  const customCandidates = useMemo(() => {
    const base = filterCustomCandidates(statusFilter, groupFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.classGroup.toLowerCase().includes(q) ||
        (teacherEmails[t.id] || '').toLowerCase().includes(q)
    );
  }, [teachers, statusFilter, groupFilter, searchQuery, teacherEmails]);

  const targetTeachers = useMemo(() => {
    let list: Teacher[] = [];
    if (scopeMode === 'all') {
      list = includeInactive ? teachers : teachers.filter((t) => t.status === 'Aktif');
    } else {
      const selectedSet = new Set(selectedIds);
      list = teachers.filter((t) => selectedSet.has(t.id));
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));
  }, [scopeMode, includeInactive, teachers, selectedIds]);

  const activeCount = useMemo(
    () => targetTeachers.filter((t) => t.status === 'Aktif').length,
    [targetTeachers]
  );

  const scopeMeta = useMemo(() => {
    if (scopeMode === 'all') {
      return {
        label: includeInactive ? 'Semua Guru & Wali Kelas' : 'Semua Guru Aktif',
        suffix: includeInactive ? 'Semua_Guru' : 'Guru_Aktif',
      };
    }
    return {
      label: `Custom (${targetTeachers.length} Guru)`,
      suffix: `Custom_${targetTeachers.length}_Guru`,
    };
  }, [scopeMode, includeInactive, targetTeachers.length]);

  const handleCustomFilterChange = (
    nextStatus: 'Semua' | 'Aktif' | 'Nonaktif',
    nextGroup: string
  ) => {
    setStatusFilter(nextStatus);
    setGroupFilter(nextGroup);
    const matched = filterCustomCandidates(nextStatus, nextGroup);
    setSelectedIds(matched.map((t) => t.id));
  };

  const handleDownloadPdf = () => {
    if (targetTeachers.length === 0) return;
    const filename = downloadTableReportPdf({
      title: 'Data Guru & Wali Kelas',
      subtitle: `Cakupan: ${scopeMeta.label} | Tahun Ajaran ${SCHOOL_INFO.academicYear}`,
      columns: [
        { header: 'No', width: 24 },
        { header: 'NIP / NUPTK', width: 72 },
        { header: 'Nama Guru', width: 134 },
        { header: 'Jabatan / Kelas', width: 105 },
        { header: 'No. HP / WA', width: 78 },
        { header: 'Pendidikan', width: 62 },
        { header: 'Status', width: 48 },
      ],
      rows: targetTeachers.map((t, idx) => [
        idx + 1,
        t.nip || '-',
        t.name,
        `${t.role} (${t.classGroup})`,
        t.phone || '-',
        t.education || '-',
        t.status,
      ]),
      summaryLabel: 'TOTAL GURU & WALI KELAS',
      summaryValue: `${targetTeachers.length} Guru (${activeCount} Aktif)`,
      filename: `Data_Guru_RA_Cendekia_Nusantara_${scopeMeta.suffix}.pdf`,
    });
    onExported('pdf', filename, targetTeachers.length, scopeMeta.label);
    onClose();
  };

  const handleDownloadExcel = () => {
    if (targetTeachers.length === 0) return;
    const filename = exportCustomTeachersExcel(
      targetTeachers,
      teacherEmails,
      scopeMeta.label,
      scopeMeta.suffix
    );
    onExported('excel', filename, targetTeachers.length, scopeMeta.label);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unduh Data Guru PDF dan Excel"
    >
      <div className="w-full sm:max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Unduh Data Guru (PDF &amp; Excel)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih seluruh data guru &amp; wali kelas atau tentukan pilihan custom sebelum mengunduh.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal unduh data guru"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Scope Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'all', label: 'Semua Guru', icon: Users },
                { id: 'custom', label: 'Custom (Pilih Guru)', icon: Filter },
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
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {scopeMode === 'all' ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-3.5 space-y-2">
                <div className="text-xs font-bold text-sky-900">
                  Ringkasan Data Guru &amp; Wali Kelas
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg bg-white border border-sky-100 px-3 py-2">
                    <div className="text-[11px] text-slate-500">Total Terdaftar</div>
                    <div className="text-sm font-bold text-slate-900 font-mono-num">
                      {teachers.length} Guru
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-sky-100 px-3 py-2">
                    <div className="text-[11px] text-slate-500">Status Aktif</div>
                    <div className="text-sm font-bold text-teal-700 font-mono-num">
                      {teachers.filter((t) => t.status === 'Aktif').length} Guru
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-sky-100 px-3 py-2 col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500">Gmail Tertaut</div>
                    <div className="text-sm font-bold text-sky-700 font-mono-num">
                      {teachers.filter((t) => Boolean(teacherEmails[t.id])).length} Akun
                    </div>
                  </div>
                </div>
              </div>

              {inactiveCount > 0 && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeInactive}
                    onChange={(e) => setIncludeInactive(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>Sertakan guru berstatus Nonaktif ({inactiveCount} guru)</span>
                </label>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Custom Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Filter Tugas / Kelompok Guru"
                  value={groupFilter}
                  onChange={(e) =>
                    handleCustomFilterChange(statusFilter, e.target.value)
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="Semua">Semua Jabatan / Kelompok</option>
                  {groupOptions.map((grp) => (
                    <option key={grp} value={grp}>
                      {formatClassGroupLabel(grp)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter Status Guru"
                  value={statusFilter}
                  onChange={(e) =>
                    handleCustomFilterChange(
                      e.target.value as 'Semua' | 'Aktif' | 'Nonaktif',
                      groupFilter
                    )
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              {/* Search + Quick Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama guru, NIP, jabatan, atau Gmail..."
                    className="w-full min-h-[34px] pl-8 pr-3 py-1 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
                        Array.from(
                          new Set([...prev, ...customCandidates.map((t) => t.id)])
                        )
                      )
                    }
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <CheckSquare className="w-3 h-3" />
                    <span>Pilih Tampil ({customCandidates.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Square className="w-3 h-3" />
                    <span>Kosongkan</span>
                  </button>
                </div>
              </div>

              {/* Checklist */}
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                {customCandidates.length === 0 ? (
                  <div className="py-6 px-4 text-center text-xs text-slate-400">
                    Tidak ada data guru yang sesuai dengan filter.
                  </div>
                ) : (
                  customCandidates.map((t) => {
                    const checked = selectedIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-50 transition-colors ${
                          checked ? 'bg-sky-50/40' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, t.id]
                                  : prev.filter((id) => id !== t.id)
                              );
                            }}
                            className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
                          />
                          <span className="min-w-0 truncate">
                            <span className="font-semibold text-slate-900">{t.name}</span>
                            <span className="text-slate-400 ml-1.5">{t.role}</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            {formatClassGroupLabel(t.classGroup)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              t.status === 'Aktif'
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {t.status}
                          </span>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 pb-safe">
          <div className="text-xs text-slate-600">
            Siap diunduh:{' '}
            <span className="font-bold text-slate-900 font-mono-num">
              {targetTeachers.length} Guru
            </span>{' '}
            <span className="text-slate-400">({activeCount} Aktif)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={targetTeachers.length === 0}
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
              disabled={targetTeachers.length === 0}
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
