import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './services/AuthContext';
import { ToastProvider } from './components/Toast';
import { SocketProvider } from './services/SocketContext';

// Pages
import Login          from './pages/Login';
import Signup         from './pages/Signup';
import Onboarding     from './pages/Onboarding';
import Home           from './pages/Home';
import Profile        from './pages/Profile';
import UserProfile    from './pages/UserProfile';
import Chat           from './pages/Chat';
import LiveClasses    from './pages/LiveClasses';
import CreateLiveClass from './pages/CreateLiveClass';
import Settings       from './pages/Settings';
import Matches        from './pages/Matches';
import Leaderboard    from './pages/Leaderboard';
import VideoRoom      from './pages/VideoRoom';
import AIChatbot      from './components/AIChatbot';
import ForgotPassword from './pages/ForgotPassword';
import Upgrade        from './pages/Upgrade';   // ✅ NEW

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID';

// ✅ PROTECTED ROUTE
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user)   return <Navigate to="/login" replace />;
  return children;
}

// ✅ ONBOARDING ROUTE
function OnboardingRoute() {
  const { user, loading } = useAuth();
  if (loading)                    return <div className="loading-screen">Loading...</div>;
  if (!user)                      return <Navigate to="/login" replace />;
  if (user.onboardingCompleted)   return <Navigate to="/home"  replace />;
  return <Onboarding />;
}

// ✅ HOME ROUTE
function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading)                    return <div className="loading-screen">Loading...</div>;
  if (!user)                      return <Navigate to="/login"      replace />;
  if (!user.onboardingCompleted)  return <Navigate to="/onboarding" replace />;
  return <Home />;
}

// ✅ AUTH ROUTE (redirect if already logged in)
function AuthRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (user) {
    return user.onboardingCompleted
      ? <Navigate to="/home"      replace />
      : <Navigate to="/onboarding" replace />;
  }
  return children;
}

// ✅ APP ROUTES
function AppRoutes() {
  const { user } = useAuth();

  return (
    <>
      <Routes>
        {/* ── Public / Auth ─────────────────────────────────── */}
        <Route path="/login"           element={<AuthRoute><Login /></AuthRoute>} />
        <Route path="/signup"          element={<AuthRoute><Signup /></AuthRoute>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* ✅ Upgrade — public so even guests can see the page,
            but the API call inside requires a logged-in user */}
        <Route path="/upgrade"         element={<Upgrade />} />

        {/* ── Onboarding ────────────────────────────────────── */}
        <Route path="/onboarding"      element={<OnboardingRoute />} />

        {/* ── Home ──────────────────────────────────────────── */}
        <Route path="/home"            element={<HomeRoute />} />

        {/* ── Protected ─────────────────────────────────────── */}
        <Route path="/profile"         element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/profile/:userId" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
        <Route path="/chat"            element={<ProtectedRoute><Chat /></ProtectedRoute>} />
        <Route path="/chat/:contactId" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
        <Route path="/live-classes"    element={<ProtectedRoute><LiveClasses /></ProtectedRoute>} />
        <Route path="/create-class"    element={<ProtectedRoute><CreateLiveClass /></ProtectedRoute>} />
        <Route path="/settings"        element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/matches"         element={<ProtectedRoute><Matches /></ProtectedRoute>} />
        <Route path="/leaderboard"     element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
        <Route path="/class/:roomId"   element={<ProtectedRoute><VideoRoom /></ProtectedRoute>} />

        {/* ── Fallback ──────────────────────────────────────── */}
        <Route path="*" element={<Navigate to={user ? "/home" : "/login"} replace />} />
      </Routes>

      {user && <AIChatbot />}
    </>
  );
}

// ✅ MAIN APP
export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <SocketProvider>
              <AppRoutes />
            </SocketProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}
