import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  ChevronUp,
  GraduationCap,
  LogOut,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SchoolUnit, UserRole } from '../types/school';
import { formatClassGroupLabel } from '../utils/formatters';

const ROLE_META: Record<
  UserRole,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pembina: { label: 'Pembina Yayasan', icon: Building2 },
  bendahara: { label: 'Bendahara Yayasan', icon: Wallet },
  bendahara_ra: { label: 'Bendahara RA', icon: Wallet },
  bendahara_tpa: { label: 'Bendahara TPA', icon: Wallet },
  admin: { label: 'Admin Yayasan', icon: ShieldCheck },
  kepala_tpa: { label: 'Kepala TPA', icon: ShieldCheck },
  guru: { label: 'Guru / Ustadz', icon: GraduationCap },
  staf: { label: 'Staf Yayasan', icon: Briefcase },
  wali: { label: 'Wali Murid', icon: Users },
};

const QUICK_SWITCH_ROLES: Array<{
  key: string;
  role: UserRole;
  unit?: SchoolUnit;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'admin',
    role: 'admin',
    label: 'Admin Yayasan',
    subtitle: 'Semua Unit RA & TPA, Siswa, Kas & Laporan',
    icon: ShieldCheck,
  },
  {
    key: 'bendahara',
    role: 'bendahara',
    label: 'Bendahara Yayasan',
    subtitle: 'SPP, Tabungan, Kuitansi & Buku Kas',
    icon: Wallet,
  },
  {
    key: 'guru-ra',
    role: 'guru',
    unit: 'RA',
    label: 'Guru Unit RA',
    subtitle: 'Absensi Harian & Jurnal Kelas B1',
    icon: GraduationCap,
  },
  {
    key: 'guru-tpa',
    role: 'guru',
    unit: 'TPA',
    label: 'Ustadz Unit TPA',
    subtitle: 'Setoran Mengaji, Hafalan & Absensi',
    icon: BookOpen,
  },
  {
    key: 'wali',
    role: 'wali',
    label: 'Wali Murid',
    subtitle: 'Pantau 2 Ananda (RA & TPA) & SPP',
    icon: Users,
  },
];

export const FloatingRoleSwitcher: React.FC = () => {
  const { currentSession, loginDemoRole, resetDemoData, logout } = useSchool();
  const [expanded, setExpanded] = useState(false);

  if (!currentSession) return null;

  const meta = ROLE_META[currentSession.role];
  const ActiveIcon = meta.icon;

  return (
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 no-print flex flex-col items-end">
      {expanded && (
        <div className="mb-2.5 w-76 rounded-2xl bg-white border border-[#E5E0D5] shadow-2xl shadow-[#0F2A4A]/20 p-2.5 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-[#FDFBF7] border border-[#E5E0D5]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                MODE DEMO · {meta.label}
              </span>
              {currentSession.classGroup && (
                <span className="text-[10px] font-semibold text-[#52647A]">
                  {formatClassGroupLabel(currentSession.classGroup)}
                </span>
              )}
            </div>
            <div className="text-xs font-bold text-[#0F2A4A] truncate mt-0.5">
              {currentSession.fullName}
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Ganti Peran Demo (1 Klik)
            </div>
            {QUICK_SWITCH_ROLES.map((item) => {
              const Icon = item.icon;
              const isActive =
                currentSession.role === item.role &&
                (!item.unit || currentSession.unit === item.unit);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    loginDemoRole(item.role, item.unit);
                    setExpanded(false);
                  }}
                  className={`w-full min-h-[42px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#E0F2FE] text-[#0F2A4A] border border-[#7DD3FC]'
                      : 'hover:bg-[#FDFBF7] text-[#334155]'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-[#0F2A4A] text-[#38BDF8]' : 'bg-[#F1F5F9] text-[#0284C7]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className="text-[10px] text-[#64748B] truncate">{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1 pt-1.5 border-t border-[#EFECE4]">
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                resetDemoData();
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDFBF7] hover:bg-[#F0F9FF] border border-[#E5E0D5] text-[#0F2A4A] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" />
              <span>Reset ke Data Contoh Awal</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                void logout();
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Kembali ke Halaman Login</span>
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label="Ganti peran demo"
        className="min-h-[46px] pl-3 pr-3.5 py-2 rounded-2xl bg-[#0F2A4A] hover:bg-[#173A63] text-white shadow-xl shadow-[#0F2A4A]/25 border border-white/15 flex items-center gap-2.5 transition-transform active:scale-[0.98] cursor-pointer"
      >
        <div className="w-7 h-7 rounded-lg bg-[#0EA5E9] flex items-center justify-center shrink-0">
          <ActiveIcon className="w-4 h-4 text-white" />
        </div>
        <div className="text-left leading-tight max-w-[140px]">
          <div className="text-[10px] text-[#7DD3FC] font-bold uppercase tracking-wider truncate">
            MODE DEMO
          </div>
          <div className="text-xs font-semibold truncate">{meta.label}</div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[#BAE6FD] rotate-180 transition-transform" />
        ) : (
          <Repeat className="w-4 h-4 text-[#38BDF8]" />
        )}
      </button>
    </div>
  );
};
