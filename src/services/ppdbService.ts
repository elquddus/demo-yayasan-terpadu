import { SCHOOL_INFO } from '../data/initialData';
import type { ClassGroup, SchoolUnit, Student } from '../types/school';
import {
  DEFAULT_PPDB_BANNER_CONFIG,
  DEFAULT_PPDB_BANNERS_BUNDLE,
  DEFAULT_PPDB_TPA_BANNER_CONFIG,
  DEFAULT_PPDB_WA_RA,
  DEFAULT_PPDB_WA_TPA,
  mapDbStatusToPpdbStatus,
  mapPpdbStatusToDbStatus,
  type PpdbBannerConfig,
  type PpdbBannersBundle,
  type PpdbDbStatus,
  type PpdbDocType,
  type PpdbPublicConfig,
  type PpdbPublicStatusItem,
  type PpdbRaGroupLevel,
  type PpdbRegistration,
  type PpdbStatus,
} from '../types/ppdb';
import {
  compressImageUnder100KB,
  estimateDataUrlBytes,
  loadFileAsDataUrl,
  loadImageElement,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MAX_DIMENSION,
} from '../utils/imageCompression';
import { DEFAULT_WALI_PIN } from '../utils/waliPin';

function phonesMatch(a?: string, b?: string): boolean {
  const norm = (v?: string) => String(v || '').replace(/\D/g, '').replace(/^62/, '0');
  const na = norm(a);
  const nb = norm(b);
  return Boolean(na && nb && na === nb);
}
import {
  DEMO_KEYS,
  loadDemoPpdbBanners,
  loadDemoPpdbRegistrations,
  loadDemoWorkspaceState,
  readLocalJson,
  saveDemoPpdbBanners,
  saveDemoPpdbRegistrations,
  saveDemoWorkspaceState,
  writeLocalJson,
} from './demoLocalStore';

export interface CompressedPpdbImage {
  dataUrl: string;
  fileName: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
  avatarDataUrl?: string;
}

export interface SubmitPpdbPayload {
  unit: SchoolUnit;
  raGroupLevel?: PpdbRaGroupLevel;
  academicYear: string;
  fullName: string;
  nickname: string;
  birthPlace: string;
  birthDate: string;
  gender: 'L' | 'P';
  address: string;
  fatherName: string;
  motherName: string;
  parentPhone: string;
  avatarDataUrl?: string;
  documents: {
    photo: { dataUrl: string; fileName: string };
    kk: { dataUrl: string; fileName: string };
    akta: { dataUrl: string; fileName: string };
  };
}

export interface CompressedPosterImage {
  dataUrl: string;
  fileName: string;
  sizeBytes: number;
  originalSizeBytes: number;
  width: number;
  height: number;
}

type LocalPpdbDocsMap = Record<string, { dataUrl: string; fileName: string }>;

function loadLocalPpdbDocs(): LocalPpdbDocsMap {
  return readLocalJson<LocalPpdbDocsMap>(DEMO_KEYS.PPDB_DOCS, {});
}

function saveLocalPpdbDocs(docs: LocalPpdbDocsMap): void {
  writeLocalJson(DEMO_KEYS.PPDB_DOCS, docs);
}

export async function compressPpdbPosterInBrowser(
  file: File
): Promise<CompressedPosterImage> {
  const isImage =
    /^image\/(jpeg|jpg|png|webp)$/i.test(file.type) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!isImage) {
    throw new Error('Hanya file gambar berformat JPG, PNG, atau WebP yang diperbolehkan.');
  }

  const rawDataUrl = await loadFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const naturalWidth = Math.max(1, img.naturalWidth || img.width);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height);

  const maxWidth = 900;
  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  const targetW = Math.max(1, Math.round(naturalWidth * scale));
  const targetH = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar Canvas.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let quality = 0.78;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  let sizeBytes = estimateDataUrlBytes(dataUrl);

  const maxBytes = 420 * 1024;
  while (sizeBytes > maxBytes && quality > 0.45) {
    quality = Number((quality - 0.08).toFixed(2));
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    sizeBytes = estimateDataUrlBytes(dataUrl);
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'poster_ppdb';
  return {
    dataUrl,
    fileName: `${baseName}.jpg`,
    sizeBytes,
    originalSizeBytes: file.size,
    width: targetW,
    height: targetH,
  };
}

export async function compressPpdbImageInBrowser(
  file: File,
  docType: PpdbDocType
): Promise<CompressedPpdbImage> {
  const isImage =
    /^image\/(jpeg|jpg|png|webp)$/i.test(file.type) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!isImage) {
    throw new Error('Hanya file gambar berformat JPG, JPEG, atau PNG yang diperbolehkan.');
  }

  const rawDataUrl = await loadFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const naturalWidth = Math.max(1, img.naturalWidth || img.width);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height);

  const maxWidth = docType === 'photo' ? 720 : 1024;
  const maxBytes = docType === 'photo' ? 120 * 1024 : 200 * 1024;
  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  let targetW = Math.max(1, Math.round(naturalWidth * scale));
  let targetH = Math.max(1, Math.round(naturalHeight * scale));

  const renderJpeg = (w: number, h: number, quality: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar Canvas.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  let quality = 0.78;
  let dataUrl = renderJpeg(targetW, targetH, quality);
  let sizeBytes = estimateDataUrlBytes(dataUrl);

  while (sizeBytes > maxBytes && quality > 0.45) {
    quality = Number((quality - 0.08).toFixed(2));
    dataUrl = renderJpeg(targetW, targetH, quality);
    sizeBytes = estimateDataUrlBytes(dataUrl);
  }

  if (sizeBytes > maxBytes) {
    targetW = Math.max(420, Math.round(targetW * 0.8));
    targetH = Math.max(320, Math.round(targetH * 0.8));
    dataUrl = renderJpeg(targetW, targetH, 0.7);
    sizeBytes = estimateDataUrlBytes(dataUrl);
  }

  let avatarDataUrl: string | undefined;
  if (docType === 'photo') {
    try {
      const avatarRes = await compressImageUnder100KB(file, {
        squareCrop: true,
        faceFocus: true,
        maxDimension: PROFILE_PHOTO_MAX_DIMENSION,
        maxBytes: PROFILE_PHOTO_MAX_BYTES,
      });
      avatarDataUrl = avatarRes.dataUrl;
    } catch {
      avatarDataUrl = undefined;
    }
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || `berkas_${docType}`;
  return {
    dataUrl,
    fileName: `${baseName}.jpg`,
    sizeBytes,
    originalSizeBytes: file.size,
    width: targetW,
    height: targetH,
    avatarDataUrl,
  };
}

export async function fetchPpdbPublicConfig(_options?: {
  force?: boolean;
}): Promise<PpdbPublicConfig> {
  return {
    schoolName: SCHOOL_INFO.foundation,
    schoolAddress: SCHOOL_INFO.address,
    defaultAcademicYear: SCHOOL_INFO.academicYear,
    academicYearOptions: ['2026/2027', '2027/2028'],
    adminWhatsappPhone: DEFAULT_PPDB_WA_RA,
    adminWhatsappLabel: SCHOOL_INFO.phone,
    raWhatsappPhone: DEFAULT_PPDB_WA_RA,
    tpaWhatsappPhone: DEFAULT_PPDB_WA_TPA,
    supabaseConfigured: false,
  };
}

function toPublicStatusItem(reg: PpdbRegistration): PpdbPublicStatusItem {
  return {
    registrationNumber: reg.registrationNumber,
    fullName: reg.fullName,
    nickname: reg.nickname,
    unit: reg.unit,
    raGroupLevel: reg.raGroupLevel,
    academicYear: reg.academicYear,
    status: reg.status,
    createdAt: reg.createdAt,
    adminNotes: reg.adminNotes,
    approvedStudentNis: reg.approvedStudentNis,
    approvedClassGroup: reg.approvedClassGroup,
    approvedAt: reg.approvedAt,
  };
}

export async function submitPpdbRegistration(
  payload: SubmitPpdbPayload
): Promise<PpdbPublicStatusItem> {
  const list = loadDemoPpdbRegistrations();
  const year = new Date().getFullYear();
  const seq = list.reduce((max, item) => Math.max(max, item.sequenceNumber || 0), 0) + 1;
  const id = `ppdb-demo-${Date.now()}`;
  const registrationNumber = `PPDB-${year}-${String(seq).padStart(3, '0')}`;
  const nowIso = new Date().toISOString();

  const docs = loadLocalPpdbDocs();
  const savedDocuments: PpdbRegistration['documents'] = {};
  (['photo', 'kk', 'akta'] as PpdbDocType[]).forEach((docType) => {
    const docData = payload.documents?.[docType];
    if (docData?.dataUrl) {
      const storageKey = `${id}:${docType}`;
      docs[storageKey] = { dataUrl: docData.dataUrl, fileName: docData.fileName };
      savedDocuments[docType] = {
        storageType: 'local-disk',
        filePath: storageKey,
        fileName: docData.fileName,
        mimeType: 'image/jpeg',
        sizeBytes: estimateDataUrlBytes(docData.dataUrl),
        uploadedAt: nowIso,
      };
    }
  });
  saveLocalPpdbDocs(docs);

  const created: PpdbRegistration = {
    id,
    registrationNumber,
    sequenceNumber: seq,
    registrationYear: year,
    unit: payload.unit,
    raGroupLevel: payload.unit === 'RA' ? payload.raGroupLevel || 'A' : undefined,
    academicYear: payload.academicYear || SCHOOL_INFO.academicYear,
    fullName: payload.fullName.trim(),
    nickname: payload.nickname.trim() || payload.fullName.trim().split(' ')[0],
    birthPlace: payload.birthPlace.trim(),
    birthDate: payload.birthDate.trim(),
    birthPlaceDate: `${payload.birthPlace.trim()}, ${payload.birthDate.trim()}`,
    gender: payload.gender,
    address: payload.address.trim(),
    parentName: payload.fatherName.trim() || payload.motherName.trim(),
    fatherName: payload.fatherName.trim(),
    motherName: payload.motherName.trim(),
    parentPhone: payload.parentPhone.trim(),
    avatarDataUrl: payload.avatarDataUrl,
    documents: savedDocuments,
    status: 'Menunggu Verifikasi',
    dbStatus: 'pending',
    notes: 'Formulir pendaftaran diterima (Simulasi Demo Lokal).',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  saveDemoPpdbRegistrations([created, ...list]);
  return toPublicStatusItem(created);
}

export async function checkPpdbStatusByPhone(
  phone: string
): Promise<{ phone: string; results: PpdbPublicStatusItem[] }> {
  const list = loadDemoPpdbRegistrations();
  const results = list
    .filter((item) => phonesMatch(item.parentPhone, phone))
    .map(toPublicStatusItem);
  return { phone: phone.trim(), results };
}

export async function fetchPpdbRegistrationsAdmin(_options?: {
  force?: boolean;
}): Promise<{
  registrations: PpdbRegistration[];
  storageBucket: string;
}> {
  return {
    registrations: loadDemoPpdbRegistrations(),
    storageBucket: 'demo-local-storage',
  };
}

export async function fetchPpdbDocumentBlobAdmin(
  id: string,
  docType: PpdbDocType
): Promise<{ blob: Blob; mimeType: string; fileName: string }> {
  const docs = loadLocalPpdbDocs();
  const entry = docs[`${id}:${docType}`];
  if (entry?.dataUrl) {
    const res = await fetch(entry.dataUrl);
    const blob = await res.blob();
    return {
      blob,
      mimeType: blob.type || 'image/jpeg',
      fileName: entry.fileName || `berkas_${docType}_${id}.jpg`,
    };
  }
  const fallback = await fetch('/banner-ppdb-cendekia.jpg');
  const blob = await fallback.blob();
  return {
    blob,
    mimeType: 'image/jpeg',
    fileName: `contoh_berkas_${docType}.jpg`,
  };
}

export async function updatePpdbStatusAdmin(
  id: string,
  payload: { status: PpdbStatus | PpdbDbStatus; adminNotes?: string; notes?: string }
): Promise<{ registration: PpdbRegistration; registrations: PpdbRegistration[] }> {
  const list = loadDemoPpdbRegistrations();
  const dbStatus = mapPpdbStatusToDbStatus(payload.status);
  const labelStatus = mapDbStatusToPpdbStatus(dbStatus);
  const nowIso = new Date().toISOString();
  let updatedItem: PpdbRegistration | null = null;
  const next = list.map((item) => {
    if (item.id !== id) return item;
    updatedItem = {
      ...item,
      status: labelStatus,
      dbStatus,
      adminNotes: payload.adminNotes ?? item.adminNotes,
      notes: payload.notes ?? item.notes,
      updatedAt: nowIso,
    };
    return updatedItem;
  });
  if (!updatedItem) {
    throw new Error('Data pendaftar PPDB tidak ditemukan.');
  }
  saveDemoPpdbRegistrations(next);
  return { registration: updatedItem, registrations: next };
}

export async function approveAndActivatePpdbAdmin(
  id: string,
  payload?: { classGroup?: ClassGroup; adminNotes?: string }
): Promise<{
  registration: PpdbRegistration;
  registrations: PpdbRegistration[];
  student: Student;
  waliUsername: string;
  waliPin: string;
  alreadyExisted: boolean;
}> {
  const list = loadDemoPpdbRegistrations();
  const target = list.find((r) => r.id === id);
  if (!target) {
    throw new Error('Data pendaftar PPDB tidak ditemukan.');
  }

  const state = loadDemoWorkspaceState();
  const existing = target.approvedStudentId
    ? state.students.find((s) => s.id === target.approvedStudentId)
    : undefined;

  const classGroup: ClassGroup =
    payload?.classGroup ||
    (target.unit === 'TPA'
      ? 'Halaqah Sore'
      : target.raGroupLevel === 'B'
        ? 'RA B1'
        : 'RA A1');

  let student: Student;
  let alreadyExisted = false;

  if (existing) {
    student = existing;
    alreadyExisted = true;
  } else {
    const seqNum = state.students.length + 1;
    student = {
      id: `std-demo-ppdb-${Date.now()}`,
      unit: target.unit,
      nis: `${target.unit === 'TPA' ? 'TPA' : 'RA'}-27-${String(seqNum).padStart(3, '0')}`,
      nisn: '',
      name: target.fullName,
      nickname: target.nickname || target.fullName.split(' ')[0],
      gender: target.gender,
      classGroup,
      birthPlaceDate: target.birthPlaceDate,
      parentName: target.parentName || target.fatherName || target.motherName || 'Wali Murid',
      parentPhone: target.parentPhone,
      parentPin: DEFAULT_WALI_PIN,
      address: target.address,
      mandatorySavingsBalance: 0,
      dailySavingsBalance: 0,
      ekskulEnrolled: [],
      status: 'Aktif',
      photoUrl: target.avatarDataUrl,
      mengajiLevel: 'Iqro',
      mengajiDetail: 'Iqro 1 Hal. 1',
      academicYear: target.academicYear || SCHOOL_INFO.academicYear,
    };
    saveDemoWorkspaceState({ ...state, students: [...state.students, student] });
  }

  const nowIso = new Date().toISOString();
  const updatedReg: PpdbRegistration = {
    ...target,
    status: 'Diterima',
    dbStatus: 'diterima',
    adminNotes: payload?.adminNotes ?? target.adminNotes,
    approvedStudentId: student.id,
    approvedStudentNis: student.nis,
    approvedClassGroup: classGroup,
    approvedAt: nowIso,
    updatedAt: nowIso,
  };
  const nextList = list.map((r) => (r.id === id ? updatedReg : r));
  saveDemoPpdbRegistrations(nextList);

  return {
    registration: updatedReg,
    registrations: nextList,
    student,
    waliUsername: target.parentPhone,
    waliPin: DEFAULT_WALI_PIN,
    alreadyExisted,
  };
}

export async function deletePpdbRegistrationAdmin(
  id: string
): Promise<{ registrations: PpdbRegistration[] }> {
  const next = loadDemoPpdbRegistrations().filter((r) => r.id !== id);
  saveDemoPpdbRegistrations(next);
  return { registrations: next };
}

let cachedPpdbBanners: PpdbBannersBundle | null = null;
const bannerSubscribers = new Set<(bundle: PpdbBannersBundle) => void>();

function notifyBannerSubscribers(bundle: PpdbBannersBundle): void {
  cachedPpdbBanners = bundle;
  bannerSubscribers.forEach((cb) => {
    try {
      cb(bundle);
    } catch {
      // ignore
    }
  });
}

export function getCachedPpdbBannersConfig(): PpdbBannersBundle {
  return cachedPpdbBanners || loadDemoPpdbBanners();
}

export function subscribePpdbBannersConfig(
  listener: (bundle: PpdbBannersBundle) => void
): () => void {
  bannerSubscribers.add(listener);
  return () => {
    bannerSubscribers.delete(listener);
  };
}

export async function fetchPpdbBannersConfig(_force = false): Promise<PpdbBannersBundle> {
  const bundle = loadDemoPpdbBanners();
  notifyBannerSubscribers(bundle);
  return bundle;
}

export async function updatePpdbBannerAdmin(payload: {
  unit?: SchoolUnit;
  enabled?: boolean;
  imageDataUrl?: string;
  fileName?: string;
  resetToDefault?: boolean;
}): Promise<{ banner: PpdbBannerConfig; banners: PpdbBannersBundle }> {
  const current = loadDemoPpdbBanners();
  const unitKey = payload.unit === 'TPA' ? 'tpa' : 'ra';
  const defaultCfg =
    unitKey === 'tpa' ? DEFAULT_PPDB_TPA_BANNER_CONFIG : DEFAULT_PPDB_BANNER_CONFIG;

  const updatedBanner: PpdbBannerConfig = payload.resetToDefault
    ? { ...defaultCfg, enabled: payload.enabled ?? defaultCfg.enabled }
    : {
        ...current[unitKey],
        enabled: payload.enabled ?? current[unitKey].enabled,
        imageUrl: payload.imageDataUrl || current[unitKey].imageUrl,
        hasCustomUpload: payload.imageDataUrl ? true : current[unitKey].hasCustomUpload,
        updatedAt: new Date().toISOString(),
      };

  const nextBundle: PpdbBannersBundle = {
    ra: unitKey === 'ra' ? updatedBanner : current.ra || DEFAULT_PPDB_BANNERS_BUNDLE.ra,
    tpa: unitKey === 'tpa' ? updatedBanner : current.tpa || DEFAULT_PPDB_BANNERS_BUNDLE.tpa,
  };
  saveDemoPpdbBanners(nextBundle);
  notifyBannerSubscribers(nextBundle);
  return { banner: updatedBanner, banners: nextBundle };
}
