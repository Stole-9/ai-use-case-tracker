import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicOnlyRoute from './components/PublicOnlyRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { supabase } from './lib/supabase.js';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import ManagerReview from './pages/ManagerReview.jsx';
import MyUseCases from './pages/MyUseCases.jsx';
import SignUp from './pages/SignUp.jsx';
import UseCaseForm from './pages/UseCaseForm.jsx';

export default function App() {
  if (!supabase) {
    return (
      <p role="alert" className="p-8 text-center text-rose-700">
        Configuration error: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart or
        redeploy the app.
      </p>
    );
  }

  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<MyUseCases />} />
            <Route path="/use-cases/new" element={<UseCaseForm key="new" />} />
            <Route path="/use-cases/:id/edit" element={<UseCaseForm key="edit" />} />
          </Route>
          <Route element={<ProtectedRoute role="manager" />}>
            <Route path="/review" element={<ManagerReview />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
