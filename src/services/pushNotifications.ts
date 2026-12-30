/**
 * Offline / Local-Only Demo Stub for Web Push Notifications.
 * Zero VAPID keys, zero external push subscriptions, zero backend calls.
 */
import type { ClassGroup, UserRole } from '../types/school';
import { playNotificationChime } from '../utils/notificationSound';

export type BrowserPushPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface DevicePushEnvironment {
  supported: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  needsIOSInstall: boolean;
  isSecureContext: boolean;
  inIframe: boolean;
}

export function getDevicePushEnvironment(): DevicePushEnvironment {
  return {
    supported: false,
    isIOS: false,
    isStandalone: false,
    needsIOSInstall: false,
    isSecureContext: typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false,
    inIframe: false,
  };
}

export function getBrowserPushPermission(): BrowserPushPermission {
  return 'unsupported';
}

export function clearDeviceAppBadge(): void {
  return;
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  return null;
}

export async function enableAndSubscribePushNotifications(_params: {
  accountId: string;
  role: UserRole;
  studentIds?: string[];
  classGroup?: ClassGroup;
}): Promise<{ ok: boolean; subscribed?: boolean; error?: string }> {
  return {
    ok: false,
    subscribed: false,
    error: 'Notifikasi Web Push dinonaktifkan pada Mode Demo Lokal. Notifikasi dalam aplikasi tetap aktif.',
  };
}

export async function syncExistingPushSubscription(_params: {
  accountId: string;
  role: UserRole;
  studentIds?: string[];
  classGroup?: ClassGroup;
}): Promise<boolean> {
  return false;
}

export async function checkServerPushSubscriptionStatus(_params: {
  accountId: string;
}): Promise<{ subscribed: boolean; count: number; vapidConfigured: boolean }> {
  return { subscribed: false, count: 0, vapidConfigured: false };
}

export async function unsubscribeDevicePushOnLogout(_accountId?: string): Promise<void> {
  return;
}

export async function triggerTestPushOnDevice(_params: {
  accountId: string;
  role?: UserRole;
  studentIds?: string[];
  classGroup?: ClassGroup;
  title?: string;
  body?: string;
}): Promise<{ ok: boolean; sentCount?: number; message?: string; error?: string }> {
  playNotificationChime();
  return {
    ok: true,
    sentCount: 1,
    message: 'Simulasi suara notifikasi Mode Demo berhasil dijalankan.',
  };
}
