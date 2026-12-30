import type { PersistedState, PublicAccountDirectoryItem } from '../types/school';
import { loadDemoWorkspaceState } from './demoLocalStore';

export interface FirestoreSnapshotSummary {
  students: number;
  teachers: number;
  raStudents: number;
  tpaStudents: number;
  raTeachers: number;
  tpaTeachers: number;
  legacyTpaConnected: boolean;
  bills: number;
  receipts: number;
  savingsTx: number;
  attendance: number;
  leaveNotices: number;
  journals: number;
  cashbook: number;
  announcements: number;
  academicCalendar: number;
  accounts: number;
  managementPhotos: number;
}

export interface FirestoreSnapshotReadResult {
  ok: boolean;
  state: PersistedState;
  accountsDirectory: PublicAccountDirectoryItem[];
  accounts: PublicAccountDirectoryItem[];
  summary: FirestoreSnapshotSummary;
  warnings: string[];
  needsGoogleSignIn?: boolean;
  firestoreEmail?: string;
  error?: string;
}

export async function ensureFirestoreAdminSignIn(_interactive: boolean): Promise<{
  ok: boolean;
  email?: string;
  error?: string;
}> {
  return {
    ok: false,
    error: 'Migrasi cloud dinonaktifkan pada Mode Demo Lokal.',
  };
}

export async function readFullFirestoreSnapshotForSupabase(_options?: {
  interactiveSignIn?: boolean;
  onProgress?: (label: string) => void;
}): Promise<FirestoreSnapshotReadResult> {
  const state = loadDemoWorkspaceState();
  const raStudents = state.students.filter((s) => s.unit !== 'TPA').length;
  const tpaStudents = state.students.filter((s) => s.unit === 'TPA').length;
  const raTeachers = state.teachers.filter((t) => t.unit !== 'TPA').length;
  const tpaTeachers = state.teachers.filter((t) => t.unit === 'TPA').length;
  return {
    ok: false,
    state,
    accountsDirectory: [],
    accounts: [],
    needsGoogleSignIn: false,
    summary: {
      students: state.students.length,
      teachers: state.teachers.length,
      raStudents,
      tpaStudents,
      raTeachers,
      tpaTeachers,
      legacyTpaConnected: false,
      bills: state.bills.length,
      receipts: state.receipts.length,
      savingsTx: state.savingsTx.length,
      attendance: state.attendance.length,
      leaveNotices: state.leaveNotices.length,
      journals: state.journals.length,
      cashbook: state.cashbook.length,
      announcements: state.announcements.length,
      academicCalendar: state.academicCalendar.length,
      accounts: 0,
      managementPhotos: 0,
    },
    warnings: ['Mode Demo Lokal aktif — tidak terhubung ke database eksternal.'],
    error: 'Migrasi cloud tidak aktif pada Mode Demo Lokal.',
  };
}
