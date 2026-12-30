import type { UserAccount, UserRole } from '../types/school.ts';
import { hashPassword } from '../utils/authCrypto.ts';
import { BOOTSTRAPPED_ADMIN_EMAIL } from './demoRegistry.ts';

export interface StarterCredentialGuide {
  role: UserRole;
  roleLabel: string;
  username: string;
  email: string;
  fullName: string;
  defaultPassword: string;
  note: string;
}

export const STARTER_CREDENTIALS_GUIDE: StarterCredentialGuide[] = [
  {
    role: 'admin',
    roleLabel: 'Admin Yayasan',
    username: 'admin_demo',
    email: BOOTSTRAPPED_ADMIN_EMAIL,
    fullName: 'Bpk. H. Arifin Santoso (Admin Yayasan)',
    defaultPassword: 'demo123',
    note: 'Akses penuh seluruh unit RA, TPA, Akademik, Keuangan & Pengaturan.',
  },
  {
    role: 'guru',
    roleLabel: 'Guru RA',
    username: '081234567801',
    email: 'nurul.hidayah@cendekianusantara.sch.id',
    fullName: 'Ustadzah Nurul Hidayah, S.Pd.I',
    defaultPassword: 'demo123',
    note: 'Wali Kelas RA B1 & RA A1 (PIN Demo: 123456).',
  },
  {
    role: 'guru',
    roleLabel: 'Ustadz TPA',
    username: '081234567803',
    email: 'fauzan.hakim@cendekianusantara.sch.id',
    fullName: 'Ustadz Fauzan Hakim, Lc.',
    defaultPassword: 'demo123',
    note: 'Pengajar Halaqah Sore & Pagi TPA (PIN Demo: 123456).',
  },
  {
    role: 'bendahara',
    roleLabel: 'Bendahara Yayasan',
    username: 'bendahara_demo',
    email: 'bendahara@cendekianusantara.sch.id',
    fullName: 'Ibu Hj. Aminah Kusuma (Bendahara)',
    defaultPassword: 'demo123',
    note: 'Verifikasi SPP, Syahriah TPA, Tabungan & Buku Kas.',
  },
  {
    role: 'wali',
    roleLabel: 'Wali Murid',
    username: '081234567890',
    email: 'ahmad.pratama@wali.cendekianusantara.sch.id',
    fullName: 'Bpk. Ahmad Pratama',
    defaultPassword: 'demo123',
    note: 'Wali dari Fatih (RA B1) & Salman (TPA Halaqah Sore) — PIN Demo: 123456.',
  },
];

export const INITIAL_ACCOUNTS: UserAccount[] = [
  {
    id: 'acc-cn-admin',
    username: 'admin_demo',
    email: BOOTSTRAPPED_ADMIN_EMAIL,
    fullName: 'Bpk. H. Arifin Santoso',
    role: 'admin',
    unit: 'ALL',
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'acc-cn-bendahara',
    username: 'bendahara_demo',
    email: 'bendahara@cendekianusantara.sch.id',
    fullName: 'Ibu Hj. Aminah Kusuma',
    role: 'bendahara',
    unit: 'ALL',
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'acc-cn-guru-ra',
    username: '081234567801',
    email: 'nurul.hidayah@cendekianusantara.sch.id',
    fullName: 'Ustadzah Nurul Hidayah, S.Pd.I',
    role: 'guru',
    unit: 'RA',
    teacherId: 'tch-demo-1',
    classGroup: 'RA B1',
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'acc-cn-guru-ra2',
    username: '081234567802',
    email: 'rahma.aulia@cendekianusantara.sch.id',
    fullName: 'Ustadzah Rahma Aulia, S.Pd',
    role: 'guru',
    unit: 'RA',
    teacherId: 'tch-demo-2',
    classGroup: 'RA A2',
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'acc-cn-guru-tpa',
    username: '081234567803',
    email: 'fauzan.hakim@cendekianusantara.sch.id',
    fullName: 'Ustadz Fauzan Hakim, Lc.',
    role: 'guru',
    unit: 'TPA',
    teacherId: 'tch-demo-3',
    classGroup: 'Halaqah Sore',
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
  {
    id: 'acc-cn-wali',
    username: '081234567890',
    email: 'ahmad.pratama@wali.cendekianusantara.sch.id',
    fullName: 'Bpk. Ahmad Pratama',
    role: 'wali',
    unit: 'ALL',
    studentIds: ['std-demo-ra-1', 'std-demo-tpa-1'],
    passwordSalt: 'cn-demo-salt-v1',
    passwordHash: 'demo-local-hash',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
];

export async function buildInitialAccounts(): Promise<UserAccount[]> {
  const salt = 'cn-demo-salt-v1';
  const passwordHash = await hashPassword('demo123', salt);
  return INITIAL_ACCOUNTS.map((acc) => ({
    ...acc,
    passwordSalt: salt,
    passwordHash,
  }));
}
