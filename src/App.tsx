import React, { Suspense, lazy, useEffect, useState } from 'react';
import { LoginScreen } from './components/auth/LoginScreen';
import { FloatingRoleSwitcher } from './components/FloatingRoleSwitcher';
import { OfflineIndicator } from './components/PWAModal';
import { ToastContainer } from './components/ToastContainer';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import type { UserGuideRoleKey } from './data/userGuideData';
import type { AuthSession, PortalMode, SchoolUnit } from './types/school';
import { syncBrowserThemeColor } from './utils/unitTheme';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  key: string
) {
  return lazy(async () => {
    try {
      const mod = await importer();
      try {
        window.sessionStorage.removeItem(`mj_lazy_retry_${key}`);
      } catch {
        // Ignore storage errors in restricted iframes
      }
      return mod;
    } catch (err) {
      try {
        await new Promise((r) => window.setTimeout(r, 400));
        const mod = await importer();
        window.sessionStorage.removeItem(`mj_lazy_retry_${key}`);
        return mod;
      } catch {
        const storageKey = `mj_lazy_retry_${key}`;
        let alreadyRetried = false;
        try {
          alreadyRetried = window.sessionStorage.getItem(storageKey) === '1';
          if (!alreadyRetried) {
            window.sessionStorage.setItem(storageKey, '1');
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        } catch {
          // Ignore storage errors in restricted iframes
        }
        throw err;
      }
    }
  });
}

const GuruPortal = lazyWithRetry(
  () => import('./components/guru/GuruPortal').then((m) => ({ default: m.GuruPortal })),
  'guru'
);
const WaliPortal = lazyWithRetry(
  () => import('./components/wali/WaliPortal').then((m) => ({ default: m.WaliPortal })),
  'wali'
);
const StaffPortal = lazyWithRetry(
  () => import('./components/staf/StaffPortal').then((m) => ({ default: m.StaffPortal })),
  'staf'
);
const YayasanPortal = lazyWithRetry(
  () => import('./components/yayasan/YayasanPortal').then((m) => ({ default: m.YayasanPortal })),
  'yayasan'
);
const PublicPpdbPage = lazyWithRetry(
  () => import('./components/ppdb/PublicPpdbPage').then((m) => ({ default: m.PublicPpdbPage })),
  'ppdb'
);
const PromoVideoPage = lazyWithRetry(
  () => import('./components/promo/PromoVideoPage').then((m) => ({ default: m.PromoVideoPage })),
  'promo'
);
const UserGuideModal = lazyWithRetry(
  () => import('./components/common/UserGuideModal').then((m) => ({ default: m.UserGuideModal })),
  'guide'
);
const PWAInstallModal = lazyWithRetry(
  () => import('./components/PWAModal').then((m) => ({ default: m.PWAInstallModal })),
  'pwa'
);

function isPublicPpdbPathname(pathname: string): boolean {
  const clean = String(pathname || '').replace(/\/+$/, '') || '/';
  return clean === '/ppdb';
}

function isPublicPromoPathname(pathname: string): boolean {
  const clean = String(pathname || '').replace(/\/+$/, '') || '/';
  return clean === '/promo';
}

function isValidAuthenticatedSession(session: AuthSession | null): session is AuthSession {
  if (!session) return false;
  if (!session.accountId || !session.accountId.trim() || session.accountId.startsWith('demo-')) {
    return false;
  }
  if (!session.username || !session.username.trim()) return false;
  return (
    session.role === 'pembina' ||
    session.role === 'bendahara' ||
    session.role === 'bendahara_ra' ||
    session.role === 'bendahara_tpa' ||
    session.role === 'admin' ||
    session.role === 'kepala_tpa' ||
    session.role === 'guru' ||
    session.role === 'staf' ||
    session.role === 'wali'
  );
}

function resolveAuthorizedPortal(session: AuthSession): PortalMode {
  if (session.role === 'wali') return 'wali';
  if (session.role === 'guru') return 'guru';
  if (session.role === 'staf') return 'staf';
  return 'yayasan';
}

const AuthVerificationSplash: React.FC<{ subtitle?: string }> = ({
  subtitle = 'Menyiapkan Portal Mode Demo...',
}) => (
  <div className="min-h-screen bg-[#FDFBF7] bg-islamic-pattern flex items-center justify-center p-6">
    <div className="w-full max-w-xs rounded-2xl bg-white border border-[#E5E0D5] shadow-lg shadow-[#0F2A4A]/10 overflow-hidden flex flex-col items-center text-center">
      <div className="w-full h-1.5 mj-top-ribbon" />
      <div className="p-6 flex flex-col items-center gap-3.5">
        <img
          src="/logo-cendekia.jpg"
          alt="Logo Yayasan Cendekia Nusantara"
          className="w-14 h-14 rounded-2xl object-cover bg-white border border-[#E5E0D5] p-0.5 shadow-sm"
        />
        <div className="space-y-1">
          <div className="font-serif-brand text-base font-bold text-[#0F2A4A]">
            Yayasan Cendekia Nusantara
          </div>
          <div className="text-xs text-[#52647A]">{subtitle}</div>
        </div>
        <div className="w-6 h-6 rounded-full border-2 border-[#E5E0D5] border-t-[#0EA5E9] animate-spin" />
      </div>
    </div>
  </div>
);

const PortalShell: React.FC = () => {
  const { currentSession, authChecking } = useSchool();
  const [showPWAModal, setShowPWAModal] = useState(false);
  const [isPpdbRoute, setIsPpdbRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isPublicPpdbPathname(window.location.pathname) : false
  );
  const [isPromoRoute, setIsPromoRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isPublicPromoPathname(window.location.pathname) : false
  );
  const [ppdbInitialUnit, setPpdbInitialUnit] = useState<SchoolUnit>('RA');
  const [userGuideState, setUserGuideState] = useState<{
    open: boolean;
    defaultRole: UserGuideRoleKey;
  }>({ open: false, defaultRole: 'guru' });

  const openUserGuide = (role: UserGuideRoleKey) => {
    setUserGuideState({ open: true, defaultRole: role });
  };

  const navigateToPublicPpdb = (unit?: SchoolUnit) => {
    if (unit === 'RA' || unit === 'TPA') {
      setPpdbInitialUnit(unit);
    }
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/ppdb');
    }
    setIsPromoRoute(false);
    setIsPpdbRoute(true);
  };

  const navigateToPromo = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/promo');
    }
    setIsPpdbRoute(false);
    setIsPromoRoute(true);
  };

  const navigateToLogin = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/login');
    }
    setIsPpdbRoute(false);
    setIsPromoRoute(false);
  };

  const validSession = !authChecking && isValidAuthenticatedSession(currentSession)
    ? currentSession
    : null;
  const authorizedPortal: PortalMode | null = validSession
    ? resolveAuthorizedPortal(validSession)
    : null;

  const navigateBackFromPromo = () => {
    const targetPath = authorizedPortal ? `/${authorizedPortal}` : '/login';
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetPath);
    }
    setIsPromoRoute(false);
    setIsPpdbRoute(false);
  };

  // Strict Auth Guard routing with controlled public /ppdb and /promo routes:
  // - /ppdb and /promo are publicly accessible without exposing private internal data.
  // - ALL other unauthenticated routes (/, /yayasan, /guru, /wali, /staf, deep links)
  //   are strictly locked and forced to /login.
  useEffect(() => {
    const enforceRoute = () => {
      const currentlyPpdb = isPublicPpdbPathname(window.location.pathname);
      if (currentlyPpdb) {
        setIsPpdbRoute(true);
        setIsPromoRoute(false);
        if (window.location.pathname !== '/ppdb') {
          window.history.replaceState(null, '', '/ppdb');
        }
        return;
      }

      const currentlyPromo = isPublicPromoPathname(window.location.pathname);
      if (currentlyPromo) {
        setIsPromoRoute(true);
        setIsPpdbRoute(false);
        if (window.location.pathname !== '/promo') {
          window.history.replaceState(null, '', '/promo');
        }
        return;
      }

      setIsPpdbRoute(false);
      setIsPromoRoute(false);
      const targetPath = authorizedPortal ? `/${authorizedPortal}` : '/login';
      if (
        window.location.pathname !== targetPath ||
        (!authorizedPortal && (window.location.search || window.location.hash))
      ) {
        window.history.replaceState(null, '', targetPath);
      }
    };

    enforceRoute();
    window.addEventListener('popstate', enforceRoute);
    window.addEventListener('hashchange', enforceRoute);
    return () => {
      window.removeEventListener('popstate', enforceRoute);
      window.removeEventListener('hashchange', enforceRoute);
    };
  }, [authorizedPortal]);

  useEffect(() => {
    if (authChecking || !validSession || !authorizedPortal) {
      syncBrowserThemeColor('#0F2A4A');
    } else if (isPromoRoute || isPpdbRoute || authorizedPortal === 'staf') {
      syncBrowserThemeColor('#0F2A4A');
    }
  }, [isPromoRoute, isPpdbRoute, authChecking, validSession, authorizedPortal]);

  // Controlled Public /promo Route (100% client-side animated promo studio & video recorder)
  if (isPromoRoute) {
    return (
      <>
        <OfflineIndicator />
        <Suspense fallback={<AuthVerificationSplash subtitle="Menyiapkan Studio Video Promo..." />}>
          <PromoVideoPage
            onBack={navigateBackFromPromo}
            backLabel={authorizedPortal ? 'Kembali ke Dasbor' : 'Portal Login'}
          />
        </Suspense>
        <ToastContainer />
      </>
    );
  }

  // Controlled Public /ppdb Route (does not wait on or require Auth Guard login)
  if (isPpdbRoute) {
    return (
      <>
        <OfflineIndicator />
        <Suspense fallback={<AuthVerificationSplash subtitle="Memuat Formulir PPDB..." />}>
          <PublicPpdbPage
            onNavigateToLogin={navigateToLogin}
            initialUnit={ppdbInitialUnit}
          />
        </Suspense>
        <ToastContainer />
      </>
    );
  }

  if (authChecking) {
    return (
      <>
        <OfflineIndicator />
        <AuthVerificationSplash />
        <ToastContainer />
      </>
    );
  }

  if (!validSession || !authorizedPortal) {
    return (
      <>
        <OfflineIndicator />
        <LoginScreen
          onOpenPWAModal={() => setShowPWAModal(true)}
          onOpenPpdb={navigateToPublicPpdb}
        />
        {showPWAModal && (
          <Suspense fallback={null}>
            <PWAInstallModal
              open={showPWAModal}
              onClose={() => setShowPWAModal(false)}
            />
          </Suspense>
        )}
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <OfflineIndicator />
      <Suspense fallback={<AuthVerificationSplash subtitle="Memuat dasbor portal..." />}>
        {authorizedPortal === 'wali' && (
          <WaliPortal
            onOpenPWAModal={() => setShowPWAModal(true)}
            onOpenUserGuide={() => openUserGuide('wali')}
            onOpenPpdb={navigateToPublicPpdb}
          />
        )}
        {authorizedPortal === 'guru' && (
          <GuruPortal
            onOpenPWAModal={() => setShowPWAModal(true)}
            onOpenUserGuide={() => openUserGuide('guru')}
          />
        )}
        {authorizedPortal === 'staf' && (
          <StaffPortal onOpenPWAModal={() => setShowPWAModal(true)} />
        )}
        {authorizedPortal === 'yayasan' && (
          <YayasanPortal
            onOpenPWAModal={() => setShowPWAModal(true)}
            onOpenUserGuide={() => openUserGuide('guru')}
            onOpenPromo={navigateToPromo}
          />
        )}
      </Suspense>
      {showPWAModal && (
        <Suspense fallback={null}>
          <PWAInstallModal
            open={showPWAModal}
            onClose={() => setShowPWAModal(false)}
          />
        </Suspense>
      )}
      {userGuideState.open && (
        <Suspense fallback={null}>
          <UserGuideModal
            open={userGuideState.open}
            defaultRole={userGuideState.defaultRole}
            onClose={() => setUserGuideState((prev) => ({ ...prev, open: false }))}
          />
        </Suspense>
      )}
      <FloatingRoleSwitcher />
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <SchoolProvider>
      <PortalShell />
    </SchoolProvider>
  );
}
