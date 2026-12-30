import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import fixWebmDuration from 'fix-webm-duration';
import {
  drawPromoFrame,
  PROMO_DURATION_SEC,
  type PromoRenderAssets,
  type PromoSceneMeta,
  type PromoVersion,
} from './promoCanvasRenderer';

export type PromoExportEngine = 'webcodecs-mp4' | 'mediarecorder-fallback';

export type PromoExportStage = 'preparing' | 'encoding' | 'finalizing' | 'done';

export interface PromoExportProgress {
  percent: number;
  elapsedSec: number;
  durationSec: number;
  currentFrame: number;
  totalFrames: number;
  stage: PromoExportStage;
  engine: PromoExportEngine;
  width: number;
  height: number;
  codecLabel: string;
  wakeLockActive: boolean;
}

export interface SupportedVideoFormat {
  mimeType: string;
  extension: 'mp4' | 'webm';
}

export interface RecordPromoVideoOptions {
  canvas: HTMLCanvasElement;
  version: PromoVersion;
  assets: PromoRenderAssets;
  fps?: number;
  /** Optional scene range to export only a specific part of the promo video */
  segment?: PromoSceneMeta;
  onProgress: (progress: PromoExportProgress) => void;
  signal?: AbortSignal;
}

export interface RecordPromoVideoResult {
  blob: Blob;
  fileName: string;
  extension: 'mp4' | 'webm';
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  totalFrames: number;
  width: number;
  height: number;
  codecLabel: string;
  engine: PromoExportEngine;
  segment?: PromoSceneMeta;
}

interface SelectedWebCodecsConfig {
  config: VideoEncoderConfig;
  width: number;
  height: number;
  codec: string;
}

const DEFAULT_FPS = 30;
const ENCODE_QUEUE_HIGH_WATERMARK = 4;

function slugifySegmentLabel(label: string): string {
  return label
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Bagian';
}

export function getPromoDownloadBaseName(
  version: PromoVersion,
  segment?: PromoSceneMeta
): string {
  const base =
    version === 'guru'
      ? 'Promo-Guru-Cendekia-Nusantara'
      : 'Promo-Wali-Murid-Cendekia-Nusantara';
  if (!segment) return base;
  return `${base}-Bagian-${segment.id}-${slugifySegmentLabel(segment.label)}`;
}

function resolveSegmentWindow(segment?: PromoSceneMeta): {
  startSec: number;
  endSec: number;
  durationSec: number;
} {
  if (!segment) {
    return {
      startSec: 0,
      endSec: PROMO_DURATION_SEC,
      durationSec: PROMO_DURATION_SEC,
    };
  }
  const startSec = Math.max(0, Math.min(PROMO_DURATION_SEC - 1, segment.startSec));
  const endSec = Math.max(startSec + 1, Math.min(PROMO_DURATION_SEC, segment.endSec));
  return {
    startSec,
    endSec,
    durationSec: endSec - startSec,
  };
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function createAbortError(): Error {
  return new Error('Proses ekspor video dibatalkan.');
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && /dibatalkan/i.test(err.message);
}

/**
 * Keeps the mobile screen awake during deterministic video rendering using the
 * Screen Wake Lock API, automatically re-acquiring if the tab regains focus.
 */
async function acquireScreenWakeLock(
  onStatusChange?: (active: boolean) => void
): Promise<{ isActive: () => boolean; release: () => Promise<void> }> {
  let sentinel: WakeLockSentinel | null = null;
  let releasedByCaller = false;

  const requestLock = async (): Promise<boolean> => {
    if (releasedByCaller || typeof navigator === 'undefined') return false;
    const wakeLockApi = navigator.wakeLock;
    if (!wakeLockApi || typeof wakeLockApi.request !== 'function') {
      return false;
    }
    try {
      sentinel = await wakeLockApi.request('screen');
      onStatusChange?.(true);
      return true;
    } catch {
      sentinel = null;
      onStatusChange?.(false);
      return false;
    }
  };

  const handleVisibilityChange = () => {
    if (
      !releasedByCaller &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      (!sentinel || sentinel.released)
    ) {
      void requestLock();
    }
  };

  await requestLock();

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return {
    isActive: () => Boolean(sentinel && !sentinel.released),
    release: async () => {
      releasedByCaller = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (sentinel) {
        try {
          await sentinel.release();
        } catch {
          // ignore wake lock release errors
        }
        sentinel = null;
      }
      onStatusChange?.(false);
    },
  };
}

/**
 * Resolves the best supported H.264 (AVC) VideoEncoder configuration.
 *
 * Note on H.264 levels:
 * - `avc1.42001f` (Baseline Level 3.1) supports up to 3,600 macroblocks (720x1280).
 * - Full 1080x1920 (8,100 macroblocks) requires Level 4.0+ (`avc1.420028` / `avc1.4d0028` / `avc1.640028`).
 * We test 1080x1920 H.264 first (starting with Baseline/Main/High L4.0+ and avc1.42001f),
 * and fall back to 720x1280 with `avc1.42001f` so mobile devices with 720p encoder limits
 * still produce a rock-solid, WhatsApp- & Gallery-compatible MP4.
 */
async function selectBestH264EncoderConfig(
  nativeWidth: number,
  nativeHeight: number,
  fps: number
): Promise<SelectedWebCodecsConfig | null> {
  if (
    typeof window === 'undefined' ||
    typeof VideoEncoder !== 'function' ||
    typeof VideoFrame !== 'function' ||
    typeof VideoEncoder.isConfigSupported !== 'function'
  ) {
    return null;
  }

  // Ensure even dimensions required by YUV 4:2:0 H.264 encoders
  const fullW = nativeWidth - (nativeWidth % 2);
  const fullH = nativeHeight - (nativeHeight % 2);

  const scaledW = 720;
  const scaledH = 1280;

  const candidateSpecs: Array<{
    width: number;
    height: number;
    bitrate: number;
    codecs: string[];
  }> = [
    {
      width: fullW,
      height: fullH,
      bitrate: 5_500_000,
      codecs: [
        'avc1.42001f',
        'avc1.420028',
        'avc1.42E028',
        'avc1.4d0028',
        'avc1.640028',
        'avc1.64002a',
      ],
    },
    {
      width: scaledW,
      height: scaledH,
      bitrate: 3_200_000,
      codecs: [
        'avc1.42001f',
        'avc1.42E01F',
        'avc1.4d001f',
        'avc1.64001f',
      ],
    },
  ];

  const hardwarePreferences: HardwareAcceleration[] = [
    'no-preference',
    'prefer-software',
  ];

  for (const spec of candidateSpecs) {
    for (const hardwareAcceleration of hardwarePreferences) {
      for (const codec of spec.codecs) {
        const config: VideoEncoderConfig = {
          codec,
          width: spec.width,
          height: spec.height,
          bitrate: spec.bitrate,
          framerate: fps,
          latencyMode: 'quality',
          hardwareAcceleration,
          avc: { format: 'avc' },
        };

        try {
          const support = await VideoEncoder.isConfigSupported(config);
          if (support.supported && support.config) {
            return {
              config: {
                ...config,
                ...support.config,
                avc: { format: 'avc' },
              },
              width: spec.width,
              height: spec.height,
              codec,
            };
          }
        } catch {
          // Try next codec / hardware preference
        }
      }
    }
  }

  return null;
}

function waitForEncoderQueueDrain(
  encoder: VideoEncoder,
  getFatalError: () => Error | null,
  signal?: AbortSignal
): Promise<void> {
  if (encoder.encodeQueueSize < ENCODE_QUEUE_HIGH_WATERMARK) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      encoder.removeEventListener('dequeue', check);
      signal?.removeEventListener('abort', onAbort);
      window.clearInterval(pollId);
    };

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (err) reject(err);
      else resolve();
    };

    const onAbort = () => finish(createAbortError());

    const check = () => {
      const fatal = getFatalError();
      if (fatal) {
        finish(fatal);
        return;
      }
      if (signal?.aborted) {
        finish(createAbortError());
        return;
      }
      if (encoder.state === 'closed') {
        finish(new Error('Encoder video tertutup sebelum selesai.'));
        return;
      }
      if (encoder.encodeQueueSize < ENCODE_QUEUE_HIGH_WATERMARK) {
        finish();
      }
    };

    encoder.addEventListener('dequeue', check);
    signal?.addEventListener('abort', onAbort, { once: true });
    const pollId = window.setInterval(check, 25);
    check();
  });
}

/**
 * Deterministic frame-by-frame MP4 exporter using WebCodecs VideoEncoder + mp4-muxer.
 * Draws every exact frame (0..1799 for 60s @ 30fps) at its exact deterministic timestamp,
 * writes AVCC H.264 chunks with fastStart moov-at-front metadata so Android Gallery,
 * iOS Photos, and WhatsApp always read the full 60-second duration smoothly.
 */
async function exportDeterministicMp4WithWebCodecs({
  canvas,
  version,
  assets,
  fps,
  segment,
  onProgress,
  signal,
  wakeLockActiveRef,
}: {
  canvas: HTMLCanvasElement;
  version: PromoVersion;
  assets: PromoRenderAssets;
  fps: number;
  segment?: PromoSceneMeta;
  onProgress: (progress: PromoExportProgress) => void;
  signal?: AbortSignal;
  wakeLockActiveRef: () => boolean;
}): Promise<RecordPromoVideoResult> {
  const previewCtx = canvas.getContext('2d');
  if (!previewCtx) {
    throw new Error('Konteks HTML5 Canvas 2D tidak tersedia pada perangkat ini.');
  }

  const selected = await selectBestH264EncoderConfig(
    canvas.width,
    canvas.height,
    fps
  );
  if (!selected) {
    throw new Error('WEBCODECS_UNSUPPORTED');
  }

  const { startSec, endSec, durationSec } = resolveSegmentWindow(segment);
  const totalFrames = Math.round(durationSec * fps);
  const needsScaleCanvas =
    selected.width !== canvas.width || selected.height !== canvas.height;

  let encodeCanvas: HTMLCanvasElement = canvas;
  let encodeCtx: CanvasRenderingContext2D | null = null;
  if (needsScaleCanvas) {
    encodeCanvas = document.createElement('canvas');
    encodeCanvas.width = selected.width;
    encodeCanvas.height = selected.height;
    encodeCtx = encodeCanvas.getContext('2d');
    if (!encodeCtx) {
      throw new Error('Gagal membuat kanvas penskalaan untuk ekspor MP4.');
    }
    encodeCtx.imageSmoothingEnabled = true;
    encodeCtx.imageSmoothingQuality = 'high';
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: selected.width,
      height: selected.height,
      frameRate: fps,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encoderError: Error | null = null;
  let encodedChunksCount = 0;

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
        encodedChunksCount += 1;
      } catch (err) {
        encoderError =
          err instanceof Error
            ? err
            : new Error('Gagal menggabungkan chunk video ke kontainer MP4.');
      }
    },
    error: (err) => {
      encoderError =
        err instanceof Error
          ? err
          : new Error('Encoder H.264 mengalami kendala saat memproses frame.');
    },
  });

  const keyFrameInterval = fps * 2; // Keyframe every 2 seconds for instant seeking & WhatsApp compatibility

  try {
    encoder.configure(selected.config);

    onProgress({
      percent: 0,
      elapsedSec: 0,
      durationSec,
      currentFrame: 0,
      totalFrames,
      stage: 'encoding',
      engine: 'webcodecs-mp4',
      width: selected.width,
      height: selected.height,
      codecLabel: `MP4 H.264 (${selected.codec})`,
      wakeLockActive: wakeLockActiveRef(),
    });

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      if (signal?.aborted) {
        throw createAbortError();
      }
      if (encoderError) {
        throw encoderError;
      }

      // Exact deterministic timestamp in seconds and microseconds for this clip/segment
      const clipOffsetSec = frameIndex / fps;
      const canvasTimeSec = Math.min(endSec - 0.001, startSec + clipOffsetSec);
      const timestampUs = Math.round((frameIndex * 1_000_000) / fps);
      const nextTimestampUs = Math.round(((frameIndex + 1) * 1_000_000) / fps);
      const durationUs = Math.max(1, nextTimestampUs - timestampUs);

      // Draw deterministic frame onto visible preview canvas
      drawPromoFrame(previewCtx, version, canvasTimeSec, assets);

      // Scale down cleanly to 720x1280 if device encoder uses Level 3.1 (avc1.42001f)
      if (needsScaleCanvas && encodeCtx) {
        encodeCtx.drawImage(canvas, 0, 0, selected.width, selected.height);
      }

      // Wait if encoder queue is full so mobile GPU/RAM never overflows
      if (encoder.encodeQueueSize >= ENCODE_QUEUE_HIGH_WATERMARK) {
        await waitForEncoderQueueDrain(encoder, () => encoderError, signal);
      }

      if (signal?.aborted) {
        throw createAbortError();
      }
      if (encoderError) {
        throw encoderError;
      }

      const videoFrame = new VideoFrame(encodeCanvas, {
        timestamp: timestampUs,
        duration: durationUs,
      });

      try {
        const isKeyFrame =
          frameIndex === 0 || frameIndex % keyFrameInterval === 0;
        encoder.encode(videoFrame, { keyFrame: isKeyFrame });
      } finally {
        videoFrame.close();
      }

      const completedFrames = frameIndex + 1;
      const percent = Math.min(
        98,
        Math.floor((completedFrames / totalFrames) * 98)
      );

      // Update UI progress smoothly and yield to keep "Batal" button responsive
      if (completedFrames % 2 === 0 || completedFrames === totalFrames) {
        onProgress({
          percent,
          elapsedSec: Math.min(durationSec, completedFrames / fps),
          durationSec,
          currentFrame: completedFrames,
          totalFrames,
          stage: 'encoding',
          engine: 'webcodecs-mp4',
          width: selected.width,
          height: selected.height,
          codecLabel: `MP4 H.264 (${selected.codec})`,
          wakeLockActive: wakeLockActiveRef(),
        });
        await yieldToMainThread();
      }
    }

    if (signal?.aborted) {
      throw createAbortError();
    }

    onProgress({
      percent: 99,
      elapsedSec: durationSec,
      durationSec,
      currentFrame: totalFrames,
      totalFrames,
      stage: 'finalizing',
      engine: 'webcodecs-mp4',
      width: selected.width,
      height: selected.height,
      codecLabel: `MP4 H.264 (${selected.codec})`,
      wakeLockActive: wakeLockActiveRef(),
    });

    await encoder.flush();

    if (encoderError) {
      throw encoderError;
    }

    muxer.finalize();

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0 || encodedChunksCount === 0) {
      throw new Error('Hasil berkas MP4 kosong setelah proses finalisasi.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const fileName = `${getPromoDownloadBaseName(version, segment)}.mp4`;

    onProgress({
      percent: 100,
      elapsedSec: durationSec,
      durationSec,
      currentFrame: totalFrames,
      totalFrames,
      stage: 'done',
      engine: 'webcodecs-mp4',
      width: selected.width,
      height: selected.height,
      codecLabel: `MP4 H.264 (${selected.codec})`,
      wakeLockActive: wakeLockActiveRef(),
    });

    return {
      blob,
      fileName,
      extension: 'mp4',
      mimeType: 'video/mp4',
      sizeBytes: blob.size,
      durationSec,
      totalFrames,
      width: selected.width,
      height: selected.height,
      codecLabel: `MP4 H.264 (${selected.codec})`,
      engine: 'webcodecs-mp4',
      segment,
    };
  } finally {
    if (encoder.state !== 'closed') {
      try {
        encoder.close();
      } catch {
        // ignore close error
      }
    }
  }
}

export function pickSupportedVideoFormat(): SupportedVideoFormat {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error(
      'Browser perangkat ini belum mendukung perekaman video (WebCodecs maupun MediaRecorder). Gunakan Google Chrome, Edge, atau Safari versi terbaru.'
    );
  }

  const candidates: Array<SupportedVideoFormat> = [
    { mimeType: 'video/mp4;codecs=avc1.42001f', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=h264', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];

  for (const candidate of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(candidate.mimeType)
    ) {
      return candidate;
    }
  }

  return { mimeType: '', extension: 'webm' };
}

async function patchWebmDurationSafe(
  blob: Blob,
  durationMs: number
): Promise<Blob> {
  try {
    const fixer =
      typeof fixWebmDuration === 'function'
        ? fixWebmDuration
        : (
            fixWebmDuration as unknown as {
              default?: typeof fixWebmDuration;
            }
          )?.default;

    if (typeof fixer !== 'function') {
      return blob;
    }

    const fixed = await fixer(blob, Math.max(1000, Math.round(durationMs)), {
      logger: false,
    });
    return fixed && fixed.size > 0 ? fixed : blob;
  } catch {
    return blob;
  }
}

/**
 * Fallback exporter using MediaRecorder + canvas.captureStream(30) + recorder.start(250)
 * combined with fix-webm-duration header repair when WebCodecs VideoEncoder is unsupported.
 */
function exportWithMediaRecorderFallback({
  canvas,
  version,
  assets,
  fps,
  segment,
  onProgress,
  signal,
  wakeLockActiveRef,
}: {
  canvas: HTMLCanvasElement;
  version: PromoVersion;
  assets: PromoRenderAssets;
  fps: number;
  segment?: PromoSceneMeta;
  onProgress: (progress: PromoExportProgress) => void;
  signal?: AbortSignal;
  wakeLockActiveRef: () => boolean;
}): Promise<RecordPromoVideoResult> {
  return new Promise((resolve, reject) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Konteks HTML5 Canvas 2D tidak tersedia pada perangkat ini.'));
      return;
    }
    if (typeof canvas.captureStream !== 'function') {
      reject(
        new Error(
          'Browser ini belum mendukung WebCodecs maupun captureStream() untuk mengekspor video.'
        )
      );
      return;
    }

    let format: SupportedVideoFormat;
    try {
      format = pickSupportedVideoFormat();
    } catch (err) {
      reject(err);
      return;
    }

    const { startSec, endSec, durationSec } = resolveSegmentWindow(segment);
    const totalFrames = Math.round(durationSec * fps);
    const frameIntervalMs = 1000 / fps;

    // Draw initial frame of the target clip/segment cleanly before capture starts
    drawPromoFrame(ctx, version, startSec, assets);

    const stream = canvas.captureStream(fps);
    const chunks: BlobPart[] = [];

    const recorderOptions: MediaRecorderOptions = {
      videoBitsPerSecond: 5_500_000,
    };
    if (format.mimeType) {
      recorderOptions.mimeType = format.mimeType;
    }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, recorderOptions);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop());
        reject(
          err instanceof Error
            ? err
            : new Error('Gagal menginisialisasi MediaRecorder di browser.')
        );
        return;
      }
    }

    const codecLabel =
      format.extension === 'mp4'
        ? 'MP4 (MediaRecorder Fallback)'
        : 'WebM + Fix Durasi (Fallback)';

    let timerId = 0;
    let settled = false;
    let stopping = false;
    let startWallMs = 0;

    const cleanup = () => {
      if (timerId) {
        window.clearInterval(timerId);
        timerId = 0;
      }
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const handleAbort = () => {
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      fail(createAbortError());
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (signal) signal.removeEventListener('abort', handleAbort);
      fail(new Error('Terjadi kendala saat merekam video fallback di browser.'));
    };

    recorder.onstop = async () => {
      if (signal) signal.removeEventListener('abort', handleAbort);
      if (settled) return;
      settled = true;
      cleanup();

      const resolvedMime =
        recorder.mimeType || format.mimeType || 'video/webm';
      const ext: 'mp4' | 'webm' = /mp4/i.test(resolvedMime)
        ? 'mp4'
        : format.extension;

      let finalBlob = new Blob(chunks, { type: resolvedMime });
      if (finalBlob.size === 0) {
        reject(new Error('Hasil rekaman video kosong. Silakan coba kembali.'));
        return;
      }

      const measuredDurationMs =
        startWallMs > 0
          ? Math.max(durationSec * 1000, performance.now() - startWallMs)
          : durationSec * 1000;

      if (ext === 'webm') {
        onProgress({
          percent: 99,
          elapsedSec: durationSec,
          durationSec,
          currentFrame: totalFrames,
          totalFrames,
          stage: 'finalizing',
          engine: 'mediarecorder-fallback',
          width: canvas.width,
          height: canvas.height,
          codecLabel,
          wakeLockActive: wakeLockActiveRef(),
        });
        finalBlob = await patchWebmDurationSafe(finalBlob, measuredDurationMs);
      }

      onProgress({
        percent: 100,
        elapsedSec: durationSec,
        durationSec,
        currentFrame: totalFrames,
        totalFrames,
        stage: 'done',
        engine: 'mediarecorder-fallback',
        width: canvas.width,
        height: canvas.height,
        codecLabel,
        wakeLockActive: wakeLockActiveRef(),
      });

      const fileName = `${getPromoDownloadBaseName(version, segment)}.${ext}`;
      resolve({
        blob: finalBlob,
        fileName,
        extension: ext,
        mimeType: finalBlob.type || resolvedMime,
        sizeBytes: finalBlob.size,
        durationSec,
        totalFrames,
        width: canvas.width,
        height: canvas.height,
        codecLabel,
        engine: 'mediarecorder-fallback',
        segment,
      });
    };

    try {
      // Record continuous 250ms chunks so memory stays smooth and chunks are flushed reliably
      recorder.start(250);
    } catch (err) {
      fail(
        err instanceof Error
          ? err
          : new Error('Gagal memulai perekaman video di browser.')
      );
      return;
    }

    startWallMs = performance.now();
    onProgress({
      percent: 0,
      elapsedSec: 0,
      durationSec,
      currentFrame: 0,
      totalFrames,
      stage: 'encoding',
      engine: 'mediarecorder-fallback',
      width: canvas.width,
      height: canvas.height,
      codecLabel,
      wakeLockActive: wakeLockActiveRef(),
    });

    // Use a steady wall-clock interval so frame drawing continues reliably for the clip duration
    timerId = window.setInterval(() => {
      if (settled || stopping) return;

      const elapsedSec = Math.max(0, (performance.now() - startWallMs) / 1000);
      const clampedSec = Math.min(durationSec, elapsedSec);
      const currentFrame = Math.min(totalFrames, Math.round(clampedSec * fps));
      const canvasTimeSec = Math.min(endSec - 0.001, startSec + clampedSec);

      drawPromoFrame(ctx, version, canvasTimeSec, assets);

      const percent = Math.min(
        98,
        Math.floor((clampedSec / durationSec) * 98)
      );
      onProgress({
        percent,
        elapsedSec: clampedSec,
        durationSec,
        currentFrame,
        totalFrames,
        stage: 'encoding',
        engine: 'mediarecorder-fallback',
        width: canvas.width,
        height: canvas.height,
        codecLabel,
        wakeLockActive: wakeLockActiveRef(),
      });

      if (elapsedSec >= durationSec) {
        stopping = true;
        window.clearInterval(timerId);
        timerId = 0;

        onProgress({
          percent: 99,
          elapsedSec: durationSec,
          durationSec,
          currentFrame: totalFrames,
          totalFrames,
          stage: 'finalizing',
          engine: 'mediarecorder-fallback',
          width: canvas.width,
          height: canvas.height,
          codecLabel,
          wakeLockActive: wakeLockActiveRef(),
        });

        window.setTimeout(() => {
          if (recorder.state !== 'inactive') {
            try {
              recorder.requestData();
            } catch {
              // ignore
            }
            try {
              recorder.stop();
            } catch {
              // ignore
            }
          }
        }, 300);
      }
    }, Math.max(16, Math.round(frameIntervalMs)));
  });
}

/**
 * Exports either the full 60-second promo animation or a specific scene segment:
 * 1. Acquires Screen Wake Lock so mobile screens stay awake during rendering.
 * 2. Primary engine: Deterministic frame-by-frame WebCodecs H.264 + mp4-muxer (.mp4 with fastStart duration metadata).
 * 3. Fallback engine: MediaRecorder + canvas.captureStream(30) + start(250ms) + fix-webm-duration.
 */
export async function recordPromoCanvasVideo({
  canvas,
  version,
  assets,
  fps = DEFAULT_FPS,
  segment,
  onProgress,
  signal,
}: RecordPromoVideoOptions): Promise<RecordPromoVideoResult> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const { durationSec } = resolveSegmentWindow(segment);
  const totalFrames = Math.round(durationSec * fps);
  let wakeLockActive = false;

  const wakeLock = await acquireScreenWakeLock((active) => {
    wakeLockActive = active;
  });
  wakeLockActive = wakeLock.isActive();

  onProgress({
    percent: 0,
    elapsedSec: 0,
    durationSec,
    currentFrame: 0,
    totalFrames,
    stage: 'preparing',
    engine: 'webcodecs-mp4',
    width: canvas.width,
    height: canvas.height,
    codecLabel: 'Menyiapkan Encoder MP4 H.264...',
    wakeLockActive,
  });

  try {
    try {
      return await exportDeterministicMp4WithWebCodecs({
        canvas,
        version,
        assets,
        fps,
        segment,
        onProgress,
        signal,
        wakeLockActiveRef: () => wakeLock.isActive(),
      });
    } catch (err) {
      if (isAbortError(err) || signal?.aborted) {
        throw createAbortError();
      }
      // Fall back seamlessly to MediaRecorder (250ms chunks + fix-webm-duration)
      return await exportWithMediaRecorderFallback({
        canvas,
        version,
        assets,
        fps,
        segment,
        onProgress,
        signal,
        wakeLockActiveRef: () => wakeLock.isActive(),
      });
    }
  } finally {
    await wakeLock.release();
  }
}

export function triggerLocalVideoDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 60_000);
}
