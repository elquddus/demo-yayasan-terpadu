import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  GraduationCap,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  drawPromoFrame,
  PROMO_DURATION_SEC,
  PROMO_HEIGHT,
  PROMO_SCENES,
  PROMO_WIDTH,
  type PromoRenderAssets,
  type PromoSceneMeta,
  type PromoVersion,
} from '../../utils/promoCanvasRenderer';
import {
  recordPromoCanvasVideo,
  triggerLocalVideoDownload,
  type PromoExportProgress,
} from '../../utils/promoVideoRecorder';

const LOGO_ASSET_URL = '/logo-cendekia.jpg';

interface PromoVideoPageProps {
  onBack: () => void;
  backLabel?: string;
}

function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.min(PROMO_DURATION_SEC, Math.floor(seconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatVideoMB(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export const PromoVideoPage: React.FC<PromoVideoPageProps> = ({
  onBack,
  backLabel = 'Portal Login',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<PromoRenderAssets>({ logoImage: null });
  const playbackRafRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [version, setVersion] = useState<PromoVersion>('wali');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [displaySec, setDisplaySec] = useState<number>(0);

  // Recording / Auto-download state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSegment, setRecordingSegment] = useState<PromoSceneMeta | null>(null);
  const [renderProgress, setRenderProgress] = useState<PromoExportProgress>({
    percent: 0,
    elapsedSec: 0,
    durationSec: PROMO_DURATION_SEC,
    currentFrame: 0,
    totalFrames: PROMO_DURATION_SEC * 30,
    stage: 'preparing',
    engine: 'webcodecs-mp4',
    width: PROMO_WIDTH,
    height: PROMO_HEIGHT,
    codecLabel: 'MP4 H.264',
    wakeLockActive: false,
  });
  const [downloadNotice, setDownloadNotice] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const renderAt = useCallback(
    (sec: number, activeVersion: PromoVersion = version) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawPromoFrame(ctx, activeVersion, sec, assetsRef.current);
    },
    [version]
  );

  // Preload official Yayasan logo & wait for web fonts so Canvas text/logo are razor-sharp
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      assetsRef.current = { logoImage: img };
      renderAt(currentTimeRef.current);
    };
    img.onerror = () => {
      if (!active) return;
      assetsRef.current = { logoImage: null };
      renderAt(currentTimeRef.current);
    };
    img.src = LOGO_ASSET_URL;

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (active) renderAt(currentTimeRef.current);
      });
    }

    return () => {
      active = false;
    };
  }, [renderAt]);

  // Live preview animation loop (paused automatically while MediaRecorder drives the canvas)
  useEffect(() => {
    if (isRecording) {
      if (playbackRafRef.current) {
        window.cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = 0;
      }
      lastFrameTimeRef.current = null;
      return;
    }

    renderAt(currentTimeRef.current, version);

    if (!isPlaying) {
      lastFrameTimeRef.current = null;
      return;
    }

    let lastUiUpdate = 0;
    const loop = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const deltaSec = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      let nextSec = currentTimeRef.current + deltaSec;
      if (nextSec >= PROMO_DURATION_SEC) {
        nextSec = 0; // Seamless preview loop
      }
      currentTimeRef.current = nextSec;
      renderAt(nextSec, version);

      if (now - lastUiUpdate > 120) {
        lastUiUpdate = now;
        setDisplaySec(nextSec);
      }

      playbackRafRef.current = window.requestAnimationFrame(loop);
    };

    playbackRafRef.current = window.requestAnimationFrame(loop);

    return () => {
      if (playbackRafRef.current) {
        window.cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = 0;
      }
      lastFrameTimeRef.current = null;
    };
  }, [isPlaying, isRecording, renderAt, version]);

  // Cancel any in-progress recording if the user leaves the page
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSelectVersion = (nextVersion: PromoVersion) => {
    if (isRecording) return;
    setVersion(nextVersion);
    setDownloadNotice('');
    setErrorMsg('');
    currentTimeRef.current = 0;
    setDisplaySec(0);
    setIsPlaying(true);
    renderAt(0, nextVersion);
  };

  const handleRestartPreview = () => {
    if (isRecording) return;
    currentTimeRef.current = 0;
    setDisplaySec(0);
    setIsPlaying(true);
    renderAt(0, version);
  };

  const handleJumpToScene = (startSec: number) => {
    if (isRecording) return;
    currentTimeRef.current = startSec;
    setDisplaySec(startSec);
    renderAt(startSec, version);
  };

  const handleStartDownloadVideo = async (segment?: PromoSceneMeta) => {
    if (isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMsg('Kanvas animasi belum siap. Silakan muat ulang halaman.');
      return;
    }

    const targetStartSec = segment ? segment.startSec : 0;
    const targetDurationSec = segment
      ? Math.max(1, segment.endSec - segment.startSec)
      : PROMO_DURATION_SEC;

    setErrorMsg('');
    setDownloadNotice('');
    setRecordingSegment(segment ?? null);
    setRenderProgress({
      percent: 0,
      elapsedSec: 0,
      durationSec: targetDurationSec,
      currentFrame: 0,
      totalFrames: Math.round(targetDurationSec * 30),
      stage: 'preparing',
      engine: 'webcodecs-mp4',
      width: PROMO_WIDTH,
      height: PROMO_HEIGHT,
      codecLabel: 'Menyiapkan Encoder MP4 H.264...',
      wakeLockActive: false,
    });
    setIsPlaying(false);
    setIsRecording(true);
    currentTimeRef.current = targetStartSec;
    setDisplaySec(targetStartSec);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Wait one animation frame so top/bottom control bars completely hide before recording starts
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });

    try {
      const result = await recordPromoCanvasVideo({
        canvas,
        version,
        assets: assetsRef.current,
        fps: 30,
        segment,
        signal: controller.signal,
        onProgress: (progress) => {
          setRenderProgress(progress);
        },
      });

      triggerLocalVideoDownload(result.blob, result.fileName);
      const formatSummary =
        result.extension === 'mp4'
          ? `MP4 H.264 ${result.width}×${result.height} · ${result.durationSec} detik (${result.totalFrames.toLocaleString('id-ID')} frame)`
          : `${result.extension.toUpperCase()} ${result.width}×${result.height} · ${result.durationSec} detik`;
      const clipLabel = segment
        ? `Bagian ${segment.id} (${segment.label})`
        : 'Video lengkap';
      setDownloadNotice(
        `${clipLabel} "${result.fileName}" (${formatVideoMB(result.sizeBytes)} · ${formatSummary}) berhasil diunduh dan siap diputar di Galeri HP maupun WhatsApp.`
      );
      currentTimeRef.current = targetStartSec;
      setDisplaySec(targetStartSec);
      setIsPlaying(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal merekam video promo di browser.';
      if (!/dibatalkan/i.test(msg)) {
        setErrorMsg(msg);
      }
      currentTimeRef.current = targetStartSec;
      setDisplaySec(targetStartSec);
      setIsPlaying(true);
    } finally {
      abortControllerRef.current = null;
      setIsRecording(false);
      setRecordingSegment(null);
    }
  };

  const handleCancelRecording = () => {
    abortControllerRef.current?.abort();
  };

  const scenes = PROMO_SCENES[version];
  const activeSceneId =
    scenes.find((s) => displaySec >= s.startSec && displaySec < s.endSec)?.id ??
    scenes[scenes.length - 1].id;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* TOP CONTROL BAR — Automatically hidden while recording so zero controls appear on screen */}
      {!isRecording && (
        <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            {/* Left: Back & Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{backLabel}</span>
              </button>
              <div className="hidden sm:block min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  Animasi Promo Cendekia Nusantara
                </div>
                <div className="text-[11px] text-slate-400">
                  Format Vertikal 9:16 (1080×1920) · 60 Detik (1 Menit)
                </div>
              </div>
            </div>

            {/* Center: Version Selector (Versi Wali Murid | Versi Guru) */}
            <div
              className="inline-flex rounded-xl bg-slate-800 border border-slate-700 p-1 gap-1"
              role="tablist"
              aria-label="Pilih versi video promo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={version === 'wali'}
                onClick={() => handleSelectVersion('wali')}
                className={`min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  version === 'wali'
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Versi Wali Murid</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={version === 'guru'}
                onClick={() => handleSelectVersion('guru')}
                className={`min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  version === 'guru'
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>Versi Guru</span>
              </button>
            </div>

            {/* Right: Playback + Download Video */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={isPlaying ? 'Jeda animasi' : 'Putar animasi'}
                className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span className="hidden md:inline">{isPlaying ? 'Jeda' : 'Putar'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestartPreview}
                aria-label="Ulangi dari awal"
                className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleStartDownloadVideo()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shadow-lg shadow-sky-500/20 transition-all"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Download Video</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* MAIN STUDIO AREA */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-6 gap-4">
        {/* Compact Render Progress Indicator — Strictly OUTSIDE the 9:16 recording canvas */}
        {isRecording && (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-sky-500/40 px-4 py-3.5 shadow-xl space-y-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white min-w-0">
                <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
                <span className="font-mono-num truncate">
                  {renderProgress.stage === 'preparing'
                    ? 'Menyiapkan encoder MP4...'
                    : renderProgress.stage === 'finalizing'
                      ? `Menyusun file MP4 ${renderProgress.durationSec} detik...`
                      : recordingSegment
                        ? `Merender Bag. ${recordingSegment.id} (${recordingSegment.label})... ${renderProgress.percent}%`
                        : `Merender video... ${renderProgress.percent}%`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCancelRecording}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-600/80 text-slate-200 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-150"
                style={{ width: `${renderProgress.percent}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 font-mono-num">
              <span>
                Frame ke-{renderProgress.currentFrame.toLocaleString('id-ID')} dari{' '}
                {renderProgress.totalFrames.toLocaleString('id-ID')}
              </span>
              <span>
                {formatClock(renderProgress.elapsedSec)} / {formatClock(renderProgress.durationSec)} ·{' '}
                {renderProgress.width}×{renderProgress.height}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/90 text-[10px] text-slate-400">
              <span className="truncate">{renderProgress.codecLabel}</span>
              <span className={renderProgress.wakeLockActive ? 'text-emerald-400 font-medium' : 'text-amber-300'}>
                {renderProgress.wakeLockActive
                  ? 'Layar dikunci tetap menyala'
                  : 'Jangan tutup/kunci layar hingga 100%'}
              </span>
            </div>
          </div>
        )}

        {/* Notifications (hidden during recording) */}
        {!isRecording && downloadNotice && (
          <div className="w-full max-w-xl rounded-xl bg-emerald-950/80 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{downloadNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setDownloadNotice('')}
              aria-label="Tutup notifikasi"
              className="text-emerald-300 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!isRecording && errorMsg && (
          <div
            role="alert"
            className="w-full max-w-xl rounded-xl bg-rose-950/80 border border-rose-500/40 px-4 py-3 text-xs text-rose-100 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              aria-label="Tutup pesan galat"
              className="text-rose-300 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 9:16 VERTICAL RECORDING STAGE (1080x1920 NATIVE CANVAS) */}
        <div
          className={`relative rounded-[28px] overflow-hidden shadow-2xl border bg-slate-900 ${
            isRecording
              ? 'border-sky-400/70 shadow-sky-500/20'
              : 'border-slate-700/80 shadow-black/60'
          }`}
          style={{
            aspectRatio: '9 / 16',
            height: isRecording ? 'min(78vh, 760px)' : 'min(70vh, 680px)',
            maxWidth: '92vw',
          }}
        >
          <canvas
            ref={canvasRef}
            width={PROMO_WIDTH}
            height={PROMO_HEIGHT}
            aria-label={
              version === 'guru'
                ? 'Animasi Video Promo Versi Guru Cendekia Nusantara'
                : 'Animasi Video Promo Versi Wali Murid Cendekia Nusantara'
            }
            className="w-full h-full block"
          />
        </div>

        {/* BOTTOM TIMELINE & SCENE JUMP BAR — Hidden automatically while recording */}
        {!isRecording && (
          <div className="w-full max-w-5xl rounded-2xl bg-slate-900/90 border border-slate-800 px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono-num">
              <span>
                {version === 'guru' ? 'Versi Guru & Ustadz/ah' : 'Versi Wali Murid & Santri'}
              </span>
              <span className="text-[11px] text-slate-400 font-sans">
                Klik judul untuk pratinjau · Klik Unduh untuk download per bagian
              </span>
              <span>
                {formatClock(displaySec)} / {formatClock(PROMO_DURATION_SEC)}
              </span>
            </div>

            <div
              className={`grid gap-2 ${
                scenes.length >= 8
                  ? 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-8'
                  : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
              }`}
            >
              {scenes.map((scene) => {
                const isActive = scene.id === activeSceneId;
                const clipDurationSec = Math.max(1, scene.endSec - scene.startSec);
                return (
                  <div
                    key={scene.id}
                    className={`rounded-xl border overflow-hidden flex flex-col transition-colors ${
                      isActive
                        ? version === 'guru'
                          ? 'bg-emerald-500/20 border-emerald-400/70'
                          : 'bg-sky-500/20 border-sky-400/70'
                        : 'bg-slate-800/80 border-slate-700/80 hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToScene(scene.startSec)}
                      className={`min-h-[34px] px-2 py-1.5 text-[11px] font-semibold truncate text-center transition-colors ${
                        isActive
                          ? version === 'guru'
                            ? 'bg-emerald-500 text-white'
                            : 'bg-sky-500 text-white'
                          : 'text-slate-200 hover:bg-slate-700/70 hover:text-white'
                      }`}
                    >
                      {scene.id}. {scene.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartDownloadVideo(scene)}
                      title={`Download Bagian ${scene.id}: ${scene.label} (${clipDurationSec} detik)`}
                      aria-label={`Download bagian ${scene.id} ${scene.label} (${clipDurationSec} detik)`}
                      className={`min-h-[28px] px-2 py-1 border-t text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                        isActive
                          ? version === 'guru'
                            ? 'border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 hover:text-white'
                            : 'border-sky-400/40 text-sky-200 hover:bg-sky-500/30 hover:text-white'
                          : 'border-slate-700/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      <Download className="w-3 h-3 shrink-0" />
                      <span>Unduh ({clipDurationSec}d)</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
