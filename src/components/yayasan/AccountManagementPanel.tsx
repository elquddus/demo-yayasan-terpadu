import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassGroup, Student, UnitFilterMode, UserAccount } from '../../types/school';
import { formatClassGroupLabel, normalizeWhatsAppPhone } from '../../utils/formatters';
import { buildWaliTemplates, WhatsAppContactTarget } from '../../utils/whatsapp';
import { WhatsAppComposerModal } from '../common/WhatsAppComposerModal';

import { ALL_CLASS_GROUPS } from '../../utils/unitConfig';
import { getUnitTheme } from '../../utils/unitTheme';
import { generateSecureRandomPin, isWeakPin } from '../../utils/waliPin';
import { UnitMigrationCard } from './UnitMigrationCard';
import { SupabaseFullMigrationCard } from './SupabaseFullMigrationCard';

const CLASS_OPTIONS: ClassGroup[] = ALL_CLASS_GROUPS;

interface AccountManagementPanelProps {
  onOpenTeachers?: () => void;
  unitFilter?: UnitFilterMode;
}

export const AccountManagementPanel: React.FC<AccountManagementPanelProps> = ({
  onOpenTeachers,
  unitFilter = 'ALL',
}) => {
  const {
    accounts,
    students,
    currentSession,
    resetStudentWaliPin,
    addWaliMurid,
    updateWaliMurid,
    deleteWaliMurid,
  } = useSchool();
  const unitTheme = getUnitTheme(unitFilter);

  const [panelTab, setPanelTab] = useState<'accounts' | 'wali_pin'>('accounts');
  const [search, setSearch] = useState('');
  const [waliSearch, setWaliSearch] = useState('');
  const [waStudentId, setWaStudentId] = useState<string | null>(null);

  // Reset PIN Wali Murid modal
  const [pinTargetStudent, setPinTargetStudent] = useState<Student | null>(null);
  const [pinNewValue, setPinNewValue] = useState(() => generateSecureRandomPin());
  const [pinError, setPinError] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [issuedOneTimePin, setIssuedOneTimePin] = useState<string | null>(null);
  const [copiedOneTimePin, setCopiedOneTimePin] = useState(false);

  // Add Wali Murid modal
  const [showAddWaliModal, setShowAddWaliModal] = useState(false);
  const [waliFullName, setWaliFullName] = useState('');
  const [waliPhone, setWaliPhone] = useState('');
  const [waliPin, setWaliPin] = useState(() => generateSecureRandomPin());
  const [waliStudentMode, setWaliStudentMode] = useState<'existing' | 'new'>('existing');
  const [waliSelectedStudentIds, setWaliSelectedStudentIds] = useState<string[]>([]);
  const [waliNewStudentName, setWaliNewStudentName] = useState('');
  const [waliNewStudentNickname, setWaliNewStudentNickname] = useState('');
  const [waliNewStudentGender, setWaliNewStudentGender] = useState<'L' | 'P'>('L');
  const [waliNewStudentClass, setWaliNewStudentClass] = useState<ClassGroup>('RA B1');
  const [waliNewStudentAddress, setWaliNewStudentAddress] = useState('');
  const [waliFormError, setWaliFormError] = useState('');
  const [savingWali, setSavingWali] = useState(false);

  type DisplayWaliAccount = UserAccount & {
    isSyncedFromSantri?: boolean;
    waPhone?: string;
    pinConfigured?: boolean;
    pinMustChange?: boolean;
    primaryStudent?: Student;
  };

  // Edit Wali Murid modal
  const [editWaliTarget, setEditWaliTarget] = useState<DisplayWaliAccount | null>(null);
  const [editWaliName, setEditWaliName] = useState('');
  const [editWaliPhone, setEditWaliPhone] = useState('');
  const [editWaliPin, setEditWaliPin] = useState('');
  const [editWaliStudentIds, setEditWaliStudentIds] = useState<string[]>([]);
  const [editWaliError, setEditWaliError] = useState('');
  const [savingEditWali, setSavingEditWali] = useState(false);

  // Delete confirmation modal
  const [deleteConfirmTarget, setDeleteConfirmTarget] =
    useState<DisplayWaliAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Hanya menampilkan akun Wali Murid (gabungan akun wali tersimpan + keluarga santri aktif)
  const waliAccounts = useMemo<DisplayWaliAccount[]>(() => {
    const activeStudents = students.filter((s) => !s.archived && s.status === 'Aktif');

    const enriched: DisplayWaliAccount[] = accounts
      .filter((acc) => acc.role === 'wali')
      .map((acc) => {
        const phoneFromUsername = normalizeWhatsAppPhone(acc.username);
        const matchedStudents = activeStudents.filter(
          (s) =>
            (acc.studentIds || []).includes(s.id) ||
            (phoneFromUsername.length >= 9 &&
              normalizeWhatsAppPhone(s.parentPhone) === phoneFromUsername)
        );
        const mergedIds = Array.from(
          new Set([...(acc.studentIds || []), ...matchedStudents.map((s) => s.id)])
        );
        const firstStu = matchedStudents[0];
        const waPhone =
          normalizeWhatsAppPhone(firstStu?.parentPhone || acc.username) ||
          firstStu?.parentPhone ||
          '';
        return {
          ...acc,
          studentIds: mergedIds,
          waPhone: waPhone.length >= 8 ? waPhone : undefined,
          pinConfigured: firstStu?.pinConfigured,
          pinMustChange: firstStu?.pinMustChange,
          primaryStudent: firstStu,
        };
      });

    const familyMap = new Map<string, Student[]>();
    for (const s of activeStudents) {
      const norm = normalizeWhatsAppPhone(s.parentPhone);
      if (norm.length < 8 && !s.parentName.trim()) {
        continue;
      }
      const key = norm.length >= 8 ? norm : `std-${s.id}`;
      const list = familyMap.get(key) || [];
      list.push(s);
      familyMap.set(key, list);
    }

    for (const [familyKey, familyStudents] of familyMap.entries()) {
      const firstStu = familyStudents[0];
      const familyIds = familyStudents.map((s) => s.id);
      const alreadyInAccounts = enriched.some(
        (acc) =>
          (familyKey &&
            !familyKey.startsWith('std-') &&
            (normalizeWhatsAppPhone(acc.username) === familyKey ||
              acc.waPhone === familyKey)) ||
          (acc.studentIds || []).some((id) => familyIds.includes(id))
      );
      if (alreadyInAccounts) continue;

      const normPhone = normalizeWhatsAppPhone(firstStu.parentPhone);
      enriched.push({
        id: `wali-sync-${familyKey}`,
        username: normPhone || firstStu.nis || firstStu.id,
        email: normPhone ? `${normPhone}@wali.cendekianusantara.sch.id` : '-',
        fullName: firstStu.parentName || `Wali ${firstStu.name}`,
        role: 'wali',
        studentIds: familyIds,
        passwordSalt: '',
        passwordHash: '',
        active: true,
        createdAt: '',
        isSyncedFromSantri: true,
        waPhone: normPhone || firstStu.parentPhone,
        pinConfigured: firstStu.pinConfigured,
        pinMustChange: firstStu.pinMustChange,
        primaryStudent: firstStu,
      });
    }

    return enriched;
  }, [accounts, students]);

  const filteredWaliAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return waliAccounts;
    return waliAccounts.filter((a) => {
      const linkedStudents = students.filter((s) => (a.studentIds || []).includes(s.id));
      const matchStudent = linkedStudents.some(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          formatClassGroupLabel(s.classGroup).toLowerCase().includes(q)
      );
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        (a.waPhone || '').toLowerCase().includes(q) ||
        matchStudent
      );
    });
  }, [waliAccounts, students, search]);

  const waliPinStudents = useMemo(() => {
    const q = waliSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (s.archived) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentPhone.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        formatClassGroupLabel(s.classGroup).toLowerCase().includes(q)
      );
    });
  }, [students, waliSearch]);

  const waliContacts = useMemo<WhatsAppContactTarget[]>(() => {
    const senderName = currentSession?.fullName || 'Admin / Kepala RA';
    return students
      .filter((s) => !s.archived && s.status === 'Aktif')
      .map((s) => ({
        id: s.id,
        name: s.parentName || `Wali ${s.name}`,
        roleLabel: 'Wali Murid',
        phone: s.parentPhone,
        studentName: s.name,
        classGroup: s.classGroup,
        templates: [
          {
            label: 'Panduan Login Portal Wali',
            text: `Assalamu'alaikum Ayah/Bunda ${s.parentName}. Berikut informasi login Portal Wali Murid Yayasan Cendekia Nusantara untuk ananda ${s.name} (${formatClassGroupLabel(s.classGroup)}):\nNo. WhatsApp: ${normalizeWhatsAppPhone(s.parentPhone) || s.parentPhone}\nPIN 6 Digit: gunakan PIN pribadi Anda (jika lupa PIN, silakan balas pesan ini agar Admin buatkan PIN sementara baru).\nTerima kasih.`,
          },
          ...buildWaliTemplates({
            parentName: s.parentName,
            studentName: s.name,
            classGroup: s.classGroup,
            senderRoleLabel: 'Admin / Kepala RA',
            senderName,
          }),
        ],
      }));
  }, [students, currentSession?.fullName]);

  const toggleStudentSelection = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleResetPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTargetStudent) return;
    setPinError('');
    const cleanPin = pinNewValue.replace(/\D/g, '').trim();
    if (cleanPin.length !== 6) {
      setPinError('PIN baru harus tepat 6 digit angka.');
      return;
    }
    if (isWeakPin(cleanPin)) {
      setPinError(
        'PIN terlalu mudah ditebak (hindari 112233, 123456, angka berulang/berurutan). Klik "Acak PIN" untuk PIN aman.'
      );
      return;
    }
    setSavingPin(true);
    try {
      const res = await resetStudentWaliPin(pinTargetStudent.id, cleanPin);
      if (!res.ok) {
        setPinError(res.error || 'Gagal mereset PIN Wali Murid.');
      } else {
        setIssuedOneTimePin(res.newPin || cleanPin);
        setCopiedOneTimePin(false);
      }
    } finally {
      setSavingPin(false);
    }
  };

  const openAddWaliModal = () => {
    setWaliFormError('');
    setWaliFullName('');
    setWaliPhone('');
    setWaliPin(generateSecureRandomPin());
    setWaliStudentMode('existing');
    setWaliSelectedStudentIds([]);
    setWaliNewStudentName('');
    setWaliNewStudentNickname('');
    setWaliNewStudentGender('L');
    setWaliNewStudentClass('RA B1');
    setWaliNewStudentAddress('');
    setShowAddWaliModal(true);
  };

  const handleAddWaliSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaliFormError('');
    if (waliPin && isWeakPin(waliPin)) {
      setWaliFormError(
        'PIN terlalu mudah ditebak. Klik "Acak PIN" untuk membuat PIN 6 digit yang aman.'
      );
      return;
    }
    setSavingWali(true);
    try {
      const res = await addWaliMurid({
        parentName: waliFullName,
        parentPhone: waliPhone,
        parentPin: waliPin,
        studentIds: waliStudentMode === 'existing' ? waliSelectedStudentIds : [],
        newStudent:
          waliStudentMode === 'new'
            ? {
                name: waliNewStudentName,
                nickname: waliNewStudentNickname,
                gender: waliNewStudentGender,
                classGroup: waliNewStudentClass,
                address: waliNewStudentAddress,
              }
            : undefined,
      });
      if (!res.ok) {
        setWaliFormError(res.error || 'Gagal menambahkan data Wali Murid.');
      } else {
        setShowAddWaliModal(false);
        setSearch('');
        setWaliSearch('');
      }
    } finally {
      setSavingWali(false);
    }
  };

  const openEditWaliModal = (acc: DisplayWaliAccount) => {
    setEditWaliTarget(acc);
    setEditWaliName(acc.fullName || acc.primaryStudent?.parentName || '');
    setEditWaliPhone(acc.waPhone || acc.primaryStudent?.parentPhone || acc.username || '');
    setEditWaliPin('');
    setEditWaliStudentIds(
      acc.studentIds || (acc.primaryStudent ? [acc.primaryStudent.id] : [])
    );
    setEditWaliError('');
  };

  const handleEditWaliSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editWaliTarget) return;
    setEditWaliError('');
    const trimmedPin = editWaliPin.replace(/\D/g, '').trim();
    if (trimmedPin && trimmedPin.length !== 6) {
      setEditWaliError('Jika ingin mengganti PIN, masukkan tepat 6 digit angka.');
      return;
    }
    if (trimmedPin && isWeakPin(trimmedPin)) {
      setEditWaliError(
        'PIN terlalu mudah ditebak. Klik "Acak" atau masukkan kombinasi 6 digit aman.'
      );
      return;
    }
    setSavingEditWali(true);
    try {
      const res = await updateWaliMurid({
        accountId: editWaliTarget.isSyncedFromSantri ? undefined : editWaliTarget.id,
        previousPhone: editWaliTarget.waPhone || editWaliTarget.username,
        previousStudentIds: editWaliTarget.studentIds || [],
        parentName: editWaliName,
        parentPhone: editWaliPhone,
        parentPin: trimmedPin || undefined,
        studentIds: editWaliStudentIds,
      });
      if (!res.ok) {
        setEditWaliError(res.error || 'Gagal menyimpan perubahan Wali Murid.');
      } else {
        setEditWaliTarget(null);
      }
    } finally {
      setSavingEditWali(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deleteConfirmTarget) return;
    setDeletingAccount(true);
    try {
      await deleteWaliMurid({
        accountId: deleteConfirmTarget.isSyncedFromSantri
          ? undefined
          : deleteConfirmTarget.id,
        phone: deleteConfirmTarget.waPhone || deleteConfirmTarget.username,
        studentIds: deleteConfirmTarget.studentIds || [],
        parentName: deleteConfirmTarget.fullName,
      });
      setDeleteConfirmTarget(null);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Panel Migrasi Penuh Firestore & Data Lokal ke Supabase */}
      <SupabaseFullMigrationCard />

      {/* Panel Kartu Migrasi & Sinkronisasi Label Unit (RA & TPA) */}
      <UnitMigrationCard />

      <section className="rounded-2xl bg-white border border-[#E6E1D6] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EFECE3] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif-brand text-base sm:text-lg font-bold text-[#1A2E23]">
            Akun Wali
          </h3>
          <p className="text-xs text-[#5A655E] mt-0.5 tabular-nums">
            {waliAccounts.length} terdaftar · WA &amp; PIN 6 digit
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="inline-flex p-1 rounded-xl bg-[#F4F0E6] border border-[#E6E1D6]">
            <button
              type="button"
              onClick={() => setPanelTab('accounts')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                panelTab === 'accounts'
                  ? unitTheme.activeTabBtn
                  : 'text-[#5A655E] hover:text-[#1A2E23]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Daftar Akun</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('wali_pin')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                panelTab === 'wali_pin'
                  ? unitTheme.activeTabBtn
                  : 'text-[#5A655E] hover:text-[#1A2E23]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Reset PIN</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openAddWaliModal}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      {/* Info ringkas integrasi Guru */}
      <div className="px-5 py-2.5 bg-[#F9F7F2] border-b border-[#EFECE3] flex items-center justify-between gap-2 text-xs text-[#5A655E]">
        <span>Akun guru &amp; staf dikelola di menu Guru.</span>
        {onOpenTeachers && (
          <button
            type="button"
            onClick={onOpenTeachers}
            className={`text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:underline ${unitTheme.accentText}`}
          >
            <span>Buka</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {panelTab === 'accounts' ? (
        <>
          {/* Search Bar */}
          <div className="px-5 py-3 border-b border-[#EFECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-[#5A655E] tabular-nums">
              {filteredWaliAccounts.length} akun
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#5A655E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari wali, WA, santri..."
                className="w-full min-h-[36px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
              />
            </div>
          </div>

          {/* Wali Accounts Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Nama Wali Murid</th>
                  <th className="py-2.5 px-4 font-semibold">Nomor WhatsApp &amp; PIN</th>
                  <th className="py-2.5 px-4 font-semibold">Santri Tertaut</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWaliAccounts.map((acc) => {
                  const linkedStudents =
                    acc.studentIds && acc.studentIds.length > 0
                      ? students.filter((s) => acc.studentIds!.includes(s.id))
                      : [];
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div>{acc.fullName}</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          Wali Murid
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <div className="font-semibold font-mono-num text-sky-700 inline-flex items-center gap-1">
                            <Smartphone className="w-3 h-3" />
                            <span>{acc.waPhone || acc.username}</span>
                          </div>
                          <div className="text-[11px] flex items-center gap-1">
                            {acc.pinMustChange ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                <Lock className="w-3 h-3" />
                                <span>PIN Awal / Sementara</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <ShieldCheck className="w-3 h-3" />
                                <span>PIN Terenkripsi</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {linkedStudents.length > 0 ? (
                          <div className="space-y-0.5">
                            {linkedStudents.map((st) => (
                              <div key={st.id} className="text-xs text-slate-700">
                                <span className="font-semibold text-slate-900">
                                  {st.name}
                                </span>{' '}
                                <span className="text-[11px] text-sky-700 font-medium">
                                  ({formatClassGroupLabel(st.classGroup)})
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-amber-600 italic text-[11px]">
                            Belum ditautkan ke santri
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {acc.active ? (
                          <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                            <UserX className="w-3.5 h-3.5" />
                            <span>Nonaktif</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {acc.primaryStudent && (
                            <>
                              <button
                                type="button"
                                onClick={() => setWaStudentId(acc.primaryStudent!.id)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>WA</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPinTargetStudent(acc.primaryStudent!);
                                  setPinNewValue(generateSecureRandomPin());
                                  setIssuedOneTimePin(null);
                                  setCopiedOneTimePin(false);
                                  setPinError('');
                                }}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Reset PIN</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditWaliModal(acc)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                            title="Edit data & tautan Wali Murid"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmTarget(acc)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                            title="Hapus akun Wali Murid"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredWaliAccounts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#5A655E]">
                      {waliAccounts.length === 0
                        ? 'Belum ada akun wali.'
                        : 'Akun tidak ditemukan.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* TAB: RESET PIN PER SANTRI */
        <div className="space-y-4">
          <div className="px-5 py-3 border-b border-[#EFECE3] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-[#5A655E]">
              Reset otomatis berlaku ke seluruh anak satu nomor WA.
            </div>
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#5A655E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={waliSearch}
                onChange={(e) => setWaliSearch(e.target.value)}
                placeholder="Cari wali, santri, WA..."
                className="w-full min-h-[36px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E6E1D6] bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Nama Santri</th>
                  <th className="py-2.5 px-4 font-semibold">Wali Murid &amp; No. WhatsApp</th>
                  <th className="py-2.5 px-4 font-semibold">PIN Saat Ini</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {waliPinStudents.map((stu) => {
                  const normalized = normalizeWhatsAppPhone(stu.parentPhone);
                  const siblingCount = students.filter(
                    (x) =>
                      !x.archived &&
                      normalized &&
                      normalizeWhatsAppPhone(x.parentPhone) === normalized
                  ).length;
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="text-[11px] text-slate-500">
                          NIS {stu.nis} · Kelompok {formatClassGroupLabel(stu.classGroup)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{stu.parentName}</div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-sky-700">
                          <Smartphone className="w-3 h-3" />
                          <span>{normalized || stu.parentPhone || '-'}</span>
                          {siblingCount > 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-sans font-semibold">
                              {siblingCount} Anak Terhubung
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {stu.pinMustChange ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                            <Lock className="w-3 h-3 text-amber-600" />
                            <span>PIN Awal / Sementara</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            <span>PIN Terenkripsi</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setWaStudentId(stu.id)}
                            className="min-h-[32px] px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                            title="Kirim panduan login ke Wali Murid"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>Kirim WA</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPinTargetStudent(stu);
                              setPinNewValue(generateSecureRandomPin());
                              setIssuedOneTimePin(null);
                              setCopiedOneTimePin(false);
                              setPinError('');
                            }}
                            className="min-h-[32px] px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset PIN</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {waliPinStudents.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Data santri / wali murid tidak ditemukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Reset PIN Wali Murid */}
      {pinTargetStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Reset PIN Login Wali Murid
              </h4>
              <button
                type="button"
                onClick={() => {
                  setPinTargetStudent(null);
                  setIssuedOneTimePin(null);
                }}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {issuedOneTimePin ? (
              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-center">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="w-4 h-4" />
                    <span>PIN Sementara Berhasil Dibuat &amp; Dienkripsi</span>
                  </div>
                  <div className="text-2xl font-mono-num font-extrabold tracking-[0.35em] text-slate-900 py-2 bg-white rounded-xl border border-emerald-200">
                    {issuedOneTimePin}
                  </div>
                  <p className="text-[11px] text-emerald-900 leading-relaxed">
                    PIN ini <strong>hanya ditampilkan sekali</strong> di layar ini. Sampaikan
                    secara privat ke <strong>{pinTargetStudent.parentName}</strong>. Setelah login,
                    Wali Murid akan diarahkan mengganti dengan PIN pribadinya.
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const phone =
                        normalizeWhatsAppPhone(pinTargetStudent.parentPhone) ||
                        pinTargetStudent.parentPhone;
                      const msg = `Assalamu'alaikum Ayah/Bunda ${pinTargetStudent.parentName}. PIN sementara Portal Wali Murid untuk ananda ${pinTargetStudent.name} (${phone}) adalah: ${issuedOneTimePin}. Demi keamanan, segera ganti PIN Anda setelah berhasil masuk.`;
                      void navigator.clipboard?.writeText(msg);
                      setCopiedOneTimePin(true);
                    }}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedOneTimePin ? 'Pesan & PIN Disalin' : 'Salin Pesan + PIN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPinTargetStudent(null);
                      setIssuedOneTimePin(null);
                    }}
                    className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetPinSubmit} className="p-5 space-y-3.5">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                  <div className="font-bold text-slate-900">
                    {pinTargetStudent.parentName}
                  </div>
                  <div className="text-slate-600">
                    Wali dari <strong>{pinTargetStudent.name}</strong> (
                    {formatClassGroupLabel(pinTargetStudent.classGroup)})
                  </div>
                  <div className="font-mono-num text-sky-700 font-semibold">
                    No. WA:{' '}
                    {normalizeWhatsAppPhone(pinTargetStudent.parentPhone) ||
                      pinTargetStudent.parentPhone}
                  </div>
                </div>

                {pinError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{pinError}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      PIN Sementara Baru (6 Digit Angka Acak)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPinNewValue(generateSecureRandomPin());
                        setPinError('');
                      }}
                      className="text-[11px] font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Acak PIN</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={pinNewValue}
                    onChange={(e) => {
                      setPinNewValue(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setPinError('');
                    }}
                    placeholder="6 digit acak aman"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num font-bold tracking-[0.25em] text-center"
                    required
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPinTargetStudent(null)}
                    className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingPin}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                  >
                    {savingPin ? 'Menyimpan...' : 'Simpan & Enkripsi PIN'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah Wali Murid (WhatsApp + PIN 6 Digit) */}
      {showAddWaliModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Tambah Wali Murid (Login WhatsApp + PIN)
              </h4>
              <button
                type="button"
                onClick={() => setShowAddWaliModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddWaliSubmit} className="p-5 space-y-3.5 overflow-y-auto">
              {waliFormError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{waliFormError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Lengkap Wali Murid (Ayah / Bunda)
                </label>
                <input
                  type="text"
                  value={waliFullName}
                  onChange={(e) => setWaliFullName(e.target.value)}
                  placeholder="Contoh: Ibu Siti Maryam"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor WhatsApp (08...)
                  </label>
                  <input
                    type="tel"
                    value={waliPhone}
                    onChange={(e) => setWaliPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      PIN Awal Acak (6 Digit)
                    </label>
                    <button
                      type="button"
                      onClick={() => setWaliPin(generateSecureRandomPin())}
                      className="text-[11px] font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Acak</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={waliPin}
                    onChange={(e) =>
                      setWaliPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="6 digit aman"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num font-bold tracking-[0.2em]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Penautan Data Santri (Anak)
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setWaliStudentMode('existing')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      waliStudentMode === 'existing'
                        ? 'bg-white text-teal-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pilih Santri Terdaftar
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaliStudentMode('new')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      waliStudentMode === 'new'
                        ? 'bg-white text-teal-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    + Sekaligus Santri Baru
                  </button>
                </div>

                {waliStudentMode === 'existing' ? (
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 grid grid-cols-1 gap-1">
                    {students
                      .filter((st) => !st.archived)
                      .map((st) => {
                        const checked = waliSelectedStudentIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                              checked
                                ? 'bg-teal-50 text-teal-900 font-semibold'
                                : 'hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setWaliSelectedStudentIds((prev) =>
                                    toggleStudentSelection(prev, st.id)
                                  )
                                }
                              />
                              <span className="truncate">
                                {st.name} ({formatClassGroupLabel(st.classGroup)})
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[130px]">
                              {st.parentName || 'Belum ada wali'}
                            </span>
                          </label>
                        );
                      })}
                    {students.filter((st) => !st.archived).length === 0 && (
                      <div className="py-4 text-center text-xs text-slate-500">
                        Belum ada santri terdaftar. Gunakan tab &quot;+ Sekaligus Santri Baru&quot;.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Nama Lengkap Santri
                        </label>
                        <input
                          type="text"
                          value={waliNewStudentName}
                          onChange={(e) => setWaliNewStudentName(e.target.value)}
                          placeholder="Contoh: Aisyah Humaira"
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                          required={waliStudentMode === 'new'}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Nama Panggilan
                        </label>
                        <input
                          type="text"
                          value={waliNewStudentNickname}
                          onChange={(e) => setWaliNewStudentNickname(e.target.value)}
                          placeholder="Contoh: Aisyah"
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Jenis Kelamin
                        </label>
                        <select
                          value={waliNewStudentGender}
                          onChange={(e) =>
                            setWaliNewStudentGender(e.target.value as 'L' | 'P')
                          }
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                        >
                          <option value="L">Laki-laki (L)</option>
                          <option value="P">Perempuan (P)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Kelompok Kelas
                        </label>
                        <select
                          value={waliNewStudentClass}
                          onChange={(e) =>
                            setWaliNewStudentClass(e.target.value as ClassGroup)
                          }
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                        >
                          {CLASS_OPTIONS.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls === 'PG'
                                ? 'PG (Play Group)'
                                : formatClassGroupLabel(cls)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Alamat (Opsional)
                      </label>
                      <input
                        type="text"
                        value={waliNewStudentAddress}
                        onChange={(e) => setWaliNewStudentAddress(e.target.value)}
                        placeholder="Alamat tempat tinggal"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddWaliModal(false)}
                  className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWali}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  {savingWali ? 'Menyimpan...' : 'Simpan Wali Murid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Data Wali Murid */}
      {editWaliTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Edit Data Wali Murid
              </h4>
              <button
                type="button"
                onClick={() => setEditWaliTarget(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditWaliSave} className="p-5 space-y-3.5 overflow-y-auto">
              {editWaliError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editWaliError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Lengkap Wali Murid
                </label>
                <input
                  type="text"
                  value={editWaliName}
                  onChange={(e) => setEditWaliName(e.target.value)}
                  placeholder="Nama Ayah / Bunda"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor WhatsApp (08...)
                  </label>
                  <input
                    type="tel"
                    value={editWaliPhone}
                    onChange={(e) => setEditWaliPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Ubah PIN (Opsional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setEditWaliPin(generateSecureRandomPin())}
                      className="text-[11px] font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Acak</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={editWaliPin}
                    onChange={(e) =>
                      setEditWaliPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="Kosongkan agar PIN tetap"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-num font-bold tracking-[0.15em]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Santri (Anak) yang Ditautkan
                </label>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 grid grid-cols-1 gap-1">
                  {students
                    .filter((st) => !st.archived)
                    .map((st) => {
                      const checked = editWaliStudentIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                            checked
                              ? 'bg-teal-50 text-teal-900 font-semibold'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setEditWaliStudentIds((prev) =>
                                  toggleStudentSelection(prev, st.id)
                                )
                              }
                            />
                            <span className="truncate">
                              {st.name} ({formatClassGroupLabel(st.classGroup)})
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0 truncate max-w-[130px]">
                            {st.parentName || 'Belum ada wali'}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditWaliTarget(null)}
                  className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditWali}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold"
                >
                  {savingEditWali ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Akun Wali Murid */}
      {deleteConfirmTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !deletingAccount && setDeleteConfirmTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-slate-900">
                  Hapus Akun Wali Murid?
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Anda akan menghapus akses akun{' '}
                  <strong className="text-slate-900">
                    {deleteConfirmTarget.fullName}
                  </strong>{' '}
                  (data login No. WA &amp; PIN pada profil santri tertaut akan dilepas, namun data santri tetap aman).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteConfirmTarget(null)}
                className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleConfirmDeleteAccount()}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingAccount ? 'Menghapus...' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppComposerModal
        open={waStudentId !== null}
        onClose={() => setWaStudentId(null)}
        title="Kirim Pesan WhatsApp ke Wali Murid"
        subtitle="Kirimkan info login, PIN 6 digit, atau informasi sekolah lainnya langsung ke WhatsApp Wali Murid."
        contacts={waliContacts}
        initialContactId={waStudentId || undefined}
      />
      </section>
    </div>
  );
};
