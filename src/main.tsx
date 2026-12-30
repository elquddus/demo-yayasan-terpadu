import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

let lastSwUpdateCheckMs = 0;

async function safeUpdateServiceWorker(): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !navigator.onLine ||
    document.visibilityState !== 'visible'
  ) {
    return;
  }
  const now = Date.now();
  if (now - lastSwUpdateCheckMs < 5 * 60 * 1000) return;
  lastSwUpdateCheckMs = now;

  try {
    const activeReg = await navigator.serviceWorker.getRegistration('/');
    if (!activeReg || activeReg.installing || (!activeReg.active && !activeReg.waiting)) {
      return;
    }
    await activeReg.update();
  } catch {
    // Ignore transient InvalidStateError or offline network failures during SW update checks
  }
}

function registerRootServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  let hasReloadedForSwUpdate = false;
  const hadActiveController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadActiveController || hasReloadedForSwUpdate) return;
    hasReloadedForSwUpdate = true;
    window.location.reload();
  });

  const doRegister = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => undefined);
        window.setInterval(() => {
          void safeUpdateServiceWorker();
        }, 15 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void safeUpdateServiceWorker();
          }
        });
      })
      .catch(() => {
        // Prevent unhandled SW registration errors in restricted preview/iframe contexts
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

function cleanupDevServiceWorkers(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => {
        void registration.unregister();
      });
    })
    .catch(() => {
      // Ignore cleanup errors in restricted preview/iframe contexts
    });
}

if (import.meta.env.PROD) {
  registerRootServiceWorker();
} else {
  cleanupDevServiceWorkers();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
