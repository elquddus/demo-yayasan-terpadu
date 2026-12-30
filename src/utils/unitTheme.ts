export type AdaptiveUnitKey = 'ALL' | 'RA' | 'TPA';

export interface UnitThemeTokens {
  unit: AdaptiveUnitKey;
  label: string;
  primaryHex: string;
  darkHex: string;
  sidebarBg: string;
  sidebarHeaderBg: string;
  sidebarNavActive: string;
  sidebarNavIdle: string;
  headerAccentStrip: string;
  headerBarBg: string;
  heroBannerBg: string;
  activeTabBtn: string;
  softBadge: string;
  mobileNavActive: string;
  accentText: string;
  softIconBg: string;
  accentBorder: string;
  indicatorBg: string;
}

export const MJ_CTA_BUTTON =
  'bg-[#0EA5E9] hover:bg-[#0284C7] active:bg-[#0369A1] text-white shadow-sm shadow-[#0EA5E9]/20 transition-colors';

export const MJ_CARD_SURFACE =
  'bg-white border border-[#E5E0D5] rounded-2xl shadow-sm';

export function getUnitTheme(unit: AdaptiveUnitKey): UnitThemeTokens {
  if (unit === 'RA') {
    return {
      unit: 'RA',
      label: 'Unit RA Cendekia Nusantara',
      primaryHex: '#0F2A4A',
      darkHex: '#0A1E36',
      sidebarBg: 'bg-[#0F2A4A] text-white border-r border-[#1D406B]',
      sidebarHeaderBg: 'bg-[#0F2A4A] bg-islamic-pattern-dark border-b border-sky-400/20',
      sidebarNavActive:
        'bg-[#FDFBF7] text-[#0F2A4A] shadow-sm font-bold ring-1 ring-[#0EA5E9]/50',
      sidebarNavIdle:
        'text-sky-100/85 hover:bg-white/10 hover:text-white',
      headerAccentStrip:
        'bg-gradient-to-r from-[#0EA5E9]/50 via-[#7DD3FC] to-[#0EA5E9]/50',
      headerBarBg:
        'bg-[#0F2A4A] bg-gradient-to-r from-[#0A1E36] via-[#0F2A4A] to-[#173B66] bg-islamic-pattern-dark text-white border-b border-[#0EA5E9]/40 shadow-sm',
      heroBannerBg:
        'bg-gradient-to-br from-[#0F2A4A] via-[#173B66] to-[#0A1E36] bg-islamic-pattern-dark text-white',
      activeTabBtn:
        'bg-[#0F2A4A] text-white shadow-sm ring-1 ring-[#0EA5E9]/30',
      softBadge:
        'bg-[#EEF5FC] text-[#0F2A4A] border border-[#C6DCF4]',
      mobileNavActive:
        'bg-[#0F2A4A] text-white shadow-sm',
      accentText: 'text-[#0F2A4A]',
      softIconBg: 'bg-[#EEF5FC] text-[#0F2A4A] border border-[#CFE2F6]',
      accentBorder: 'border-[#B8D4F2]',
      indicatorBg: 'bg-[#0F2A4A]',
    };
  }

  if (unit === 'TPA') {
    return {
      unit: 'TPA',
      label: 'Unit TPA Cendekia Nusantara',
      primaryHex: '#0284C7',
      darkHex: '#0F2A4A',
      sidebarBg: 'bg-[#0E3156] text-white border-r border-[#0EA5E9]/25',
      sidebarHeaderBg: 'bg-[#0F2A4A] bg-islamic-pattern-dark border-b border-[#0EA5E9]/30',
      sidebarNavActive:
        'bg-[#FDFBF7] text-[#0F2A4A] shadow-sm font-bold ring-1 ring-[#0EA5E9]/60',
      sidebarNavIdle:
        'text-sky-100/90 hover:bg-white/10 hover:text-white',
      headerAccentStrip:
        'bg-gradient-to-r from-[#0EA5E9] via-[#7DD3FC] to-[#0EA5E9]',
      headerBarBg:
        'bg-[#0F2A4A] bg-gradient-to-r from-[#0F2A4A] via-[#0E3B63] to-[#0369A1] bg-islamic-pattern-dark text-white border-b border-[#38BDF8]/45 shadow-sm',
      heroBannerBg:
        'bg-gradient-to-br from-[#0F2A4A] via-[#0E4A73] to-[#0284C7] bg-islamic-pattern-dark text-white',
      activeTabBtn:
        'bg-[#0EA5E9] text-white shadow-sm ring-1 ring-[#0EA5E9]/30',
      softBadge:
        'bg-sky-50 text-[#0369A1] border border-sky-200',
      mobileNavActive:
        'bg-[#0EA5E9] text-white shadow-sm',
      accentText: 'text-[#0284C7]',
      softIconBg: 'bg-sky-50 text-[#0284C7] border border-sky-200',
      accentBorder: 'border-sky-300',
      indicatorBg: 'bg-[#0EA5E9]',
    };
  }

  // ALL / Yayasan Induk (Navy Blue #0F2A4A + Sky Blue #0EA5E9 + Warm Cream #FDFBF7)
  return {
    unit: 'ALL',
    label: 'Yayasan Cendekia Nusantara',
    primaryHex: '#0F2A4A',
    darkHex: '#0A1E36',
    sidebarBg: 'bg-[#0F2A4A] text-white border-r border-[#1B3E69]',
    sidebarHeaderBg: 'bg-[#0A1E36] bg-islamic-pattern-dark border-b border-[#0EA5E9]/30',
    sidebarNavActive:
      'bg-[#FDFBF7] text-[#0F2A4A] shadow-sm font-bold ring-1 ring-[#0EA5E9]/60',
    sidebarNavIdle:
      'text-sky-100/85 hover:bg-white/10 hover:text-white',
    headerAccentStrip:
      'bg-gradient-to-r from-[#0EA5E9]/60 via-[#7DD3FC] to-[#0EA5E9]/60',
    headerBarBg:
      'bg-[#0F2A4A] bg-gradient-to-r from-[#0A1E36] via-[#0F2A4A] to-[#163B66] bg-islamic-pattern-dark text-white border-b border-[#0EA5E9]/45 shadow-sm',
    heroBannerBg:
      'bg-gradient-to-br from-[#0F2A4A] via-[#173B66] to-[#0B223D] bg-islamic-pattern-dark text-white',
    activeTabBtn:
      'bg-[#0F2A4A] text-white shadow-sm ring-1 ring-[#0EA5E9]/40',
    softBadge:
      'bg-sky-50 text-[#0F2A4A] border border-sky-200',
    mobileNavActive:
      'bg-[#0F2A4A] text-white shadow-sm',
    accentText: 'text-[#0F2A4A]',
    softIconBg: 'bg-sky-50 text-[#0F2A4A] border border-sky-200',
    accentBorder: 'border-sky-200',
    indicatorBg: 'bg-[#0EA5E9]',
  };
}

export function syncBrowserThemeColor(hexColor: string): void {
  if (typeof document === 'undefined' || !hexColor) return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  if (meta.getAttribute('content') !== hexColor) {
    meta.setAttribute('content', hexColor);
  }
}
