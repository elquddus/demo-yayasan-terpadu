import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CreditCard,
  ImageUp,
  Coins,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus, SavingsType, Student } from '../../types/school';
import {
  getDigitalCardMeta,
  resolveStudentFromQrCode,
} from '../../utils/digitalCardCanvas';
import { formatDateID, formatRupiah } from '../../utils/formatters';
import { getTodayIsoDate } from '../../utils/suratHelpers';
import { ProfileAvatar } from '../ProfileAvatar';

export type QrScannerInitialTab = 'absensi' | 'keuangan' | 'tabungan';

interface QrCardScannerModalProps {
  open: boolean;
  onClose: () => void;
  /** Default action tab when a card is scanned */
  defaultActionTab?: QrScannerInitialTab;
  /** Optional attendance date to default to (YYYY-MM-DD) */
  defaultDateIso?: string;
  /** Optional unit restriction (e.g. Guru TPA only scans TPA or Bendahara RA only RA) */
  allowedUnit?: 'ALL' | 'RA' | 'TPA';
  /** Whether the active role can settle bills directly (Bendahara / Admin / Pembina / Kepala TPA) */
  allowFinancePayment?: boolean;
  /** Whether the active role can input attendance directly */
  allowAttendanceInput?: boolean;
  /** Whether the active role can input RA savings deposit directly */
  allowSavingsInput?: boolean;
  /** Optional callback to open the student's digital card directly */
  onOpenDigitalCard?: (student: Student) => void;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

export const QrCardScannerModal: React.FC<QrCardScannerModalProps> = ({
  open,
  onClose,
  defaultActionTab = 'absensi',
  defaultDateIso,
  allowedUnit = 'ALL',
  allowFinancePayment = false,
  allowAttendanceInput = true,
  allowSavingsInput = true,
  onOpenDigitalCard,
}) => {
  const {
    students,
    bills,
    attendance,
    currentSession,
    updateStudentAttendance,
    payBills,
    recordTeacherSavingsDeposit,
    pushToast,
  } = useSchool();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanLockedRef = useRef<boolean>(false);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [manualInput, setManualInput] = useState<string>('');

  // Scanned student & quick action state
  const [scannedStudentId, setScannedStudentId] = useState<string | null>(null);
  const [activeActionTab, setActiveActionTab] = useState<QrScannerInitialTab>(defaultActionTab);
  const [attendanceDate, setAttendanceDate] = useState<string>(
    () => defaultDateIso || getTodayIsoDate()
  );
  const [savingsType, setSavingsType] = useState<SavingsType>('Tabungan Harian');
  const [savingsAmount, setSavingsAmount] = useState<number>(20000);
  const [actionFeedback, setActionFeedback] = useState<string>('');

  const scannedStudent = useMemo(
    () => (scannedStudentId ? students.find((s) => s.id === scannedStudentId) || null : null),
    [scannedStudentId, students]
  );
  const scannedMeta = useMemo(
    () => (scannedStudent ? getDigitalCardMeta(scannedStudent) : null),
    [scannedStudent]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus('idle');
  }, []);

  const handleDecodedPayload = useCallback(
    (rawValue: string) => {
      if (scanLockedRef.current) return;
      const found = resolveStudentFromQrCode(rawValue, students);
      if (!found) {
        pushToast(
          'QR Code Tidak Dikenali',
          'Data murid/santri tidak ditemukan di database aktif.',
          'amber'
        );
        return;
      }

      const meta = getDigitalCardMeta(found);
      if (allowedUnit !== 'ALL' && meta.unit !== allowedUnit) {
        pushToast(
          'Unit Tidak Sesuai',
          `${found.name} terdaftar di ${meta.unitDisplayName}, sedangkan sesi Anda berada di lingkup Unit ${allowedUnit}.`,
          'amber'
        );
        return;
      }

      scanLockedRef.current = true;
      stopCamera();
      setScannedStudentId(found.id);
      setActionFeedback('');

      // Enforce strict unit rule: TPA NEVER has Tabungan tab
      if (meta.isTPA) {
        setActiveActionTab(defaultActionTab === 'keuangan' ? 'keuangan' : 'absensi');
      } else {
        setActiveActionTab(defaultActionTab);
      }

      pushToast(
        `${meta.cardTitle} Terdeteksi`,
        `${found.name} (${meta.groupValue}) berhasil dipindai.`,
        'teal'
      );
    },
    [students, allowedUnit, stopCamera, defaultActionTab, pushToast]
  );

  const startCamera = useCallback(async () => {
    if (!open || scannedStudentId) return;
    stopCamera();
    scanLockedRef.current = false;
    setCameraError('');
    setCameraStatus('starting');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraStatus('error');
      setCameraError(
        'Kamera browser tidak tersedia pada perangkat ini. Anda dapat mengunggah foto QR kartu atau mencari NIS secara manual di bawah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      await video.play();
      setCameraStatus('active');

      // Native BarcodeDetector fast path + universal jsQR fallback
      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;
      let detector: BarcodeDetectorLike | null = null;
      if (typeof BarcodeDetectorCtor === 'function') {
        try {
          detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        } catch {
          detector = null;
        }
      }

      let lastFrameMs = 0;
      const tick = async (ts: number) => {
        if (scanLockedRef.current || !streamRef.current) return;
        const vid = videoRef.current;
        const cvs = canvasRef.current;

        if (vid && cvs && vid.readyState >= 2 && ts - lastFrameMs >= 160) {
          lastFrameMs = ts;
          const vw = vid.videoWidth;
          const vh = vid.videoHeight;
          if (vw > 0 && vh > 0) {
            if (detector) {
              try {
                const hits = await detector.detect(vid);
                const firstRaw = hits[0]?.rawValue;
                if (firstRaw) {
                  handleDecodedPayload(firstRaw);
                  return;
                }
              } catch {
                // fall through to jsQR
              }
            }

            const scale = Math.min(1, 640 / Math.max(vw, vh));
            const cw = Math.max(1, Math.round(vw * scale));
            const ch = Math.max(1, Math.round(vh * scale));
            cvs.width = cw;
            cvs.height = ch;
            const ctx = cvs.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(vid, 0, 0, cw, ch);
              const imgData = ctx.getImageData(0, 0, cw, ch);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                handleDecodedPayload(decoded.data);
                return;
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame((nextTs) => {
          void tick(nextTs);
        });
      };

      rafRef.current = requestAnimationFrame((nextTs) => {
        void tick(nextTs);
      });
    } catch (err) {
      setCameraStatus('error');
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Izin kamera ditolak oleh browser. Aktifkan izin kamera, atau gunakan unggah gambar QR / input NIS di bawah.'
          : 'Tidak dapat mengakses kamera perangkat. Anda tetap bisa memindai dari foto kartu QR atau ketik NIS/ID.';
      setCameraError(msg);
    }
  }, [open, scannedStudentId, facingMode, stopCamera, handleDecodedPayload]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setScannedStudentId(null);
      setManualInput('');
      setActionFeedback('');
      scanLockedRef.current = false;
      return;
    }
    if (defaultDateIso) {
      setAttendanceDate(defaultDateIso);
    }
    if (!scannedStudentId) {
      void startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, scannedStudentId, defaultDateIso, startCamera, stopCamera]);

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal membaca gambar.'));
        el.src = url;
      });
      URL.revokeObjectURL(url);

      const canvas = document.createElement('canvas');
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas tidak tersedia.');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!decoded?.data) {
        pushToast(
          'QR Code Tidak Terbaca',
          'Pastikan gambar kartu digital terlihat jelas dan tidak terpotong.',
          'amber'
        );
        return;
      }
      handleDecodedPayload(decoded.data);
    } catch (err) {
      pushToast(
        'Gagal Memindai Gambar',
        err instanceof Error ? err.message : 'File gambar tidak dapat dibaca.',
        'amber'
      );
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleDecodedPayload(manualInput.trim());
  };

  const handleRescan = () => {
    setScannedStudentId(null);
    setActionFeedback('');
    scanLockedRef.current = false;
  };

  // Current student's attendance status on chosen date
  const currentAttendanceStatus = useMemo<AttendanceStatus>(() => {
    if (!scannedStudent) return 'Belum Absen';
    const rec = attendance.find((a) => a.studentId === scannedStudent.id);
    if (!rec) return 'Belum Absen';
    if (rec.weeklyLog && rec.weeklyLog[attendanceDate]?.status) {
      return rec.weeklyLog[attendanceDate].status;
    }
    return rec.date === attendanceDate ? rec.status : 'Belum Absen';
  }, [scannedStudent, attendance, attendanceDate]);

  // Student's unpaid bills filtered strictly by unit rules (TPA never shows Tabungan Wajib)
  const studentUnpaidBills = useMemo(() => {
    if (!scannedStudent || !scannedMeta) return [];
    return bills.filter((b) => {
      if (b.studentId !== scannedStudent.id) return false;
      if (b.status === 'Lunas') return false;
      if (scannedMeta.isTPA && b.category === 'Tabungan Wajib') return false;
      return true;
    });
  }, [scannedStudent, scannedMeta, bills]);

  const handleQuickAttendance = (status: AttendanceStatus) => {
    if (!scannedStudent || !scannedMeta) return;
    updateStudentAttendance(scannedStudent.id, status, attendanceDate);
    setActionFeedback(
      `${scannedMeta.isTPA ? 'Absensi Mengaji' : 'Absensi Harian'} ${scannedStudent.name} (${formatDateID(attendanceDate)}) dicatat: ${status}.`
    );
  };

  const handleQuickPayBill = (billId: string, billTitle: string) => {
    if (!allowFinancePayment) return;
    const receipt = payBills([billId], 'Bayar Cash / Tunai di Kantor');
    if (receipt) {
      setActionFeedback(
        `Pembayaran ${billTitle} berhasil dilunasi tunai (${receipt.receiptNo}).`
      );
    }
  };

  const handleQuickSavingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedStudent || !scannedMeta || scannedMeta.isTPA) return;
    if (!Number.isFinite(savingsAmount) || savingsAmount <= 0) {
      pushToast('Nominal Tidak Valid', 'Masukkan nominal setoran tabungan lebih dari Rp 0.', 'amber');
      return;
    }
    const actorName = currentSession?.fullName || currentSession?.username || 'Guru / Bendahara';
    recordTeacherSavingsDeposit(scannedStudent.id, savingsAmount, actorName, savingsType);
    setActionFeedback(
      `Setoran ${savingsType} sebesar ${formatRupiah(savingsAmount)} untuk ${scannedStudent.name} berhasil dicatat.`
    );
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Kartu Murid dan Santri"
    >
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleScanImageFile}
      />

      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {scannedStudent && scannedMeta
                  ? `Profil ${scannedMeta.cardTitle} — ${scannedStudent.name}`
                  : 'Scan QR Kartu Murid / Santri'}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {scannedStudent && scannedMeta
                  ? `${scannedMeta.unitDisplayName} · ${scannedMeta.idLabel}: ${scannedStudent.nis}`
                  : 'Arahkan kamera HP ke QR Code pada Kartu Murid (RA) atau Kartu Santri (TPA)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemindai QR"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {!scannedStudent || !scannedMeta ? (
            <>
              {/* Camera Viewport */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[4/3] flex items-center justify-center border border-slate-200">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'}`}
                />

                {cameraStatus === 'active' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border-2 border-sky-400 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] relative">
                      <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-white rounded-tl-lg" />
                      <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-white rounded-tr-lg" />
                      <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-white rounded-bl-lg" />
                      <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-white rounded-br-lg" />
                    </div>
                  </div>
                )}

                {cameraStatus === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white px-6 text-center">
                    <Camera className="w-7 h-7 text-sky-400 animate-pulse" />
                    <span className="text-xs font-medium">Menyalakan kamera perangkat...</span>
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-slate-200 px-6 text-center bg-slate-900">
                    <AlertCircle className="w-7 h-7 text-amber-400" />
                    <p className="text-xs leading-relaxed max-w-sm">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Coba Nyalakan Kamera</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Camera Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                    }
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{facingMode === 'environment' ? 'Kamera Belakang' : 'Kamera Depan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ImageUp className="w-3.5 h-3.5" />
                    <span>Scan dari Foto Kartu</span>
                  </button>
                </div>
              </div>

              {/* Manual NIS / QR Fallback */}
              <form
                onSubmit={handleManualLookup}
                className="pt-3 border-t border-slate-100 flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Atau ketik Nomor Induk (NIS) / ID kartu secara manual..."
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Cari
                </button>
              </form>
            </>
          ) : (
            /* SCANNED STUDENT PROFILE & UNIT-SPECIFIC QUICK ACTIONS */
            <div className="space-y-4">
              {/* Student Profile Summary */}
              <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ProfileAvatar
                    src={scannedStudent.photoUrl}
                    name={scannedStudent.name}
                    size="lg"
                    tone={scannedMeta.isTPA ? 'emerald' : 'sky'}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-sky-700">
                      {scannedMeta.cardTitle} · {scannedMeta.unitDisplayName}
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 truncate">
                      {scannedStudent.name}
                    </h4>
                    <div className="text-xs text-slate-600 font-mono-num">
                      {scannedMeta.idLabel}: {scannedStudent.nis} · {scannedMeta.groupValue}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenDigitalCard && (
                    <button
                      type="button"
                      onClick={() => onOpenDigitalCard(scannedStudent)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Lihat Kartu</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRescan}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Scan Lain</span>
                  </button>
                </div>
              </div>

              {actionFeedback && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionFeedback}</span>
                </div>
              )}

              {/* Unit-Aware Action Tabs (TPA strictly hides Tabungan!) */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveActionTab('absensi')}
                  className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    activeActionTab === 'absensi'
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{scannedMeta.isTPA ? 'Absensi Mengaji' : 'Absensi Harian'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveActionTab('keuangan')}
                  className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    activeActionTab === 'keuangan'
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>{scannedMeta.isTPA ? 'Infaq / Syahriah TPA' : 'SPP / Infaq'}</span>
                </button>

                {/* Tabungan ONLY for Unit RA — strictly hidden for Unit TPA */}
                {!scannedMeta.isTPA && (
                  <button
                    type="button"
                    onClick={() => setActiveActionTab('tabungan')}
                    className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      activeActionTab === 'tabungan'
                        ? 'bg-sky-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>Setoran Tabungan</span>
                  </button>
                )}
              </div>

              {/* TAB 1: ABSENSI HARIAN / ABSENSI MENGAJI */}
              {activeActionTab === 'absensi' && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {scannedMeta.isTPA
                          ? 'Input Absensi Mengaji Santri TPA'
                          : 'Input Absensi Harian Murid RA'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Status tercatat saat ini:{' '}
                        <strong className="text-slate-800">{currentAttendanceStatus}</strong>
                      </div>
                    </div>
                    <input
                      type="date"
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-mono-num"
                    />
                  </div>

                  {allowAttendanceInput ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(['Hadir', 'Sakit', 'Izin', 'Alpa'] as AttendanceStatus[]).map((st) => {
                        const active = currentAttendanceStatus === st;
                        const activeCls =
                          st === 'Hadir'
                            ? 'bg-teal-600 text-white border-teal-600'
                            : st === 'Alpa'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-amber-500 text-white border-amber-500';
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleQuickAttendance(st)}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                              active
                                ? activeCls
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Status kehadiran hanya dapat diubah oleh Guru Kelas / Admin / Kepala Unit.
                    </p>
                  )}
                </div>
              )}

              {/* TAB 2: SPP / INFAQ (RA) OR INFAQ / SYAHRIAH TPA */}
              {activeActionTab === 'keuangan' && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {scannedMeta.isTPA
                          ? 'Tagihan Infaq / Syahriah TPA Belum Lunas'
                          : 'Tagihan SPP / Infaq Murid RA Belum Lunas'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {studentUnpaidBills.length > 0
                          ? `${studentUnpaidBills.length} pos tagihan menunggu pelunasan`
                          : 'Alhamdulillah, seluruh tagihan sudah lunas.'}
                      </div>
                    </div>
                  </div>

                  {studentUnpaidBills.length === 0 ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Tidak ada tunggakan tagihan aktif untuk {scannedStudent.name}.</span>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {studentUnpaidBills.map((bill) => (
                        <div
                          key={bill.id}
                          className="rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/50"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {bill.title} ({bill.month})
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {bill.category} ·{' '}
                              <span className="font-mono-num font-bold text-slate-800">
                                {formatRupiah(bill.amount)}
                              </span>{' '}
                              · {bill.status}
                            </div>
                          </div>
                          {allowFinancePayment ? (
                            <button
                              type="button"
                              onClick={() => handleQuickPayBill(bill.id, bill.title)}
                              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                            >
                              Bayar Tunai / Lunas
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
                              Pelunasan via Bendahara
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SETORAN TABUNGAN (STRICTLY UNIT RA ONLY) */}
              {activeActionTab === 'tabungan' && !scannedMeta.isTPA && (
                <form
                  onSubmit={handleQuickSavingsSubmit}
                  className="rounded-2xl border border-slate-200 p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Input Setoran Tabungan Murid RA
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        Saldo Wajib: {formatRupiah(scannedStudent.mandatorySavingsBalance)} · Harian:{' '}
                        {formatRupiah(scannedStudent.dailySavingsBalance)}
                      </div>
                    </div>
                  </div>

                  {allowSavingsInput ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {(['Tabungan Harian', 'Tabungan Wajib'] as SavingsType[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setSavingsType(st);
                              setSavingsAmount(st === 'Tabungan Wajib' ? 20000 : 10000);
                            }}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                              savingsType === st
                                ? 'bg-sky-600 border-sky-600 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Nominal Setoran (Rp)
                        </label>
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          value={savingsAmount}
                          onChange={(e) => setSavingsAmount(Number(e.target.value))}
                          required
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num font-bold"
                        />
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {[5000, 10000, 20000, 50000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setSavingsAmount(preset)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-800 text-[11px] font-mono-num font-semibold"
                            >
                              {formatRupiah(preset)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                      >
                        Simpan Setoran {savingsType}
                      </button>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Input tabungan hanya tersedia untuk Wali Kelas RA / Bendahara RA / Admin.
                    </p>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
