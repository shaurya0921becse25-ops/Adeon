import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from './store';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { TripProvider } from './context/TripContext';

import Navbar from './components/layout/Navbar';
import TravelerGatePreloader from './components/common/TravelerGatePreloader';

const Home = lazy(() => import('./pages/Home'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const Community = lazy(() => import('./pages/Community'));
const ItineraryPage = lazy(() => import('./pages/ItineraryPage'));
const Chatbot = lazy(() => import('./pages/Chatbot'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Profile = lazy(() => import('./modules/profile/Profile'));
const AuthPage = lazy(() => import('./modules/auth/AuthPage'));
const GuideApp = lazy(() => import('./modules/guide/App'));

// Abeon / User Guide sub-pages
const UserGuideWrapper = lazy(() => import('./modules/user-guide/UserGuideWrapper'));
const TripPage = lazy(() =>
  import('./modules/user-guide/pages/TripPage').then((m) => ({ default: m.TripPage }))
);
const ServiceDetailsPage = lazy(() =>
  import('./modules/user-guide/pages/ServiceDetailsPage').then((m) => ({
    default: m.ServiceDetailsPage,
  }))
);
const ProviderProfile = lazy(() =>
  import('./modules/user-guide/pages/ProviderProfile').then((m) => ({
    default: m.ProviderProfile,
  }))
);
const Trips = lazy(() =>
  import('./modules/user-guide/pages/Trips').then((m) => ({ default: m.Trips }))
);
const Chat = lazy(() =>
  import('./modules/user-guide/pages/Chat').then((m) => ({ default: m.Chat }))
);

function RouteFallback() {
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'grid',
        placeItems: 'center',
        color: '#4b5563',
        fontSize: '14px',
        fontWeight: 500,
      }}
      role="status"
      aria-live="polite"
    >
      Loading…
    </div>
  );
}

/**
 * Route guard that requires active authentication.
 * If user is not signed in, redirects to /signin.
 * If user has mismatched role, redirects to their assigned role root.
 */
function RequireAuth({ children, allowedRole = null }) {
  const { user, userRole, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <RouteFallback />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRole && userRole !== allowedRole) {
    if (userRole === 'guide') {
      return <Navigate to="/guide" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return children;
}

/**
 * Route guard for public-only pages (Login / Sign In / Sign Up).
 * Authenticated users are redirected to their respective role home.
 */
function PublicOnlyRoute({ children }) {
  const { user, userRole, authLoading } = useAuth();

  if (authLoading) {
    return <RouteFallback />;
  }

  if (user) {
    if (userRole === 'guide') {
      return <Navigate to="/guide" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return children;
}

/**
 * Route handler for /dashboard alias.
 * Routes authenticated guides to their Host Hub dashboard,
 * and authenticated travelers to their itinerary dashboard.
 */
function DashboardRedirect() {
  const { userRole } = useAuth();
  if (userRole === 'guide') {
    return <Navigate to="/guide" replace />;
  }
  return <Navigate to="/itinerary" replace />;
}

function RootRedirect() {
  const { user, userRole, authLoading } = useAuth();

  if (authLoading) {
    return <RouteFallback />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (userRole === 'guide') {
    return <Navigate to="/guide" replace />;
  }
  return <Home />;
}

function CatchAllRoute() {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return <RouteFallback />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <NotFound />;
}

/**
 * App Shell managing conditional layout chrome.
 * Traveler navbar and footer are hidden on Auth pages and Guide portal.
 */
function AppShell() {
  const { user, userRole } = useAuth();
  const location = useLocation();

  const isAuthPage =
    location.pathname === '/login' ||
    location.pathname === '/signin' ||
    location.pathname === '/signup' ||
    (location.pathname === '/' && !user);
  const isGuidePage = location.pathname.startsWith('/guide');
  const showTravelerChrome = !isAuthPage && !isGuidePage && userRole !== 'guide';

  return (
    <div className="app-shell">
      {showTravelerChrome && <TravelerGatePreloader />}
      {showTravelerChrome && <Navbar />}

      <Suspense fallback={<RouteFallback />}>
        <Routes>
        {/* Authentication Routes */}
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <AuthPage initialMode="signin" />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/signin"
          element={
            <PublicOnlyRoute>
              <AuthPage initialMode="signin" />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicOnlyRoute>
              <AuthPage initialMode="signup" />
            </PublicOnlyRoute>
          }
        />

        {/* Traveler Primary Routes (With full navigation bar) */}
        <Route path="/" element={<RootRedirect />} />
        <Route path="/home" element={<RootRedirect />} />
        <Route
          path="/services"
          element={
            <RequireAuth allowedRole="traveler">
              <ServicesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/community"
          element={
            <RequireAuth allowedRole="traveler">
              <Community />
            </RequireAuth>
          }
        />
        <Route
          path="/itinerary"
          element={
            <RequireAuth allowedRole="traveler">
              <ItineraryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/itinerary/:tripId"
          element={
            <RequireAuth allowedRole="traveler">
              <ItineraryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/trip-match"
          element={
            <RequireAuth allowedRole="traveler">
              <Chatbot />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth allowedRole="traveler">
              <Profile />
            </RequireAuth>
          }
        />

        {/* Dedicated Abeon Himachal Host Hub Guide Portal (Without traveler navbar) */}
        <Route
          path="/guide/*"
          element={
            <RequireAuth allowedRole="guide">
              <GuideApp />
            </RequireAuth>
          }
        />

        {/* Abeon / User Guide Sub-Routes */}
        <Route
          path="/trip"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <TripPage />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/service/:id"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <ServiceDetailsPage />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/service-details"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <ServiceDetailsPage />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/provider/:id"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <ProviderProfile />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/trips"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <Trips />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/my-trips"
          element={
            <RequireAuth allowedRole="traveler">
              <UserGuideWrapper>
                <Trips />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />
        <Route
          path="/chat"
          element={
            <RequireAuth>
              <UserGuideWrapper>
                <Chat />
              </UserGuideWrapper>
            </RequireAuth>
          }
        />

        {/* Aliases */}
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardRedirect />
            </RequireAuth>
          }
        />
        <Route path="/chatbot" element={<Navigate to="/trip-match" replace />} />

        {/* Fallback 404 — unauthenticated users always redirect to /signin */}
        <Route path="*" element={<CatchAllRoute />} />
      </Routes>
      </Suspense>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <TripProvider>
              <BrowserRouter basename={import.meta.env.BASE_URL}>
                <ScrollToTop />
                <AppShell />
              </BrowserRouter>
            </TripProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </Provider>
  );
}
