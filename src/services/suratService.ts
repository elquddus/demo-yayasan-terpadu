import {
  LetterCategoryCode,
  LetterStatus,
  LetterUnitCode,
  OfficialLetter,
} from '../types/surat';
import {
  DEMO_KEYS,
  loadDemoLetters,
  readLocalJson,
  saveDemoLetters,
  writeLocalJson,
} from './demoLocalStore';

export interface SuratListResponse {
  ok: boolean;
  letters: OfficialLetter[];
  storageBucket: string;
  supabaseConfigured: boolean;
  error?: string;
}

export interface NextLetterNumberResponse {
  ok: boolean;
  sequenceNumber: number;
  letterNumber: string;
  year: number;
  month: number;
  error?: string;
}

export interface CreateOfficialLetterInput {
  unitCode: LetterUnitCode;
  categoryCode: LetterCategoryCode;
  letterDate: string;
  subject: string;
  recipient: string;
  authorName: string;
  status: LetterStatus;
  notes?: string;
  fileDataUrl?: string;
  fileName?: string;
}

export interface UpdateOfficialLetterInput {
  unitCode?: LetterUnitCode;
  categoryCode?: LetterCategoryCode;
  letterDate?: string;
  subject?: string;
  recipient?: string;
  authorName?: string;
  status?: LetterStatus;
  notes?: string;
}

export interface SuratMutationResponse {
  ok: boolean;
  letter?: OfficialLetter;
  letters?: OfficialLetter[];
  storageNotice?: string;
  error?: string;
}

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function mapDisplayUnitCode(unitCode: LetterUnitCode): string {
  switch (unitCode) {
    case 'YMJ':
      return 'YCN';
    case 'RA-MJ':
      return 'RA-CN';
    case 'TPA-MJ':
      return 'TPA-CN';
    case 'MT-MJ':
      return 'MT-CN';
    default:
      return 'YCN';
  }
}

function parseDateYearMonth(dateStr: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{1,2})/.exec((dateStr || '').trim());
  if (m) {
    return { year: Number(m[1]), month: Math.min(12, Math.max(1, Number(m[2]))) };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

type LocalLetterFileMap = Record<string, { dataUrl: string; fileName: string; mimeType: string }>;

function loadLetterFiles(): LocalLetterFileMap {
  return readLocalJson<LocalLetterFileMap>(DEMO_KEYS.SURAT_FILES, {});
}

function saveLetterFiles(files: LocalLetterFileMap): void {
  writeLocalJson(DEMO_KEYS.SURAT_FILES, files);
}

export async function fetchOfficialLetters(_options?: {
  force?: boolean;
}): Promise<SuratListResponse> {
  return {
    ok: true,
    letters: loadDemoLetters(),
    storageBucket: 'demo-local-storage',
    supabaseConfigured: true,
  };
}

export async function fetchNextOfficialLetterNumber(params: {
  unitCode: LetterUnitCode;
  categoryCode: LetterCategoryCode;
  letterDate: string;
}): Promise<NextLetterNumberResponse> {
  const { year, month } = parseDateYearMonth(params.letterDate);
  const existing = loadDemoLetters().filter((l) => l.year === year);
  const seq = existing.reduce((max, l) => Math.max(max, l.sequenceNumber || 0), 0) + 1;
  const roman = ROMAN_MONTHS[month - 1] || 'I';
  const letterNumber = `${String(seq).padStart(3, '0')}/${params.categoryCode}/${mapDisplayUnitCode(
    params.unitCode
  )}/${roman}/${year}`;
  return {
    ok: true,
    sequenceNumber: seq,
    letterNumber,
    year,
    month,
  };
}

export async function createOfficialLetter(
  payload: CreateOfficialLetterInput
): Promise<SuratMutationResponse> {
  const nextNum = await fetchNextOfficialLetterNumber({
    unitCode: payload.unitCode,
    categoryCode: payload.categoryCode,
    letterDate: payload.letterDate,
  });
  const nowIso = new Date().toISOString();
  const id = `srt-demo-${Date.now()}`;
  let fileName: string | undefined;
  let fileMimeType: OfficialLetter['fileMimeType'];
  let fileSizeBytes: number | undefined;

  if (payload.fileDataUrl && payload.fileName) {
    const files = loadLetterFiles();
    const mimeMatch = /^data:([^;]+);/i.exec(payload.fileDataUrl);
    const mime = (mimeMatch?.[1] || 'application/pdf') as OfficialLetter['fileMimeType'];
    files[id] = { dataUrl: payload.fileDataUrl, fileName: payload.fileName, mimeType: mime || 'application/pdf' };
    saveLetterFiles(files);
    fileName = payload.fileName;
    fileMimeType = mime;
    fileSizeBytes = Math.round((payload.fileDataUrl.length * 3) / 4);
  }

  const created: OfficialLetter = {
    id,
    sequenceNumber: nextNum.sequenceNumber,
    year: nextNum.year,
    month: nextNum.month,
    letterNumber: nextNum.letterNumber,
    unitCode: payload.unitCode,
    categoryCode: payload.categoryCode,
    letterDate: payload.letterDate,
    subject: payload.subject.trim(),
    recipient: payload.recipient.trim(),
    authorName: payload.authorName.trim() || 'Admin Demo',
    authorAccountId: 'acc-cn-admin',
    authorRole: 'admin',
    status: payload.status || 'Draft',
    notes: payload.notes?.trim() || undefined,
    fileName,
    fileMimeType,
    fileSizeBytes,
    fileUploadedAt: fileName ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const letters = [created, ...loadDemoLetters()];
  saveDemoLetters(letters);
  return { ok: true, letter: created, letters };
}

export async function updateOfficialLetter(
  id: string,
  payload: UpdateOfficialLetterInput
): Promise<SuratMutationResponse> {
  const nowIso = new Date().toISOString();
  let updated: OfficialLetter | undefined;
  const letters = loadDemoLetters().map((item) => {
    if (item.id !== id) return item;
    updated = {
      ...item,
      ...payload,
      updatedAt: nowIso,
    };
    return updated;
  });
  if (!updated) return { ok: false, error: 'Surat tidak ditemukan.' };
  saveDemoLetters(letters);
  return { ok: true, letter: updated, letters };
}

export async function uploadOfficialLetterAttachment(
  id: string,
  payload: { fileDataUrl: string; fileName: string; markArchived?: boolean }
): Promise<SuratMutationResponse> {
  const files = loadLetterFiles();
  const mimeMatch = /^data:([^;]+);/i.exec(payload.fileDataUrl);
  const mime = (mimeMatch?.[1] || 'application/pdf') as OfficialLetter['fileMimeType'];
  files[id] = { dataUrl: payload.fileDataUrl, fileName: payload.fileName, mimeType: mime || 'application/pdf' };
  saveLetterFiles(files);

  const nowIso = new Date().toISOString();
  let updated: OfficialLetter | undefined;
  const letters = loadDemoLetters().map((item) => {
    if (item.id !== id) return item;
    updated = {
      ...item,
      fileName: payload.fileName,
      fileMimeType: mime,
      fileSizeBytes: Math.round((payload.fileDataUrl.length * 3) / 4),
      fileUploadedAt: nowIso,
      status: payload.markArchived ? 'Diarsipkan' : item.status,
      updatedAt: nowIso,
    };
    return updated;
  });
  saveDemoLetters(letters);
  return { ok: true, letter: updated, letters };
}

export async function deleteOfficialLetter(id: string): Promise<SuratMutationResponse> {
  const letters = loadDemoLetters().filter((item) => item.id !== id);
  saveDemoLetters(letters);
  return { ok: true, letters };
}

export async function fetchOfficialLetterFileBlob(
  id: string
): Promise<{ blob: Blob; mimeType: string; fileName: string }> {
  const files = loadLetterFiles();
  const entry = files[id];
  if (!entry) {
    throw new Error('Lampiran file belum diunggah untuk surat demo ini.');
  }
  const res = await fetch(entry.dataUrl);
  const blob = await res.blob();
  return {
    blob,
    mimeType: entry.mimeType || blob.type || 'application/octet-stream',
    fileName: entry.fileName || `arsip_surat_${id}`,
  };
}
