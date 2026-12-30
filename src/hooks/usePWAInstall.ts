import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAPlatform = 'android' | 'ios' | 'ipad' | 'desktop';

interface InAppBrowserInfo {
  isInAppBrowser: boolean;
  isWhatsAppBrowser: boolean;
  inAppBrowserName: string | null;
}

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  platform: PWAPlatform;
  isInAppBrowser: boolean;
  isWhatsAppBrowser: boolean;
  inAppBrowserName: string | null;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectPlatform(): PWAPlatform {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent.toLowerCase();
  const isIpad =
    /ipad/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIphone = /iphone|ipod/.test(ua);
  const isAndroid = /android/.test(ua);

  if (isIpad) return 'ipad';
  if (isIphone) return 'ios';
  if (isAndroid) return 'android';
  return 'desktop';
}

function detectInAppBrowser(): InAppBrowserInfo {
  if (typeof window === 'undefined') {
    return { isInAppBrowser: false, isWhatsAppBrowser: false, inAppBrowserName: null };
  }
  const ua = window.navigator.userAgent || '';
  const ref = (document.referrer || '').toLowerCase();

  if (/whatsapp/i.test(ua) || ref.includes('whatsapp')) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: true,
      inAppBrowserName: 'WhatsApp',
    };
  }
  if (/instagram/i.test(ua)) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: false,
      inAppBrowserName: 'Instagram',
    };
  }
  if (/fban|fbav|fb_iab/i.test(ua)) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: false,
      inAppBrowserName: 'Facebook',
    };
  }
  if (/\bline\//i.test(ua)) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: false,
      inAppBrowserName: 'LINE',
    };
  }
  if (/telegram/i.test(ua)) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: false,
      inAppBrowserName: 'Telegram',
    };
  }
  // Generic Android WebView (e.g. WhatsApp/in-app WebView without explicit WhatsApp token)
  if (/android/i.test(ua) && /; wv\)/i.test(ua)) {
    return {
      isInAppBrowser: true,
      isWhatsAppBrowser: false,
      inAppBrowserName: 'Browser Dalam Aplikasi (WhatsApp/WebView)',
    };
  }
  return { isInAppBrowser: false, isWhatsAppBrowser: false, inAppBrowserName: null };
}

function buildAndroidChromeIntentUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const { protocol, host, pathname, search, hash } = window.location;
  if (!host) return null;
  const scheme = protocol.replace(':', '') || 'https';
  return `intent://${host}${pathname}${search}${hash}#Intent;scheme=${scheme};package=com.android.chrome;end`;
}

const initialInApp = detectInAppBrowser();

let pwaState: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  platform: detectPlatform(),
  isInAppBrowser: initialInApp.isInAppBrowser,
  isWhatsAppBrowser: initialInApp.isWhatsAppBrowser,
  inAppBrowserName: initialInApp.inAppBrowserName,
};

const listeners = new Set<() => void>();
let initialized = false;

function notify() {
  listeners.forEach((listener) => listener());
}

function initGlobalPWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const inApp = detectInAppBrowser();
  pwaState = {
    ...pwaState,
    isInstalled: detectStandalone(),
    platform: detectPlatform(),
    isInAppBrowser: inApp.isInAppBrowser,
    isWhatsAppBrowser: inApp.isWhatsAppBrowser,
    inAppBrowserName: inApp.inAppBrowserName,
  };

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    pwaState = {
      ...pwaState,
      deferredPrompt: e as BeforeInstallPromptEvent,
    };
    notify();
  });

  window.addEventListener('appinstalled', () => {
    pwaState = {
      ...pwaState,
      isInstalled: true,
      deferredPrompt: null,
    };
    notify();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  const onDisplayModeChange = (ev: MediaQueryListEvent) => {
    if (ev.matches) {
      pwaState = {
        ...pwaState,
        isInstalled: true,
        deferredPrompt: null,
      };
      notify();
    }
  };
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onDisplayModeChange);
  }
}

initGlobalPWAListeners();

export function usePWAInstall() {
  const [snapshot, setSnapshot] = useState<PWAStoreState>(pwaState);

  useEffect(() => {
    initGlobalPWAListeners();
    const sync = () => setSnapshot({ ...pwaState });
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const installNative = async (): Promise<boolean> => {
    const promptEvent = pwaState.deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      pwaState = {
        ...pwaState,
        isInstalled: outcome === 'accepted' ? true : pwaState.isInstalled,
        deferredPrompt: null,
      };
      notify();
      return outcome === 'accepted';
    } catch {
      pwaState = {
        ...pwaState,
        deferredPrompt: null,
      };
      notify();
      return false;
    }
  };

  return {
    canPromptNative: !!snapshot.deferredPrompt,
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.platform === 'ios' || snapshot.platform === 'ipad',
    isInAppBrowser: snapshot.isInAppBrowser,
    isWhatsAppBrowser: snapshot.isWhatsAppBrowser,
    inAppBrowserName: snapshot.inAppBrowserName,
    chromeIntentUrl: snapshot.platform === 'android' ? buildAndroidChromeIntentUrl() : null,
    platform: snapshot.platform,
    installNative,
  };
}
