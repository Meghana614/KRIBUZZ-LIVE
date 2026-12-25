import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { MatchProvider } from './context/MatchContext';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { SignupPage } from './pages/SignupPage';
import { LoginPage } from './pages/LoginPage';
import { FanDashboardPage } from './pages/FanDashboardPage';
import { LiveMatchPage } from './pages/LiveMatchPage';
import { PredictionPage } from './pages/PredictionPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { FanChatPage } from './pages/FanChatPage';
import { AskMatchPage } from './pages/AskMatchPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <MatchProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/dashboard"
                element={
                  <Layout>
                    <FanDashboardPage />
                  </Layout>
                }
              />
              <Route
                path="/match/:id"
                element={
                  <Layout>
                    <LiveMatchPage />
                  </Layout>
                }
              />
              <Route path="/live" element={<Navigate to="/match/demo" replace />} />
              <Route
                path="/predictions"
                element={
                  <Layout>
                    <PredictionPage />
                  </Layout>
                }
              />
              <Route
                path="/leaderboard"
                element={
                  <Layout>
                    <LeaderboardPage />
                  </Layout>
                }
              />
              <Route
                path="/chat"
                element={
                  <Layout>
                    <FanChatPage />
                  </Layout>
                }
              />
              <Route
                path="/ask"
                element={
                  <Layout>
                    <AskMatchPage />
                  </Layout>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Layout>
                      <ProfilePage />
                    </Layout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <Layout>
                      <AdminDashboardPage />
                    </Layout>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </MatchProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
