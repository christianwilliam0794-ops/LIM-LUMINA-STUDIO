import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Dashboard } from './components/Dashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicInvitationView } from './components/PublicInvitationView';
import { Toast, type ToastMessage } from './components/Toast';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { ensureUserProfile } from './lib/firestore';
import { type EventType, type ThemeId } from './types';

function readRoute(): { mode: 'landing' | 'dashboard' | 'public'; slug: string; guestName: string } {
  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get('u')?.trim() || '';
  const guestName = params.get('tamu')?.trim() || '';

  if (querySlug) {
    return { mode: 'public', slug: querySlug, guestName };
  }

  const path = window.location.pathname;
  if (path.startsWith('/u/')) {
    const slug = decodeURIComponent(path.slice(3).replace(/\/+$/, ''));
    if (slug) return { mode: 'public', slug, guestName };
  }

  if (path === '/dashboard' || params.get('view') === 'dashboard') {
    return { mode: 'dashboard', slug: '', guestName: '' };
  }

  return { mode: 'landing', slug: '', guestName: '' };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [preferredEvent, setPreferredEvent] = useState<EventType | undefined>();
  const [preferredTheme, setPreferredTheme] = useState<ThemeId | undefined>();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser).catch((err) => {
          console.error('Failed ensuring user profile:', err);
        });
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextUrl: string) => {
    window.history.pushState({}, '', nextUrl);
    setRoute(readRoute());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGetStarted = async (eventType?: EventType, themeId?: ThemeId) => {
    setPreferredEvent(eventType);
    setPreferredTheme(themeId);
    if (user) {
      navigate('/?view=dashboard');
      return;
    }
    try {
      await signInWithGoogle();
      navigate('/?view=dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        notify('Gagal masuk dengan Google. Silakan coba kembali.', 'error');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    notify('Anda telah keluar dari studio.');
    navigate('/');
  };

  const handleOpenPublic = (slug: string) => {
    navigate(`/?u=${encodeURIComponent(slug)}`);
  };

  const content = (() => {
    if (route.mode === 'public') {
      return (
        <PublicInvitationView
          slug={route.slug}
          guestName={route.guestName}
          onGoHome={() => navigate('/')}
          onNotify={notify}
        />
      );
    }

    if (route.mode === 'dashboard') {
      if (!authReady) {
        return (
          <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
            <p className="font-serif text-2xl text-[#1C1917]">Memuat ruang kerja...</p>
          </div>
        );
      }

      if (!user) {
        return (
          <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white border border-[#E3DCD2] p-8 md:p-10 text-center">
              <img
                src="/assets/aistudio/logo_hitam_500x500px_4bc94ce3.png"
                alt="Logo Lim Lumina Studio"
                className="w-16 h-16 mx-auto mb-5 object-contain mix-blend-multiply"
              />
              <p className="font-serif text-3xl text-[#1C1917] mb-2">Masuk ke Lim Lumina Studio</p>
              <p className="text-sm text-[#6B645C] leading-relaxed mb-8">
                Gunakan akun Google untuk menyimpan undangan, mengelola daftar tamu privat, dan memantau RSVP secara real-time di cloud.
              </p>
              <button
                type="button"
                onClick={() => void handleGetStarted(preferredEvent, preferredTheme)}
                className="w-full py-3 px-5 text-sm font-medium bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#142D20] transition-colors mb-4"
              >
                Lanjutkan dengan Google
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-xs text-[#6B645C] hover:text-[#1C1917] underline underline-offset-4"
              >
                Kembali ke beranda
              </button>
            </div>
          </div>
        );
      }

      return (
        <Dashboard
          user={user}
          initialEventType={preferredEvent}
          initialThemeId={preferredTheme}
          onGoHome={() => navigate('/')}
          onSignOut={() => void handleSignOut()}
          onOpenPublic={handleOpenPublic}
          onNotify={notify}
        />
      );
    }

    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        onGetStarted={(type, themeId) => void handleGetStarted(type, themeId)}
        onOpenDashboard={() => navigate('/?view=dashboard')}
        onNotify={notify}
      />
    );
  })();

  return (
    <ErrorBoundary>
      {content}
      <OfflineIndicator />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </ErrorBoundary>
  );
}
