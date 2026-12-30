import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { UnitFilterMode, YayasanRole } from '../../types/school';
import {
  isOfficialLetterAuthorizedRole,
  LETTER_CATEGORIES,
  LETTER_STATUSES,
  LETTER_UNITS,
  LetterCategoryCode,
  LetterStatus,
  LetterUnitCode,
  OfficialLetter,
} from '../../types/surat';
import {
  createOfficialLetter,
  deleteOfficialLetter,
  fetchNextOfficialLetterNumber,
  fetchOfficialLetterFileBlob,
  fetchOfficialLetters,
  updateOfficialLetter,
  uploadOfficialLetterAttachment,
} from '../../services/suratService';
import { exportOfficialLettersExcel } from '../../utils/excelExport';
import { formatDateDMY } from '../../utils/formatters';
import {
  formatLetterFileSize,
  formatOfficialLetterNumber,
  getLetterCategoryShortLabel,
  getLetterUnitLabel,
  getLetterUnitShortLabel,
  getTodayIsoDate,
  PreparedLetterAttachment,
  prepareOfficialLetterFile,
} from '../../utils/suratHelpers';
import { getUnitTheme } from '../../utils/unitTheme';

type UnitFilterOption = 'ALL' | LetterUnitCode;

interface AgendaSuratResmiPanelProps {
  activeRole: YayasanRole;
  unitScope?: UnitFilterMode;
}

const STATUS_BADGE_MAP: Record<LetterStatus, string> = {
  Draft: 'bg-[#FBF6E9] text-[#7D5E10] border-[#E5D3A3]',
  Terkirim: 'bg-[#EEF3FA] text-[#1B3B6F] border-[#C9D8EE]',
  Diarsipkan: 'bg-[#EAF7F6] text-[#0F766E] border-[#B5E0DC]',
};

function getDefaultUnitForRole(role: YayasanRole): LetterUnitCode {
  if (role === 'kepala_tpa') return 'TPA-MJ';
  if (role === 'admin') return 'RA-MJ';
  return 'YMJ';
}

export const AgendaSuratResmiPanel: React.FC<AgendaSuratResmiPanelProps> = ({
  activeRole,
  unitScope,
}) => {
  const { currentSession, pushToast } = useSchool();
  const resolvedUnitScope: UnitFilterMode =
    unitScope ??
    (activeRole === 'admin' ? 'RA' : activeRole === 'kepala_tpa' ? 'TPA' : 'ALL');
  const unitTheme = getUnitTheme(resolvedUnitScope);

  const isAuthorized =
    isOfficialLetterAuthorizedRole(currentSession?.role) &&
    isOfficialLetterAuthorizedRole(activeRole);

  const [letters, setLetters] = useState<OfficialLetter[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string>('');
  const [storageBucket, setStorageBucket] = useState<string>('arsip-surat-resmi');

  // Create form state
  const [showCreateForm, setShowCreateForm] = useState<boolean>(true);
  const [unitCode, setUnitCode] = useState<LetterUnitCode>(() => getDefaultUnitForRole(activeRole));
  const [categoryCode, setCategoryCode] = useState<LetterCategoryCode>('ED');
  const [letterDate, setLetterDate] = useState<string>(() => getTodayIsoDate());
  const [subject, setSubject] = useState<string>('');
  const [recipient, setRecipient] = useState<string>('');
  const [authorName, setAuthorName] = useState<string>(
    () => currentSession?.fullName || currentSession?.username || ''
  );
  const [status, setStatus] = useState<LetterStatus>('Draft');
  const [notes, setNotes] = useState<string>('');
  const [attachment, setAttachment] = useState<PreparedLetterAttachment | null>(null);
  const [fileError, setFileError] = useState<string>('');
  const [preparingFile, setPreparingFile] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Live next-number preview from Supabase
  const [previewNumber, setPreviewNumber] = useState<string>(() =>
    formatOfficialLetterNumber(1, getDefaultUnitForRole(activeRole), 'ED', getTodayIsoDate())
  );
  const [loadingPreviewNum, setLoadingPreviewNum] = useState<boolean>(false);
  const [lastCreatedLetter, setLastCreatedLetter] = useState<OfficialLetter | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Table filter & search state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [unitFilter, setUnitFilter] = useState<UnitFilterOption>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<LetterCategoryCode | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<LetterStatus | 'ALL'>('ALL');

  // Row-level upload / status / edit / delete states
  const [uploadingRowId, setUploadingRowId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const rowFileInputRef = useRef<HTMLInputElement | null>(null);
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingRowUploadTargetRef = useRef<OfficialLetter | null>(null);

  // Edit modal state
  const [editingLetter, setEditingLetter] = useState<OfficialLetter | null>(null);
  const [editUnitCode, setEditUnitCode] = useState<LetterUnitCode>('YMJ');
  const [editCategoryCode, setEditCategoryCode] = useState<LetterCategoryCode>('ED');
  const [editLetterDate, setEditLetterDate] = useState<string>('');
  const [editSubject, setEditSubject] = useState<string>('');
  const [editRecipient, setEditRecipient] = useState<string>('');
  const [editAuthorName, setEditAuthorName] = useState<string>('');
  const [editStatus, setEditStatus] = useState<LetterStatus>('Draft');
  const [editNotes, setEditNotes] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<OfficialLetter | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // Inline File Preview Modal state
  const [previewLetter, setPreviewLetter] = useState<OfficialLetter | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewMimeType, setPreviewMimeType] = useState<string>('');
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string>('');
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  useEffect(() => {
    if (currentSession?.fullName && !authorName) {
      setAuthorName(currentSession.fullName);
    }
  }, [currentSession?.fullName, authorName]);

  // Revoke preview object URL on cleanup
  useEffect(() => {
    return () => {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
      }
    };
  }, [previewBlobUrl]);

  const loadLetters = useCallback(async (isManualRefresh = false) => {
    if (!isAuthorized) return;
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError('');
    try {
      const res = await fetchOfficialLetters();
      setLetters(res.letters);
      setStorageBucket(res.storageBucket || 'arsip-surat-resmi');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memuat data buku agenda surat resmi.';
      setLoadError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    void loadLetters(false);
  }, [loadLetters]);

  // Live next letter number calculation directly from Supabase
  const refreshNextNumber = useCallback(async () => {
    if (!isAuthorized) return;
    setLoadingPreviewNum(true);
    try {
      const res = await fetchNextOfficialLetterNumber({
        unitCode,
        categoryCode,
        letterDate,
      });
      setPreviewNumber(res.letterNumber);
    } catch {
      // Local fallback preview while offline/retrying
      const year = Number(letterDate.slice(0, 4)) || new Date().getFullYear();
      const maxSeq = letters
        .filter((l) => l.unitCode === unitCode && l.year === year)
        .reduce((max, l) => Math.max(max, l.sequenceNumber || 0), 0);
      setPreviewNumber(formatOfficialLetterNumber(maxSeq + 1, unitCode, categoryCode, letterDate));
    } finally {
      setLoadingPreviewNum(false);
    }
  }, [isAuthorized, unitCode, categoryCode, letterDate, letters]);

  useEffect(() => {
    void refreshNextNumber();
  }, [refreshNextNumber]);

  const copyLetterNumber = async (letterNo: string, keyId: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(letterNo);
      } else {
        const ta = document.createElement('textarea');
        ta.value = letterNo;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(keyId);
      pushToast(`Nomor surat ${letterNo} berhasil disalin.`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === keyId ? null : prev));
      }, 2200);
    } catch {
      pushToast('Gagal menyalin nomor surat ke clipboard.', 'error');
    }
  };

  const handleCreateFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setFileError('');
    if (!file) return;

    setPreparingFile(true);
    try {
      const prepared = await prepareOfficialLetterFile(file);
      setAttachment(prepared);
      // Automatically promote default Draft status to Diarsipkan when signed archive file is attached
      setStatus((prev) => (prev === 'Draft' ? 'Diarsipkan' : prev));
      if (prepared.wasCompressed) {
        pushToast(
          `Gambar surat dikompresi otomatis (${formatLetterFileSize(prepared.originalSizeBytes)} → ${formatLetterFileSize(prepared.sizeBytes)}).`,
          'info'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'File arsip surat tidak valid.';
      setFileError(msg);
      pushToast(msg, 'error');
    } finally {
      setPreparingFile(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFileError('');
    if (!subject.trim()) {
      pushToast('Perihal / judul surat wajib diisi.', 'error');
      return;
    }
    if (!recipient.trim()) {
      pushToast('Tujuan surat wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createOfficialLetter({
        unitCode,
        categoryCode,
        letterDate,
        subject: subject.trim(),
        recipient: recipient.trim(),
        authorName: authorName.trim() || currentSession?.fullName || currentSession?.username || 'Pengurus',
        status,
        notes: notes.trim() || undefined,
        ...(attachment
          ? { fileDataUrl: attachment.dataUrl, fileName: attachment.fileName }
          : {}),
      });

      if (Array.isArray(res.letters)) {
        setLetters(res.letters);
      } else if (res.letter) {
        setLetters((prev) => [res.letter!, ...prev]);
      }

      if (res.letter) {
        setLastCreatedLetter(res.letter);
        pushToast(
          `Surat resmi ${res.letter.letterNumber} berhasil disimpan ke Supabase.`,
          'success'
        );
      }
      if (res.storageNotice) {
        pushToast(res.storageNotice, 'info');
      }

      // Reset form inputs for next entry
      setSubject('');
      setRecipient('');
      setNotes('');
      setAttachment(null);
      setStatus('Draft');
      setLetterDate(getTodayIsoDate());
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal menyimpan surat resmi ke Supabase.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const triggerRowFileUpload = (letter: OfficialLetter) => {
    pendingRowUploadTargetRef.current = letter;
    rowFileInputRef.current?.click();
  };

  const handleRowFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = pendingRowUploadTargetRef.current;
    pendingRowUploadTargetRef.current = null;
    if (!file || !target) return;

    setUploadingRowId(target.id);
    try {
      const prepared = await prepareOfficialLetterFile(file);
      const res = await uploadOfficialLetterAttachment(target.id, {
        fileDataUrl: prepared.dataUrl,
        fileName: prepared.fileName,
        markArchived: true,
      });

      if (Array.isArray(res.letters)) {
        setLetters(res.letters);
      } else if (res.letter) {
        setLetters((prev) => prev.map((item) => (item.id === target.id ? res.letter! : item)));
      }

      // If preview modal is currently showing this letter, refresh its preview
      if (previewLetter && previewLetter.id === target.id && res.letter) {
        void openFilePreview(res.letter);
      }

      pushToast(
        `Arsip file surat ${target.letterNumber} berhasil diunggah (${formatLetterFileSize(prepared.sizeBytes)}).`,
        'success'
      );
      if (res.storageNotice) {
        pushToast(res.storageNotice, 'info');
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal mengunggah file arsip surat.',
        'error'
      );
    } finally {
      setUploadingRowId(null);
    }
  };

  const handleQuickStatusChange = async (letter: OfficialLetter, nextStatus: LetterStatus) => {
    if (letter.status === nextStatus) return;
    setUpdatingStatusId(letter.id);
    try {
      const res = await updateOfficialLetter(letter.id, { status: nextStatus });
      if (Array.isArray(res.letters)) {
        setLetters(res.letters);
      } else if (res.letter) {
        setLetters((prev) => prev.map((item) => (item.id === letter.id ? res.letter! : item)));
      }
      pushToast(`Status surat ${letter.letterNumber} diubah ke ${nextStatus}.`, 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal memperbarui status surat.',
        'error'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const openEditModal = (letter: OfficialLetter) => {
    setEditingLetter(letter);
    setEditUnitCode(letter.unitCode);
    setEditCategoryCode(letter.categoryCode);
    setEditLetterDate(letter.letterDate);
    setEditSubject(letter.subject);
    setEditRecipient(letter.recipient);
    setEditAuthorName(letter.authorName);
    setEditStatus(letter.status);
    setEditNotes(letter.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLetter) return;
    if (!editSubject.trim() || !editRecipient.trim()) {
      pushToast('Perihal dan tujuan surat wajib diisi.', 'error');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateOfficialLetter(editingLetter.id, {
        unitCode: editUnitCode,
        categoryCode: editCategoryCode,
        letterDate: editLetterDate,
        subject: editSubject.trim(),
        recipient: editRecipient.trim(),
        authorName: editAuthorName.trim() || editingLetter.authorName,
        status: editStatus,
        notes: editNotes.trim(),
      });
      if (Array.isArray(res.letters)) {
        setLetters(res.letters);
      } else if (res.letter) {
        setLetters((prev) =>
          prev.map((item) => (item.id === editingLetter.id ? res.letter! : item))
        );
      }
      pushToast(
        `Perubahan surat ${res.letter?.letterNumber || editingLetter.letterNumber} tersimpan.`,
        'success'
      );
      setEditingLetter(null);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan surat.',
        'error'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteOfficialLetter(deleteTarget.id);
      if (Array.isArray(res.letters)) {
        setLetters(res.letters);
      } else {
        setLetters((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      }
      if (lastCreatedLetter?.id === deleteTarget.id) {
        setLastCreatedLetter(null);
      }
      pushToast(`Surat ${deleteTarget.letterNumber} berhasil dihapus dari arsip.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal menghapus surat.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const closePreviewModal = () => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
    }
    setPreviewBlobUrl(null);
    setPreviewLetter(null);
    setPreviewMimeType('');
    setPreviewFileName('');
    setPreviewError('');
    setPreviewZoom(1);
  };

  const openFilePreview = async (letter: OfficialLetter) => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(null);
    }
    setPreviewLetter(letter);
    setPreviewLoading(true);
    setPreviewError('');
    setPreviewZoom(1);
    try {
      const { blob, mimeType, fileName } = await fetchOfficialLetterFileBlob(letter.id);
      const url = URL.createObjectURL(blob);
      setPreviewBlobUrl(url);
      setPreviewMimeType(mimeType);
      setPreviewFileName(letter.fileName || fileName);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Gagal membuka pratinjau file arsip.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const triggerDownloadCurrentPreview = () => {
    if (!previewBlobUrl || !previewLetter) return;
    const ext =
      previewMimeType === 'application/pdf'
        ? 'pdf'
        : previewMimeType === 'image/png'
          ? 'png'
          : 'jpg';
    const safeNo = previewLetter.letterNumber.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileName = previewFileName || `Surat_${safeNo}.${ext}`;
    const link = document.createElement('a');
    link.href = previewBlobUrl;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredLetters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return letters.filter((item) => {
      if (unitFilter !== 'ALL' && item.unitCode !== unitFilter) return false;
      if (categoryFilter !== 'ALL' && item.categoryCode !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.letterNumber.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.recipient.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    });
  }, [letters, searchQuery, unitFilter, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: letters.length,
      ymj: letters.filter((l) => l.unitCode === 'YMJ').length,
      ra: letters.filter((l) => l.unitCode === 'RA-MJ').length,
      tpa: letters.filter((l) => l.unitCode === 'TPA-MJ').length,
      mt: letters.filter((l) => l.unitCode === 'MT-MJ').length,
      archivedWithFile: letters.filter((l) => Boolean(l.fileName)).length,
    };
  }, [letters]);

  const handleExportExcel = () => {
    if (filteredLetters.length === 0) {
      pushToast('Tidak ada data surat untuk diekspor sesuai filter saat ini.', 'info');
      return;
    }
    const filterLabel =
      unitFilter === 'ALL' ? 'Semua Unit' : getLetterUnitShortLabel(unitFilter);
    const filename = exportOfficialLettersExcel(filteredLetters, filterLabel);
    pushToast(`Buku Agenda Surat Resmi diekspor ke ${filename}.`, 'success');
  };

  // Defense-in-depth UI gate
  if (!isAuthorized) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Hidden input for row-level "Unggah / Ganti File" */}
      <input
        ref={rowFileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        className="hidden"
        onChange={handleRowFileChange}
      />

      {/* Header & Summary Strip */}
      <section className="rounded-2xl bg-white border border-[#E6E1D6] shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                resolvedUnitScope === 'RA'
                  ? 'bg-[#1B3B6F] text-white'
                  : resolvedUnitScope === 'TPA'
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#0B5E58] text-[#F5E7B8] border border-[#C59B27]/40'
              }`}
            >
              <FolderArchive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#1A2E23] tracking-tight font-serif-display">
                Agenda Surat Keluar Resmi &amp; Arsip Digital
              </h1>
              <p className="text-xs sm:text-sm text-[#5A655E] mt-0.5">
                Penomoran otomatis lintas unit (YMJ, RA-MJ, TPA-MJ, MT-MJ) dan penyimpanan arsip JPG/PDF langsung ke Supabase.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm ${
                showCreateForm
                  ? resolvedUnitScope === 'RA'
                    ? 'bg-[#1B3B6F] hover:bg-[#142D56]'
                    : resolvedUnitScope === 'TPA'
                      ? 'bg-[#0F766E] hover:bg-[#115E59]'
                      : 'bg-[#0B5E58] hover:bg-[#084743] border border-[#C59B27]/40'
                  : 'bg-[#D96B27] hover:bg-[#BF5819] shadow-[#D96B27]/20'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateForm ? 'Tutup Form Surat' : 'Buat & Arsipkan Surat Baru'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                resolvedUnitScope === 'RA'
                  ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] border-[#C9D8EE] text-[#1B3B6F]'
                  : resolvedUnitScope === 'TPA'
                    ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] border-[#B5E0DC] text-[#0F766E]'
                    : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] border-[#DFD2AE] text-[#0B5E58]'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Buku Agenda (Excel)</span>
            </button>
            <button
              type="button"
              onClick={() => void loadLetters(true)}
              disabled={refreshing}
              className="min-h-[38px] px-3 py-2 rounded-xl bg-[#F9F7F2] hover:bg-[#EFEAE0] border border-[#E6E1D6] text-[#1A2E23] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${unitTheme.accentText} ${refreshing ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-[#EFECE3]">
          <div className="rounded-xl bg-[#F9F7F2] border border-[#E6E1D6] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#5A655E]">Total Surat Keluar</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#1A2E23] mt-0.5">
              {stats.total}
            </div>
          </div>
          <div className="rounded-xl bg-[#F4EFE0]/85 border border-[#DFD2AE] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#0B5E58]">Yayasan (YMJ)</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#0B5E58] mt-0.5">
              {stats.ymj}
            </div>
          </div>
          <div className="rounded-xl bg-[#EEF3FA]/85 border border-[#C9D8EE] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#1B3B6F]">Unit RA (RA-MJ)</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#132B52] mt-0.5">
              {stats.ra}
            </div>
          </div>
          <div className="rounded-xl bg-[#EAF7F6]/85 border border-[#B5E0DC] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#0F766E]">Unit TPA (TPA-MJ)</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#115E59] mt-0.5">
              {stats.tpa}
            </div>
          </div>
          <div className="rounded-xl bg-[#FBF6E9]/85 border border-[#E5D3A3] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#8A6A16]">Majlis Ta&apos;lim (MT-MJ)</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#5C450B] mt-0.5">
              {stats.mt}
            </div>
          </div>
          <div className="rounded-xl bg-[#FDF3EC]/85 border border-[#ECC1A1] px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-[#B85316]">File Terarsip</div>
            <div className="text-xl font-extrabold font-mono-num tabular-nums text-[#8E3E0E] mt-0.5">
              {stats.archivedWithFile}
              <span className="text-xs font-semibold text-[#B85316]/80 ml-1">/ {stats.total}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Newly Created Letter Quick Copy Banner */}
      {lastCreatedLetter && (
        <div className="rounded-2xl bg-[#EAF7F6] border border-[#B5E0DC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#115E59]">
                Nomor Surat Resmi Berhasil Dibuat &amp; Disimpan ke Supabase
              </div>
              <div className="text-sm sm:text-base font-extrabold font-mono-num text-[#1A2E23] mt-0.5 break-all">
                {lastCreatedLetter.letterNumber}
              </div>
              <div className="text-xs text-[#0F766E] truncate mt-0.5">
                {lastCreatedLetter.subject} — Kepada: {lastCreatedLetter.recipient}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                void copyLetterNumber(lastCreatedLetter.letterNumber, `banner-${lastCreatedLetter.id}`)
              }
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              {copiedId === `banner-${lastCreatedLetter.id}` ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Salin Nomor Surat</span>
            </button>
            <button
              type="button"
              onClick={() => setLastCreatedLetter(null)}
              aria-label="Tutup pemberitahuan"
              className="p-2 rounded-lg text-[#0F766E] hover:bg-[#D5EFED]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create & Archive New Official Letter Form */}
      {showCreateForm && (
        <section className="rounded-2xl bg-white border border-[#E6E1D6] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFECE3] bg-[#F9F7F2]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#1A2E23]">
                Buat &amp; Arsipkan Surat Baru
              </h2>
              <p className="text-xs text-[#5A655E] mt-0.5">
                Nomor urut dihitung otomatis dari Supabase berdasarkan unit penerbit dan tahun berjalan.
              </p>
            </div>
            {/* Live Auto-Generated Letter Number Preview */}
            <div
              className={`rounded-xl bg-white border px-3.5 py-2 flex items-center gap-3 shadow-2xs ${
                unitCode === 'RA-MJ'
                  ? 'border-[#C9D8EE]'
                  : unitCode === 'TPA-MJ'
                    ? 'border-[#B5E0DC]'
                    : unitCode === 'MT-MJ'
                      ? 'border-[#E5D3A3]'
                      : 'border-[#DFD2AE]'
              }`}
            >
              <div className="min-w-0">
                <div
                  className={`text-[10px] font-semibold uppercase tracking-wide ${
                    unitCode === 'RA-MJ'
                      ? 'text-[#1B3B6F]'
                      : unitCode === 'TPA-MJ'
                        ? 'text-[#0F766E]'
                        : unitCode === 'MT-MJ'
                          ? 'text-[#8A6A16]'
                          : 'text-[#0B5E58]'
                  }`}
                >
                  Pratinjau Nomor Surat Otomatis
                </div>
                <div className="text-sm font-extrabold font-mono-num text-[#1A2E23] flex items-center gap-1.5">
                  {loadingPreviewNum && (
                    <Loader2 className={`w-3.5 h-3.5 animate-spin ${unitTheme.accentText}`} />
                  )}
                  <span>{previewNumber}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyLetterNumber(previewNumber, 'preview-number')}
                className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                  unitCode === 'RA-MJ'
                    ? 'bg-[#EEF3FA] hover:bg-[#DFE9F7] text-[#1B3B6F] border-[#C9D8EE]'
                    : unitCode === 'TPA-MJ'
                      ? 'bg-[#EAF7F6] hover:bg-[#D5EFED] text-[#0F766E] border-[#B5E0DC]'
                      : unitCode === 'MT-MJ'
                        ? 'bg-[#FBF6E9] hover:bg-[#F3E9CC] text-[#7D5E10] border-[#E5D3A3]'
                        : 'bg-[#F4EFE0] hover:bg-[#EAE1C9] text-[#0B5E58] border-[#DFD2AE]'
                }`}
              >
                {copiedId === 'preview-number' ? (
                  <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Salin Nomor Surat</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateSubmit} className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Unit Penerbit */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Unit Penerbit <span className="text-rose-500">*</span>
                </label>
                <select
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value as LetterUnitCode)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] font-medium focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                >
                  {LETTER_UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Kategori / Jenis Surat */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Kategori / Jenis Surat <span className="text-rose-500">*</span>
                </label>
                <select
                  value={categoryCode}
                  onChange={(e) => setCategoryCode(e.target.value as LetterCategoryCode)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] font-medium focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                >
                  {LETTER_CATEGORIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tanggal Surat */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Tanggal Surat <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={letterDate}
                  onChange={(e) => setLetterDate(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Perihal / Judul Surat */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Perihal / Judul Surat <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Undangan Rapat Wali Murid Semester Genap"
                  maxLength={240}
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] placeholder:text-[#8E9690] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                />
              </div>

              {/* Tujuan Surat */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Tujuan Surat (Kepada / Instansi / Wali Murid){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Contoh: Seluruh Wali Murid Unit RA & TPA Cendekia Nusantara"
                  maxLength={200}
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] placeholder:text-[#8E9690] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Pembuat / Penanggung Jawab */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Pembuat / Penanggung Jawab
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={140}
                  required
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/70 text-sm text-[#1A2E23] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                />
              </div>

              {/* Status Surat */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Status Surat
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LetterStatus)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] font-medium focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                >
                  {LETTER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Catatan Singkat (Opsional) */}
              <div>
                <label className="block text-xs font-bold text-[#1A2E23] mb-1.5">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan singkat arsip..."
                  maxLength={500}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-white text-sm text-[#1A2E23] placeholder:text-[#8E9690] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
                />
              </div>
            </div>

            {/* File Archive Uploader (Optional on Create) */}
            <div className="rounded-2xl border border-dashed border-[#D8D0C0] bg-[#F9F7F2]/80 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#1A2E23] flex items-center gap-1.5">
                    <Upload className={`w-4 h-4 ${unitTheme.accentText}`} />
                    <span>Unggah File Surat Resmi (JPG, JPEG, PNG, atau PDF — Opsional)</span>
                  </div>
                  <p className="text-[11px] text-[#5A655E] leading-relaxed">
                    Gambar JPG/PNG otomatis dikompresi di browser (lebar maks 1200px, kualitas 80%) agar hemat kuota storage namun tetap tajam. PDF maksimal 2 MB per file. File juga dapat disusulkan nanti setelah ditandatangani.
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <input
                    ref={createFileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={handleCreateFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={preparingFile}
                    onClick={() => createFileInputRef.current?.click()}
                    className={`min-h-[38px] px-3.5 py-2 rounded-xl bg-white border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                      resolvedUnitScope === 'RA'
                        ? 'hover:bg-[#EEF3FA] text-[#1B3B6F] border-[#C9D8EE]'
                        : resolvedUnitScope === 'TPA'
                          ? 'hover:bg-[#EAF7F6] text-[#0F766E] border-[#B5E0DC]'
                          : 'hover:bg-[#F4EFE0] text-[#0B5E58] border-[#DFD2AE]'
                    }`}
                  >
                    {preparingFile ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{attachment ? 'Ganti File Pilihan' : 'Pilih File JPG / PDF'}</span>
                  </button>
                </div>
              </div>

              {fileError && (
                <div className="mt-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{fileError}</span>
                </div>
              )}

              {attachment && (
                <div className="mt-3 rounded-xl bg-white border border-[#B5E0DC] px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {attachment.mimeType === 'application/pdf' ? (
                      <FileText className="w-5 h-5 text-[#B85316] shrink-0" />
                    ) : (
                      <FileImage className={`w-5 h-5 shrink-0 ${unitTheme.accentText}`} />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1A2E23] truncate">
                        {attachment.fileName}
                      </div>
                      <div className="text-[11px] text-[#0F766E] font-medium">
                        {attachment.wasCompressed
                          ? `Terkompresi otomatis (${attachment.dimensions?.width}×${attachment.dimensions?.height}px, 80%): ${formatLetterFileSize(attachment.originalSizeBytes)} → ${formatLetterFileSize(attachment.sizeBytes)}`
                          : `PDF siap diunggah (${formatLetterFileSize(attachment.sizeBytes)})`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="p-1.5 rounded-lg text-[#5A655E] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Hapus pilihan file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-[#5A655E]">
                Penyimpanan: <span className="font-semibold text-[#1A2E23]">Supabase Database &amp; Bucket {storageBucket}</span>
              </div>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="submit"
                  disabled={submitting || preparingFile}
                  className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#D96B27] hover:bg-[#BF5819] active:bg-[#A94C14] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-sm shadow-[#D96B27]/20 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderArchive className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? 'Menyimpan ke Supabase...'
                      : attachment
                        ? 'Simpan Nomor & Unggah Arsip Surat'
                        : 'Simpan Nomor Surat (File Menyusul)'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Buku Agenda Monitoring Table */}
      <section className="rounded-2xl bg-white border border-[#E6E1D6] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EFECE3] space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#1A2E23]">
                Buku Agenda Monitoring Surat Keluar
              </h2>
              <p className="text-xs text-[#5A655E]">
                Menampilkan {filteredLetters.length} dari {letters.length} surat resmi tercatat.
              </p>
            </div>

            {/* Unit Filter Segmented Tabs */}
            <div
              role="tablist"
              aria-label="Filter Unit Surat"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F0E6] border border-[#E6E1D6] overflow-x-auto max-w-full"
            >
              {(
                [
                  { id: 'ALL' as UnitFilterOption, label: 'Semua', count: stats.total },
                  { id: 'YMJ' as UnitFilterOption, label: 'Yayasan', count: stats.ymj },
                  { id: 'RA-MJ' as UnitFilterOption, label: 'RA', count: stats.ra },
                  { id: 'TPA-MJ' as UnitFilterOption, label: 'TPA', count: stats.tpa },
                  { id: 'MT-MJ' as UnitFilterOption, label: "Majlis Ta'lim", count: stats.mt },
                ] as const
              ).map((opt) => {
                const active = unitFilter === opt.id;
                const activeCls =
                  opt.id === 'RA-MJ'
                    ? 'bg-[#1B3B6F] text-white shadow-sm'
                    : opt.id === 'TPA-MJ'
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : opt.id === 'YMJ'
                        ? 'bg-[#0B5E58] text-white shadow-sm ring-1 ring-[#C59B27]/40'
                        : opt.id === 'MT-MJ'
                          ? 'bg-[#C59B27] text-white shadow-sm'
                          : unitTheme.activeTabBtn;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setUnitFilter(opt.id)}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                      active
                        ? activeCls
                        : 'text-[#5A655E] hover:text-[#1A2E23] hover:bg-white/70'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10px] font-bold leading-none ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-[#5A655E] border border-[#E6E1D6]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Secondary Filters */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-[#5A655E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor surat, perihal, tujuan, atau pembuat..."
                className="w-full min-h-[40px] pl-9 pr-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#F9F7F2]/60 focus:bg-white text-xs sm:text-sm text-[#1A2E23] placeholder:text-[#8E9690] focus:outline-none focus:ring-2 focus:ring-[#C59B27]/30 focus:border-[#C59B27]"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as LetterCategoryCode | 'ALL')
                }
                aria-label="Filter Jenis Surat"
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              >
                <option value="ALL">Semua Jenis Surat</option>
                {LETTER_CATEGORIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LetterStatus | 'ALL')}
                aria-label="Filter Status Surat"
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              >
                <option value="ALL">Semua Status</option>
                {LETTER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        {loadError ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="text-sm font-bold text-slate-900">Gagal Memuat Buku Agenda</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadLetters(true)}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Muat Ulang</span>
            </button>
          </div>
        ) : loading ? (
          <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
            <span className="text-xs font-medium">Memuat buku agenda surat dari Supabase...</span>
          </div>
        ) : filteredLetters.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <FolderArchive className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-800">
              {letters.length === 0
                ? 'Belum Ada Surat Keluar Resmi'
                : 'Tidak Ada Surat yang Cocok dengan Filter'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {letters.length === 0
                ? 'Gunakan form "Buat & Arsipkan Surat Baru" di atas untuk menerbitkan nomor surat otomatis dan mengarsipkan file JPG/PDF.'
                : 'Coba ubah kata kunci pencarian atau filter unit di atas.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Nomor Surat</th>
                  <th className="py-3 px-3">Tanggal</th>
                  <th className="py-3 px-3">Unit</th>
                  <th className="py-3 px-3">Jenis</th>
                  <th className="py-3 px-3">Perihal</th>
                  <th className="py-3 px-3">Tujuan</th>
                  <th className="py-3 px-3">Pembuat</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">File Arsip</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLetters.map((letter) => {
                  const unitMeta = LETTER_UNITS.find((u) => u.code === letter.unitCode);
                  const isRowUploading = uploadingRowId === letter.id;
                  const isStatusBusy = updatingStatusId === letter.id;
                  const hasFile = Boolean(letter.fileStorageType && letter.fileName);

                  return (
                    <tr
                      key={letter.id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      {/* Nomor Surat + Copy */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num font-bold text-slate-900">
                            {letter.letterNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyLetterNumber(letter.letterNumber, letter.id)}
                            title="Salin Nomor Surat"
                            className="p-1 rounded-md text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                          >
                            {copiedId === letter.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Tanggal */}
                      <td className="py-3.5 px-3 whitespace-nowrap font-mono-num text-slate-600">
                        {formatDateDMY(letter.letterDate)}
                      </td>

                      {/* Unit */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                            unitMeta?.badgeClass || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {unitMeta?.shortName || letter.unitCode}
                        </span>
                      </td>

                      {/* Jenis */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-700">
                          {getLetterCategoryShortLabel(letter.categoryCode)}
                        </span>
                      </td>

                      {/* Perihal */}
                      <td className="py-3.5 px-3 max-w-[230px]">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {letter.subject}
                        </div>
                        {letter.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                            {letter.notes}
                          </div>
                        )}
                      </td>

                      {/* Tujuan */}
                      <td className="py-3.5 px-3 max-w-[180px] text-slate-700 leading-snug">
                        {letter.recipient}
                      </td>

                      {/* Pembuat */}
                      <td className="py-3.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                        {letter.authorName}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <select
                          value={letter.status}
                          disabled={isStatusBusy}
                          onChange={(e) =>
                            void handleQuickStatusChange(letter, e.target.value as LetterStatus)
                          }
                          aria-label={`Status surat ${letter.letterNumber}`}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border focus:outline-none focus:ring-2 focus:ring-sky-500/30 cursor-pointer disabled:opacity-60 ${STATUS_BADGE_MAP[letter.status]}`}
                        >
                          {LETTER_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-slate-900">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* File Arsip */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {hasFile ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void openFilePreview(letter)}
                                className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Lihat / Unduh</span>
                              </button>
                              <button
                                type="button"
                                disabled={isRowUploading}
                                onClick={() => triggerRowFileUpload(letter)}
                                title="Ganti File Arsip (JPG/PNG/PDF)"
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                              >
                                {isRowUploading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Upload className="w-3 h-3" />
                                )}
                                <span>Ganti</span>
                              </button>
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1">
                              {letter.fileMimeType === 'application/pdf' ? (
                                <FileText className="w-3 h-3 text-rose-500 shrink-0" />
                              ) : (
                                <FileImage className="w-3 h-3 text-sky-500 shrink-0" />
                              )}
                              <span className="truncate max-w-[140px]" title={letter.fileName}>
                                {letter.fileName}
                              </span>
                              <span className="font-mono-num shrink-0">
                                ({formatLetterFileSize(letter.fileSizeBytes)})
                              </span>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isRowUploading}
                            onClick={() => triggerRowFileUpload(letter)}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            {isRowUploading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>Unggah / Ganti File</span>
                          </button>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(letter)}
                            title="Edit detail surat"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(letter)}
                            title="Hapus surat"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Inline Preview & Download Modal (JPG / PNG / PDF) */}
      {previewLetter && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Arsip Surat Resmi"
        >
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-sm font-extrabold text-slate-900">
                    {previewLetter.letterNumber}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    • {getLetterUnitLabel(previewLetter.unitCode)}
                  </span>
                </div>
                <div className="text-xs text-slate-600 truncate mt-0.5">
                  {previewLetter.subject} ({formatDateDMY(previewLetter.letterDate)})
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {previewMimeType.startsWith('image/') && previewBlobUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                      className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                      title="Perkecil"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-mono-num font-bold text-slate-600 min-w-[40px] text-center">
                      {Math.round(previewZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                      className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                      title="Perbesar"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void copyLetterNumber(previewLetter.letterNumber, `modal-${previewLetter.id}`)
                  }
                  className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copiedId === `modal-${previewLetter.id}` ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Salin Nomor</span>
                </button>
                <button
                  type="button"
                  disabled={!previewBlobUrl}
                  onClick={triggerDownloadCurrentPreview}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh File</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerRowFileUpload(previewLetter)}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-200/80 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Ganti</span>
                </button>
                <button
                  type="button"
                  onClick={closePreviewModal}
                  aria-label="Tutup pratinjau"
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-[360px] bg-slate-100 overflow-auto flex items-center justify-center p-4">
              {previewLoading ? (
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
                  <span className="text-xs font-medium">Memuat file arsip dari Supabase...</span>
                </div>
              ) : previewError ? (
                <div className="text-center space-y-2 max-w-md">
                  <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-900">Gagal Menampilkan File</div>
                  <p className="text-xs text-slate-600">{previewError}</p>
                </div>
              ) : previewBlobUrl && previewMimeType === 'application/pdf' ? (
                <iframe
                  src={previewBlobUrl}
                  title={`Pratinjau PDF ${previewLetter.letterNumber}`}
                  className="w-full h-[70vh] rounded-xl bg-white border border-slate-200 shadow-sm"
                />
              ) : previewBlobUrl ? (
                <div className="overflow-auto max-w-full max-h-[72vh] flex items-center justify-center">
                  <img
                    src={previewBlobUrl}
                    alt={`Arsip surat ${previewLetter.letterNumber}`}
                    style={{
                      transform: `scale(${previewZoom})`,
                      transformOrigin: 'top center',
                    }}
                    className="max-w-full h-auto rounded-lg shadow-md bg-white transition-transform duration-150"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingLetter && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Data Surat Resmi"
        >
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Edit Detail Surat Resmi</h3>
                <div className="text-xs font-mono-num text-sky-700 font-semibold mt-0.5">
                  {editingLetter.letterNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingLetter(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Unit</label>
                  <select
                    value={editUnitCode}
                    onChange={(e) => setEditUnitCode(e.target.value as LetterUnitCode)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium"
                  >
                    {LETTER_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Jenis Surat</label>
                  <select
                    value={editCategoryCode}
                    onChange={(e) => setEditCategoryCode(e.target.value as LetterCategoryCode)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium"
                  >
                    {LETTER_CATEGORIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={editLetterDate}
                    onChange={(e) => setEditLetterDate(e.target.value)}
                    required
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Perihal / Judul Surat
                </label>
                <input
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  maxLength={240}
                  required
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tujuan Surat</label>
                <input
                  type="text"
                  value={editRecipient}
                  onChange={(e) => setEditRecipient(e.target.value)}
                  maxLength={200}
                  required
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pembuat / Penanggung Jawab
                  </label>
                  <input
                    type="text"
                    value={editAuthorName}
                    onChange={(e) => setEditAuthorName(e.target.value)}
                    maxLength={140}
                    required
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as LetterStatus)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-medium"
                  >
                    {LETTER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  maxLength={500}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLetter(null)}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Hapus Surat Resmi"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Hapus Agenda Surat Resmi?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Surat bernomor{' '}
                  <span className="font-mono-num font-bold text-slate-900">
                    {deleteTarget.letterNumber}
                  </span>{' '}
                  ({deleteTarget.subject}) beserta file arsipnya akan dihapus permanen dari Supabase.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Hapus Permanen</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
