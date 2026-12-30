# Security Specification — RA Miftahul Jannah Multi-Role Portal

## 1. Data Invariants
1. **Strict Identity & Role Isolation**: A user may only create `/users/{userId}` with `uid == request.auth.uid`, verified email (`request.auth.token.email_verified == true`), and initial role `'wali'` unless created by an authenticated Admin (`/admins/{uid}`, bootstrapped admin email, or active `admin`/`pembina` entry in `/staff_users`). Users can never escalate or modify their own `role` or `active` flag.
2. **One-Time First-Login Bootstrap & Staff Registry**: When `/app_meta/staff_bootstrap` does not yet exist, the first verified Google user can atomically claim it alongside `/admins/{uid}` and an `'admin'` record in `/staff_users/{staffId}` (`!exists` + `existsAfter`). Subsequent staff accounts (`pembina`, `bendahara`, `admin`, `guru`) can only be created, updated, or deleted in `/staff_users` by verified admins (`isAdmin()`).
3. **Top-Level Operational Collections**: Real-time collections (`santri`, `guru_ra`, `absensi_harian`, `tagihan_spp`, `tabungan_santri`, `mutasi_tabungan`, `buku_kas_yayasan`, `pengumuman`, `notifikasi`, `izin_santri`, `jurnal_harian`, `kuitansi_pembayaran`, `pengaturan_yayasan`, `push_subscriptions`) require verified authentication (`request.auth.token.email_verified == true`) and active school staff/admin status (`isSchoolStaff()`), with `workspaceId == 'ra-miftahul-jannah'`, `updatedBy == request.auth.uid`, and `updatedAt == request.time`.
4. **Free Base64 Transfer Proof Storage Bounds**: Inline Base64 transfer proof images (`tagihan_spp.transferProofImage`) are strictly bounded (`<= 140000` characters, targeting `< 80 KB` client-side compressed payloads) and student/teacher avatar URLs are bounded (`<= 160000` characters) to remain safe on Firebase Spark without Firebase Storage.
5. **PII Isolation & Path Hardening**: User email/phone metadata live in `/users/{userId}/private/{docId}` (`isOwner` or `isAdmin`). Every document ID parameter matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, and every list validates length and element types.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read `/santri/s-1` or `/tagihan_spp/b-1` or `/workspaces/ra-miftahul-jannah/domains/bills` with `auth == null`.
2. **Unverified Email Spoof**: Write `/users/u1` or `/staff_users/spoof_gmail_com` with `email: "dzikruelquddus@gmail.com"`, `email_verified: false`.
3. **Self-Role Escalation on Registration**: Create `/users/u2` or `/staff_users/u2_gmail_com` as non-admin when `app_meta/staff_bootstrap` already exists.
4. **Role Escalation on Profile Update**: Update `/users/u2` modifying `role` from `"wali"` to `"pembina"`, or update `/staff_users/*` as a non-admin `guru`.
5. **Shadow / Ghost Field Injection**: Write to `/santri/s-1`, `/tagihan_spp/b-1`, or `/users/u2` adding undeclared fields (`"isVerified": true`, `"extraFlag": 1`).
6. **PII Cross-User Read**: Read `/users/u1/private/info` or another staff member's `/staff_users/{otherId}` while authenticated as a non-admin user.
7. **ID Poisoning**: Create `/santri/../../etc/passwd` or a 200-character document ID.
8. **Timestamp Forgery**: Create or update `/users/u2`, `/staff_users/*`, or `/tagihan_spp/*` with a backdated `createdAt`/`updatedAt` instead of `request.time`.
9. **Immutable Owner / Bootstrap Tampering**: Modify `/app_meta/staff_bootstrap` after initialization as non-admin, or mutate `/workspaces/ra-miftahul-jannah.ownerId`.
10. **Oversized Transfer Proof Payload**: Write `/tagihan_spp/b-1` with `transferProofImage` exceeding `140000` bytes.
11. **Array Type Poisoning**: Write `/notifikasi/n-1` with `targetRoles: [12345]` or `/santri/s-1` with `ekskulEnrolled: [999]`, or `domains/bills` with `items: ["not-a-map"]`.
12. **Unauthorized Staff Directory Scraping**: Non-admin attempting to list `/staff_users` or `/users`, or read `/workspaces/ra-miftahul-jannah/domains/accountsDirectory`.
