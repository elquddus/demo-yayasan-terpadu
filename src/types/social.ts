export interface SocialMediaLinks {
  instagramUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SOCIAL_LINKS: SocialMediaLinks = {
  instagramUrl: 'https://www.instagram.com/cendekianusantara.demo',
  tiktokUrl: 'https://www.tiktok.com/@cendekianusantara.demo',
  youtubeUrl: 'https://youtube.com/@cendekianusantarademo',
};

/**
 * Validates and normalizes an external social media URL.
 * Strictly allows http:// and https:// URLs only (blocks javascript:, data:, etc.).
 * Returns empty string if input is blank; throws Error if URL is malformed or unsafe.
 */
export function normalizeSafeSocialUrl(raw: unknown, label: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 320) {
    throw new Error(`Tautan ${label} terlalu panjang (maksimal 320 karakter).`);
  }

  // Block dangerous schemes before auto-prefixing
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    throw new Error(`Tautan ${label} tidak valid. Gunakan tautan https:// yang aman.`);
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`Format tautan ${label} tidak valid. Contoh: https://instagram.com/namaakun`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Tautan ${label} harus menggunakan protokol https:// atau http://.`);
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    throw new Error(`Domain tautan ${label} tidak valid.`);
  }

  return parsed.toString();
}
