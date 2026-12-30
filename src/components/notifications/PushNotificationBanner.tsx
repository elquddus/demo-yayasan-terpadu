import React from 'react';

interface PushNotificationBannerProps {
  compact?: boolean;
  menuItem?: boolean;
}

/**
 * Mode Demo Lokal: Web Push / VAPID server dinonaktifkan secara sengaja agar aman
 * dijalankan tanpa environment variable produksi.
 */
export const PushNotificationBanner: React.FC<PushNotificationBannerProps> = () => {
  return null;
};
