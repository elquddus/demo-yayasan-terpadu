import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Eye,
  GraduationCap,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Coins,
  Save,
  User,
  X,
} from 'lucide-react';
import { SCHOOL_INFO } from '../../data/initialData';
import { MengajiLevel, SchoolUnit, Student } from '../../types/school';
import { formatClassGroupLabel, formatRupiah } from '../../utils/formatters';
import { getUnitTerminology } from '../../utils/unitConfig';
import { BirthPlaceDateFields } from '../common/BirthPlaceDateFields';
import { ProfileAvatar, ProfilePhotoField } from '../ProfileAvatar';

interface StudentDetailEditModalProps {
  student: Student | null;
  unit: SchoolUnit;
  initialMode?: 'view' | 'edit';
  onClose: () => void;
  onSave: (
    studentId: string,
    updates: Partial<Omit<Student, 'id' | 'mandatorySavingsBalance' | 'dailySavingsBalance'>>
  ) => void;
  onOpenWhatsApp?: (studentId: string) => void;
  onPhotoError?: (message: string) => void;
}

interface StudentDraft {
  nis: string;
  nisn: string;
  name: string;
  nickname: string;
  gender: 'L' | 'P';
  status: 'Aktif' | 'Nonaktif';
  birthPlaceDate: string;
  parentName: string;
  parentPhone: string;
  address: string;
  mengajiLevel: MengajiLevel | '';
  mengajiDetail: string;
  photoUrl?: string;
}

function buildDraftFromStudent(student: Student): StudentDraft {
  return {
    nis: student.nis || '',
    nisn: student.nisn || '',
    name: student.name || '',
    nickname: student.nickname || '',
    gender: student.gender === 'P' ? 'P' : 'L',
    status: student.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
    birthPlaceDate: student.birthPlaceDate || '',
    parentName: student.parentName || '',
    parentPhone: student.parentPhone || '',
    address: student.address || '',
    mengajiLevel: student.mengajiLevel || '',
    mengajiDetail: student.mengajiDetail || '',
    photoUrl: student.photoUrl,
  };
}

export const StudentDetailEditModal: React.FC<StudentDetailEditModalProps> = ({
  student,
  unit,
  initialMode = 'view',
  onClose,
  onSave,
  onOpenWhatsApp,
  onPhotoError,
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [draft, setDraft] = useState<StudentDraft>(() =>
    student
      ? buildDraftFromStudent(student)
      : {
          nis: '',
          nisn: '',
          name: '',
          nickname: '',
          gender: 'L',
          status: 'Aktif',
          birthPlaceDate: '',
          parentName: '',
          parentPhone: '',
          address: '',
          mengajiLevel: '',
          mengajiDetail: '',
        }
  );
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (!student) return;
    setMode(initialMode);
    setDraft(buildDraftFromStudent(student));
    setErrorMessage('');
  }, [student?.id, initialMode]);

  useEffect(() => {
    if (!student) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [student, onClose]);

  if (!student) return null;

  const isTPA = unit === 'TPA';
  const unitTerms = getUnitTerminology(unit);
  const classLabel = formatClassGroupLabel(student.classGroup);
  const academicYear = student.academicYear || SCHOOL_INFO.academicYear;

  const handleStartEdit = () => {
    setDraft(buildDraftFromStudent(student));
    setErrorMessage('');
    setMode('edit');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = draft.name.trim();
    const trimmedNis = draft.nis.trim();
    const trimmedParentName = draft.parentName.trim();

    if (!trimmedName) {
      setErrorMessage(`Nama lengkap ${unitTerms.learnerSingular.toLowerCase()} wajib diisi.`);
      return;
    }
    if (!trimmedNis) {
      setErrorMessage('Nomor Induk (NIS) wajib diisi.');
      return;
    }
    if (!trimmedParentName) {
      setErrorMessage('Nama Orang Tua / Wali wajib diisi.');
      return;
    }

    onSave(student.id, {
      nis: trimmedNis,
      nisn: draft.nisn.trim(),
      name: trimmedName,
      nickname: draft.nickname.trim() || trimmedName.split(/\s+/)[0] || trimmedName,
      gender: draft.gender,
      status: draft.status,
      birthPlaceDate: draft.birthPlaceDate.trim(),
      parentName: trimmedParentName,
      parentPhone: draft.parentPhone.trim(),
      address: draft.address.trim(),
      photoUrl: draft.photoUrl,
      ...(isTPA
        ? {
            mengajiLevel: draft.mengajiLevel || undefined,
            mengajiDetail: draft.mengajiDetail.trim() || undefined,
          }
        : {}),
    });

    setErrorMessage('');
    setMode('view');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guru-student-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="guru-student-modal-title"
              className="text-base font-bold text-slate-900 truncate"
            >
              {mode === 'edit'
                ? `Edit Data ${unitTerms.learnerSingular}`
                : `Data ${unitTerms.learnerSingular}`}
            </h3>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {unitTerms.groupLabel} {classLabel} · T.A {academicYear}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  setMode('view');
                  setErrorMessage('');
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  mode === 'view'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Detail</span>
              </button>
              <button
                type="button"
                onClick={handleStartEdit}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  mode === 'edit'
                    ? isTPA
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal data murid"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === 'view' ? (
          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {/* Identity Summary */}
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <ProfileAvatar
                src={student.photoUrl}
                name={student.name}
                size="lg"
                tone={isTPA ? 'emerald' : 'sky'}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug break-words">
                    {student.name}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      student.status === 'Aktif'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {student.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Panggilan:{' '}
                  <span className="font-semibold text-slate-700">
                    {student.nickname || '-'}
                  </span>{' '}
                  · {student.gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1 tabular-nums">
                  <span>
                    NIS: <strong className="text-slate-700 font-mono-num">{student.nis || '-'}</strong>
                  </span>
                  {student.nisn && (
                    <span>
                      NISN:{' '}
                      <strong className="text-slate-700 font-mono-num">{student.nisn}</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Biodata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                  <span>{unitTerms.groupLabel}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">{classLabel}</p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Tempat, Tanggal Lahir</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {student.birthPlaceDate || 'Belum diisi'}
                </p>
              </div>
            </div>

            {/* TPA Mengaji Info */}
            {isTPA && (
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  <span>Capaian Mengaji TPA</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <span className="text-emerald-700/80 block text-[11px]">Tingkat Mengaji</span>
                    <span className="font-semibold text-slate-900">
                      {student.mengajiLevel || 'Belum diatur'}
                    </span>
                  </div>
                  <div>
                    <span className="text-emerald-700/80 block text-[11px]">Rincian Level</span>
                    <span className="font-semibold text-slate-900">
                      {student.mengajiDetail || 'Belum diisi'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* RA Savings Readout */}
            {!isTPA && (
              <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <Coins className="w-4 h-4 text-sky-600" />
                  <span>Ringkasan Tabungan &amp; Ekskul</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-white border border-sky-100 px-3 py-2">
                    <span className="block text-[11px] text-slate-500">Tabungan Wajib</span>
                    <span className="font-mono-num tabular-nums text-sm font-bold text-slate-900">
                      {formatRupiah(student.mandatorySavingsBalance)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white border border-sky-100 px-3 py-2">
                    <span className="block text-[11px] text-slate-500">Tabungan Harian</span>
                    <span className="font-mono-num tabular-nums text-sm font-bold text-slate-900">
                      {formatRupiah(student.dailySavingsBalance)}
                    </span>
                  </div>
                </div>
                {student.ekskulEnrolled && student.ekskulEnrolled.length > 0 && (
                  <p className="text-xs text-slate-600 pt-1">
                    Ekskul:{' '}
                    <span className="font-semibold text-slate-800">
                      {student.ekskulEnrolled.join(', ')}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Parent / Guardian Info */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-500" />
                <span>Data Orang Tua / Wali</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Nama Orang Tua / Wali</span>
                  <span className="font-semibold text-slate-900 text-sm">
                    {student.parentName || 'Belum diisi'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Nomor HP / WhatsApp</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono-num tabular-nums font-semibold text-slate-900 text-sm inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {student.parentPhone || 'Belum diisi'}
                    </span>
                    {student.parentPhone && onOpenWhatsApp && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenWhatsApp(student.id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold transition-colors"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WA</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-500 flex items-center gap-1 text-[11px]">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  <span>Alamat Lengkap</span>
                </span>
                <p className="text-xs sm:text-sm text-slate-800 mt-0.5 leading-relaxed">
                  {student.address || 'Belum diisi'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form
            id="guru-student-edit-form"
            onSubmit={handleSubmit}
            className="p-5 space-y-3.5 overflow-y-auto flex-1"
          >
            {errorMessage && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {errorMessage}
              </div>
            )}

            <ProfilePhotoField
              label={`Foto Profil ${unitTerms.learnerSingular}`}
              name={draft.name || student.name}
              photoUrl={draft.photoUrl}
              onChange={(url) => setDraft((prev) => ({ ...prev, photoUrl: url }))}
              onError={(msg) => onPhotoError?.(msg)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap {unitTerms.learnerSingular} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={140}
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.nickname}
                  onChange={(e) => setDraft((prev) => ({ ...prev, nickname: e.target.value }))}
                  placeholder="Nama panggilan"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NIS <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={40}
                  required
                  value={draft.nis}
                  onChange={(e) => setDraft((prev) => ({ ...prev, nis: e.target.value }))}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  NISN (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.nisn}
                  onChange={(e) => setDraft((prev) => ({ ...prev, nisn: e.target.value }))}
                  placeholder="Nomor NISN"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={draft.gender}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, gender: e.target.value as 'L' | 'P' }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      status: e.target.value as 'Aktif' | 'Nonaktif',
                    }))
                  }
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>
            </div>

            {isTPA && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <div>
                  <label className="block text-xs font-medium text-emerald-900 mb-1">
                    Tingkat Mengaji
                  </label>
                  <select
                    value={draft.mengajiLevel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        mengajiLevel: (e.target.value || '') as MengajiLevel | '',
                      }))
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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
                    list="guru-tpa-mengaji-detail-options"
                    value={draft.mengajiDetail}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mengajiDetail: e.target.value }))
                    }
                    placeholder={
                      draft.mengajiLevel === "Al Qur'an"
                        ? 'Contoh: Juz 1 / QS. Al-Baqarah hal. 12'
                        : 'Contoh: Iqro 3 hal. 15'
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 text-xs bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                  <datalist id="guru-tpa-mengaji-detail-options">
                    {draft.mengajiLevel === "Al Qur'an"
                      ? Array.from({ length: 30 }, (_, idx) => (
                          <option key={`guru-juz-${idx + 1}`} value={`Juz ${idx + 1}`} />
                        ))
                      : [1, 2, 3, 4, 5, 6].map((jilid) => (
                          <option key={`guru-iqro-${jilid}`} value={`Iqro ${jilid}`} />
                        ))}
                  </datalist>
                </div>
              </div>
            )}

            <BirthPlaceDateFields
              value={draft.birthPlaceDate}
              onChange={(nextVal) =>
                setDraft((prev) => ({ ...prev, birthPlaceDate: nextVal }))
              }
              resetKey={`${student.id}-${mode}`}
              idPrefix="guru-student-birth"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Orang Tua / Wali <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={140}
                  required
                  value={draft.parentName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, parentName: e.target.value }))
                  }
                  placeholder="Nama lengkap orang tua / wali"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor HP / WA Wali
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={40}
                  value={draft.parentPhone}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, parentPhone: e.target.value }))
                  }
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Lengkap
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={draft.address}
                onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))}
                placeholder="Alamat tempat tinggal siswa/santri"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
              />
            </div>

            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
              Perpindahan {unitTerms.groupLabel.toLowerCase()} ({classLabel}) dan saldo tabungan dikelola oleh Admin/Bendahara Yayasan.
            </p>
          </form>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2.5 shrink-0 pb-safe">
          {mode === 'view' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleStartEdit}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors ${
                  isTPA
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Data {unitTerms.learnerSingular}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraft(buildDraftFromStudent(student));
                  setErrorMessage('');
                  setMode('view');
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                form="guru-student-edit-form"
                className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors ${
                  isTPA
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Perubahan</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
