export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on operational santri & tagihan_spp collections',
    operation: 'get',
    path: '/santri/s-1',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email spoof with email_verified=false',
    operation: 'create',
    path: '/users/attacker-1',
    auth: { uid: 'attacker-1', email: 'dzikruelquddus@gmail.com', email_verified: false },
    payload: {
      uid: 'attacker-1',
      displayName: 'Spoofer',
      role: 'admin',
      active: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-admin self-assigning role in staff_users after bootstrap',
    operation: 'create',
    path: '/staff_users/attacker_gmail_com',
    auth: { uid: 'parent-1', email: 'attacker@gmail.com', email_verified: true },
    payload: {
      id: 'attacker_gmail_com',
      username: 'attacker',
      email: 'attacker@gmail.com',
      fullName: 'Attacker',
      role: 'bendahara',
      active: true,
      updatedBy: 'parent-1',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Privilege escalation on user or staff update by non-admin',
    operation: 'update',
    path: '/users/parent-1',
    auth: { uid: 'parent-1', email: 'parent1@example.com', email_verified: true },
    payload: {
      role: 'pembina',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection on santri/tagihan_spp',
    operation: 'update',
    path: '/users/parent-1',
    auth: { uid: 'parent-1', email: 'parent1@example.com', email_verified: true },
    payload: {
      displayName: 'Wali Murid',
      isVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-user PII read on private profile & other staff_users',
    operation: 'get',
    path: '/users/parent-1/private/info',
    auth: { uid: 'parent-2', email: 'parent2@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized document ID poisoning',
    operation: 'create',
    path: `/santri/${'a'.repeat(200)}`,
    auth: { uid: 'a'.repeat(200), email: 'x@example.com', email_verified: true },
    payload: {
      id: 'a'.repeat(200),
      workspaceId: 'ra-miftahul-jannah',
      name: 'Long ID',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt/updatedAt timestamp',
    operation: 'create',
    path: '/users/parent-1',
    auth: { uid: 'parent-1', email: 'parent1@example.com', email_verified: true },
    payload: {
      uid: 'parent-1',
      displayName: 'Wali',
      role: 'wali',
      active: true,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Bootstrap metadata or workspace owner tampering by non-admin',
    operation: 'update',
    path: '/app_meta/staff_bootstrap',
    auth: { uid: 'parent-1', email: 'parent1@example.com', email_verified: true },
    payload: {
      ownerUid: 'parent-1',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Oversized Base64 transferProofImage payload in tagihan_spp',
    operation: 'create',
    path: '/tagihan_spp/bill-over-limit',
    auth: { uid: 'staff-1', email: 'guru@example.com', email_verified: true },
    payload: {
      id: 'bill-over-limit',
      workspaceId: 'ra-miftahul-jannah',
      transferProofImage: 'data:image/jpeg;base64,' + 'A'.repeat(160000),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Array element type poisoning in notifikasi/domains',
    operation: 'create',
    path: '/notifikasi/n-poison',
    auth: { uid: 'staff-1', email: 'guru@example.com', email_verified: true },
    payload: {
      id: 'n-poison',
      workspaceId: 'ra-miftahul-jannah',
      targetRoles: [12345],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized list scraping on staff_users & non-admin accountsDirectory read',
    operation: 'list',
    path: '/staff_users',
    auth: { uid: 'parent-1', email: 'parent1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
