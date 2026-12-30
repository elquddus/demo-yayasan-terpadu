import React, { useRef, useState } from 'react';
import { Camera, Focus, Trash2, Upload } from 'lucide-react';
import {
  estimateDataUrlBytes,
  formatFileSizeKB,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MAX_DIMENSION,
} from '../utils/imageCompression';
import { PhotoFaceCropModal } from './PhotoFaceCropModal';

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(KH\.|Drs\.|Ust\.|Hj\.|H\.|Ibu|Bpk\.)\s+/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MJ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export interface ProfileAvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'sky' | 'teal' | 'emerald' | 'amber' | 'slate' | 'whiteOnSky';
  shape?: 'rounded' | 'circle';
  editable?: boolean;
  onUpload?: (dataUrl: string, sizeBytes: number) => void;
  onUploadError?: (message: string) => void;
  ariaLabel?: string;
  fallbackIcon?: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ProfileAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-base',
};

const TONE_CLASSES: Record<NonNullable<ProfileAvatarProps['tone']>, string> = {
  sky: 'bg-sky-100 text-sky-700 border-sky-200',
  teal: 'bg-teal-100 text-teal-700 border-teal-200',
  emerald: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  whiteOnSky: 'bg-white/20 text-white border-white/30',
};

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  name,
  size = 'md',
  tone = 'sky',
  shape = 'circle',
  editable = false,
  onUpload,
  onUploadError,
  ariaLabel,
  fallbackIcon,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';
  const sizeClass = SIZE_CLASSES[size];
  const toneClass = TONE_CLASSES[tone];
  const initials = getInitials(name);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onUploadError?.('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    setPendingFile(file);
  };

  const content = (
    <div
      className={`relative inline-flex items-center justify-center font-bold border overflow-hidden select-none shrink-0 ${sizeClass} ${shapeClass} ${
        src ? 'bg-white border-slate-200' : toneClass
      }`}
    >
      {src ? (
        <img
          src={src}
          alt={name}
          className="w-full h-full object-cover object-[50%_20%]"
        />
      ) : fallbackIcon ? (
        fallbackIcon
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );

  if (!editable) {
    return content;
  }

  return (
    <div className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={ariaLabel || `Ubah foto profil ${name}`}
        title="Unggah / ganti foto profil & atur fokus wajah"
        className="group relative inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-sky-500 rounded-full"
      >
        {content}
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-sky-500 group-hover:bg-sky-600 text-white border-2 border-white shadow-sm flex items-center justify-center transition-colors">
          <Camera className="w-2.5 h-2.5" />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {pendingFile && (
        <PhotoFaceCropModal
          file={pendingFile}
          subjectName={name}
          maxDimension={PROFILE_PHOTO_MAX_DIMENSION}
          maxBytes={PROFILE_PHOTO_MAX_BYTES}
          onCancel={() => setPendingFile(null)}
          onConfirm={(dataUrl, sizeBytes) => {
            setPendingFile(null);
            onUpload?.(dataUrl, sizeBytes);
          }}
          onError={(msg) => {
            setPendingFile(null);
            onUploadError?.(msg);
          }}
        />
      )}
    </div>
  );
};

interface ProfilePhotoFieldProps {
  label?: string;
  name: string;
  photoUrl?: string;
  onChange: (nextPhotoUrl: string | undefined, sizeBytes?: number) => void;
  onError?: (message: string) => void;
}

export const ProfilePhotoField: React.FC<ProfilePhotoFieldProps> = ({
  label = 'Foto Profil',
  name,
  photoUrl,
  onChange,
  onError,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [cropTarget, setCropTarget] = useState<{
    file?: File;
    imageSrc?: string;
  } | null>(null);

  const isRemotePhoto = Boolean(photoUrl && /^https?:\/\//i.test(photoUrl));
  const currentBytes = photoUrl && !isRemotePhoto ? estimateDataUrlBytes(photoUrl) : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError?.('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    setCropTarget({ file });
  };

  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <ProfileAvatar
          src={photoUrl}
          name={name || 'Profil'}
          size="lg"
          tone="sky"
        />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-800">{label}</div>
          <div className="text-[11px] text-slate-500">
            {photoUrl
              ? isRemotePhoto
                ? 'Tersimpan permanen di Supabase Storage (< 100 KB)'
                : `Siap diunggah (${formatFileSizeKB(currentBytes)} · < 100 KB)`
              : 'Bisa geser & zoom fokus wajah · otomatis < 100 KB'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{photoUrl ? 'Ganti' : 'Unggah'}</span>
        </button>
        {photoUrl && (
          <>
            <button
              type="button"
              onClick={() => setCropTarget({ imageSrc: photoUrl })}
              title="Atur ulang fokus wajah & zoom foto"
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-700 hover:text-sky-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <Focus className="w-3.5 h-3.5" />
              <span>Fokus</span>
            </button>
            <button
              type="button"
              onClick={() => onChange(undefined)}
              aria-label="Hapus foto profil"
              className="min-h-[34px] w-8 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {cropTarget && (
        <PhotoFaceCropModal
          file={cropTarget.file}
          imageSrc={cropTarget.imageSrc}
          subjectName={name || undefined}
          maxDimension={PROFILE_PHOTO_MAX_DIMENSION}
          maxBytes={PROFILE_PHOTO_MAX_BYTES}
          onCancel={() => setCropTarget(null)}
          onConfirm={(dataUrl, sizeBytes) => {
            setCropTarget(null);
            onChange(dataUrl, sizeBytes);
          }}
          onError={(msg) => {
            setCropTarget(null);
            onError?.(msg);
          }}
        />
      )}
    </div>
  );
};
