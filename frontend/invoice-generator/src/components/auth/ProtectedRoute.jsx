import { Navigate, Outlet, useLocation } from 'react-router-dom';
import DashboardLayout from '../layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div>Loading...</div>; // Optionally replace with a spinner
  }

  if (!isAuthenticated) {
    try {
      sessionStorage.setItem('authReturnTo', `${location.pathname}${location.search}${location.hash}`);
    } catch { /* ignore */ }
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  return (
    <DashboardLayout>
      {children ? children : <Outlet />}
    </DashboardLayout>
  );
};

export default ProtectedRoute;