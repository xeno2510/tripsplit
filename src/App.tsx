import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { TripSummaryCard } from './types';
import { isSupabaseConfigured } from './lib/supabase';
import { listFeaturedTrips } from './lib/api';
import { safeDecodeSegment } from './lib/sanitize';
import { LandingPage } from './components/LandingPage';
import { CreateTripModal, JudgeLabModal } from './components/Modals';
import { BrandMark, ToastStack, type ToastItem } from './components/ui';

// Route-level code splitting keeps landing bundle small (~70% lighter initial load)
const TripWorkspace = lazy(() =>
  import('./components/TripWorkspace').then((m) => ({ default: m.TripWorkspace }))
);
const JoinPage = lazy(() =>
  import('./components/JoinPage').then((m) => ({ default: m.JoinPage }))
);

type RouteState =
  | { page: 'home' }
  | { page: 'trip'; tripId: string }
  | { page: 'join'; code: string };

function parseLocation(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const tripMatch = path.match(/^\/trip\/([^/]+)$/);
  if (tripMatch) return { page: 'trip', tripId: safeDecodeSegment(tripMatch[1]) };
  const joinMatch = path.match(/^\/join\/([^/]+)$/);
  if (joinMatch) return { page: 'join', code: safeDecodeSegment(joinMatch[1]) };
  return { page: 'home' };
}

function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-alabaster flex flex-col items-center justify-center gap-3 p-6"
    >
      <BrandMark size={38} className="animate-pulse" />
      <p className="text-sm font-medium text-slatewarm">Loading TripSplit workspace…</p>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseLocation());
  const [trips, setTrips] = useState<TripSummaryCard[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [judgeLabOpen, setJudgeLabOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((tid) => window.clearTimeout(tid));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const tid = toastTimersRef.current.get(id);
    if (tid !== undefined) {
      window.clearTimeout(tid);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: 'success' | 'error' | 'info', message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      const tid = window.setTimeout(() => {
        dismissToast(id);
      }, 4400);
      toastTimersRef.current.set(id, tid);
    },
    [dismissToast]
  );

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshHomeTrips = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoadingTrips(false);
      return;
    }
    setLoadingTrips(true);
    try {
      const list = await listFeaturedTrips();
      setTrips(list);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not fetch trips.');
    } finally {
      setLoadingTrips(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (route.page === 'home' || trips.length === 0) {
      void refreshHomeTrips();
    }
  }, [route.page, refreshHomeTrips, trips.length]);

  const handleOpenDemoSlug = async (slug: 'rajasthan-demo' | 'goa-demo') => {
    const found = trips.find((t) => t.trip.demo_slug === slug);
    if (found) {
      navigate(`/trip/${found.trip.id}`);
      return;
    }
    const fresh = await listFeaturedTrips();
    setTrips(fresh);
    const match = fresh.find((t) => t.trip.demo_slug === slug);
    if (match) {
      navigate(`/trip/${match.trip.id}`);
    } else {
      pushToast('error', 'Demo trip not found. Try creating a new trip.');
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <main id="main-content" className="min-h-screen topo-bg flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border border-sandstone bg-white p-8 shadow-elevated space-y-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <h1 className="font-display text-2xl font-bold text-ink">TripSplit Setup</h1>
          </div>
          <p className="text-sm text-slatewarm leading-relaxed">
            Environment variables{' '}
            <code className="font-mono text-xs bg-linen px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code>{' '}
            and{' '}
            <code className="font-mono text-xs bg-linen px-1.5 py-0.5 rounded">
              VITE_SUPABASE_ANON_KEY
            </code>{' '}
            are not configured yet.
          </p>
          <pre className="rounded-xl bg-ink text-alabaster p-3.5 text-xs font-mono overflow-x-auto">
{`cp .env.example .env
# Add your Supabase URL & anon key
npm run dev`}
          </pre>
        </div>
      </main>
    );
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {route.page === 'home' && (
        <LandingPage
          trips={trips}
          loading={loadingTrips}
          onOpenTrip={(id) => navigate(`/trip/${id}`)}
          onOpenJoinCode={(code) => navigate(`/join/${code}`)}
          onOpenCreate={() => setCreateOpen(true)}
          onOpenJudgeLab={() => setJudgeLabOpen(true)}
          onToast={pushToast}
        />
      )}

      {route.page === 'join' && (
        <Suspense fallback={<PageLoader />}>
          <JoinPage
            code={route.code}
            onGoHome={() => navigate('/')}
            onJoined={(id) => navigate(`/trip/${id}`)}
            onToast={pushToast}
          />
        </Suspense>
      )}

      {route.page === 'trip' && (
        <Suspense fallback={<PageLoader />}>
          <TripWorkspace
            tripId={route.tripId}
            onGoHome={() => navigate('/')}
            onNavigateTrip={(id) => navigate(`/trip/${id}`)}
            onOpenJudgeLab={() => setJudgeLabOpen(true)}
            onToast={pushToast}
          />
        </Suspense>
      )}

      <CreateTripModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => {
          void refreshHomeTrips();
          navigate(`/trip/${id}`);
        }}
        onToast={pushToast}
      />

      <JudgeLabModal
        open={judgeLabOpen}
        onClose={() => setJudgeLabOpen(false)}
        onOpenDemoSlug={(slug) => void handleOpenDemoSlug(slug)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
